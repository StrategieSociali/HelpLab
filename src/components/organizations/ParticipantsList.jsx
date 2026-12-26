// src/components/organizations/ParticipantsList.jsx
/**
 * Elenco dei partecipanti di un evento o di una sfida a porte chiuse
 * (8b, passo 2b; docs/contesto/porte-chiuse-8b.md, scelta 2B).
 *
 * - Lo legge chi gestisce l'organizzazione (referenti e membri) e l'admin.
 * - Lo cambia il referente e l'admin: il BE lo dice con `can_edit`.
 * - Si aggiunge solo un membro attivo dell'organizzazione, di qualunque ruolo:
 *   i candidati li dà il BE con la lettura. Chi è fuori va prima invitato.
 * - Chi è uscito dall'organizzazione resta scritto ma non conta (`counts: false`).
 * - Una sfida chiusa dentro un evento usa l'elenco dell'evento: chi monta il
 *   componente lo mostra solo per le sfide che stanno da sole.
 *
 * Testi in pages/organizations (sezione participants): il componente si usa anche
 * nella modifica evento, che è solo in italiano, ma così la pagina dell'ente resta bilingue.
 *
 * PROPS:
 *   kind  {"event"|"challenge"}
 *   id    {number|string}
 *   bare  {boolean}  senza la card intorno (dentro un'altra card)
 *   inviteOrgId {number|string|null}  organizzazione in cui chi guarda può invitare:
 *         sotto il menu compare il collegamento al modulo di invito (rilievo PM
 *         26/12/2026: chi cerca una persona di fuori nel menu non la trova e non sa
 *         dove si invita). Null se chi guarda non può invitare.
 *   asOperator {boolean}  chi guarda è un operatore: aggiunge solo i partecipanti
 *   inviteNewTab {boolean}  apre l'invito in una scheda nuova, per non perdere le
 *         modifiche non salvate della pagina
 */
import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { routes } from "@/routes";
import { getParticipants, addParticipant, removeParticipant } from "@/api/organizations.api";

function beError(err) {
  return err?.response?.data?.error || null;
}

export default function ParticipantsList({ kind, id, bare = false, inviteOrgId = null, inviteNewTab = false, asOperator = false }) {
  const { t, ready } = useTranslation("pages/organizations", { useSuspense: false });
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setData(await getParticipants(kind, id));
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, [kind, id]);

  useEffect(() => { load(); }, [load]);

  const run = async (fn) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(beError(err) || t("common.genericError"));
    } finally {
      await load();
      setBusy(false);
    }
  };

  const add = () => run(async () => {
    await addParticipant(kind, id, Number(selected));
    setSelected("");
  });

  // Solo i partecipanti: «Aggiungi tutti» non deve aprire il progetto agli operatori e
  // agli altri membri, che si aggiungono uno per uno (8b, passo 4a)
  const allParticipants = (data?.candidates ?? []).filter((c) => c.role === "participant");

  // Una classe intera: uno alla volta, così un rifiuto non blocca gli altri
  // e l'errore dice quale riga non è entrata
  const addAll = () => run(async () => {
    for (const c of allParticipants) await addParticipant(kind, id, c.user_id);
  });

  const remove = (p) => {
    if (!window.confirm(t("participants.removeConfirm", { name: p.name }))) return;
    run(() => removeParticipant(kind, id, p.user_id));
  };

  if (!ready) return null;

  const body = (
    <>
      <h4 style={{ margin: "0 0 4px" }}>{t("participants.title")}</h4>
      {loadError && <div className="callout error small">{t("participants.loadError")}</div>}
      {data && (
        <>
          <p className="small muted" style={{ marginTop: 0 }}>
            {data.can_edit ? t(asOperator ? "participants.introOperator" : "participants.intro") : t("participants.introReadOnly")}
          </p>

          {data.items.length === 0 ? (
            <p className="small muted">{t("participants.empty")}</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: "0 0 10px", display: "grid", gap: 6 }}>
              {data.items.map((p) => (
                <li key={p.user_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <div style={{ opacity: p.counts ? 1 : 0.6 }}>
                    <strong>{p.name}</strong>{" "}
                    {p.counts
                      ? <span className="chip chip-role" style={{ whiteSpace: "nowrap" }}>{t(`common.roles.${p.role}`, p.role)}</span>
                      : <span className="small muted">({t("participants.notCounting")})</span>}
                  </div>
                  {/* L'operatore toglie solo i partecipanti: lo dice il BE */}
                  {data.can_edit && p.can_remove !== false && (
                    <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => remove(p)}>
                      {t("participants.remove")}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {data.can_edit && (
            data.candidates.length === 0 ? (
              <p className="small muted">{t(asOperator ? "participants.noCandidatesOperator" : "participants.noCandidates")}</p>
            ) : (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <select
                  className="control"
                  style={{ flex: "1 1 220px" }}
                  value={selected}
                  onChange={(e) => setSelected(e.target.value)}
                  aria-label={t("participants.addLabel")}
                  disabled={busy}
                >
                  <option value="">{t("participants.addPlaceholder")}</option>
                  {data.candidates.map((c) => (
                    <option key={c.user_id} value={c.user_id}>
                      {c.name} · {t(`common.roles.${c.role}`, c.role)}
                    </option>
                  ))}
                </select>
                <button type="button" className="btn btn-outline btn-small" disabled={busy || !selected} onClick={add}>
                  {t("participants.add")}
                </button>
                {allParticipants.length > 1 && (
                  <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={addAll}>
                    {t("participants.addAll", { count: allParticipants.length })}
                  </button>
                )}
              </div>
            )
          )}
          {data.can_edit && inviteOrgId != null && (
            <p className="small muted" style={{ margin: "8px 0 0" }}>
              {t("participants.notFoundHint")}{" "}
              <Link
                to={`${routes.organizations.detail(inviteOrgId)}#invita`}
                {...(inviteNewTab ? { target: "_blank", rel: "noopener" } : {})}
              >
                {t("participants.inviteLink")}
              </Link>
            </p>
          )}
          {error && <div className="callout error small" role="alert" style={{ marginTop: 8 }}>{error}</div>}
        </>
      )}
    </>
  );

  return bare ? <div style={{ marginTop: 10 }}>{body}</div> : <div className="card" style={{ padding: "20px 24px" }}>{body}</div>;
}
