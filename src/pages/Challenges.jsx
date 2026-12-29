/**
 * src/pages/Challenges.jsx
 * ----------------
 * Pagina pubblica che mostra le sfide attive della community.
 *
 * Obiettivi:
 * - Consentire a chiunque di esplorare le sfide disponibili
 * - Permettere ai volontari autenticati di partecipare
 * - Rendere trasparenti sponsor, giudici e obiettivi
 * - Mostrare l'ente che organizza la sfida, se c'è (censimento dell'8a, voce 3,
 *   18/12/2026: il BE lo mandava già, la card lo ignorava; in 2.0.0-alpha.17 la
 *   riga c'era ma normalizeChallenge scartava il campo, corretto in alpha.19)
 * - Budget cercato e budget raccolto (PM, 18/12/2026; alpha.19, BE 1.0.0-alpha.16)
 *
 * Nota:
 * Questo file è intenzionalmente conservativo.
 * La logica di fetch e normalizzazione NON è stata modificata.
 */

import React, {
  useEffect,
  useMemo,
  useState,
  useCallback,
  useRef
} from 'react';
import { useTranslation } from 'react-i18next';
import { routes } from "@/routes";
import { useNavigate } from "react-router-dom";
import { api, API_PATHS } from "@/api/client";
import { useAuth } from "@/context/AuthContext";
import { isJudge } from "@/utils/roles";
import "../styles/dynamic-pages.css";

// --------------------------------------------------
// Helper: visualizzazione robusta del nome del giudice
// --------------------------------------------------
function getJudgeLabel(j) {
  if (!j) return "—";
  if (j.user && typeof j.user === "object") j = j.user;
  if (typeof j === "string") return j;

  const fromEmail = (em) =>
    typeof em === "string" ? em.split("@")[0] : null;

  return (
    j.name ||
    j.username ||
    j.full_name ||
    fromEmail(j.email) ||
    (j.id ? `#${j.id}` : "—")
  );
}

// --------------------------------------------------
// Configurazione
// --------------------------------------------------
const PAGE_SIZE = 12;

/** Vero solo se l'obiettivo ha davvero qualcosa da mostrare. */
function hasTarget(target) {
  if (!target || typeof target !== "object") return false;
  const kind = String(target.kind || "").trim().toLowerCase();
  if (kind === "binary" || kind === "binario") return true;
  if (Array.isArray(target.items) && target.items.length > 0) return true;
  return target.amount != null && target.amount !== "";
}

// --------------------------------------------------
// Adapter: normalizza lo shape BE → UI
// --------------------------------------------------
const normalizeChallengeItem = (c) => {
  let judge =
    c.judge ??
    c.judgeUser ??
    c.judge_user ??
    c.judge_profile ??
    (c.judgeId ? { id: c.judgeId } : null);

  if (judge && judge.user && typeof judge.user === 'object') {
    judge = judge.user;
  }

  return {
    id: c.id,
    slug: c.slug || c.id,
    title: c.title,
    type: c.type || "generic",
    location: c.location || null,
    rules: c.rules || "",
    deadline: c.deadline || null,
    status: c.status || "open",
    budget: c.budget ?? null,
    budget_raised: c.budget_raised ?? null,
    sponsor: c.sponsor ?? null,
    sponsors: Array.isArray(c.sponsors) ? c.sponsors : (c.sponsor ? [c.sponsor] : []),
    judge: judge ?? null,
    target: c.target ?? null,
    scoreboard: c.scoreboard ?? [],
    updatedAt: c.updatedAt,
    sponsor_interest: c.sponsor_interest ?? false,
    // 8b: la vedono solo chi sta dentro (e gli sponsor, se cerca uno sponsor)
    closed: !!c.closed,
    // L'ente che organizza (8a): senza questa riga la normalizzazione lo scartava e
    // la riga «Organizza» della card non compariva mai (rilievo PM 18/12/2026)
    organization: c.organization ?? null,
  };
};

// Pulsanti della card (rilievo PM 18/12/2026). Azioni principali: colonne uguali, che
// si impilano sotto i 180px (nelle card di oggi sempre: affiancati, «Partecipa alla
// sfida» andava su due righe). Secondarie: una per riga, a tutta larghezza.
const ACTION_ROW = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
  gap: 8,
  width: "100%",
};
const ACTION_STACK = { display: "grid", gridTemplateColumns: "1fr", gap: 6, width: "100%" };
const ACTION_BTN = {
  width: "100%",
  margin: 0,
  whiteSpace: "normal",
  lineHeight: 1.25,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
};

