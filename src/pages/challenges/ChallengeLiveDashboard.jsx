// src/pages/challenges/ChallengeLiveDashboard.jsx
/**
 * ChallengeLiveDashboard.jsx
 * --------------------------
 * Dashboard pubblica di una challenge, aggiornata in tempo reale.
 *
 * SCOPO
 * Mostrare a tutti (loggati e non) l'impatto live di una challenge:
 * partecipanti attivi, km totali, CO₂ evitata, top 5.
 * Ideale per proiezione su schermo durante l'evento.
 *
 * ENDPOINT
 * GET /v1/challenges/:id/summary — pubblico, nessun token richiesto
 * Polling ogni 30 secondi (sufficiente per 200 partecipanti).
 *
 * ROUTE
 * /challenges/:id/live
 *
 * ACCESSO
 * Pubblica — nessuna autenticazione richiesta.
 *
 * CHI ORGANIZZA: sotto il titolo l'ente della sfida, dalla sintesi (BE
 * 1.0.0-alpha.14; censimento dell'8a, voce 3, 18/12/2026).
 */

import React, { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "@/api/client";
import { routes } from "@/routes";

const POLL_INTERVAL_MS = 30_000; // 30 secondi

// ─── Utility ─────────────────────────────────────────────────────────────────
function fmt(value, decimals = 1) {
  if (value == null || Number.isNaN(Number(value))) return "—";
  return Number(value).toFixed(decimals).replace(".", ",");
}

// ─── Componente: counter grande ───────────────────────────────────────────────
function BigCounter({ label, value, unit, accent = false }) {
  return (
    <div
      style={{
        flex: "1 1 180px",
        padding: "24px 20px",
        borderRadius: 12,
        background: accent
          ? "linear-gradient(135deg, rgba(34,197,94,0.18) 0%, rgba(16,185,129,0.10) 100%)"
          : "rgba(255,255,255,0.06)",
        border: accent
          ? "1px solid rgba(34,197,94,0.35)"
          : "1px solid rgba(255,255,255,0.10)",
        textAlign: "center",
        minWidth: 160,
      }}
    >
      <div
        style={{
          fontSize: "clamp(2rem, 5vw, 3.2rem)",
          fontWeight: 800,
          letterSpacing: "-0.02em",
          lineHeight: 1,
          color: accent ? "rgb(74,222,128)" : "inherit",
        }}
      >
        {value}
        {unit && (
          <span style={{ fontSize: "0.45em", fontWeight: 500, marginLeft: 4, opacity: 0.75 }}>
            {unit}
          </span>
        )}
      </div>
      <div
        style={{
          marginTop: 8,
          fontSize: "0.8rem",
          opacity: 0.6,
          textTransform: "uppercase",
          letterSpacing: "0.06em",
        }}
      >
        {label}
      </div>
    </div>
  );
}

// ─── Componente: riga task stats ──────────────────────────────────────────────
// `t` passato come prop perché il componente è fuori dal provider hook
function TaskStatRow({ task, t }) {
  const total = (task.approved_count || 0) + (task.pending_count || 0) + (task.rejected_count || 0);
  const pct = total > 0 ? Math.round((task.approved_count / total) * 100) : 0;

  return (
    <div style={{ padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,0.07)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 6 }}>
        <span style={{ fontSize: "0.9rem" }}>{task.task_title}</span>
        <span style={{ fontSize: "0.85rem", opacity: 0.6, flexShrink: 0 }}>
          {t("tasks.approvedCount", { count: task.approved_count })} · {t("tasks.pendingCount", { count: task.pending_count })}
        </span>
      </div>
      {/* Barra di progresso */}
      <div style={{ height: 4, borderRadius: 2, background: "rgba(255,255,255,0.1)", overflow: "hidden" }}>
        <div
          style={{
            height: "100%",
            width: `${pct}%`,
            background: "rgb(74,222,128)",
            borderRadius: 2,
            transition: "width 0.6s ease",
          }}
        />
      </div>
    </div>
  );
}

