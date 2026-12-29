// src/api/publicReport.api.js
// Report pubblico anonimizzato di un evento a porte chiuse (8b, passo 7b).
import { api, API_PATHS } from "./client";

/** Anteprima, cosa manca e stato: referente o admin. */
export const getPublicReportDraft = async (eventId) => (await api.get(API_PATHS.eventPublicReport(eventId))).data;

/** Pubblica o ripubblica (referente). `fingerprint` è quello dell'anteprima letta. */
export const publishPublicReport = async (eventId, { fingerprint, locationIstat, showName }) =>
  (await api.post(API_PATHS.eventPublicReport(eventId), {
    fingerprint, location_istat: locationIstat, show_name: !!showName,
  })).data;

export const withdrawPublicReport = async (eventId) => (await api.delete(API_PATHS.eventPublicReport(eventId))).data;

/** La pagina pubblica: basta il codice. */
export const getPublicReport = async (code) => (await api.get(API_PATHS.publicReport(code))).data;
