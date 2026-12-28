// src/api/judge.api.ts
/**
 * Scopo: API layer per l'area giudice
 *
 * Supporta:
 * - dashboard giudice
 * - overview operativa challenge
 * - moderazione submission (approve / reject)
 * - disponibilità settimanale del giudice (multi-giudice §5)
 * - marketplace Fase 1: sfide/eventi scoperti + opt-in (§4.1)
 * - offerte round-robin Fase 2: accept/decline (§4.2)
 * - punteggio-attività del giudice (§6)
 * - admin: vista copertura, sweep, assegnazione giudice (§7.2)
 * - audit adattivo §3-bis: coda giudice (claim/decide) + admin (open/evaluate/state/clawback)
 *
 * Allineato a BE v1.0 (no legacy)
 *
 * Le chiamate passano dal client condiviso (`api`) dal 2/10/2026: è lui che rinnova
 * l'access token scaduto. Gli URL restano assoluti (axios ignora il baseURL) e il
 * token passato dalle schermate viene sostituito da quello corrente.
 */

import { api } from "@/api/client";
import {
  JudgeChallengesResponse,
  JudgeChallengeOverviewResponse,
} from "@/types/judge";

const API_BASE =
  (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "") + "/v1";

/* =========================
 * Helpers
 * ========================= */

function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
  };
}

/* =========================
 * Dashboard giudice
 * ========================= */

/**
 * GET /api/v1/judge/challenges
 * Dashboard principale giudice
 */
export async function getJudgeChallenges(
  token: string
): Promise<JudgeChallengesResponse> {
  const { data } = await api.get<JudgeChallengesResponse>(
    `${API_BASE}/judge/challenges`,
    { headers: authHeaders(token) }
  );
  return data;
}

/* =========================
 * Overview challenge
 * ========================= */

/**
 * GET /api/v1/judge/challenges/:id/overview
 * Vista operativa challenge
 */
export async function getJudgeChallengeOverview(
  token: string,
  challengeId: number
): Promise<JudgeChallengeOverviewResponse> {
  const { data } = await api.get<JudgeChallengeOverviewResponse>(
    `${API_BASE}/judge/challenges/${challengeId}/overview`,
    { headers: authHeaders(token) }
  );
  return data;
}

/* =========================
 * Moderazione submission
 * ========================= */

export type ReviewDecision = "approved" | "rejected";

export interface ReviewSubmissionPayload {
  decision: ReviewDecision;
  task_id: number;
  points?: number;
  note?: string;
}

/**
 * POST /api/v1/submissions/:id/review
 * Approva / rifiuta submission
 */
export async function reviewSubmission(
  token: string,
  submissionId: number,
  payload: ReviewSubmissionPayload
) {
  const { data } = await api.post(
    `${API_BASE}/submissions/${submissionId}/review`,
    payload,
    { headers: authHeaders(token) }
  );
  return data;
}

/* =========================
 * Disponibilità settimanale (multi-giudice §5)
 * ========================= */

export interface AvailabilityWeek {
  weekStart: string; // 'YYYY-MM-DD', lunedì della settimana (normalizzato lato BE)
  available: boolean;
}

export interface JudgeAvailabilityResponse {
  horizonWeeks: number;
  hasAnyAvailability: boolean; // alimenta il nudge: false = nessuna settimana pianificata
  weeks: AvailabilityWeek[];
}

/**
 * GET /api/v1/judge/availability
 * Disponibilità del giudice sull'orizzonte mobile (settimane mancanti = false).
 */
export async function getJudgeAvailability(
  token: string
): Promise<JudgeAvailabilityResponse> {
  const { data } = await api.get<JudgeAvailabilityResponse>(
    `${API_BASE}/judge/availability`,
    { headers: authHeaders(token) }
  );
  return data;
}

/**
 * PUT /api/v1/judge/availability
 * Imposta la disponibilità di una settimana (il BE normalizza al lunedì e
 * valida l'orizzonte → 400 se fuori). Ritorna lo stato salvato.
 */
export async function setJudgeAvailability(
  token: string,
  weekStart: string,
  available: boolean
): Promise<AvailabilityWeek> {
  const { data } = await api.put<AvailabilityWeek>(
    `${API_BASE}/judge/availability`,
    { weekStart, available },
    { headers: authHeaders(token) }
  );
  return data;
}

/* =========================
 * Marketplace Fase 1 pull (§4.1)
 * ========================= */

