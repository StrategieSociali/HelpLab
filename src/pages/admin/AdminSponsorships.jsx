// src/pages/admin/AdminSponsorships.jsx
/**
 * Pannello admin per la gestione delle sponsorizzazioni.
 *
 * Due tab:
 *   1. "Candidature sponsorizzazione" — GET /admin/sponsorship-requests
 *      Approva, rifiuta, conferma pagamento
 *
 *   2. "Richieste ruolo sponsor" — GET /admin/role-requests?requested_role=sponsor
 *      Approva o rifiuta richieste di upgrade ruolo user → sponsor
 *
 * ROUTE:  /dashboard/admin/sponsorships  (routes.admin.sponsorships)
 * RUOLO:  admin
 *
 * DIPENDENZE API:
 *   GET   /v1/admin/sponsorship-requests
 *   PATCH /v1/admin/sponsorship-requests/:id/approve
 *   PATCH /v1/admin/sponsorship-requests/:id/reject
 *   PATCH /v1/admin/sponsorships/:id/confirm-payment
 *   POST  /v1/admin/sponsorship-requests/:id/remind            (8a, passo 7)
 *   PATCH /v1/admin/event-sponsorships/:id/confirm-payment     (8a, passo 7)
 *   GET   /v1/admin/role-requests?requested_role=sponsor
 *   PATCH /v1/admin/role-requests/:id/approve
 *   PATCH /v1/admin/role-requests/:id/reject
 *
 * MODALI: TextModal e PaymentModal su components/UI/Modal (standard grafico, 5/10/2026).
 *
 * 8a, passo 7 (sponsor di evento): una richiesta su un evento di un ente è prima
 * «in attesa dell'ente, dal …», poi «in attesa dell'admin»; l'admin approva solo
 * dopo il sì dell'ente e non risponde mai al suo posto, ma può mandare un
 * promemoria (registrato). Sotto ogni richiesta tutti i passaggi (richiesta,
 * promemoria, risposta dell'ente con chi, quando e messaggio, esame dell'admin):
 * in caso di contestazione l'admin fa da arbitro.
 * Dal 18/12/2026 (voce 2 del censimento) lo stesso vale per le sfide di un ente: il
 * BE manda `organization` e `waiting_for` anche per quelle, qui non cambia nulla.
 * FIX 27/11/2026: titolo e sponsor leggevano `challenge_title`, `event_title` e
 * `sponsor_name`, che il BE non manda: ogni riga diceva «Piattaforma» senza sponsor.
 */

import React, { useEffect, useState, useCallback } from "react";
import Modal from "@/components/UI/Modal";
import {
  adminGetSponsorshipRequests,
  adminApproveSponsorshipRequest,
  adminRejectSponsorshipRequest,
  adminConfirmPayment,
  adminConfirmEventPayment,
  adminRemindSponsorshipRequest,
} from "@/api/sponsorship.api";
import {
  adminGetRoleRequests,
  adminApproveRoleRequest,
  adminRejectRoleRequest,
} from "@/api/roleRequests.api";

// ---------------------------------------------------------------------------
// Costanti
// ---------------------------------------------------------------------------

const PAGE_SIZE = 20;

const SPONSORSHIP_STATUSES = [
  { value: "",                label: "Tutti gli stati" },
  { value: "pending_review",  label: "In revisione" },
  { value: "approved",        label: "Approvate" },
  { value: "rejected",        label: "Rifiutate" },
];