export default function Challenges() {
  const { t } = useTranslation('pages/challenges', { useSuspense: false });
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth?.() || {};
  const isJudgeUser = isJudge(user?.role);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Default "all" (decisione PM 11/9/2026): il filtro esiste e funziona, ma
  // finche' non c'e' nessuna sfida aperta partire dalle aperte mostrerebbe una
  // pagina vuota a chi arriva dalla home. Si porta il default su "open" quando
  // ci sara' qualcosa di aperto. Le sfide chiuse non si cancellano: una sfida
  // senza partecipanti e' comunque un esempio di azione fattibile.
  const [filterStatus, setFilterStatus] = useState("all");
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [items, setItems] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);

  const challenges = items;

  const fetchPage = useCallback(
    async ({ append = false } = {}) => {
      setLoading(true);
      setError("");
      try {
        const q = new URLSearchParams();
        q.set("limit", String(PAGE_SIZE));
        // Il filtro di stato lo applica il BE (GET /challenges?status=...):
        // filtrarlo solo qui sarebbe una bugia con la paginazione, perche' una
        // pagina di sole sfide chiuse mostrerebbe "nessuna sfida aperta" mentre
        // le aperte stanno nella pagina successiva.
        if (filterStatus !== 'all') q.set("status", filterStatus);
        if (append && nextCursor) q.set("cursor", nextCursor);

        const { data } = await api.get(
          API_PATHS.challenges(`?${q.toString()}`)
        );

        const mapped = Array.isArray(data?.items)
          ? data.items.map(normalizeChallengeItem)
          : [];

        setItems(prev => (append ? [...prev, ...mapped] : mapped));
        setNextCursor(data?.nextCursor ?? null);
      } catch (err) {
        setError(
          err?.response?.data?.error ||
          err?.message ||
          t('errors.load')
        );
        setItems([]);
        setNextCursor(null);
      } finally {
        setLoading(false);
      }
    },
    [nextCursor, filterStatus]
  );

  useEffect(() => {
    fetchPage({ append: false });
  }, [fetchPage]);

  const formatBudget = (b) => {
    if (!b || typeof b.amount === 'undefined') return '—';
    return `${b.amount}${b.currency === 'EUR' ? '€' : ` ${b.currency}`}`;
  };

  const deadlineLabel = (d) =>
    d ? new Date(d).toLocaleDateString() : '—';

  const filteredChallenges = useMemo(() => {
    let list = [...challenges];
    const q = query.trim().toLowerCase();

    // Rete di sicurezza: il filtro autorevole e' quello del BE (vedi fetchPage).
    // Questo serve solo a non mostrare per un istante la lista precedente
    // mentre arriva la risposta nuova.
    if (filterStatus !== 'all') {
      list = list.filter(ch => ch.status === filterStatus);
    }

    if (q) {
      list = list.filter(ch =>
        [
          ch.title,
          ch.location,
          ch.rules,
          ch.type,
          ...(ch.sponsors ?? []).map((sp) => sp.name),
          ch.judge?.name,
          ch.judge?.username,
          ch.judge?.email
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q)
      );
    }

    if (sortBy === 'title') {
      list.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else if (sortBy === 'deadline') {
      list.sort((a, b) =>
        new Date(a.deadline || 0) - new Date(b.deadline || 0)
      );
    } else {
      const ts = v =>
        new Date(v?.updatedAt || v?.createdAt || 0).getTime();
      list.sort((a, b) => ts(b) - ts(a));
    }

    return list;
  }, [challenges, query, sortBy, filterStatus]);

  return (
    <section className="page-section page-bg page-text">
      <div className="container">

        <header className="page-header">
          <h1 className="page-title">{t('title')}</h1>
          <p className="page-subtitle" style={{ maxWidth: 760 }}>
            {t('subtitle')}
          </p>
        </header>

        <div className="filters-row" style={{ marginTop: 16 }}>
          <input
            type="search"
            className="control control-small control-pill"
            placeholder={t('filters.searchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="control control-small control-pill"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label={t('filters.statusLabel')}
          >
            <option value="open">{t('filters.statusOpen')}</option>
            <option value="closed">{t('filters.statusClosed')}</option>
            <option value="all">{t('filters.statusAll')}</option>
          </select>
          <select
            className="control control-small control-pill"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="recent">{t('filters.sortRecent')}</option>
            <option value="title">{t('filters.sortTitle')}</option>
            <option value="deadline">{t('filters.sortDeadline')}</option>
          </select>
        </div>

        {loading && <div className="callout neutral">{t('status.loading')}</div>}
        {error && <div className="callout error">{error}</div>}

        <div className="grid-cards">
          {filteredChallenges.map((ch) => (
            <article key={ch.id} className="card ch-card glass">

              <div className="card-header">
                <div className="chip chip-status">
                  {ch.status === 'open' ? t('card.statusOpen') : ch.status}
                </div>
                {ch.type && <div className="chip chip-type">{ch.type}</div>}
                {ch.closed && <span className="status-badge status-badge--closed">{t('card.closed')}</span>}
              </div>

              <h3 className="card-title">{ch.title}</h3>

              <ul className="meta-list">
                {/* Censimento dell'8a, voce 3: l'ente che organizza la sfida. */}
                {ch.organization?.name && (
                  <li><span>{t('card.organizer')}</span><span>{ch.organization.name}</span></li>
                )}
                {ch.location && (
                  <li><span>{t('card.location')}</span><span>{ch.location}</span></li>
                )}
                {/* Budget cercato (dalla proposta) e raccolto (somma dei pagamenti
                    confermati), PM 18/12/2026. Prima una riga sola, sempre «—»:
                    il BE non scriveva mai il budget della sfida. Senza nessuno dei
                    due la riga non c'è. */}
                {ch.budget && (
                  <li><span>{t('card.budgetSought')}</span><span>{formatBudget(ch.budget)}</span></li>
                )}
                {ch.budget_raised && (
                  <li><span>{t('card.budgetRaised')}</span><span>{formatBudget(ch.budget_raised)}</span></li>
                )}
                <li><span>{t('card.deadline')}</span><span>{deadlineLabel(ch.deadline)}</span></li>
              </ul>

              {ch.rules && <p className="card-description">{ch.rules}</p>}

              {/* Un `target` presente ma VUOTO (`{}`) è comunque "vero" per JS: senza
                  questa guardia il riquadro compariva con titolo e nota ma senza
                  numero, cioè una promessa senza contenuto. Capita su ogni sfida
                  creata senza compilare l'obiettivo, come le tre dell'evento del
                  30/8 (verificato l'11/8). */}
              {hasTarget(ch.target) && (
                <div className="target-box">
                  <div className="target-title">
                    {t('card.targetTitle')}
                  </div>
                  {/* Il tipo target va NORMALIZZATO prima di confrontarlo (B0.2).
                      Il confronto era con i soli valori inglesi, mentre il wizard
                      raccoglieva testo libero in italiano ("quantità"): il riquadro
                      obiettivo compariva con il corpo VUOTO su tutte le sfide
                      esistenti. Dalla 1.15.31 il wizard scrive 'quantity', ma le
                      sfide già create restano com'erano e devono continuare a
                      mostrare il loro obiettivo. */}
                  <div className="target-body">
                    {(() => {
                      const kind = String(ch.target.kind || '').trim().toLowerCase();
                      const items = Array.isArray(ch.target.items) ? ch.target.items : null;

                      if (kind === 'composite' || kind === 'misto' || items) {
                        return items ? (
                          <ul className="checklist">
                            {items.slice(0, 4).map((it, i) => (
                              <li key={i}>• {it.label || it.id}</li>
                            ))}
                          </ul>
                        ) : null;
                      }
                      if (kind === 'binary' || kind === 'binario') {
                        return <span>{t('card.targetBinary')}</span>;
                      }
                      if (kind === 'area') {
                        return <span>{ch.target.amount} {ch.target.unit || 'm²'}</span>;
                      }
                      // quantity · quantità · numero · tipo assente: se c'è una
                      // quantità la si mostra. Un obiettivo che non si vede non
                      // serve a niente, ed è il caso in cui ricadevano tutte.
                      return ch.target.amount != null
                        ? <span>{ch.target.amount} {ch.target.unit || ''}</span>
                        : null;
                    })()}
                  </div>
                  <div className="muted small">
                    {t('card.targetNote')}
                  </div>
                </div>
              )}

              <div className="row two-col soft-gap">
                <div className="mini-box">
                  <div className="mini-label">{t('card.sponsor')}</div>
                  {/* Tutti gli sponsor, non solo quello diretto: una sfida può
                      averne più d'uno tramite sponsorizzazioni approvate, e
                      mostrarne uno solo darebbe visibilità a caso. */}
                  <div className="mini-value">
                    {ch.sponsors?.length > 0
                      ? ch.sponsors.map((sp) => sp.name).join(' · ')
                      : '—'}
                  </div>
                </div>
                <div className="mini-box">
                  <div className="mini-label">{t('card.judge')}</div>
                  <div className="mini-value">{getJudgeLabel(ch.judge)}</div>
                </div>
              </div>

              {/* Pulsanti in due file (rilievo PM 18/12/2026: in fila libera avevano
                  larghezze diverse e sembravano messi a caso). Sopra le azioni
                  principali affiancate a colonne uguali (impilate se la card è
                  stretta), sotto le secondarie una per riga a tutta larghezza: a due
                  colonne il loro testo andava su due righe. Stili solo
                  qui: .card-actions la usano anche eventi, giudici e guida sponsor. */}
              <div className="card-actions" style={{ flexDirection: "column", gap: 8 }}>
                <div style={ACTION_ROW}>
                  {isAuthenticated ? (
                    <>
                      {/* 8b, passo 6b: un account creato dall'organizzazione partecipa
                          solo a porte chiuse */}
                      {(!user?.managed_by || ch.closed) && (
                        <button
                          className="btn btn-primary"
                          style={ACTION_BTN}
                          onClick={() => navigate(`/challenges/${ch.id}/submit`)}
                        >
                          {t('card.cta.participate')}
                        </button>
                      )}

                      {!isJudgeUser && (
                        <button
                          className="btn btn-outline"
                          style={ACTION_BTN}
                          onClick={() => navigate(`${routes.me.contributions}?challenge=${encodeURIComponent(ch.id)}`)}
                        >
                          {t('card.cta.myContributions')}
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      className="btn btn-outline"
                      style={{ ...ACTION_BTN, gridColumn: "1 / -1" }}
                      onClick={() => navigate('/login')}
                    >
                      {t('card.cta.loginToJoin')}
                    </button>
                  )}
                </div>

                <div style={ACTION_STACK}>
                  {/* Sfida che cerca sponsor (sponsor_interest dal BE): pulsante, non
                      badge (rilievo PM 5/10/2026: il badge sembrava un'icona). Parla
                      all'azienda: lo sponsor va al modulo di candidatura per questa
                      sfida, gli altri alla guida su come diventarlo. */}
                  {ch.sponsor_interest && (
                    <button
                      className="btn btn-outline btn-small"
                      style={ACTION_BTN}
                      onClick={() => navigate(
                        user?.role === "sponsor"
                          ? routes.community.sponsorshipRequest(ch.id)
                          : routes.community.sponsorGuide
                      )}
                    >
                      {t('card.cta.sponsor')}
                    </button>
                  )}

                  {/* Link dashboard live — visibile a tutti, loggati e non.
                      Gerarchia visiva bassa per non competere con le CTA
                      principali. Porta a /challenges/:id/live (pubblica). */}
                  <button
                    className="btn btn-ghost btn-small"
                    style={ACTION_BTN}
                    onClick={() => navigate(routes.dashboard.challengeLive(ch.id))}
                  >
                    📊 {t('card.cta.liveDashboard')}
                  </button>
                </div>
              </div>

              <div className="card-footer">
                <span className="small muted">
                  {t('card.lastUpdated')}{' '}
                  {ch.updatedAt
                    ? new Date(ch.updatedAt).toLocaleString()
                    : '—'}
                </span>
              </div>

            </article>
          ))}
        </div>

        {/* Stato vuoto: senza questo blocco la pagina mostra una griglia vuota e
            sembra guasta. Tre casi, tre mosse utili diverse: con una ricerca
            attiva si cambia ricerca; col filtro sulle aperte si guardano le
            chiuse; senza filtro non c'e' proprio nulla e restano eventi e
            impatto. */}
        {!loading && !error && filteredChallenges.length === 0 && (
          <div className="dynamic-empty">
            <div className="dynamic-empty__icon">🔎</div>
            <p className="dynamic-empty__text">
              {query.trim()
                ? t('status.emptyFiltered')
                : filterStatus === 'open'
                ? t('status.emptyOpen')
                : t('status.empty')}
            </p>
            {!query.trim() && filterStatus === 'open' && (
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 16 }}>
                <button
                  className="btn btn-outline"
                  onClick={() => setFilterStatus('all')}
                >
                  {t('status.emptyCtaShowClosed')}
                </button>
              </div>
            )}

            {!query.trim() && filterStatus !== 'open' && (
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 16 }}>
                <button
                  className="btn btn-outline"
                  onClick={() => navigate(routes.events.list)}
                >
                  {t('status.emptyCtaEvents')}
                </button>
                <button
                  className="btn btn-outline"
                  onClick={() => navigate(routes.impact.page)}
                >
                  {t('status.emptyCtaImpact')}
                </button>
              </div>
            )}
          </div>
        )}

        {nextCursor && !loading && (
          <div style={{ textAlign: 'center', marginTop: 16 }}>
            <button
              className="btn btn-outline"
              onClick={() => fetchPage({ append: true })}
            >
              {t('pagination.loadMore')}
            </button>
          </div>
        )}

      </div>
    </section>
  );
}