export interface MarketplaceChallenge {
  id: number;
  slug: string | null;
  title: string | null;
  type: string | null;
  location: string | null;
  deadline: string | null; // 'YYYY-MM-DD'
  sponsor: { name: string } | null;
  coverage: number; // giudici già assegnati
  coverageCap: number; // tetto
  target: unknown;
}

export interface MarketplaceEvent {
  id: number;
  slug: string | null;
  name: string | null;
  startDate: string | null; // 'YYYY-MM-DD'
  endDate: string | null;
  location: string | null;
  coverage: number;
  coverageCap: number;
}

export interface JudgeMarketplaceResponse {
  challenges: MarketplaceChallenge[];
  events: MarketplaceEvent[];
}

/**
 * GET /api/v1/judge/marketplace
 * Sfide/eventi SCOPERTI su cui il giudice può fare opt-in (Fase 1 pull).
 * Esclude ciò di cui è già giudice e le sfide in cui partecipa (§7.1).
 */
export async function getJudgeMarketplace(
  token: string
): Promise<JudgeMarketplaceResponse> {
  const { data } = await api.get<JudgeMarketplaceResponse>(
    `${API_BASE}/judge/marketplace`,
    { headers: authHeaders(token) }
  );
  return data;
}

/**
 * POST /api/v1/challenges/:id/opt-in
 * Candidatura del giudice su una sfida scoperta. 409 se il tetto è pieno
 * (`coverage_full`). Idempotente se già assegnato.
 */
export async function optInChallenge(token: string, challengeId: number) {
  const { data } = await api.post(
    `${API_BASE}/challenges/${challengeId}/opt-in`,
    {},
    { headers: authHeaders(token) }
  );
  return data;
}

/**
 * POST /api/v1/events/:id/opt-in
 * Candidatura del giudice su un evento scoperto (copre tutte le sue sfide).
 * 409 se il tetto è pieno.
 */
export async function optInEvent(token: string, eventId: number) {
  const { data } = await api.post(
    `${API_BASE}/events/${eventId}/opt-in`,
    {},
    { headers: authHeaders(token) }
  );
  return data;
}

/* =========================
 * Offerte round-robin Fase 2 push (§4.2)
 * ========================= */

export interface JudgeOffer {
  id: number;
  kind: "challenge" | "event";
  challengeId: number | null;
  eventId: number | null;
  title: string | null;
  slug: string | null;
  offeredAt: string | null;
  expiresAt: string | null;
}

export interface JudgeOffersResponse {
  responseWindowHours: number;
  offers: JudgeOffer[];
}

/**
 * GET /api/v1/judge/offers
 * Offerte round-robin PENDING per il giudice (il BE scade quelle vecchie in lettura).
 */
export async function getJudgeOffers(
  token: string
): Promise<JudgeOffersResponse> {
  const { data } = await api.get<JudgeOffersResponse>(
    `${API_BASE}/judge/offers`,
    { headers: authHeaders(token) }
  );
  return data;
}

/**
 * POST /api/v1/judge/offers/:id/accept
 * Accetta l'offerta → grant round_robin (rispetta il tetto). 409 se scaduta,
 * partecipante o tetto pieno nel frattempo.
 */
export async function acceptJudgeOffer(token: string, offerId: number) {
  const { data } = await api.post(
    `${API_BASE}/judge/offers/${offerId}/accept`,
    {},
    { headers: authHeaders(token) }
  );
  return data;
}

/**
 * POST /api/v1/judge/offers/:id/decline
 * Rifiuta l'offerta → penalità (§6, 0 per agosto) e rotazione al successivo.
 */
export async function declineJudgeOffer(token: string, offerId: number) {
  const { data } = await api.post(
    `${API_BASE}/judge/offers/${offerId}/decline`,
    {},
    { headers: authHeaders(token) }
  );
  return data;
}

/* =========================
 * Punteggio-attività del giudice (§6)
 * ========================= */

export interface JudgeScoreResponse {
  score: number;
}

/**
 * GET /api/v1/judge/score
 * Punteggio-attività (asse "quanto lavori", +10 per submission approvata).
 * 0 se il giudice non ha ancora una riga.
 */
export async function getJudgeScore(
  token: string
): Promise<JudgeScoreResponse> {
  const { data } = await api.get<JudgeScoreResponse>(
    `${API_BASE}/judge/score`,
    { headers: authHeaders(token) }
  );
  return data;
}

/* =========================
 * Admin — copertura, sweep, assegnazione (§7.2)
 * ========================= */

