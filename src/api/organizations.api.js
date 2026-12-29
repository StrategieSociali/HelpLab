// src/api/organizations.api.js
//
// Enti organizzatori, membri e inviti (punto 8a, passo 2;
// docs/contesto/organizzatore-8a.md nel workspace).
//
// L'ente nasce da una richiesta di ruolo `organizer` (roleRequests.api.js) che
// l'admin approva: chi l'ha chiesta ne diventa il primo referente. Il ruolo
// dell'utente (users.role) NON cambia: i permessi passano dall'appartenenza
// all'ente, quindi qui non serve rinnovare il token dopo l'approvazione.
//
// Regole del BE da ricordare nel FE:
//   - chi non è membro riceve 404 (non 403): l'ente "non esiste" per lui
//   - invitare, togliere e cambiare ruolo: solo i referenti (l'admin no)
//   - il nome dell'ente lo cambia solo l'admin
//   - l'ultimo referente non si toglie e non si declassa (409)
//
// DIPENDENZE: src/api/client.js (api, API_PATHS)

import { api, API_PATHS } from "./client";

// ---------------------------------------------------------------------------
// Richiesta di diventare ente
// ---------------------------------------------------------------------------

/** Testo della dichiarazione: è quello che il BE salva con la richiesta. */
export async function getOrganizerDeclaration() {
  const res = await api.get(API_PATHS.organizationsDeclaration());
  return res.data?.text ?? "";
}

/**
 * Invia la richiesta di registrare un ente.
 * @param {{ company_name: string, motivation: string }} body
 */
export async function requestOrganization({ company_name, motivation }) {
  const res = await api.post(API_PATHS.roleRequests(), {
    requested_role: "organizer",
    company_name,
    motivation,
    declaration_accepted: true,
  });
  return res.data;
}

// ---------------------------------------------------------------------------
// Enti e membri
// ---------------------------------------------------------------------------

/** Enti di cui sono membro attivo: [{ id, name, ..., my_role, member_id }] */
export async function getMyOrganizations() {
  const res = await api.get(API_PATHS.organizationsMine());
  return res.data?.items ?? [];
}

/**
 * Enti di cui sono operatore, con gli eventi e le sfide chiuse in cui lavoro (8b, passo
 * 4a). Non stanno in getMyOrganizations: quelli sono gli enti a nome dei quali si agisce.
 * `can_edit_events`, `can_read_reports` (passo 4b) e `can_evaluate` (5b): i permessi accesi dall'admin.
 * [{ id, name, logo_url, can_edit_events, can_read_reports, events: [{ id, name, status, ..., challenges }], challenges }]
 */
export async function getMyWork() {
  const res = await api.get(API_PATHS.myWork());
  return res.data?.items ?? [];
}

/**
 * Contributi di una sfida, a pagine. Per una sfida chiusa: solo a chi sta dentro.
 * `canEvaluate`: chi legge può valutarli (fuori dal gioco; 8b, passo 5b).
 */
export async function getChallengeContributions(challengeId, cursor = null) {
  const res = await api.get(API_PATHS.challengeSubmissions(challengeId), { params: { limit: 20, ...(cursor ? { cursor } : {}) } });
  return { items: res.data?.items ?? [], nextCursor: res.data?.nextCursor ?? null, canEvaluate: !!res.data?.can_evaluate };
}

/** Approva o rifiuta un contributo fuori dal gioco (8b, passo 5b). */
export async function evaluateContribution(submissionId, decision, note) {
  const res = await api.post(API_PATHS.submitReview(submissionId), { decision, ...(note ? { note } : {}) });
  return res.data;
}

export async function getOrganization(id) {
  const res = await api.get(API_PATHS.organization(id));
  return res.data;
}

/** @param {{ website?: string|null, description?: string|null, logo_url?: string|null }} body */
export async function updateOrganization(id, body) {
  const res = await api.patch(API_PATHS.organization(id), body);
  return res.data;
}

