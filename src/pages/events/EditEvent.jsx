// src/pages/events/EditEvent.jsx
/**
 * EditEvent.jsx
 * -------------
 * Pagina di modifica evento. Accessibile a admin e al creatore dell'evento.
 *
 * ACCESSO:
 *   - Admin: può modificare qualsiasi evento in stato draft, published, rejected
 *   - Creatore: può modificare i propri eventi in stato draft, published, rejected
 *   - Nessuno può modificare eventi in stato ended
 *
 * COMPORTAMENTO SPECIALE su rejected:
 *   - Se il creatore modifica un evento rejected, il BE resetta automaticamente
 *     status → draft e rejection_reason → null nella response.
 *     Il FE mostra "Evento aggiornato e reinviato per approvazione" in questo caso.
 *   - Se l'admin modifica un rejected, lo stato rimane rejected (nessun reset).
 *
 * ROUTE: /dashboard/eventi/:id/modifica
 *
 * ENDPOINT:
 *   GET    /events/:id          → carica evento (usa id numerico — i draft non hanno slug pubblico)
 *   PATCH  /events/:id          → salva modifiche (tutti i campi opzionali, almeno uno richiesto)
 *   GET    /challenges?status=open&limit=50 → lista challenge collegabili
 *   POST   /events/:id/challenges           → collega challenge
 *   DELETE /events/:id/challenges/:cId      → scollega challenge
 *
 * ENTE E CO-ORGANIZZATORI (8a, passo 3; regole del BE in proprieta.ts):
 *   - evento di un ente: lo gestiscono tutti i membri attivi, non solo chi l'ha creato
 *   - l'ente si cambia finché l'evento è in bozza (o rifiutato, che torna in bozza);
 *     toglierlo («a nome mio») solo chi l'ha creato, perché l'evento torna suo;
 *     l'admin lo cambia anche dopo, tranne con consensi già dati (409 dal BE)
 *   - co-organizzatori (al massimo 5, solo da mostrare): in bozza, l'admin anche dopo
 *   - le sfide da collegare vengono da GET /events/:id/linkable-challenges, cioè
 *     quelle che il BE accetterebbe; chi non è admin collega e scollega solo in bozza
 *
 * PORTE CHIUSE (8b, passo 2b): un evento chiuso ha l'elenco dei partecipanti
 *   (ParticipantsList), che vale anche per le sfide collegate. Lo cambia il referente.
 *
 * UX NOTE:
 *   - Caricamento iniziale: mostra spinner, poi form già compilato
 *   - Salvataggio: feedback inline (nessun navigate) — l'utente resta sulla pagina
 *   - Se status cambia a draft nella response (creatore su rejected):
 *     mostrare banner "Reinviato per approvazione" invece del solito "Salvato"
 *   - Sezione challenge separata dal form dati — ogni azione è immediata (no submit)
 */

import React, { useEffect, useState, useCallback } from "react";
import ComuneField from "@/components/ComuneField";
import { useParams, useNavigate, Link } from "react-router-dom";
import { api } from "@/api/client";
import { useAuth } from "@/context/AuthContext";
import { isAdmin } from "@/utils/roles";
import { updateEvent, linkChallengeToEvent, unlinkChallengeFromEvent, getLinkableChallenges } from "@/api/events.api";
import { adminGetOrganizations, getMyWork } from "@/api/organizations.api";
import OrganizationChoice from "@/components/organizations/OrganizationChoice";
import ParticipantsList from "@/components/organizations/ParticipantsList";
import { routes } from "@/routes";
import { apiErrorMessage } from "@/utils/apiError";

const MAX_COORGANIZERS = 5;
const EMPTY_COORG = { name: "", website: "", logo_url: "" };