export interface CoverageChallenge {
  id: number;
  title: string | null;
  slug: string | null;
  coverage: number;
  coverageCap: number;
  missing: number;
  pendingOffers: number;
  closed?: boolean; // a porte chiuse: un solo giudice, lo assegna l'admin (8b, passo 5a)
}

export interface CoverageEvent {
  id: number;
  name: string | null;
  slug: string | null;
  coverage: number;
  coverageCap: number;
  missing: number;
  pendingOffers: number;
  closed?: boolean; // a porte chiuse: un solo giudice, lo assegna l'admin (8b, passo 5a)
}

export interface AdminCoverageResponse {
  challenges: CoverageChallenge[];
  events: CoverageEvent[];
  /** Sfide chiuse in gioco, su fiducia e senza evento: il ricontrollo non le raggiunge. */
  noRecheck?: { id: number; title: string | null }[];
}

export interface JudgeGrant {
  kind: "challenge" | "event";
  id: number;
  title: string | null;
  closed: boolean;
  inGame: boolean;
  userId: number;
  name: string;
  source: string; // 'admin' | 'opt_in' | 'round_robin' | 'migrated'
  grantedAt: string | null;
  valid: boolean; // false = non conta: candidatura su una chiusa, o conflitto
}

export interface AdminJudge {
  id: number;
  username: string;
  email: string | null;
  role: string;
}

export interface SweepResult {
  expired: number;
  offersCreated: number;
  uncovered: { challenges: number; events: number };
}

/** GET /api/v1/admin/coverage — sfide/eventi sotto-coperti (§7.2). */
export async function getAdminCoverage(
  token: string
): Promise<AdminCoverageResponse> {
  const { data } = await api.get<AdminCoverageResponse>(
    `${API_BASE}/admin/coverage`,
    { headers: authHeaders(token) }
  );
  return data;
}

/** GET /api/v1/admin/judge-grants — incarichi attivi, per toglierli (8b, passo 5a). */
export async function getJudgeGrants(token: string): Promise<JudgeGrant[]> {
  const { data } = await api.get<{ items: JudgeGrant[] }>(
    `${API_BASE}/admin/judge-grants`,
    { headers: authHeaders(token) }
  );
  return data.items || [];
}

/** DELETE /api/v1/{challenges|events}/:id/judges/:userId — toglie un incarico. */
export async function revokeJudgeGrant(token: string, grant: JudgeGrant) {
  const base = grant.kind === "challenge" ? "challenges" : "events";
  const { data } = await api.delete(
    `${API_BASE}/${base}/${grant.id}/judges/${grant.userId}`,
    { headers: authHeaders(token) }
  );
  return data;
}

/** GET /api/v1/admin/judges — giudici e admin per l'assegnazione (prima pagina). */
export async function getAdminJudges(
  token: string,
  q = ""
): Promise<AdminJudge[]> {
  const { data } = await api.get<{ items: AdminJudge[] }>(
    `${API_BASE}/admin/judges?includeAdmins=true&limit=50${q ? `&q=${encodeURIComponent(q)}` : ""}`,
    { headers: authHeaders(token) }
  );
  return data.items || [];
}

/** POST /api/v1/admin/judge-offers/sweep — avanza il round-robin. */
export async function runJudgeOffersSweep(token: string): Promise<SweepResult> {
  const { data } = await api.post<SweepResult>(
    `${API_BASE}/admin/judge-offers/sweep`,
    {},
    { headers: authHeaders(token) }
  );
  return data;
}

/**
 * POST /api/v1/challenges/:id/assign-judge — grant admin diretto.
 * 409 se la sfida ha già un giudice (judge_user_id) o non è aperta.
 */
export async function assignChallengeJudge(
  token: string,
  challengeId: number,
  userId: number
) {
  const { data } = await api.post(
    `${API_BASE}/challenges/${challengeId}/assign-judge`,
    { userId },
    { headers: authHeaders(token) }
  );
  return data;
}

/** POST /api/v1/events/:id/assign-judge — grant admin sull'evento (upsert). */
export async function assignEventJudge(
  token: string,
  eventId: number,
  userId: number
) {
  const { data } = await api.post(
    `${API_BASE}/events/${eventId}/assign-judge`,
    { userId },
    { headers: authHeaders(token) }
  );
  return data;
}

export interface OpenChallengeLite {
  id: number;
  title: string | null;
  slug: string | null;
  status: string | null;
}

/**
 * GET /api/v1/challenges?status=open — sfide aperte (prima pagina, max 50).
 * Serve all'admin per aprire QUALSIASI sfida (override/force-release), non solo
 * quelle sotto-coperte.
 */
