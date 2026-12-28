// src/pages/organizations/OperatorWorkPage.jsx
/**
 * Scopo: la pagina dell'operatore in un'organizzazione (8b, passo 4a;
 * docs/contesto/porte-chiuse-8b.md, scelta 5 e passo 4).
 *
 * - Solo gli eventi e le sfide a porte chiuse in cui lavora, cioè nel cui elenco lo ha
 *   messo il referente. Niente membri, inviti, proposte degli sponsor né altri progetti:
 *   quelli stanno in OrganizationPage, che il BE non gli dà (404).
 * - Per ogni progetto: l'elenco dei partecipanti, che può cambiare solo per le persone
 *   col ruolo di partecipante, e i contributi in sola lettura.
 * - Nelle sfide fuori dal gioco può anche inviare contributi (un registro lo compila lui).
 * - Con i permessi accesi dall'admin (passo 4b): crea un evento chiuso e modifica quelli
 *   in cui lavora; legge il loro rapporto d'impatto, a evento pubblicato o concluso.
 *   Pubblica sempre il referente.
 * - Una sfida dentro un evento usa l'elenco dell'evento: il pulsante è uno solo.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { routes } from "@/routes";
import { getMyWork } from "@/api/organizations.api";
import ParticipantsList from "@/components/organizations/ParticipantsList";
import "../../styles/dynamic-pages.css";

const day = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString() : "");

export default function OperatorWorkPage() {
  const { id } = useParams();
  const { t, ready } = useTranslation("pages/organizations", { useSuspense: false });
  const [org, setOrg] = useState(undefined); // undefined: in caricamento, null: non trovata
  const [error, setError] = useState(false);
  const [openList, setOpenList] = useState(null); // "event-90" | "challenge-74"

  const load = useCallback(async () => {
    setError(false);
    try {
      const items = await getMyWork();
      setOrg(items.find((o) => String(o.id) === String(id)) ?? null);
    } catch {
      setError(true);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const toggle = (key) => setOpenList((k) => (k === key ? null : key));

  const listButton = (key) => (
    <button type="button" className="btn btn-outline btn-small" aria-expanded={openList === key} onClick={() => toggle(key)}>
      {openList === key ? t("work.participantsHide") : t("work.participants")}
    </button>
  );

  const outOfGame = (ch) => ch.in_game === false && (
    <span className="chip chip-warning" style={{ whiteSpace: "nowrap", marginLeft: 6 }}>{t("detail.challengeOutOfGame")}</span>
  );

  // Fuori dal gioco i dati li registra l'operatore, quindi può inviare; dentro il gioco
  // il BE glielo rifiuta: gestirebbe la gara a cui partecipa
  const contributions = (ch) => (
    <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
      {ch.in_game === false && ch.status === "open" && (
        <Link className="btn btn-primary btn-small" to={routes.dashboard.challengeSubmit.replace(":id", ch.id)}>{t("work.submit")}</Link>
      )}
      <Link className="btn btn-ghost btn-small" to={routes.organizations.challengeContributions(id, ch.id)}>{t("contributions.open")}</Link>
    </span>
  );

  const row = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" };

  if (!ready) return <section className="page-section page-text"><div className="container">…</div></section>;

  return (
    <section className="page-section page-text">
      <div className="container" style={{ maxWidth: 860 }}>
        <Link to={routes.dashboard.userProfile} className="btn btn-ghost btn-small">← {t("detail.back")}</Link>

        {error && <div className="callout error" style={{ marginTop: 12 }}>{t("common.genericError")}</div>}
        {!error && org === undefined && <p className="muted">{t("common.loading")}</p>}
        {!error && org === null && <div className="callout neutral" style={{ marginTop: 12 }}>{t("work.notFound")}</div>}

        {!error && org && (
          <>
            <h2 className="dynamic-title" style={{ margin: "12px 0 4px" }}>{t("work.title", { name: org.name })}</h2>
            <p className="muted">{t("work.intro")}</p>
            {org.can_edit_events && (
              <Link className="btn btn-primary" style={{ margin: "8px 0 20px" }} to={`${routes.events.create}?org=${org.id}`}>{t("work.newEvent")}</Link>
            )}

            {org.events.length + org.challenges.length === 0 && <div className="callout neutral">{t("work.empty")}</div>}

            {org.events.length > 0 && <h3 className="dynamic-subtitle">{t("work.events")}</h3>}
            {org.events.map((ev) => {
              const key = `event-${ev.id}`;
              const visible = ev.status === "published" || ev.status === "ended";
              return (
                <div key={key} className="card" style={{ padding: 16, marginBottom: 16 }}>
                  <div style={row}>
                    <div>
                      <strong>{ev.name}</strong>
                      <div className="small muted">{[day(ev.start_date), ev.end_date !== ev.start_date && day(ev.end_date)].filter(Boolean).join(" – ")}</div>
                      {!visible && <div className="small muted">{t("work.draft")}</div>}
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {listButton(key)}
                      {org.can_edit_events && ev.status !== "ended" && (
                        <Link className="btn btn-outline btn-small" to={routes.events.edit(ev.id)}>{t("work.edit")}</Link>
                      )}
                      {org.can_read_reports && visible && (
                        <Link className="btn btn-ghost btn-small" to={routes.events.report(ev.id)}>{t("work.report")}</Link>
                      )}
                      {visible && <Link className="btn btn-ghost btn-small" to={routes.events.detail(ev.slug || ev.id)}>{t("work.view")}</Link>}
                    </div>
                  </div>
                  {openList === key && <ParticipantsList kind="event" id={ev.id} bare asOperator />}

                  {ev.challenges.length === 0
                    ? <p className="small muted" style={{ marginBottom: 0 }}>{t("work.noChallenges")}</p>
                    : (
                      <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 8 }}>
                        {ev.challenges.map((ch) => (
                          <li key={ch.id} style={{ ...row, borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 8 }}>
                            <span>{ch.title}{outOfGame(ch)}</span>
                            {contributions(ch)}
                          </li>
                        ))}
                      </ul>
                    )}
                </div>
              );
            })}

            {org.challenges.length > 0 && <h3 className="dynamic-subtitle">{t("work.challenges")}</h3>}
            {org.challenges.map((ch) => {
              const key = `challenge-${ch.id}`;
              return (
                <div key={key} className="card" style={{ padding: 16, marginBottom: 16 }}>
                  <div style={row}>
                    <span><strong>{ch.title}</strong>{outOfGame(ch)}</span>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {listButton(key)}
                      {contributions(ch)}
                    </div>
                  </div>
                  {openList === key && <ParticipantsList kind="challenge" id={ch.id} bare asOperator />}
                </div>
              );
            })}
          </>
        )}
      </div>
    </section>
  );
}
