// src/pages/admin/AdminCoverage.jsx
/**
 * AdminCoverage.jsx
 * -----------------
 * Vista admin di copertura giudici (multi-giudice §7.2).
 *
 * Route: /dashboard/admin/coverage   ·   Accesso: admin
 *
 * SCOPO
 * L'admin vede sfide aperte ed eventi pubblicati SOTTO-COPERTI (giudici attivi <
 * tetto) e tappa i buchi: (a) avanza il round-robin (sweep), (b) assegna a mano
 * un giudice, (c) apre l'overview della sfida per intervenire (es. force-release
 * di un claim bloccato). È il fallback quando la Fase 2 non basta.
 *
 * DATI
 * - GET  /api/v1/admin/coverage             → { challenges, events } sotto-coperti
 * - GET  /api/v1/admin/judges               → elenco giudici (per l'assegnazione)
 * - POST /api/v1/admin/judge-offers/sweep    → avanza il round-robin
 * - POST /api/v1/challenges/:id/assign-judge → grant su sfida (409 se ha già un giudice)
 * - POST /api/v1/events/:id/assign-judge     → grant su evento (upsert)
 * - GET  /api/v1/admin/judge-grants          → incarichi attivi (8b, passo 5a)
 * - DELETE /api/v1/{challenges|events}/:id/judges/:userId → toglie un incarico
 *
 * PORTE CHIUSE (8b, passo 5a)
 * Una sfida chiusa in gioco vuole un giudice assegnato da qui, sulla sfida o sul suo
 * evento: i giudici esterni non la vedono. La tendina comprende gli admin.
 *
 * NOTA
 * - Tre stati UI (loading/errore/vuoto). "Vuoto" = tutto coperto (messaggio positivo).
 * - L'assign sfida può dare 409 se la sfida ha già un giudice singolo: mostrato con
 *   un messaggio che rimanda a sweep/marketplace per le coperture aggiuntive.
 */

import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import TextBlock from "@/components/UI/TextBlock";
import { useAuth } from "@/context/AuthContext";
import {
  getAdminCoverage,
  getAdminJudges,
  runJudgeOffersSweep,
  assignChallengeJudge,
  assignEventJudge,
  getOpenChallenges,
  getJudgeGrants,
  revokeJudgeGrant,
} from "@/api/judge.api";
import { routes } from "@/routes";
import "../../styles/dynamic-pages.css";

// Da dove viene un incarico, a parole.
const ORIGINE = {
  admin: "assegnato dall'admin",
  opt_in: "si è candidato",
  round_robin: "offerta a giro accettata",
  migrated: "incarico precedente",
};

