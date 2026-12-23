// src/pages/sponsors/MySponsorships.jsx
/**
 * Dashboard personale dello sponsor: lista candidature e stati pagamento.
 *
 * Funzionalità:
 *   - Lista tutte le candidature dello sponsor autenticato
 *   - Mostra stato candidatura (pending_review, approved, rejected)
 *   - Mostra stato pagamento quando disponibile (pending, confirmed, cancelled)
 *   - Permette il ritiro di candidature in stato "pending_review"
 *   - 8a, passo 7: le candidature su un evento di un ente aspettano prima l'ente
 *     («In attesa dell'ente»); se l'ente declina, lo sponsor legge il suo
 *     messaggio o, senza messaggio, «L'ente organizzatore ha declinato la proposta»
 *   - FIX 27/11/2026: il titolo leggeva `challenge_title` / `event_title`, che il BE
 *     non manda (manda `challenge.title` ed `event.name`): ogni card diceva
 *     «Sponsorizzazione piattaforma"
 *   - «Segui l'impatto live» porta alla dashboard live della sfida o dell'evento
 *     (censimento dell'8a, voce 6, 18/12/2026: prima leggeva `challenge_slug`,
 *     che il BE non manda, e non compariva mai)
 *   - Link rapidi a: nuova candidatura, profilo sponsor, guida
 *
 * ROUTE:  /dashboard/sponsor/candidature  (routes.community.mySponsorships)
 * RUOLO:  sponsor
 *
 * DIPENDENZE API:
 *   GET    /v1/sponsorship-requests/mine
 *   DELETE /v1/sponsorship-requests/:id
 */