export async function getOpenChallenges(
  token: string
): Promise<OpenChallengeLite[]> {
  const { data } = await api.get<{ items: OpenChallengeLite[] }>(
    // NON si filtra su status=open: dal 4/8/2026 l'admin può chiudere una sfida,
    // e filtrando le aperte una sfida chiusa spariva dall'unico punto da cui la
    // si può riaprire — porta a senso unico. Lo stato si mostra nella riga.
    `${API_BASE}/challenges?limit=50`,
    { headers: authHeaders(token) }
  );
  return data.items || [];
}

/* =========================
 * Audit adattivo §3-bis — coda giudice
 * ========================= */

export interface AuditCase {
  id: number;
  submissionId: number;
  eventId: number | null;
  verificationMode: string; // 'user' | 'auto'
  sampleRound: number | null;
  note: string | null;
  reviewedAt: string | null;
  createdAt: string | null;
  submission: {
    userId: number | null;
    challengeId: number | null;
    activityDescription: string | null;
    pointsAwarded: number | null;
  };
}

/** GET /api/v1/judge/audit/queue — casi da ri-revisionare (esclude i propri). */
export async function getJudgeAuditQueue(token: string): Promise<AuditCase[]> {
  const { data } = await api.get<{ items: AuditCase[] }>(
    `${API_BASE}/judge/audit/queue`,
    { headers: authHeaders(token) }
  );
  return data.items || [];
}

/** POST /api/v1/judge/audit/cases/:id/claim — presa in carico morbida (409 se già preso). */
export async function claimAuditCase(token: string, caseId: number) {
  const { data } = await api.post(
    `${API_BASE}/judge/audit/cases/${caseId}/claim`,
    {},
    { headers: authHeaders(token) }
  );
  return data;
}

/** POST /api/v1/judge/audit/cases/:id/decide — esito re-review (409 se già deciso). */
export async function decideAuditCase(
  token: string,
  caseId: number,
  outcome: "validated" | "invalidated",
  note?: string
) {
  const { data } = await api.post(
    `${API_BASE}/judge/audit/cases/${caseId}/decide`,
    { outcome, note },
    { headers: authHeaders(token) }
  );
  return data;
}

/* =========================
 * Audit adattivo §3-bis — admin (open/evaluate/state/clawback)
 * ========================= */

export interface AuditStateCounts {
  poolSize: number;
  audited: number;
  valid: number;
  invalid: number;
  open: number;
  round: number;
}

export interface AuditStateResponse {
  state: AuditStateCounts;
  quality: number | null; // 0..1, null se nulla di chiuso
  policy?: unknown;
  gate?: { action: string; [k: string]: unknown };
}

/** POST /api/v1/admin/events/:id/audit/open — apre l'audit (campione iniziale). */
export async function openEventAudit(token: string, eventId: number) {
  const { data } = await api.post(
    `${API_BASE}/admin/events/${eventId}/audit/open`,
    {},
    { headers: authHeaders(token) }
  );
  return data;
}

/** POST /api/v1/admin/events/:id/audit/evaluate — valuta il cancello / approfondisce. */
export async function evaluateEventAudit(token: string, eventId: number) {
  const { data } = await api.post(
    `${API_BASE}/admin/events/${eventId}/audit/evaluate`,
    {},
    { headers: authHeaders(token) }
  );
  return data;
}

/** GET /api/v1/admin/events/:id/audit/state — conteggi + qualità + cancello. */
export async function getEventAuditState(
  token: string,
  eventId: number
): Promise<AuditStateResponse> {
  const { data } = await api.get<AuditStateResponse>(
    `${API_BASE}/admin/events/${eventId}/audit/state`,
    { headers: authHeaders(token) }
  );
  return data;
}

/** GET /api/v1/admin/audit/clawbacks — casi da revertire a mano (filtro evento). */
export async function getAuditClawbacks(
  token: string,
  eventId?: number
): Promise<AuditCase[]> {
  const { data } = await api.get<{ items: AuditCase[] }>(
    `${API_BASE}/admin/audit/clawbacks${eventId ? `?eventId=${eventId}` : ""}`,
    { headers: authHeaders(token) }
  );
  return data.items || [];
}

/** POST /api/v1/admin/audit/cases/:id/clawback/resolve — punti revertiti a mano. */
export async function resolveAuditClawback(
  token: string,
  caseId: number,
  note?: string
) {
  const { data } = await api.post(
    `${API_BASE}/admin/audit/cases/${caseId}/clawback/resolve`,
    { note },
    { headers: authHeaders(token) }
  );
  return data;
}