export default function AdminCoverage() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState({ challenges: [], events: [], noRecheck: [] });
  const [judges, setJudges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [sweeping, setSweeping] = useState(false);
  const [sweepMsg, setSweepMsg] = useState("");

  // Tutte le sfide aperte: ingresso admin per aprire QUALSIASI overview
  // (override/force-release), indipendente dai buchi di copertura.
  const [openChallenges, setOpenChallenges] = useState([]);

  // Incarichi attivi: chi giudica cosa, con il comando per toglierlo.
  const [grants, setGrants] = useState([]);
  const [grantsError, setGrantsError] = useState("");
  const [revoking, setRevoking] = useState("");

  const loadGrants = async () => {
    setGrantsError("");
    try {
      setGrants(await getJudgeGrants(token));
    } catch (e) {
      setGrantsError("Impossibile caricare gli incarichi.");
    }
  };

  const doRevoke = async (g) => {
    const dove = g.kind === "event" ? `l'evento «${g.title}» e le sue sfide` : `la sfida «${g.title}»`;
    if (!window.confirm(`Togliere a ${g.name} l'incarico per ${dove}? Le decisioni già prese restano. Potrai riassegnarlo da questa pagina.`)) return;
    const key = `${g.kind}:${g.id}:${g.userId}`;
    setRevoking(key);
    try {
      await revokeJudgeGrant(token, g);
      await Promise.all([loadGrants(), loadCoverage()]);
    } catch (e) {
      setGrantsError(e?.response?.data?.error || "Incarico non tolto. Riprova.");
    } finally {
      setRevoking("");
    }
  };

  // stato per riga: { [`c:id`|`e:id`]: { userId, busy, msg, err } }
  const [rowState, setRowState] = useState({});
  const setRow = (key, patch) =>
    setRowState((prev) => ({ ...prev, [key]: { ...(prev[key] || {}), ...patch } }));

  const loadCoverage = async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const res = await getAdminCoverage(token);
      setData({ challenges: res.challenges || [], events: res.events || [], noRecheck: res.noRecheck || [] });
    } catch (e) {
      setError("Impossibile caricare la copertura.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCoverage();
    // giudici + sfide aperte caricati una volta (selettori di assegnazione e
    // ingresso "apri qualsiasi sfida")
    if (token) {
      loadGrants();
      getAdminJudges(token)
        .then(setJudges)
        .catch(() => setJudges([]));
      getOpenChallenges(token)
        .then(setOpenChallenges)
        .catch(() => setOpenChallenges([]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const doSweep = async () => {
    setSweeping(true);
    setSweepMsg("");
    try {
      const r = await runJudgeOffersSweep(token);
      setSweepMsg(
        `Sweep completato: ${r.offersCreated} offerte create, ${r.expired} scadute ` +
          `(scoperti: ${r.uncovered.challenges} sfide, ${r.uncovered.events} eventi).`
      );
      await loadCoverage();
    } catch (e) {
      setSweepMsg("Sweep non riuscito. Riprova.");
    } finally {
      setSweeping(false);
    }
  };

  const doAssign = async (kind, id) => {
    const key = `${kind}:${id}`;
    const userId = rowState[key]?.userId;
    if (!userId) {
      setRow(key, { err: "Seleziona un giudice." });
      return;
    }
    setRow(key, { busy: true, err: "", msg: "" });
    try {
      if (kind === "c") await assignChallengeJudge(token, id, Number(userId));
      else await assignEventJudge(token, id, Number(userId));
      setRow(key, { busy: false, msg: "Giudice assegnato." });
      await Promise.all([loadGrants(), loadCoverage()]);
    } catch (e) {
      const status = e?.response?.status;
      const beErr = e?.response?.data?.error;
      let msg = e?.response?.data?.message || beErr || "Assegnazione non riuscita.";
      if (status === 409 && beErr === "already assigned") {
        msg = "La sfida ha già un giudice: usa lo sweep o il marketplace per aggiungerne altri.";
      }
      setRow(key, { busy: false, err: msg });
    }
  };

  /**
   * Tendina dei giudici assegnabili a QUELLA riga (B13).
   *
   * Prima elencava tutti i giudici, compresi quelli già assegnati: l'admin non
   * aveva modo di sapere quale scegliere e scopriva l'errore solo dopo il clic,
   * con un 409. Si escludono i già assegnati (`assignedUserIds`) e chi è in
   * conflitto (`ineligibleUserIds`: partecipa, ha creato la sfida o è membro
   * dell'ente che ne ha parte; §7.1 e 8a passo 4, anche sugli eventi).
   *
   * I due elenchi arrivano da `GET /admin/coverage` (BE ≥ 0.18.2); con un backend
   * precedente sono `undefined` e la tendina resta completa come prima.
   */
  const judgeSelect = (key, row) => {
    const excluded = new Set([
      ...(row?.assignedUserIds || []),
      ...(row?.ineligibleUserIds || []),
    ].map(Number));
    const selectable = judges.filter((j) => !excluded.has(Number(j.id)));

    if (selectable.length === 0) {
      return (
        <span className="muted small">
          Nessun giudice assegnabile: sono già tutti su questa riga o esclusi perché
          ne sono parte (partecipano, l'hanno creata o sono membri dell'organizzazione che ne
          ha parte).
        </span>
      );
    }

    return (
      <select
        className="control"
        value={rowState[key]?.userId || ""}
        onChange={(e) => setRow(key, { userId: e.target.value, err: "" })}
        style={{ minWidth: 160 }}
      >
        <option value="">Scegli giudice…</option>
        {selectable.map((j) => (
          <option key={j.id} value={j.id}>
            {j.username}{j.role === "admin" ? " (admin)" : ""}
          </option>
        ))}
      </select>
    );
  };

  const isEmpty = data.challenges.length === 0 && data.events.length === 0;

  return (
    <section className="page-section page-text">
      <div className="container">
        <h1 className="page-title">Sfide, eventi e copertura giudici</h1>
        <p className="page-subtitle">
          Da qui tappi i buchi di copertura — avanzando il round-robin o assegnando
          a mano — e raggiungi qualsiasi sfida per revisionarla, chiuderla o
          riaprirla.
        </p>

        {/* Sweep round-robin */}
        <div className="card" style={{ padding: 16, marginBottom: 20 }}>
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <button className="btn btn-primary" disabled={sweeping} onClick={doSweep}>
              {sweeping ? "…" : "Avanza round-robin (sweep)"}
            </button>
            <span className="muted small">
              Genera offerte per le sfide scoperte oltre la finestra, verso i giudici disponibili.
              Le sfide a porte chiuse e quelle fuori dal gioco non si offrono mai.
            </span>
          </div>
          {sweepMsg && (
            <div className="callout neutral" style={{ marginTop: 10 }}>{sweepMsg}</div>
          )}
        </div>

        {loading && <TextBlock>Caricamento copertura…</TextBlock>}

        {!loading && error && (
          <div
            className="callout error"
            style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}
          >
            <span>{error}</span>
            <button className="btn btn-ghost" onClick={loadCoverage}>
              Riprova
            </button>
          </div>
        )}

        {!loading && !error && isEmpty && (
          <TextBlock>Tutto coperto: nessuna sfida o evento sotto-coperto al momento. 🎉</TextBlock>
        )}

        {!loading && !error && !isEmpty && (
          <>
            {data.challenges.length > 0 && (
              <div className="card" style={{ padding: 16, marginBottom: 20 }}>
                <h2 className="dynamic-title">Sfide sotto-coperte ({data.challenges.length})</h2>
                <div style={{ display: "grid", gap: 12, marginTop: 10 }}>
                  {data.challenges.map((c) => {
                    const key = `c:${c.id}`;
                    const rs = rowState[key] || {};
                    return (
                      <div key={key} className="card-info neutral">
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                          <div>
                            <strong>{c.title || `Sfida #${c.id}`}</strong>
                            {c.closed && <> <span className="status-badge status-badge--closed">A porte chiuse</span></>}
                            <div className="muted small">
                              {c.closed
                                ? "Nessun giudice assegnato: i contributi da valutare restano in attesa. Assegnalo qui, o all'evento se la sfida è in un evento."
                                : <>giudici {c.coverage}/{c.coverageCap} · mancano {c.missing}
                                    {c.pendingOffers > 0 ? ` · ${c.pendingOffers} offerte in volo` : ""}</>}
                            </div>
                          </div>
                          <button
                            className="btn btn-ghost"
                            onClick={() => navigate(routes.judge.challengeOverview(c.id))}
                          >
                            Apri
                          </button>
                        </div>

                        <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
                          {judgeSelect(key, c)}
                          <button className="btn btn-outline" disabled={rs.busy} onClick={() => doAssign("c", c.id)}>
                            {rs.busy ? "…" : "Assegna"}
                          </button>
                        </div>

                        {rs.err && <div className="callout error" style={{ marginTop: 8 }}>{rs.err}</div>}
                        {rs.msg && <div className="callout neutral" style={{ marginTop: 8 }}>{rs.msg}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {data.events.length > 0 && (
              <div className="card" style={{ padding: 16 }}>
                <h2 className="dynamic-title">Eventi sotto-coperti ({data.events.length})</h2>
                <div style={{ display: "grid", gap: 12, marginTop: 10 }}>
                  {data.events.map((ev) => {
                    const key = `e:${ev.id}`;
                    const rs = rowState[key] || {};
                    return (
                      <div key={key} className="card-info neutral">
                        <div>
                          <strong>{ev.name || `Evento #${ev.id}`}</strong>
                          {ev.closed && <> <span className="status-badge status-badge--closed">A porte chiuse</span></>}
                          <div className="muted small">
                            {ev.closed
                              ? "Almeno una sua sfida è senza giudice. Un giudice assegnato all'evento vale per tutte le sue sfide."
                              : <>giudici {ev.coverage}/{ev.coverageCap} · mancano {ev.missing}
                                  {ev.pendingOffers > 0 ? ` · ${ev.pendingOffers} offerte in volo` : ""}</>}
                          </div>
                        </div>

                        <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
                          {judgeSelect(key, ev)}
                          <button className="btn btn-outline" disabled={rs.busy} onClick={() => doAssign("e", ev.id)}>
                            {rs.busy ? "…" : "Assegna all'evento"}
                          </button>
                        </div>

                        {rs.err && <div className="callout error" style={{ marginTop: 8 }}>{rs.err}</div>}
                        {rs.msg && <div className="callout neutral" style={{ marginTop: 8 }}>{rs.msg}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {/* Il ricontrollo a campione parte dall'evento: queste restano fuori. */}
        {!loading && !error && data.noRecheck.length > 0 && (
          <div className="card" style={{ padding: 16, marginTop: 20 }}>
            <h2 className="dynamic-title">Sfide senza ricontrollo ({data.noRecheck.length})</h2>
            <p className="muted small" style={{ marginTop: 4 }}>
              Sfide a porte chiuse con attività approvate su fiducia, non collegate a un
              evento. Il ricontrollo a campione parte dall'evento, quindi qui non arriva:
              per averlo, l'organizzazione collega la sfida a un evento.
            </p>
            <ul style={{ margin: "10px 0 0", paddingLeft: 20 }}>
              {data.noRecheck.map((c) => <li key={c.id}>{c.title || `Sfida #${c.id}`}</li>)}
            </ul>
          </div>
        )}

        {/* Incarichi attivi: da qui l'admin li toglie (8b, passo 5a). */}
        {!loading && !error && (
          <div className="card" style={{ padding: 16, marginTop: 20 }}>
            <h2 className="dynamic-title">Incarichi dei giudici ({grants.length})</h2>
            <p className="muted small" style={{ marginTop: 4 }}>
              Chi giudica cosa, nelle sfide e negli eventi ancora in corso. Chi perde
              un incarico non può ricandidarsi da solo.
            </p>
            {grantsError && <div className="callout error" role="alert" style={{ marginTop: 8 }}>{grantsError}</div>}
            {!grantsError && grants.length === 0 && <TextBlock>Nessun incarico attivo.</TextBlock>}
            <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
              {grants.map((g) => {
                const key = `${g.kind}:${g.id}:${g.userId}`;
                return (
                  <div
                    key={key}
                    className="card-info neutral"
                    style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}
                  >
                    <div>
                      <strong>{g.name}</strong>
                      {" · "}{g.kind === "event" ? "evento" : "sfida"} «{g.title}»
                      {g.closed && <> <span className="status-badge status-badge--closed">A porte chiuse</span></>}
                      <div className="muted small">
                        {ORIGINE[g.source] || g.source}
                        {!g.valid && (g.closed && g.source !== "admin"
                          ? " · non vale: a porte chiuse conta solo l'incarico dell'admin"
                          : " · non vale: conflitto di interessi")}
                      </div>
                    </div>
                    <button className="btn btn-outline" disabled={revoking === key} onClick={() => doRevoke(g)}>
                      {revoking === key ? "…" : "Togli incarico"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Ingresso admin a QUALSIASI sfida aperta: override (§7.4) e force-release
            (§3) vivono nell'overview, non solo sui buchi di copertura. */}
        {!loading && !error && openChallenges.length > 0 && (
          <div className="card" style={{ padding: 16, marginTop: 20 }}>
            <h2 className="dynamic-title">Tutte le sfide</h2>
            <p className="muted small" style={{ marginTop: 4 }}>
              Aperte e chiuse. Apri una sfida per revisionare i contributi, forzare
              il rilascio di una presa in carico, ribaltare una decisione oppure
              chiuderla e riaprirla.
            </p>
            <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
              {openChallenges.map((c) => (
                <div
                  key={c.id}
                  className="card-info neutral"
                  style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}
                >
                  <strong>
                    {c.title || `Sfida #${c.id}`}
                    {c.status && c.status !== "open" && (
                      <span className="muted small" style={{ fontWeight: 400, marginLeft: 8 }}>
                        · {c.status === "closed" ? "chiusa" : "in valutazione"}
                      </span>
                    )}
                  </strong>
                  <button
                    className="btn btn-ghost"
                    onClick={() => navigate(routes.judge.challengeOverview(c.id))}
                  >
                    Apri
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