// ─── Componente principale ────────────────────────────────────────────────────
export default function ChallengeLiveDashboard() {
  const { t } = useTranslation("pages/challengeLive", { useSuspense: false });
  const { id } = useParams();

  const [summary, setSummary]       = useState(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState("");
  const [lastUpdate, setLastUpdate] = useState(null);
  const [tasksOpen, setTasksOpen]   = useState(false);

  const fetchSummary = useCallback(async () => {
    try {
      const { data } = await api.get(`/v1/challenges/${id}/summary`);
      setSummary(data);
      setLastUpdate(new Date());
      setError("");
    } catch (err) {
      console.error("Errore caricamento summary:", err);
      setError(t("errors.load"));
    } finally {
      setLoading(false);
    }
  }, [id]);

  // Caricamento iniziale + polling ogni 30s
  useEffect(() => {
    fetchSummary();
    const interval = setInterval(fetchSummary, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchSummary]);

  const ch     = summary?.challenge;
  const stats  = summary?.submissions_stats;
  const impact = summary?.impact;
  const social = summary?.impact?.social;
  const tasks  = summary?.tasks_stats || [];
  const top5   = summary?.leaderboard_top || [];

  // Blocco sociale mostrato solo se la sfida ha impatto social (ore o persone > 0).
  const hasSocial =
    (social?.total_volunteer_hours ?? 0) > 0 ||
    (social?.total_people_reached ?? 0) > 0;

  return (
    <section className="page-section page-text">
      <div className="container">

        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <Link
            to={routes.dashboard.challenges}
            className="muted small"
            style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4, marginBottom: 12 }}
          >
            ← {t("nav.backToChallenges")}
          </Link>

          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
            <div>
              <h1 className="page-title" style={{ marginBottom: 4 }}>
                {ch?.title || t("fallbackTitle", { id })}
              </h1>
              {/* Censimento dell'8a, voce 3: l'ente che organizza la sfida. */}
              {ch?.organization?.name && (
                <div className="small" style={{ marginBottom: 4 }}>
                  {t("header.organizer")} {ch.organization.name}
                </div>
              )}
              <div className="muted small">
                {t("header.subtitle")}
              </div>
            </div>
            {lastUpdate && (
              <div className="muted small" style={{ flexShrink: 0, paddingTop: 4 }}>
                {t("header.lastUpdate")} {lastUpdate.toLocaleTimeString()}
                <button
                  onClick={fetchSummary}
                  className="btn btn-outline btn-small"
                  style={{ marginLeft: 8 }}
                  aria-label={t("header.refreshAria")}
                >
                  ↻ {t("header.refresh")}
                </button>
              </div>
            )}
          </div>
        </div>

        {loading && <div className="callout neutral">{t("status.loading")}</div>}
        {error && !loading && <div className="callout error">{error}</div>}

        {summary && (
          <>
            {/* ── Counter principali ──────────────────────────────────────── */}
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 32 }}>
              {/* CO₂ e unità kg/km sono simboli internazionali — non tradotti */}
              <BigCounter
                label={t("counters.co2")}
                value={fmt(impact?.total_co2_saved_kg)}
                unit="kg"
                accent
              />
              <BigCounter
                label={t("counters.km")}
                value={fmt(impact?.total_km, 0)}
                unit="km"
              />
              <BigCounter
                label={t("counters.participants")}
                value={stats?.active_participants ?? "—"}
              />
              <BigCounter
                label={t("counters.contributions")}
                value={stats?.approved ?? "—"}
              />
              <BigCounter
                label={t("counters.pending")}
                value={stats?.pending ?? "—"}
              />
            </div>

            {/* ── Blocco sociale (plugin social.v1) ───────────────────────────
                Mostrato solo per sfide con impatto sociale. La CO₂ qui è 0 e
                non va messa in evidenza: il valore è sociale (ore + € + persone). */}
            {hasSocial && (
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginBottom: 32 }}>
                {/* Valore sociale (sROI) a sinistra e in evidenza: è la metrica
                    fondamentale del report sociale, accanto alla CO₂. */}
                <BigCounter
                  label={t("counters.socialValue")}
                  value={fmt(social?.total_social_value_eur, 0)}
                  unit="€"
                  accent
                />
                <BigCounter
                  label={t("counters.volunteerHours")}
                  value={fmt(social?.total_volunteer_hours)}
                  unit="h"
                />
                <BigCounter
                  label={t("counters.peopleReached")}
                  value={social?.total_people_reached ?? "—"}
                />
              </div>
            )}

            {/* ── Dettaglio per task (collassabile) ───────────────────────── */}
            {tasks.length > 0 && (
              <div className="card" style={{ padding: 16, marginBottom: 24 }}>
                <button
                  onClick={() => setTasksOpen((o) => !o)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    width: "100%",
                    textAlign: "left",
                    padding: 0,
                  }}
                  aria-expanded={tasksOpen}
                >
                  <h2 className="dynamic-title" style={{ margin: 0, flex: 1 }}>
                    {t("tasks.title")}
                  </h2>
                  <span className="muted small">
                    {tasksOpen ? t("tasks.collapse") : t("tasks.expand")}
                  </span>
                </button>

                {tasksOpen && (
                  <div style={{ marginTop: 16 }}>
                    {tasks.map((task) => (
                      <TaskStatRow key={task.task_id} task={task} t={t} />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── Top 5 leaderboard ───────────────────────────────────────── */}
            {top5.length > 0 && (
              <div className="card" style={{ padding: 16 }}>
                <h2 className="dynamic-title" style={{ marginBottom: 8 }}>🏆 {t("leaderboard.title")}</h2>
                <ol style={{ margin: "12px 0 0", padding: 0, listStyle: "none" }}>
                  {top5.map((entry, i) => (
                    <li
                      key={i}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        padding: "8px 0",
                        borderBottom: i < top5.length - 1 ? "1px solid rgba(255,255,255,0.07)" : "none",
                      }}
                    >
                      {/* Medaglia per i primi tre */}
                      <span style={{ width: 28, textAlign: "center", fontSize: "1.1rem" }}>
                        {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`}
                      </span>
                      <span style={{ flex: 1 }}>{entry.user}</span>
                      <span style={{ fontWeight: 700, color: "rgb(74,222,128)" }}>
                        {entry.score} pt
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