/** Membri attivi e inviti in attesa (solo nome visibile, niente email). */
export async function getOrganizationMembers(id) {
  const res = await api.get(API_PATHS.organizationMembers(id));
  return res.data?.items ?? [];
}

/**
 * @param {string} identifier email o nickname di un utente registrato
 * @param {"member"|"participant"|"operator"} [role] operatore: lavora solo nei progetti
 *   chiusi in cui lo mette il referente (8b, passo 4a); partecipante: entra solo per giocare
 *   sfide ed eventi a porte chiuse, non gestisce nulla (8b, passo 2b)
 */
export async function inviteMember(id, identifier, role = "member") {
  const res = await api.post(API_PATHS.organizationInvites(id), { identifier, role });
  return res.data;
}

/** Toglie un membro, annulla un invito, oppure (sulla propria riga) esce dall'ente. */
export async function removeMember(id, memberId) {
  const res = await api.delete(API_PATHS.organizationMember(id, memberId));
  return res.data;
}

/** @param {"referent"|"member"|"participant"|"operator"} role */
export async function changeMemberRole(id, memberId, role) {
  const res = await api.patch(API_PATHS.organizationMember(id, memberId), { role });
  return res.data;
}

// ---------------------------------------------------------------------------
// I miei inviti
// ---------------------------------------------------------------------------

export async function getMyOrganizationInvites() {
  const res = await api.get(API_PATHS.myOrganizationInvites());
  return res.data?.items ?? [];
}