import React, { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { routes } from "@/routes";
import {
  getMySponshorshipRequests,
  deleteSponsorshipRequest,
} from "@/api/sponsorship.api";

// ---------------------------------------------------------------------------
// Helpers visualizzazione stato
// ---------------------------------------------------------------------------

/**
 * Mappa lo stato candidatura a label e classe CSS callout.
 * I valori vengono dal BE — non hardcodiamo assunzioni sul significato.
 */
function requestStatusUI(status) {
  const map = {
    pending_review: { label: "In revisione",  cls: "chip chip-neutral", icon: "⏳" },
    approved:       { label: "Approvata",      cls: "chip chip-success", icon: "✅" },
    rejected:       { label: "Non approvata",  cls: "chip chip-error",   icon: "❌" },
  };
  return map[status] ?? { label: status, cls: "chip chip-neutral", icon: "•" };
}

/**
 * Mappa lo stato pagamento a label e classe.
 * Esposto pubblicamente dal BE — usato per mostrare affidabilità sponsor.
 */
function paymentStatusUI(status) {
  const map = {
    pending:   { label: "In attesa di pagamento", cls: "chip chip-neutral", icon: "💳" },
    confirmed: { label: "Pagamento confermato",   cls: "chip chip-success", icon: "✔️" },
    cancelled: { label: "Pagamento annullato",    cls: "chip chip-error",   icon: "✖️" },
  };
  return map[status] ?? { label: status, cls: "chip chip-neutral", icon: "•" };
}

/** Formatta data ISO in formato leggibile italiano */
function fmtDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("it-IT", {
    day: "2-digit", month: "long", year: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Sottocomponente: card singola candidatura
// ---------------------------------------------------------------------------

function SponsorshipCard({ item, onWithdraw, withdrawing }) {
  // 8a, passo 7: chi deve decidere e il no dell'ente cambiano l'etichetta
  const reqStatus  =
    item.status === "pending_review" && item.waiting_for === "organization"
      ? { label: "In attesa dell'organizzazione", cls: "chip chip-neutral", icon: "⏳" }
      : item.status === "rejected" && item.organization_answer === "declined"
        ? { label: "Declinata dall'organizzazione", cls: "chip chip-error", icon: "❌" }
        : requestStatusUI(item.status);
  const title = item.challenge?.title || item.event?.name || "Sponsorizzazione piattaforma";
  // L'ente che organizza: dell'evento o, dal 18/12/2026, della sfida (voce 2 del censimento)
  const organizer = item.event?.organization?.name || item.challenge?.organization?.name || null;
  const hasPayment = !!item.payment;
  const payStatus  = hasPayment ? paymentStatusUI(item.payment.payment_status) : null;

  const canWithdraw = item.status === "pending_review";

  return (
    <article className="card glass" style={{ padding: 20 }}>

      {/* Header: titolo + stato */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <p className="small muted" style={{ marginBottom: 2 }}>
            {item.target_type === "challenge" && "Sfida"}
            {item.target_type === "event"     && "Evento"}
            {item.target_type === "platform"  && "Piattaforma"}
          </p>
          <h3 style={{ margin: 0 }}>{title}</h3>
          {organizer && (
            <p className="small muted" style={{ margin: "2px 0 0" }}>
              Organizza: {organizer}
            </p>
          )}
        </div>

        <span className={reqStatus.cls} aria-label={`Stato: ${reqStatus.label}`}>
          {reqStatus.icon} {reqStatus.label}
        </span>
      </div>

      {/* Meta: budget proposto + date */}
      <ul className="meta-list" style={{ marginTop: 12 }}>
        {item.budget_proposed_eur && (
          <li>
            <span>Budget proposto</span>
            <span>
              <strong>{item.budget_proposed_eur}€</strong>
            </span>
          </li>
        )}
        <li>
          <span>Inviata il</span>
          <span>{fmtDate(item.created_at)}</span>
        </li>
        {item.reviewed_at && (
          <li>
            <span>Esaminata il</span>
            <span>{fmtDate(item.reviewed_at)}</span>
          </li>
        )}
      </ul>

      {/* Risposta dell'ente (8a, passo 7, decisione A) */}
      {item.status === "pending_review" && item.waiting_for === "organization" && (
        <p className="small muted" style={{ marginTop: 12 }}>
          L'organizzazione che promuove {item.target_type === "challenge" ? "la sfida" : "l'evento"} deve
          ancora rispondere. Dopo il suo sì la candidatura passa al team di HelpLab.
        </p>
      )}
      {item.organization_answer === "declined" && (
        <div className="callout neutral" style={{ marginTop: 12 }}>
          <p className="small" style={{ margin: 0, whiteSpace: "pre-wrap" }}>
            {item.organization_message || "L'organizzazione ha declinato la proposta."}
          </p>
        </div>
      )}

      {/* Stato pagamento — visibile solo dopo approvazione */}
      {hasPayment && (
        // .card-info: il riquadro per fondo scuro. Prima usava --color-surface, che non
        // esiste: valeva sempre il ripiego chiaro, testo bianco su bianco (passo 7, correzione 7)
        <div className="card-info neutral" style={{ marginTop: 12 }}>
          <p className="small muted" style={{ margin: "0 0 6px" }}>
            Stato pagamento
          </p>
          <span className={payStatus.cls}>
            {payStatus.icon} {payStatus.label}
          </span>

          {item.payment.payment_deadline && (
            <p className="small muted" style={{ marginTop: 6 }}>
              Scadenza pagamento:{" "}
              <strong>{fmtDate(item.payment.payment_deadline)}</strong>
            </p>
          )}
          {item.payment.confirmed_at && (
            <p className="small muted" style={{ marginTop: 4 }}>
              Confermato il:{" "}
              <strong>{fmtDate(item.payment.confirmed_at)}</strong>
            </p>
          )}
          {item.payment.amount_eur && (
            <p className="small muted" style={{ marginTop: 4 }}>
              Importo confermato:{" "}
              <strong>{item.payment.amount_eur}€</strong>
            </p>
          )}
        </div>
      )}

      {/* Motivazione (collassata per non appesantire la lista) */}
      {item.motivation && (
        <details style={{ marginTop: 12 }}>
          <summary className="small muted" style={{ cursor: "pointer" }}>
            Vedi motivazione inviata
          </summary>
          <p className="small" style={{ marginTop: 8, whiteSpace: "pre-wrap" }}>
            {item.motivation}
          </p>
        </details>
      )}

      {/* Azioni */}
      <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>

        {/* Link alla dashboard live della sfida o dell'evento (censimento dell'8a,
            voce 6, 18/12/2026). Prima leggeva `challenge_slug`, che il BE non manda:
            il collegamento non compariva mai. L'evento ha la dashboard solo
            pubblicato o concluso: in bozza risponderebbe «non trovato». */}
        {item.target_type === "challenge" && item.challenge_id && (
          <Link
            to={routes.dashboard.challengeLive(item.challenge_id)}
            className="btn btn-ghost"
          >
            📊 Segui l'impatto live
          </Link>
        )}
        {item.target_type === "event" && item.event?.slug &&
          ["published", "ended"].includes(item.event.status) && (
          <Link
            to={routes.events.live(item.event.slug)}
            className="btn btn-ghost"
          >
            📊 Segui l'impatto live
          </Link>
        )}

        {/* Ritiro candidatura — solo se pending_review */}
        {canWithdraw && (
          <button
            className="btn btn-outline"
            style={{ color: "var(--color-error, #c0392b)" }}
            disabled={withdrawing}
            onClick={() => onWithdraw(item.id)}
            aria-label={`Ritira candidatura per ${title}`}
          >
            {withdrawing ? "Ritiro in corso…" : "Ritira candidatura"}
          </button>
        )}
      </div>

    </article>
  );
}

// ---------------------------------------------------------------------------
// Componente principale
// ---------------------------------------------------------------------------

export default function MySponsorships() {
  const navigate = useNavigate();

  const [items, setItems]           = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [noProfile, setNoProfile]   = useState(false);
  const [withdrawingId, setWithdrawingId] = useState(null);

  // ── Fetch candidature ────────────────────────────────────────────────────
  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNoProfile(false);
    try {
      const data = await getMySponshorshipRequests();
      // La response può essere array diretto o { items }
      const list = Array.isArray(data) ? data : (data?.items ?? []);
      // Ordino per data decrescente: le più recenti in cima
      list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      setItems(list);
    } catch (err) {
      // 404 = profilo sponsor non ancora creato (l'unico 404 di questa rotta): non è
      // un errore, è il passo successivo, e lo si dice con il link per farlo.
      if (err?.response?.status === 404) {
        setNoProfile(true);
        return;
      }
      setError(
        err?.response?.data?.error ||
        "Errore nel caricamento delle candidature. Riprova tra qualche momento."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  // ── Ritiro candidatura ────────────────────────────────────────────────────
  const handleWithdraw = useCallback(async (id) => {
    const confirmed = window.confirm(
      "Sei sicuro di voler ritirare questa candidatura? L'operazione non è reversibile."
    );
    if (!confirmed) return;

    setWithdrawingId(id);
    try {
      await deleteSponsorshipRequest(id);
      // Rimuovo dalla lista locale senza refetch
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      const status = err?.response?.status;
      if (status === 403) {
        setError("Puoi ritirare solo candidature ancora in attesa di revisione.");
      } else {
        setError("Errore nel ritiro della candidatura. Riprova.");
      }
    } finally {
      setWithdrawingId(null);
    }
  }, []);

  // ── Render: loading ───────────────────────────────────────────────────────
  if (loading) {
    return (
      <section className="page-section page-bg page-text">
        <div className="container">
          <div className="callout neutral">Caricamento candidature…</div>
        </div>
      </section>
    );
  }

  // ── Render principale ─────────────────────────────────────────────────────
  return (
    <section className="page-section page-bg page-text">
      <div className="container">

        {/* Header */}
        <header className="page-header">
          <h1 className="page-title">Le mie candidature</h1>
          <p className="page-subtitle">
            Monitora lo stato delle tue candidature di sponsorizzazione e dei
            relativi pagamenti.
          </p>
        </header>

        {/* Azioni rapide */}
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 24 }}>
          <Link
            to={routes.community.sponsorshipRequest()}
            className="btn btn-primary"
          >
            + Nuova candidatura
          </Link>
          <Link
            to={routes.community.sponsorEdit}
            className="btn btn-outline"
          >
            Il mio profilo sponsor
          </Link>
        </div>

        {noProfile && (
          <div className="callout neutral" style={{ marginBottom: 16 }}>
            <p>
              <strong>Manca il tuo profilo sponsor.</strong> Crealo prima di candidarti
              alle sfide: nome, sito e logo sono quelli che la community vedrà.
            </p>
            <Link
              to={routes.community.sponsorEdit}
              className="btn btn-primary"
              style={{ marginTop: 12, display: "inline-block" }}
            >
              Crea il profilo sponsor
            </Link>
          </div>
        )}

        {/* Errore globale */}
        {error && (
          <div className="callout error" style={{ marginBottom: 16 }}>
            {error}
          </div>
        )}

        {/* Lista vuota */}
        {!error && !noProfile && items.length === 0 && (
          <div className="callout neutral">
            <p>Non hai ancora inviato nessuna candidatura.</p>
            <Link
              to={routes.community.sponsorGuide}
              className="btn btn-outline"
              style={{ marginTop: 12, display: "inline-block" }}
            >
              Esplora le sfide che cercano sponsor
            </Link>
          </div>
        )}

        {/* Cards candidature */}
        {items.length > 0 && (
          <>
            {/* Riepilogo contatori */}
            <div
              style={{
                display: "flex",
                gap: 16,
                flexWrap: "wrap",
                marginBottom: 20,
              }}
            >
              {[
                { label: "Totale",      count: items.length,                                      cls: "" },
                { label: "In revisione", count: items.filter(i => i.status === "pending_review").length, cls: "muted" },
                { label: "Approvate",   count: items.filter(i => i.status === "approved").length, cls: "success" },
                { label: "Non approvate", count: items.filter(i => i.status === "rejected").length, cls: "error" },
              ].map(({ label, count, cls }) => (
                <div
                  key={label}
                  className={`mini-box ${cls}`}
                  style={{ minWidth: 90, textAlign: "center" }}
                >
                  <div className="mini-value" style={{ fontSize: "1.4rem" }}>
                    {count}
                  </div>
                  <div className="mini-label">{label}</div>
                </div>
              ))}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {items.map((item) => (
                <SponsorshipCard
                  key={item.id}
                  item={item}
                  onWithdraw={handleWithdraw}
                  withdrawing={withdrawingId === item.id}
                />
              ))}
            </div>
          </>
        )}

      </div>
    </section>
  );
}
