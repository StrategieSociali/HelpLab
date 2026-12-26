// src/pages/organizations/ChallengeContributions.jsx
/**
 * Scopo: i contributi di una sfida a porte chiuse, in sola lettura, per chi la gestisce
 * (referenti e membri) e per l'operatore che ci lavora (8b, passo 4a). Prima li vedevano
 * a schermo solo il giudice e l'admin.
 *
 * Chi sta fuori riceve 404 dal BE: qui un unico messaggio. Autore solo come nome
 * pubblico. Nessuna valutazione: quella è del giudice.
 */
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api, API_PATHS } from "@/api/client";
import { getChallengeContributions } from "@/api/organizations.api";
import PayloadDisplay from "@/components/challenges/PayloadDisplay";
import "../../styles/dynamic-pages.css";

export default function ChallengeContributions() {
  const { challengeId } = useParams();
  const navigate = useNavigate();
  const { t, ready } = useTranslation("pages/organizations", { useSuspense: false });
  const [title, setTitle] = useState("");
  const [items, setItems] = useState(null); // null: in caricamento
  const [cursor, setCursor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // chiave da tradurre
  const [comuniById, setComuniById] = useState(null);

  const fail = (err) => setError(err?.response?.status === 404 ? "contributions.notFound" : "common.genericError");

  useEffect(() => {
    let alive = true;
    setItems(null);
    setError(null);
    Promise.all([api.get(API_PATHS.challengeDetail(challengeId)), getChallengeContributions(challengeId)])
      .then(([detail, page]) => {
        if (!alive) return;
        setTitle(detail.data?.title ?? "");
        setItems(page.items);
        setCursor(page.nextCursor);
      })
      .catch((err) => { if (alive) fail(err); });
    // il contributo contiene solo il codice del comune
    api.get("/v1/comuni")
      .then(({ data }) => { if (alive) setComuniById(new Map((data?.items || []).map((o) => [o.id, o.label]))); })
      .catch(() => {});
    return () => { alive = false; };
  }, [challengeId]);

  const more = useCallback(async () => {
    setBusy(true);
    try {
      const page = await getChallengeContributions(challengeId, cursor);
      setItems((old) => [...old, ...page.items]);
      setCursor(page.nextCursor);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }, [challengeId, cursor]);

  if (!ready) return <section className="page-section page-text"><div className="container">…</div></section>;

  return (
    <section className="page-section page-text">
      <div className="container" style={{ maxWidth: 860 }}>
        <button type="button" className="btn btn-ghost btn-small" onClick={() => navigate(-1)}>← {t("contributions.back")}</button>
        <h2 className="dynamic-title" style={{ margin: "12px 0 4px" }}>{t("contributions.title")}{title && `: ${title}`}</h2>

        {error && <div className="callout neutral" style={{ marginTop: 12 }}>{t(error)}</div>}
        {!error && items === null && <p className="muted">{t("common.loading")}</p>}
        {items && (
          <>
            <p className="muted" style={{ marginBottom: 16 }}>{t("contributions.intro")}</p>
            {items.length === 0 && <div className="callout neutral">{t("contributions.empty")}</div>}
            <div style={{ display: "grid", gap: 12 }}>
              {items.map((s) => (
                <div key={s.id} className="card" style={{ padding: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                    <div>
                      <strong>{s.author}</strong>
                      <div className="small muted">{s.createdAt && new Date(s.createdAt).toLocaleString()}</div>
                    </div>
                    <span style={{ alignSelf: "flex-start", whiteSpace: "nowrap" }} className={`chip ${s.status === "pending" ? "chip-warning" : "chip-role"}`}>{t(`contributions.status.${s.status}`, s.status)}</span>
                  </div>
                  {s.taskTitle && <div className="small" style={{ marginTop: 8 }}>{t("contributions.task", { title: s.taskTitle })}</div>}
                  {s.activity && <p style={{ margin: "10px 0" }}>{s.activity}</p>}
                  <PayloadDisplay payload={s.payload} comuniById={comuniById} />
                </div>
              ))}
            </div>
            {cursor && (
              <div style={{ textAlign: "center", marginTop: 16 }}>
                <button type="button" className="btn btn-ghost" disabled={busy} onClick={more}>{busy ? t("common.loading") : t("contributions.more")}</button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