// Co-organizzatori come li vuole il BE: nome obbligatorio, sito e logo o null
function cleanCoorganizers(list) {
  return (list || [])
    .map((c) => ({
      name:     (c.name || "").trim(),
      website:  (c.website || "").trim() || null,
      logo_url: (c.logo_url || "").trim() || null,
    }))
    .filter((c) => c.name.length > 0);
}

// Badge colore per stato evento
function StatusBadge({ status }) {
  const map = {
    draft:     { label: "Bozza",      color: "rgba(234,179,8,0.2)",   border: "rgba(234,179,8,0.5)",   text: "rgb(234,179,8)" },
    published: { label: "Pubblicato", color: "rgba(34,197,94,0.15)",  border: "rgba(34,197,94,0.4)",   text: "rgb(74,222,128)" },
    rejected:  { label: "Rifiutato",  color: "rgba(239,68,68,0.15)",  border: "rgba(239,68,68,0.4)",   text: "rgb(248,113,113)" },
    ended:     { label: "Concluso",   color: "rgba(148,163,184,0.15)", border: "rgba(148,163,184,0.3)", text: "rgb(148,163,184)" },
  };
  const s = map[status] || map.draft;
  return (
    <span style={{
      padding: "3px 10px", borderRadius: 20, fontSize: "0.8rem", fontWeight: 600,
      background: s.color, border: `1px solid ${s.border}`, color: s.text,
    }}>
      {s.label}
    </span>
  );
}

