// src/pages/events/MyEvents.jsx
/**
 * MyEvents.jsx
 * ------------
 * Lista degli eventi creati dall'utente corrente, più quelli degli enti di cui
 * è membro (8a, passo 3): un evento dell'ente lo gestiscono tutti i membri.
 * Mostra stato, motivazione rifiuto e CTA contestuali.
 *
 * ACCESSO: qualsiasi utente autenticato
 * ROUTE: /me/eventi
 *
 * ENDPOINT:
 *   GET /events/mine → { items: [...] }  (nessuna paginazione)
 *
 * STATI POSSIBILI:
 *   draft     → "In attesa di approvazione"
 *   published → "Pubblicato" + link visualizza
 *   rejected  → "Rifiutato" + motivazione + bottone "Modifica e reinvia"
 *   ended     → "Concluso"
 *
 * UX NOTE:
 * Flusso creatore non-admin:
 *   1. Crea evento → draft → vede "In attesa"
 *   2. Admin approva → published → vede link pubblico
 *   3. Admin rifiuta → rejected → vede motivazione + "Modifica e reinvia"
 *   4. Modifica → PATCH → BE resetta a draft → vede "In attesa" di nuovo
 */

import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getMyEvents, publishClosedEvent } from "@/api/events.api";
import { getMyOrganizations } from "@/api/organizations.api";
import { routes } from "@/routes";
import { useAuth } from "@/context/AuthContext";
import "../../styles/dynamic-pages.css";

function formatDate(dateStr) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("it-IT", {
    day: "2-digit", month: "long", year: "numeric",
  });
}

// Badge stato con colori semantici
function StatusBadge({ status, closed = false }) {
  const map = {
    draft:     closed ? "Bozza" : "In attesa di approvazione",
    published: "Pubblicato",
    rejected:  "Rifiutato",
    ended:     "Concluso",
  };
  const label = map[status] || status;
  const className = `status-badge status-badge--${status}`;
  
  return <span className={className}>{label}</span>;
}