/** @param {"accept"|"decline"} action */
export async function answerOrganizationInvite(memberId, action) {
  const res = await api.post(API_PATHS.myOrganizationInviteAnswer(memberId, action));
  return res.data;
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export async function adminGetOrganizations() {
  const res = await api.get(API_PATHS.adminOrganizations());
  return res.data?.items ?? [];
}

/** @param {{ name?: string, sponsor_id?: number|null }} body */
export async function adminUpdateOrganization(id, body) {
  const res = await api.patch(API_PATHS.adminOrganization(id), body);
  return res.data;
}

/**
 * Permessi di un operatore (8b, passo 4b): li cambia solo l'admin, il referente li vede
 * nell'elenco dei membri (`permissions`). Tornano spenti se cambia ruolo o esce.
 * @param {{ can_edit_events?: boolean, can_read_reports?: boolean, can_evaluate?: boolean }} body
 */
export async function adminSetOperatorPermissions(id, memberId, body) {
  const res = await api.patch(API_PATHS.adminOperatorPermissions(id, memberId), body);
  return res.data;
}

// ---------------------------------------------------------------------------
// Sfide dell'ente (8a, passo 3)
//   - le vedono i membri e l'admin; `can_edit_texts` dice se chi guarda può
//     cambiarne i testi (solo i referenti e l'admin, decisione D del PM)
//   - i testi sono titolo, luogo, descrizione (`rules`) e scadenza: tipo,
//     obiettivi, calcolatori e stato restano all'admin, e il BE li rifiuta
// ---------------------------------------------------------------------------

/** [{ id, slug, title, location, rules, deadline, status, can_edit_texts }] */
export async function getOrganizationChallenges(id) {
  const res = await api.get(API_PATHS.organizationChallenges(id));
  return res.data?.items ?? [];
}

/** @param {{ title?: string, location?: string|null, rules?: string, deadline?: string|null }} body */
export async function updateChallengeTexts(challengeId, body) {
  const res = await api.patch(API_PATHS.challengeTexts(challengeId), body);
  return res.data;
}

/** Admin: ente proprietario di una sfida esistente; null lo toglie. */
export async function adminSetChallengeOrganization(challengeId, organizationId) {
  const res = await api.patch(API_PATHS.adminChallengeOrganization(challengeId), { organization_id: organizationId });
  return res.data;
}

// ---------------------------------------------------------------------------
// Contatto privacy dell'ente (8a, passo 9)
// ---------------------------------------------------------------------------
// Lo indica un referente; vale dopo la conferma dal link mandato a quell'indirizzo.
// Lookup e conferma sono SENZA login: il contatto può non avere un account.
// Il token viaggia nel corpo della richiesta, non nell'indirizzo.

/** { confirmed: { email, confirmed_at } | null, pending: { email, requested_at, expires_at } | null } */
export async function getPrivacyContact(orgId) {
  const res = await api.get(`/v1/organizations/${orgId}/privacy-contact`);
  return res.data;
}

/** Solo referenti. Manda il link di conferma all'indirizzo. */
export async function setPrivacyContact(orgId, email) {
  const res = await api.put(`/v1/organizations/${orgId}/privacy-contact`, { email });
  return res.data;
}

/** Cosa si sta confermando: { organization, email }. 404 / 410 con { reason }. */
export async function lookupPrivacyContact(token) {
  const res = await api.post(`/v1/privacy-contact/lookup`, { token });
  return res.data;
}

/** Conferma: { organization, email, confirmed: true }. */
export async function confirmPrivacyContact(token) {
  const res = await api.post(`/v1/privacy-contact/confirm`, { token });
  return res.data;
}

// ---------------------------------------------------------------------------
// Elenchi dei partecipanti (8b, passo 2b; docs/contesto/porte-chiuse-8b.md)
// ---------------------------------------------------------------------------
// Esistono solo per eventi e sfide a porte chiuse (409 altrimenti). Li legge chi
// gestisce l'ente, li cambia il referente (e l'admin). Entra solo un membro attivo.
// Una sfida chiusa dentro un evento usa l'elenco dell'evento.

/** @param {"event"|"challenge"} kind
 *  @returns {{ items: {user_id,name,role,counts,added_at}[], candidates: {user_id,name,role}[], can_edit: boolean }}
 *  Eventi, per chi può cambiare l'elenco: gli account gestiti portano `managed`, `email` e
 *  `pending`; `managed: { domain, verified }` in cima solo a chi può crearne (8b, passo 6a). */
export async function getParticipants(kind, id) {
  const res = await api.get(API_PATHS.participants(kind, id));
  return res.data;
}

export async function addParticipant(kind, id, userId) {
  const res = await api.post(API_PATHS.participants(kind, id), { user_id: userId });
  return res.data;
}

export async function removeParticipant(kind, id, userId) {
  const res = await api.delete(API_PATHS.participant(kind, id, userId));
  return res.data;
}

// ---------------------------------------------------------------------------
// Account gestiti dall'organizzazione (8b, passo 6a; docs/contesto/porte-chiuse-8b.md)
// ---------------------------------------------------------------------------

/** Referente: dominio delle email, o null per toglierlo. Vale dopo la conferma dell'admin. */
export async function setAccountDomain(orgId, domain) {
  const res = await api.put(API_PATHS.accountDomain(orgId), { domain });
  return res.data;
}

/** Admin: @param {"confirm"|"reject"} action, sul dominio che ha letto. */
export async function adminAnswerAccountDomain(orgId, action, domain) {
  const res = await api.patch(API_PATHS.adminAccountDomain(orgId), { action, domain });
  return res.data;
}

/** { items: { email, result }[], created } */
export async function createManagedAccounts(eventId, emails) {
  const res = await api.post(API_PATHS.managedAccounts(eventId), { emails });
  return res.data;
}

/** Senza `userIds`: a tutti quelli in attesa. { sent, too_soon } */
export async function resendManagedInvites(eventId, userIds) {
  const res = await api.post(API_PATHS.managedAccountsResend(eventId), userIds ? { user_ids: userIds } : {});
  return res.data;
}

/** Elimina un account mai attivato. */
export async function cancelManagedAccount(eventId, userId) {
  const res = await api.delete(API_PATHS.managedAccount(eventId, userId));
  return res.data;
}