export default function EditEvent() {
  const { id }       = useParams();  // id numerico — non slug
  const navigate     = useNavigate();
  const { user }     = useAuth();
  const isAdminUser  = isAdmin(user?.role);

  // ── Stato evento originale ───────────────────────────────────────────
  const [event, setEvent]         = useState(null);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading]     = useState(true);

  // ── Form dati evento ─────────────────────────────────────────────────
  const [form, setForm]           = useState({});
  const [saving, setSaving]       = useState(false);
  const [saveResult, setSaveResult] = useState(null); // { ok, msg, resubmitted }

  // ── Sezione challenge ────────────────────────────────────────────────
  const [available, setAvailable]       = useState([]);   // challenge open disponibili
  const [loadingChallenges, setLoadingChallenges] = useState(false);
  const [selectedToAdd, setSelectedToAdd] = useState(""); // id challenge da aggiungere
  const [challengeBusy, setChallengeBusy] = useState({}); // { [challengeId]: bool }
  const [challengeError, setChallengeError] = useState("");

  // ── Operatore (8b, passo 4b): l'organizzazione in cui lavora a questo evento ──
  // Cambia da dove torna, cosa può scegliere e l'elenco dei partecipanti.
  const [operatorOrgId, setOperatorOrgId] = useState(null);
  useEffect(() => {
    let alive = true;
    getMyWork()
      .then((items) => {
        const org = items.find((o) => o.events.some((e) => String(e.id) === String(id)));
        if (alive) setOperatorOrgId(org?.id ?? null);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [id]);
  const asOperator = operatorOrgId != null;
  const backRoute = asOperator
    ? routes.organizations.work(operatorOrgId)
    : isAdminUser ? routes.admin.events : routes.events.mine;

  // ── Co-organizzatori (8a, passo 3) ───────────────────────────────────
  const [coorgs, setCoorgs] = useState([]);

  // ── Carica evento ────────────────────────────────────────────────────
  // silent: rilettura dopo un salvataggio, senza la schermata di caricamento
  const loadEvent = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setLoadError("");
    try {
      const { data } = await api.get(`/v1/events/${id}`);
      setEvent(data);
      // Inizializza form con valori correnti
      setForm({
        name:             data.name             || "",
        description:      data.description      || "",
        start_date:       data.start_date        ? data.start_date.slice(0, 10) : "",
        end_date:         data.end_date          ? data.end_date.slice(0, 10)   : "",
        location_address: data.location_address  || "",
        location_istat:   data.location_istat    ?? null,
        logo_url:         data.logo_url          || "",
        organization_id:  data.organization_id   ?? null,
      });
      setCoorgs((data.coorganizers || []).map((c) => ({
        name: c.name || "", website: c.website || "", logo_url: c.logo_url || "",
      })));
    } catch (err) {
      setLoadError(
        err?.response?.status === 404
          ? "Evento non trovato."
          : err?.response?.status === 403
          ? "Non hai i permessi per modificare questo evento."
          : "Impossibile caricare l'evento."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { loadEvent(); }, [loadEvent]);

  // ── Carica le sfide collegabili ──────────────────────────────────────
  // Dipendono dall'ente dell'evento e da quelle già collegate: si rileggono
  // a ogni cambio dell'evento.
  const loadLinkable = useCallback(async () => {
    setLoadingChallenges(true);
    try {
      setAvailable(await getLinkableChallenges(Number(id)));
    } catch {
      // non bloccante — la sezione mostra semplicemente la select vuota
      setAvailable([]);
    } finally {
      setLoadingChallenges(false);
    }
  }, [id]);

  useEffect(() => { if (event) loadLinkable(); }, [event, loadLinkable]);

  // ── Guard: evento ended non modificabile ─────────────────────────────
  const canEdit = event && event.status !== "ended";
  const inDraft = event && (event.status === "draft" || event.status === "rejected");
  // Collegare e scollegare: chi non è admin solo in bozza (regola del BE)
  const canLink = event && (isAdminUser || event.status === "draft");
  // Ente: chi non è admin lo cambia solo in bozza; l'admin anche dopo
  const canChangeOrg = event && canEdit && !asOperator && (isAdminUser || inDraft);
  // Toglierlo («a nome mio») solo chi ha creato l'evento, o l'admin
  const isCreator = event && user && String(event.created_by) === String(user.id);
  const canCoorg = event && canEdit && (isAdminUser || inDraft);
  const coorgsChanged = event && JSON.stringify(cleanCoorganizers(coorgs)) !==
    JSON.stringify(cleanCoorganizers(event.coorganizers));

  // ── Salva modifiche dati evento ──────────────────────────────────────
  async function handleSave() {
    setSaving(true);
    setSaveResult(null);
    try {
      // Invia solo i campi non vuoti — PATCH accetta aggiornamenti parziali
      const payload = {};
      if (form.name?.trim())             payload.name             = form.name.trim();
      if (form.description?.trim())      payload.description      = form.description.trim();
      if (form.start_date)               payload.start_date       = form.start_date;
      if (form.end_date)                 payload.end_date         = form.end_date;
      if (form.location_address?.trim()) payload.location_address = form.location_address.trim();
      if (form.logo_url?.trim())         payload.logo_url         = form.logo_url.trim();
      // Comune solo se cambiato: null lo toglie (8b, passo 7a)
      if (event.closed && (form.location_istat ?? null) !== (event.location_istat ?? null)) {
        payload.location_istat = form.location_istat ?? null;
      }
      // Ente e co-organizzatori solo se cambiati: il BE ha regole sue per ciascuno,
      // e mandarli invariati darebbe un rifiuto a chi non può cambiarli
      // (confronto come testo: l'id può arrivare dal BE come stringa)
      if (canChangeOrg && String(form.organization_id ?? "") !== String(event.organization_id ?? "")) {
        payload.organization_id = form.organization_id == null ? null : Number(form.organization_id);
      }
      if (canCoorg && coorgsChanged) payload.coorganizers = cleanCoorganizers(coorgs);

      if (Object.keys(payload).length === 0) {
        setSaveResult({ ok: false, msg: "Nessuna modifica da salvare." });
        return;
      }

      const updated = await updateEvent(id, payload);

      // La PATCH restituisce l'evento senza ente esteso, co-organizzatori e sfide:
      // si rilegge il dettaglio completo (e con lui le sfide collegabili)
      await loadEvent({ silent: true });

      // Caso speciale: creatore modifica rejected → BE resetta a draft
      const wasRejected   = event.status === "rejected";
      const nowDraft      = updated.status === "draft";
      const resubmitted   = !isAdminUser && wasRejected && nowDraft;

      setSaveResult({
        ok: true,
        resubmitted,
        msg: resubmitted
          ? "Evento aggiornato e reinviato per approvazione."
          : "Modifiche salvate.",
      });
    } catch (err) {
      // B19: stessa validazione zod della creazione → stessa lettura per campo.
      setSaveResult({ ok: false, msg: apiErrorMessage(err, "Errore durante il salvataggio.") });
    } finally {
      setSaving(false);
    }
  }

  // ── Collega challenge ────────────────────────────────────────────────
  async function handleLink() {
    if (!selectedToAdd) return;
    setChallengeError("");
    setChallengeBusy((b) => ({ ...b, [selectedToAdd]: true }));
    try {
      await linkChallengeToEvent(Number(id), Number(selectedToAdd));
      // Ricarica evento per aggiornare la lista challenge collegate (e le collegabili)
      await loadEvent({ silent: true });
      setSelectedToAdd("");
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409) {
        setChallengeError("Questa sfida è già collegata all'evento.");
      } else {
        setChallengeError(err?.response?.data?.error || "Errore durante il collegamento.");
      }
    } finally {
      setChallengeBusy((b) => ({ ...b, [selectedToAdd]: false }));
    }
  }

  // ── Scollega challenge ───────────────────────────────────────────────
  async function handleUnlink(challengeId) {
    setChallengeError("");
    setChallengeBusy((b) => ({ ...b, [challengeId]: true }));
    try {
      await unlinkChallengeFromEvent(Number(id), challengeId);
      await loadEvent({ silent: true });
    } catch (err) {
      setChallengeError(err?.response?.data?.error || "Errore durante la rimozione.");
    } finally {
      setChallengeBusy((b) => ({ ...b, [challengeId]: false }));
    }
  }

  // ── Challenge già collegate (da event.challenges) ────────────────────
  const linked = Array.isArray(event?.challenges) ? event.challenges : [];

  // Challenge non ancora collegate (per la select di aggiunta)
  const linkedIds  = new Set(linked.map((ch) => String(ch.id)));
  const addable    = available.filter((ch) => !linkedIds.has(String(ch.id)));

  // ── Render loading / errore ──────────────────────────────────────────
  if (loading) {
    return (
      <section className="page-section page-bg page-text">
        <div className="container">
          <div className="callout neutral">Caricamento evento…</div>
        </div>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="page-section page-bg page-text">
        <div className="container">
          <div className="callout error">{loadError}</div>
          <Link
            to={backRoute}
            className="btn btn-outline"
            style={{ marginTop: 16, display: "inline-block" }}
          >
            ← Torna agli eventi
          </Link>
        </div>
      </section>
    );
  }

  // ── Render principale ────────────────────────────────────────────────
  return (
    <section className="page-section page-bg page-text">
      <div className="container">

        {/* Header */}
        <div style={{ marginBottom: 20 }}>
          <Link
            to={backRoute}
            className="muted small"
            style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4, marginBottom: 10 }}
          >
            ← Torna agli eventi
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <h2 className="page-title" style={{ margin: 0 }}>
              Modifica evento
            </h2>
            {event && <StatusBadge status={event.status} />}
          </div>
          {event?.name && (
            <div className="muted small" style={{ marginTop: 4 }}>
              {event.name} · ID: {event.id}
            </div>
          )}
        </div>

        {/* Banner evento ended — non modificabile */}
        {event?.status === "ended" && (
          <div className="callout neutral" style={{ marginBottom: 20 }}>
            Questo evento è concluso e non può essere modificato.
          </div>
        )}

        {/* Banner rejection reason — visibile a tutti */}
        {event?.status === "rejected" && event?.rejection_reason && (
          <div className="card-info error" style={{ marginBottom: 20 }}>
            <strong>Motivo del rifiuto:</strong> {event.rejection_reason}
            {!isAdminUser && (
              <div style={{ marginTop: 6, fontSize: "0.9rem", opacity: 0.8 }}>
                Modifica l'evento e salva per reinviarlo automaticamente all'approvazione.
              </div>
            )}
          </div>
        )}

        {canEdit && (
          <>
            {/* ── Form dati evento ────────────────────────────────── */}
            <div className="card" style={{ padding: "20px 24px", marginBottom: 20 }}>
              <h3 className="dynamic-subtitle" style={{ marginBottom: 16 }}>
                Dati evento
              </h3>

              <div className="form-grid">

                {/* Ente proprietario (8a, passo 3) */}
                {canChangeOrg ? (
                  <OrganizationChoice
                    key={isAdminUser ? "admin" : "member"}
                    value={form.organization_id ?? null}
                    onChange={(orgId) => setForm((f) => ({ ...f, organization_id: orgId }))}
                    context="event"
                    allowMine={isAdminUser || isCreator || event.organization_id == null}
                    extraOrg={event.organization || null}
                    loader={isAdminUser ? adminGetOrganizations : undefined}
                  />
                ) : event.organization ? (
                  <div className="muted small">
                    A nome dell'organizzazione <strong>{event.organization.name}</strong>.
                    {!asOperator && " L'organizzazione si cambia solo finché l'evento è in bozza."}
                  </div>
                ) : null}

                <label>
                  Nome evento *
                  <input
                    className="control"
                    value={form.name || ""}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    maxLength={200}
                  />
                </label>

                <label>
                  Descrizione
                  <textarea
                    className="control"
                    rows={4}
                    value={form.description || ""}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  />
                </label>

                <div className="form-row">
                  <label>
                    Data inizio *
                    <input
                      type="date"
                      className="control"
                      value={form.start_date || ""}
                      onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
                    />
                  </label>
                  <label>
                    Data fine *
                    <input
                      type="date"
                      className="control"
                      value={form.end_date || ""}
                      onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))}
                    />
                  </label>
                </div>

                <label>
                  Indirizzo
                  <input
                    className="control"
                    value={form.location_address || ""}
                    onChange={(e) => setForm((f) => ({ ...f, location_address: e.target.value }))}
                  />
                </label>

                {event.closed && (
                  <ComuneField
                    id="event_comune"
                    label="Comune"
                    value={form.location_istat ?? null}
                    onChange={(istat) => setForm((f) => ({ ...f, location_istat: istat }))}
                    hint="Serve al report pubblico: se l'organizzazione lo pubblicherà, il luogo sarà solo il comune, mai l'indirizzo."
                  />
                )}

                <label>
                  URL logo
                  <input
                    className="control"
                    type="url"
                    placeholder="https://res.cloudinary.com/…"
                    value={form.logo_url || ""}
                    onChange={(e) => setForm((f) => ({ ...f, logo_url: e.target.value }))}
                  />
                </label>

              </div>

              {/* ── Co-organizzatori (8a, passo 3) ───────────────────── */}
              <div style={{ marginTop: 20 }}>
                <h4 style={{ margin: "0 0 4px" }}>Co-organizzatori</h4>
                <p className="muted small" style={{ marginTop: 0 }}>
                  Associazioni, scuole o imprese che organizzano l'evento insieme a voi.
                  Compaiono nella pagina dell'evento; non hanno accesso alla piattaforma.
                  Al massimo {MAX_COORGANIZERS}.
                  {!canCoorg && " Si cambiano solo finché l'evento è in bozza."}
                </p>
                {coorgs.length === 0 && (
                  <div className="muted small" style={{ marginBottom: 8 }}>Nessun co-organizzatore.</div>
                )}
                {/* Fuori dalla bozza: elenco in sola lettura, non campi spenti
                    che sembrano modificabili (prova del manuale, 3/12/2026) */}
                {!canCoorg && coorgs.length > 0 && (
                  <ul style={{ margin: "0 0 8px", paddingLeft: 18 }}>
                    {coorgs.map((c, i) => (
                      <li key={i} style={{ marginBottom: 4 }}>
                        <strong>{c.name}</strong>
                        {c.website && (
                          <>
                            {" · "}
                            <a className="link-accent" href={c.website} target="_blank" rel="noopener noreferrer">
                              {c.website}
                            </a>
                          </>
                        )}
                        {c.logo_url && <span className="muted small"> · con logo</span>}
                      </li>
                    ))}
                  </ul>
                )}
                {canCoorg && coorgs.map((c, i) => (
                  <div key={i} className="form-row" style={{ alignItems: "flex-end", marginBottom: 8 }}>
                    <label style={{ flex: 2 }}>
                      Nome *
                      <input
                        className={`control ${c.name.trim().length >= 2 ? "input-valid" : c.name ? "input-invalid" : ""}`}
                        maxLength={180}
                        value={c.name}
                        onChange={(e) => setCoorgs((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                      />
                    </label>
                    <label style={{ flex: 2 }}>
                      Sito
                      <input
                        className="control"
                        type="url"
                        placeholder="https://"
                        maxLength={255}
                        value={c.website}
                        onChange={(e) => setCoorgs((l) => l.map((x, j) => (j === i ? { ...x, website: e.target.value } : x)))}
                      />
                    </label>
                    <label style={{ flex: 2 }}>
                      Indirizzo del logo
                      <input
                        className="control"
                        type="url"
                        placeholder="https://"
                        maxLength={255}
                        value={c.logo_url}
                        onChange={(e) => setCoorgs((l) => l.map((x, j) => (j === i ? { ...x, logo_url: e.target.value } : x)))}
                      />
                    </label>
                    {canCoorg && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => setCoorgs((l) => l.filter((_, j) => j !== i))}
                        aria-label={`Togli il co-organizzatore ${c.name || i + 1}`}
                        style={{ flexShrink: 0 }}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
                {canCoorg && coorgs.length < MAX_COORGANIZERS && (
                  <button
                    type="button"
                    className="btn btn-outline btn-small"
                    onClick={() => setCoorgs((l) => [...l, { ...EMPTY_COORG }])}
                  >
                    + Aggiungi co-organizzatore
                  </button>
                )}
                {coorgsChanged && (
                  <div className="hint warn" style={{ marginTop: 6 }}>
                    Modifiche ai co-organizzatori non ancora salvate.
                  </div>
                )}
              </div>

              {/* Feedback salvataggio */}
              {saveResult && (
                <div
                  className={`card-info ${saveResult.ok ? (saveResult.resubmitted ? "success" : "neutral") : "error"}`}
                  style={{ marginTop: 12 }}
                  role="alert"
                >
                  {saveResult.msg}
                </div>
              )}

              <div style={{ marginTop: 16 }}>
                <button
                  className="btn btn-primary"
                  onClick={handleSave}
                  disabled={saving}
                  aria-busy={saving}
                >
                  {saving ? "Salvataggio…" : "Salva modifiche"}
                </button>
              </div>
            </div>

            {/* ── Sezione challenge collegate ──────────────────────── */}
            <div className="card" style={{ padding: "20px 24px" }}>
              <h3 className="dynamic-subtitle" style={{ marginBottom: 4 }}>
                Sfide collegate
              </h3>
              <p className="muted small" style={{ marginBottom: 16 }}>
                Le sfide collegate sono visibili ai partecipanti nella pagina evento.
                {canLink
                  ? asOperator
                    ? " Qui trovi solo le sfide a porte chiuse in cui lavori già: le altre le collega un referente. Se togli una sfida che stava solo in questo evento, per rimetterla serve un referente."
                    : event.organization_id != null && !isAdminUser
                    ? " Qui trovi le sfide aperte dell'organizzazione: le altre le collega l'admin."
                    : !isAdminUser
                    ? " Qui trovi le sfide aperte che hai proposto tu: le altre le collega l'admin."
                    : ""
                  : " Si aggiungono e si tolgono finché l'evento è in bozza."}
              </p>

              {/* Errore challenge */}
              {challengeError && (
                <div className="card-info error" style={{ marginBottom: 12 }} role="alert">
                  {challengeError}
                </div>
              )}

              {/* Lista challenge già collegate */}
              {linked.length === 0 ? (
                <div className="dynamic-empty" style={{ padding: "16px 0" }}>
                  <div className="dynamic-empty__icon">🔗</div>
                  <div className="dynamic-empty__text">Nessuna sfida collegata.</div>
                </div>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, marginBottom: 16 }}>
                  {linked.map((ch) => (
                    <li
                      key={ch.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "10px 0",
                        borderBottom: "1px solid rgba(255,255,255,0.07)",
                        gap: 12,
                      }}
                    >
                      <div>
                        <span style={{ fontWeight: 600, color: "#fff" }}>{ch.title}</span>
                        {ch.status && (
                          <span className="muted small" style={{ marginLeft: 8 }}>
                            ({ch.status})
                          </span>
                        )}
                        {ch.deadline && (
                          <span className="muted small" style={{ marginLeft: 8 }}>
                            · scad. {new Date(ch.deadline).toLocaleDateString("it-IT")}
                          </span>
                        )}
                      </div>
                      {canLink && <button
                        className="btn btn-ghost btn-small"
                        onClick={() => handleUnlink(ch.id)}
                        disabled={!!challengeBusy[ch.id]}
                        aria-label={`Rimuovi sfida ${ch.title}`}
                        style={{ flexShrink: 0, color: "rgb(248,113,113)" }}
                      >
                        {challengeBusy[ch.id] ? "…" : "Rimuovi"}
                      </button>}
                    </li>
                  ))}
                </ul>
              )}

              {/* Aggiungi challenge */}
              {canLink && <>
              <div style={{ display: "flex", gap: 10, alignItems: "flex-start", flexWrap: "wrap" }}>
                <select
                  className="control"
                  style={{ flex: 1, minWidth: 200 }}
                  value={selectedToAdd}
                  onChange={(e) => { setSelectedToAdd(e.target.value); setChallengeError(""); }}
                  aria-label="Seleziona sfida da aggiungere"
                  disabled={loadingChallenges}
                >
                  <option value="">
                    {loadingChallenges ? "Caricamento…" : "Seleziona una sfida da aggiungere…"}
                  </option>
                  {addable.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.title}{ch.location ? ` — ${ch.location}` : ""}
                    </option>
                  ))}
                </select>
                <button
                  className="btn btn-outline"
                  onClick={handleLink}
                  disabled={!selectedToAdd || !!challengeBusy[selectedToAdd]}
                  style={{ flexShrink: 0 }}
                >
                  {challengeBusy[selectedToAdd] ? "…" : "+ Collega"}
                </button>
              </div>

              {addable.length === 0 && !loadingChallenges && (
                <div className="muted small" style={{ marginTop: 8 }}>
                  Nessuna sfida da collegare: quelle che puoi collegare sono già collegate,
                  oppure non ce ne sono di aperte.
                </div>
              )}
              </>}
            </div>

            {/* ── Elenco dei partecipanti (porte chiuse, 8b passo 2b) ─── */}
            {event.closed && event.organization_id != null && (
              <div style={{ marginTop: 20 }}><ParticipantsList kind="event" id={event.id} inviteOrgId={isAdminUser || asOperator ? null : event.organization_id} inviteNewTab asOperator={asOperator} /></div>
            )}
          </>
        )}

      </div>
    </section>
  );
}