export default function MyEvents() {
  const navigate = useNavigate();

  const [items, setItems]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState("");
  const { user } = useAuth();
  // 8b, passo 2a: organizzazioni di cui sono referente, per «Pubblica» sugli eventi chiusi
  const [referentOf, setReferentOf] = useState(new Set());
  const [publishing, setPublishing] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    getMyOrganizations()
      .then((orgs) => setReferentOf(new Set(orgs.filter((o) => o.my_role === "referent").map((o) => String(o.id)))))
      .catch(() => setReferentOf(new Set()));
  }, []);

  const canPublish = (ev) =>
    ev.closed && (ev.status === "draft" || ev.status === "rejected") &&
    (user?.role === "admin" || referentOf.has(String(ev.organization_id ?? ev.organization?.id ?? "")));

  async function publish(ev) {
    setPublishing(ev.id);
    setError("");
    try {
      try {
        await publishClosedEvent(ev.id);
      } catch (err) {
        const d = err?.response?.data;
        if (err?.response?.status !== 409 || d?.error !== "preflight_confirm_required") throw err;
        const avvisi = (d?.preflight?.findings || []).map((f) => `• ${f.message}`).join("\n");
        if (!window.confirm(`${d.message}\n\n${avvisi}\n\nPubblichi lo stesso?`)) return;
        await publishClosedEvent(ev.id, true);
      }
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err?.response?.data?.message || err?.response?.data?.error || "Pubblicazione non riuscita.");
    } finally {
      setPublishing(null);
    }
  }

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      try {
        const data = await getMyEvents();
        setItems(Array.isArray(data?.items) ? data.items : []);
      } catch (err) {
        setError(err?.response?.data?.error || err?.message || "Impossibile caricare i tuoi eventi.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [reloadKey]);

  return (
    <section className="page-section page-bg page-text">
      <div className="container">

        {/* Header */}
        <div className="page-header">
          <h2 className="page-title">I miei eventi</h2>
          <div className="page-actions">
            {!user?.managed_by && (
              <button
                className="btn btn-primary"
                onClick={() => navigate(routes.events.create)}
              >
                + Nuovo evento
              </button>
            )}
          </div>
        </div>

        {/* Feedback */}
        {loading && <div className="callout neutral">Caricamento…</div>}
        {error && !loading && <div className="callout error">{error}</div>}

        {/* Lista vuota */}
        {!loading && !error && items.length === 0 && (
          <div className="dynamic-empty">
            <div className="dynamic-empty__icon">📅</div>
            <div className="dynamic-empty__text">
              Non hai ancora eventi, né tuoi né delle organizzazioni di cui fai parte.
            </div>
            {!user?.managed_by && (
              <button
                className="btn btn-primary"
                onClick={() => navigate(routes.events.create)}
                style={{ marginTop: 16 }}
              >
                Crea il tuo primo evento
              </button>
            )}
          </div>
        )}

        {/* Lista eventi */}
        <ul style={{ listStyle: "none", padding: 0 }}>
          {items.map((ev) => (
            <li key={ev.id} className="card" style={{ padding: "16px 20px", marginBottom: 12 }}>

              {/* Riga titolo + badge */}
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 8 }}>
                <div style={{ fontWeight: 700, fontSize: "1.05rem", color: "#fff" }}>
                  {ev.name || "(senza nome)"}
                </div>
                <StatusBadge status={ev.status} closed={!!ev.closed} />
                {ev.closed && <span className="status-badge status-badge--closed">A porte chiuse</span>}
              </div>

              {/* Ente (8a, passo 3) */}
              {ev.organization && (
                <div className="small" style={{ marginBottom: 4 }}>
                  <span className="chip chip-role" style={{ whiteSpace: "nowrap" }}>
                    Organizzazione: {ev.organization.name}
                  </span>
                </div>
              )}

              {/* Meta info */}
              <div className="muted small" style={{ marginBottom: 8 }}>
                {ev.start_date && formatDate(ev.start_date)}
                {ev.end_date && ev.end_date !== ev.start_date && ` – ${formatDate(ev.end_date)}`}
                {ev.location_address && ` · ${ev.location_address}`}
              </div>

              {/* Motivazione rifiuto — visibile solo su rejected */}
              {ev.status === "rejected" && ev.rejection_reason && (
                <div className="card-info error" style={{ marginBottom: 12, fontSize: "0.9rem" }}>
                  <strong>Motivo del rifiuto:</strong> {ev.rejection_reason}
                  <div style={{ marginTop: 4, opacity: 0.8 }}>
                    Modifica l'evento per reinviarlo automaticamente all'approvazione.
                  </div>
                </div>
              )}

              {/* Sfide collegate */}
              {Array.isArray(ev.challenges) && ev.challenges.length > 0 && (
                <div className="muted small" style={{ marginBottom: 10 }}>
                  Sfide: {ev.challenges.map((ch) => ch.title).join(", ")}
                </div>
              )}

              {/* CTA contestuali per stato */}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>

                {/* Draft e rejected → Modifica */}
                {(ev.status === "draft" || ev.status === "rejected") && (
                  <button
                    className="btn btn-primary"
                    onClick={() => navigate(routes.events.edit(ev.id))}
                  >
                    {ev.status === "rejected" ? "Modifica e reinvia" : "Modifica"}
                  </button>
                )}

                {/* Published → Modifica + Visualizza */}
                {ev.status === "published" && (
                  <>
                    <button
                      className="btn btn-outline"
                      onClick={() => navigate(routes.events.edit(ev.id))}
                    >
                      Modifica
                    </button>
                    <button
                      className="btn btn-ghost"
                      onClick={() => navigate(routes.events.detail(ev.slug || ev.id))}
                    >
                      Visualizza
                    </button>
                    <button
                      className="btn btn-ghost"
                      onClick={() => navigate(routes.events.live(ev.slug || ev.id))}
                    >
                      Live
                    </button>
                  </>
                )}

                {/* Ended → solo visualizza */}
                {ev.status === "ended" && ev.slug && (
                  <button
                    className="btn btn-ghost"
                    onClick={() => navigate(routes.events.detail(ev.slug))}
                  >
                    Visualizza
                  </button>
                )}

                {/* Rapporto d'impatto (decisione PM 17/12/2026): stesse regole del
                    BE (puoLeggereReport), membri dell'ente a evento pubblicato o
                    concluso, e admin. Qui un evento con ente è per costruzione di
                    un ente di cui sono membro (GET /events/mine); uno senza ente
                    creato da me avrebbe il report chiuso, quindi niente pulsante. */}
                {(ev.status === "published" || ev.status === "ended") &&
                  (ev.organization || user?.role === "admin") && (
                  <button
                    className="btn btn-ghost"
                    onClick={() => navigate(routes.events.report(ev.id))}
                  >
                    Rapporto d'impatto
                  </button>
                )}

                {/* 8b, passo 7b: report pubblico anonimizzato, a evento concluso */}
                {ev.closed && ev.status === "ended" &&
                  (user?.role === "admin" || referentOf.has(String(ev.organization_id ?? ev.organization?.id ?? ""))) && (
                  <button
                    className="btn btn-ghost"
                    onClick={() => navigate(routes.events.publicReport(ev.id))}
                  >
                    Report pubblico
                  </button>
                )}

                {/* 8b, passo 8b: account da cancellare a fine progetto, poi il verbale */}
                {ev.closure &&
                  (user?.role === "admin" || referentOf.has(String(ev.organization_id ?? ev.organization?.id ?? ""))) && (
                  <button
                    className={ev.closure === "todo" ? "btn btn-outline" : "btn btn-ghost"}
                    onClick={() => navigate(routes.events.closure(ev.id))}
                  >
                    {ev.closure === "todo" ? "Account da cancellare" : "Verbale di cancellazione"}
                  </button>
                )}

                {/* 8b, passo 2a: l'evento a porte chiuse lo pubblica il referente */}
                {canPublish(ev) && (
                  <button
                    className="btn btn-primary"
                    disabled={publishing === ev.id}
                    onClick={() => publish(ev)}
                  >
                    {publishing === ev.id ? "Pubblicazione…" : "Pubblica"}
                  </button>
                )}

                {/* Draft → messaggio di attesa */}
                {ev.status === "draft" && (
                  <span className="muted small" style={{ alignSelf: "center", fontStyle: "italic" }}>
                    {ev.closed
                      ? "A porte chiuse: lo pubblica un referente dell'organizzazione"
                      : "In attesa di approvazione admin"}
                  </span>
                )}

              </div>
            </li>
          ))}
        </ul>

      </div>
    </section>
  );
}