const ROLE_REQUEST_STATUSES = [
  { value: "",         label: "Tutti gli stati" },
  { value: "pending",  label: "In attesa" },
  { value: "approved", label: "Approvate" },
  { value: "rejected", label: "Rifiutate" },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function fmtDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("it-IT", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

function fmtDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("it-IT", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

/** Etichetta dello stato di una richiesta, con chi deve decidere (8a, passo 7). */
function requestStatusChip(item) {
  if (item.status === "pending_review" && item.waiting_for === "organization") {
    return { cls: "chip-neutral", text: `In attesa dell'organizzazione dal ${fmtDate(item.waiting_since)}` };
  }
  if (item.status === "pending_review") {
    return { cls: "chip-neutral", text: `In attesa dell'admin dal ${fmtDate(item.waiting_since || item.created_at)}` };
  }
  if (item.status === "rejected" && item.organization_answer?.answer === "declined") {
    return { cls: "chip-error", text: "Declinata dall'organizzazione" };
  }
  const labels = { approved: "Approvata", rejected: "Rifiutata", withdrawn: "Ritirata" };
  return {
    cls: item.status === "approved" ? "chip-success" : item.status === "rejected" ? "chip-error" : "chip-neutral",
    text: labels[item.status] || item.status,
  };
}

/** Tutti i passaggi di una richiesta, in ordine di tempo (8a, passo 7). */
function requestSteps(item) {
  const steps = [{ at: item.created_at, text: `Richiesta di ${item.sponsor?.name || "uno sponsor"}` }];
  for (const r of item.reminders || []) {
    steps.push({
      at: r.at,
      text: `Promemoria all'organizzazione da ${r.by?.name || "admin"} (${r.recipients} ${r.recipients === 1 ? "referente" : "referenti"})`,
    });
  }
  const a = item.organization_answer;
  if (a) {
    steps.push({
      at: a.at,
      text: `${a.answer === "accepted" ? "L'organizzazione ha accettato" : "L'organizzazione ha declinato"}: ${a.by?.name || `utente ${a.by?.id ?? "?"}`}`,
      message: a.message,
    });
  }
  if (item.reviewed_at) {
    const esito = item.status === "approved" ? "Approvata" : "Rifiutata";
    steps.push({ at: item.reviewed_at, text: `${esito} dall'admin${item.reviewer?.name ? ` (${item.reviewer.name})` : ""}` });
  }
  return steps.sort((x, y) => String(x.at).localeCompare(String(y.at)));
}

// ---------------------------------------------------------------------------
// Sottocomponente: modale generica per input testo (motivo rifiuto, note, ecc.)
// ---------------------------------------------------------------------------

function TextModal({ title, label, placeholder, required = false, onConfirm, onCancel }) {
  const [value, setValue] = useState("");

  return (
    <Modal title={title} onClose={onCancel}>
      <div className="form-group">
        <label htmlFor="modal-input">{label}</label>
        <textarea
          id="modal-input"
          rows={4}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          style={{ width: "100%" }}
        />
      </div>

      <div className="dynamic-actions" style={{ marginTop: 4 }}>
        <button
          className="btn btn-primary"
          style={{ flex: 1 }}
          disabled={required && !value.trim()}
          onClick={() => onConfirm(value.trim())}
        >
          Conferma
        </button>
        <button className="btn btn-ghost" onClick={onCancel}>
          Annulla
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Sottocomponente: modale di approvazione (8a, passo 7, decisione D)
// La scadenza del pagamento la calcola il BE (sfida: scadenza - 7 giorni; evento:
// inizio - 7 giorni, o approvazione + 7 se quel giorno è passato); l'admin la può
// cambiare qui. Vuota = quella calcolata.
// ---------------------------------------------------------------------------

function ApproveModal({ onConfirm, onCancel }) {
  const [notes, setNotes]       = useState("");
  const [deadline, setDeadline] = useState("");

  return (
    <Modal title="Approva candidatura" onClose={onCancel}>
      <div className="form-group">
        <label htmlFor="approve-deadline">
          Scadenza del pagamento <span className="muted small">(opzionale)</span>
        </label>
        <input
          id="approve-deadline"
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
        />
        <p className="small muted" style={{ marginTop: 4 }}>
          Vuota, la calcola HelpLab: 7 giorni prima dell'inizio dell'evento (o della
          scadenza della sfida); se quel giorno è già passato, 7 giorni da oggi.
        </p>
      </div>

      <div className="form-group">
        <label htmlFor="approve-notes">
          Note interne <span className="muted small">(opzionale — non visibili allo sponsor)</span>
        </label>
        <textarea
          id="approve-notes"
          rows={4}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="es. confermato budget, accordo verbale del…"
          style={{ width: "100%" }}
        />
      </div>

      <div className="dynamic-actions" style={{ marginTop: 4 }}>
        <button
          className="btn btn-primary"
          style={{ flex: 1 }}
          onClick={() => onConfirm({ adminNotes: notes.trim(), paymentDeadline: deadline })}
        >
          Approva
        </button>
        <button className="btn btn-ghost" onClick={onCancel}>
          Annulla
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Sottocomponente: modale conferma pagamento
// ---------------------------------------------------------------------------

function PaymentModal({ onConfirm, onCancel }) {
  const [amount, setAmount] = useState("");
  const [notes, setNotes]   = useState("");

  return (
    <Modal title="Conferma pagamento ricevuto" onClose={onCancel}>
      <div className="form-group">
        <label htmlFor="payment-amount">
          Importo ricevuto (€) <span className="muted small">(obbligatorio)</span>
        </label>
        <input
          id="payment-amount"
          type="number"
          min="1"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="es. 500"
        />
      </div>

      <div className="form-group">
        <label htmlFor="payment-notes">
          Note interne <span className="muted small">(non visibili allo sponsor)</span>
        </label>
        <textarea
          id="payment-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Riferimento bonifico, data valuta, ecc."
        />
      </div>

      <div className="dynamic-actions" style={{ marginTop: 4 }}>
        <button
          className="btn btn-primary"
          style={{ flex: 1 }}
          disabled={!amount || parseFloat(amount) <= 0}
          onClick={() =>
            onConfirm({
              amount_eur:    parseFloat(amount),
              private_notes: notes.trim() || undefined,
            })
          }
        >
          Conferma pagamento
        </button>
        <button className="btn btn-ghost" onClick={onCancel}>
          Annulla
        </button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Tab 1 — Candidature sponsorizzazione
// ---------------------------------------------------------------------------

function SponsorshipRequestsTab() {
  const [items, setItems]         = useState([]);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [nextCursor, setNextCursor]     = useState(null);

  // Modale attiva: { type: "approve"|"reject"|"payment", id, sponsorshipId? }
  const [modal, setModal] = useState(null);
  const [actionError, setActionError] = useState(null);

  const load = useCallback(async ({ append = false } = {}) => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminGetSponsorshipRequests({
        status: statusFilter || undefined,
        limit:  PAGE_SIZE,
        cursor: append ? nextCursor : undefined,
      });
      const list = data?.items ?? [];
      setItems((prev) => append ? [...prev, ...list] : list);
      setNextCursor(data?.nextCursor ?? null);
    } catch (err) {
      setError(err?.response?.data?.error || "Errore nel caricamento delle candidature.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, nextCursor]);

  useEffect(() => {
    load({ append: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  // ── Azioni ────────────────────────────────────────────────────────────────

  const handleApprove = async ({ adminNotes, paymentDeadline }) => {
    setModal(null);
    setActionError(null);
    try {
      await adminApproveSponsorshipRequest(modal.id, {
        admin_notes: adminNotes || undefined,
        payment_deadline: paymentDeadline || undefined,
      });
      // Si ricarica: all'approvazione nasce la sponsorizzazione, con il suo id e la
      // scadenza, che servono al pulsante «Conferma pagamento»
      load({ append: false });
    } catch (err) {
      setActionError(err?.response?.data?.error || "Errore nell'approvazione.");
    }
  };

  const handleReject = async (reason) => {
    setModal(null);
    setActionError(null);
    try {
      await adminRejectSponsorshipRequest(modal.id, {
        reason: reason || undefined,
      });
      setItems((prev) =>
        prev.map((i) =>
          i.id === modal.id ? { ...i, status: "rejected" } : i
        )
      );
    } catch (err) {
      setActionError(err?.response?.data?.error || "Errore nel rifiuto.");
    }
  };

  const handleConfirmPayment = async ({ amount_eur, private_notes }) => {
    setModal(null);
    setActionError(null);
    try {
      // confirm-payment usa l'ID della sponsorship, non della request; sfide ed
      // eventi hanno due rotte e due campi distinti (8a, passo 7)
      if (modal.kind === "event") {
        await adminConfirmEventPayment(modal.sponsorshipId, { amount_eur, private_notes });
      } else {
        await adminConfirmPayment(modal.sponsorshipId, { amount_eur, private_notes });
      }
      setItems((prev) =>
        prev.map((i) =>
          i.id === modal.id
            ? {
                ...i,
                payment: {
                  ...i.payment,
                  payment_status: "confirmed",
                  amount_eur,
                  confirmed_at: new Date().toISOString(),
                },
              }
            : i
        )
      );
    } catch (err) {
      setActionError(err?.response?.data?.error || "Errore nella conferma pagamento.");
    }
  };

  // Promemoria all'ente: niente modale, ma una riga che dice com'è andata
  const [reminded, setReminded] = useState(null);
  const handleRemind = async (id) => {
    setActionError(null);
    setReminded(null);
    try {
      const r = await adminRemindSponsorshipRequest(id);
      setReminded(
        r?.recipients > 0
          ? `Promemoria mandato a ${r.recipients} ${r.recipients === 1 ? "referente" : "referenti"} dell'organizzazione.`
          : "Promemoria registrato, ma l'organizzazione non ha referenti attivi con un'email: nessuno l'ha ricevuto."
      );
      load({ append: false });
    } catch (err) {
      setActionError(err?.response?.data?.error || "Errore nell'invio del promemoria.");
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div>
      {/* Filtro stato */}
      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
        <select
          className="control control-small control-pill"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          {SPONSORSHIP_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <button className="btn btn-ghost btn-small" onClick={() => load({ append: false })}>
          ↺ Aggiorna
        </button>
      </div>

      {actionError && (
        <div className="callout error" style={{ marginBottom: 12 }}>{actionError}</div>
      )}
      {reminded && (
        <div className="callout success" style={{ marginBottom: 12 }}>{reminded}</div>
      )}

      {loading && <div className="callout neutral">Caricamento…</div>}

      {!loading && items.length === 0 && (
        <div className="callout neutral">
          Nessuna candidatura trovata per il filtro selezionato.
        </div>
      )}

      {/* Lista candidature */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {items.map((item) => (
          <div
            key={item.id}
            className="card"
            style={{ padding: 16 }}
          >
            {/* Riga principale */}
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <div>
                <p className="small muted" style={{ margin: 0 }}>
                  #{item.id} · {fmtDateTime(item.created_at)}
                </p>
                <p className="small muted" style={{ margin: 0 }}>
                  {item.target_type === "challenge" ? "Sfida" : item.target_type === "event" ? "Evento" : "Piattaforma"}
                </p>
                <strong>
                  {item.challenge?.title || item.event?.name || `Piattaforma`}
                </strong>
                {item.sponsor?.name && (
                  <span className="small muted"> — {item.sponsor.name}</span>
                )}
                {item.organization && (
                  <p className="small muted" style={{ margin: "2px 0 0" }}>
                    Organizzazione: {item.organization.name}
                  </p>
                )}
              </div>
              <span
                className={`chip ${requestStatusChip(item).cls}`}
                // flex-start: nella riga flessibile l'etichetta veniva stirata all'altezza
                // del blocco di sinistra e diventava un ovale (passo 7, correzione 4)
                style={{ whiteSpace: "nowrap", alignSelf: "flex-start" }}
              >
                {requestStatusChip(item).text}
              </span>
            </div>

            {/* Dettagli */}
            <ul className="meta-list" style={{ marginTop: 8 }}>
              {item.budget_proposed_eur && (
                <li><span>Budget proposto</span><span>{item.budget_proposed_eur}€</span></li>
              )}
              {item.payment?.payment_status && (
                <li><span>Pagamento</span><span>{item.payment.payment_status}</span></li>
              )}
              {item.payment?.payment_deadline && (
                <li><span>Scadenza pagamento</span><span>{fmtDate(item.payment.payment_deadline)}</span></li>
              )}
            </ul>

            {/* Motivazione */}
            {item.motivation && (
              <details style={{ marginTop: 8 }}>
                <summary className="small muted" style={{ cursor: "pointer" }}>
                  Motivazione
                </summary>
                <p className="small" style={{ marginTop: 6, whiteSpace: "pre-wrap" }}>
                  {item.motivation}
                </p>
              </details>
            )}

            {/* Report requests */}
            {item.report_requests && (
              <details style={{ marginTop: 6 }}>
                <summary className="small muted" style={{ cursor: "pointer" }}>
                  Richieste report
                </summary>
                <p className="small" style={{ marginTop: 6 }}>{item.report_requests}</p>
              </details>
            )}

            {/* Passaggi (8a, passo 7): solo per eventi e sfide con un ente, dove sono più d'uno */}
            {item.organization && (
              <details style={{ marginTop: 6 }} open={item.status === "pending_review"}>
                <summary className="small muted" style={{ cursor: "pointer" }}>
                  Passaggi
                </summary>
                <ol className="small" style={{ marginTop: 6, paddingLeft: 18 }}>
                  {requestSteps(item).map((st, i) => (
                    <li key={i} style={{ marginBottom: 4 }}>
                      <span className="muted">{fmtDateTime(st.at)}</span> · {st.text}
                      {st.message && (
                        <div className="muted" style={{ whiteSpace: "pre-wrap", fontStyle: "italic" }}>
                          «{st.message}»
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </details>
            )}

            {/* Azioni */}
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              {/* In attesa dell'ente: l'admin non approva e non risponde per l'ente,
                  ma può ricordarglielo (8a, passo 7) */}
              {item.status === "pending_review" && item.waiting_for === "organization" && (
                <button
                  className="btn btn-outline btn-small"
                  onClick={() => handleRemind(item.id)}
                >
                  ✉️ Invia promemoria all'organizzazione
                </button>
              )}
              {item.status === "pending_review" && (
                <>
                  {item.waiting_for !== "organization" && (
                    <button
                      className="btn btn-primary btn-small"
                      onClick={() => setModal({ type: "approve", id: item.id })}
                    >
                      ✅ Approva
                    </button>
                  )}
                  <button
                    className="btn btn-outline btn-small"
                    style={{ color: "var(--color-error, #c0392b)" }}
                    onClick={() => setModal({ type: "reject", id: item.id })}
                  >
                    ❌ Rifiuta
                  </button>
                </>
              )}

              {/* Conferma pagamento: visibile se approvata e pagamento non ancora confermato */}
              {item.status === "approved" &&
                (item.sponsorship_id || item.event_sponsorship_id) &&
                item.payment?.payment_status === "pending" && (
                  <button
                    className="btn btn-outline btn-small"
                    onClick={() =>
                      setModal({
                        type: "payment",
                        id: item.id,
                        kind: item.event_sponsorship_id ? "event" : "challenge",
                        sponsorshipId: item.event_sponsorship_id || item.sponsorship_id,
                      })
                    }
                  >
                    💳 Conferma pagamento
                  </button>
                )}
            </div>
          </div>
        ))}
      </div>

      {/* Paginazione */}
      {nextCursor && !loading && (
        <div style={{ textAlign: "center", marginTop: 16 }}>
          <button
            className="btn btn-outline"
            onClick={() => load({ append: true })}
          >
            Carica altri
          </button>
        </div>
      )}

      {/* Modali */}
      {modal?.type === "approve" && (
        <ApproveModal
          onConfirm={handleApprove}
          onCancel={() => setModal(null)}
        />
      )}
      {modal?.type === "reject" && (
        <TextModal
          title="Rifiuta candidatura"
          label="Motivo del rifiuto (opzionale)"
          placeholder="es. budget insufficiente per la challenge selezionata"
          onConfirm={handleReject}
          onCancel={() => setModal(null)}
        />
      )}
      {modal?.type === "payment" && (
        <PaymentModal
          onConfirm={handleConfirmPayment}
          onCancel={() => setModal(null)}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab 2 — Richieste ruolo sponsor
// ---------------------------------------------------------------------------

function RoleRequestsTab() {
  const [items, setItems]       = useState([]);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [nextCursor, setNextCursor]     = useState(null);
  const [modal, setModal]       = useState(null); // { type: "reject", id }
  const [actionError, setActionError]   = useState(null);

  const load = useCallback(async ({ append = false } = {}) => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminGetRoleRequests({
        requested_role: "sponsor",
        status:         statusFilter || undefined,
        limit:          PAGE_SIZE,
        cursor:         append ? nextCursor : undefined,
      });
      const list = data?.items ?? [];
      setItems((prev) => append ? [...prev, ...list] : list);
      setNextCursor(data?.nextCursor ?? null);
    } catch (err) {
      setError(err?.response?.data?.error || "Errore nel caricamento delle richieste.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, nextCursor]);

  useEffect(() => {
    load({ append: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleReject = async (reason) => {
    setModal(null);
    setActionError(null);
    try {
      await adminRejectRoleRequest(modal.id, {
        rejection_reason: reason || undefined,
      });
      setItems((prev) =>
        prev.map((i) => i.id === modal.id ? { ...i, status: "rejected", rejection_reason: reason } : i)
      );
    } catch (err) {
      setActionError(err?.response?.data?.error || "Errore nel rifiuto.");
    }
  };

  return (
    <div>
      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
        <select
          className="control control-small control-pill"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          {ROLE_REQUEST_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <button className="btn btn-ghost btn-small" onClick={() => load({ append: false })}>
          ↺ Aggiorna
        </button>
      </div>

      {actionError && (
        <div className="callout error" style={{ marginBottom: 12 }}>{actionError}</div>
      )}

      {loading && <div className="callout neutral">Caricamento…</div>}

      {!loading && items.length === 0 && (
        <div className="callout neutral">
          Nessuna richiesta trovata per il filtro selezionato.
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {items.map((item) => (
          <div key={item.id} className="card" style={{ padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <div>
                <p className="small muted" style={{ margin: 0 }}>
                  #{item.id} · {fmtDateTime(item.created_at)}
                </p>
                <strong>{item.user?.email || `Utente #${item.user?.id}`}</strong>
                {item.company_name && (
                  <span className="small muted"> — {item.company_name}</span>
                )}
              </div>
              <span
                className={`chip ${item.status === "approved" ? "chip-success" : item.status === "rejected" ? "chip-error" : "chip-neutral"}`}
                style={{ whiteSpace: "nowrap", alignSelf: "flex-start" }}
              >
                {item.status}
              </span>
            </div>

            {/* Motivazione */}
            {item.motivation && (
              <details style={{ marginTop: 8 }}>
                <summary className="small muted" style={{ cursor: "pointer" }}>
                  Motivazione
                </summary>
                <p className="small" style={{ marginTop: 6, whiteSpace: "pre-wrap" }}>
                  {item.motivation}
                </p>
              </details>
            )}

            {/* Rejection reason se già rifiutata */}
            {item.rejection_reason && (
              <p className="small callout error" style={{ marginTop: 8 }}>
                Motivo rifiuto: {item.rejection_reason}
              </p>
            )}

            {/* Azioni */}
            {item.status === "pending" && (
              <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                <button
                  className="btn btn-primary btn-small"
                  onClick={async () => {
                    // L'approvazione non richiede input — conferma diretta senza modale
                    if (!window.confirm("Approvare questa richiesta? Il ruolo dell'utente verrà aggiornato a sponsor.")) return;
                    setActionError(null);
                    try {
                      await adminApproveRoleRequest(item.id);
                      setItems((prev) =>
                        prev.map((i) => i.id === item.id ? { ...i, status: "approved" } : i)
                      );
                    } catch (err) {
                      setActionError(err?.response?.data?.error || "Errore nell'approvazione.");
                    }
                  }}
                >
                  ✅ Approva
                </button>
                <button
                  className="btn btn-outline btn-small"
                  style={{ color: "var(--color-error, #c0392b)" }}
                  onClick={() => setModal({ type: "reject", id: item.id })}
                >
                  ❌ Rifiuta
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {nextCursor && !loading && (
        <div style={{ textAlign: "center", marginTop: 16 }}>
          <button className="btn btn-outline" onClick={() => load({ append: true })}>
            Carica altri
          </button>
        </div>
      )}

      {modal?.type === "reject" && (
        <TextModal
          title="Rifiuta richiesta ruolo"
          label="Motivo del rifiuto (visibile all'utente come controproposta)"
          placeholder="es. Completa prima il percorso formativo base sulla piattaforma"
          onConfirm={handleReject}
          onCancel={() => setModal(null)}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Componente principale con tab
// ---------------------------------------------------------------------------

export default function AdminSponsorships() {
  const [activeTab, setActiveTab] = useState("sponsorships");

  return (
    <section className="page-section page-bg page-text">
      <div className="container">

        <header className="page-header">
          <h1 className="page-title">Gestione sponsorizzazioni</h1>
          <p className="page-subtitle">
            Esamina le candidature di sponsorizzazione e le richieste di
            upgrade ruolo sponsor.
          </p>
        </header>

        {/* Tab switcher */}
        <div
          role="tablist"
          aria-label="Sezioni gestione sponsorizzazioni"
          style={{ display: "flex", gap: 4, marginBottom: 24, borderBottom: "2px solid var(--color-border, #e0e0e0)" }}
        >
          {[
            { key: "sponsorships", label: "Candidature" },
            { key: "role-requests", label: "Richieste ruolo sponsor" },
          ].map((tab) => (
            <button
              key={tab.key}
              role="tab"
              aria-selected={activeTab === tab.key}
              className={`btn btn-ghost ${activeTab === tab.key ? "active" : ""}`}
              style={{
                borderBottom: activeTab === tab.key
                  ? "2px solid var(--color-primary, #2563eb)"
                  : "2px solid transparent",
                borderRadius: 0,
                marginBottom: -2,
                fontWeight: activeTab === tab.key ? 600 : 400,
              }}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Contenuto tab */}
        {activeTab === "sponsorships"  && <SponsorshipRequestsTab />}
        {activeTab === "role-requests" && <RoleRequestsTab />}

      </div>
    </section>
  );
}
