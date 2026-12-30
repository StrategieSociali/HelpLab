// src/api/projectClosure.api.js
// Chiusura di un progetto a porte chiuse e cancellazione dei suoi account (8b, passo 8b).
import { api, API_PATHS } from "./client";

/** Prima l'anteprima, dopo il verbale: referente o admin. */
export const getProjectClosure = async (eventId) => (await api.get(API_PATHS.eventClosure(eventId))).data;

/** Chiude il progetto (referente). `fingerprint` è quello dell'anteprima letta. */
export const closeProject = async (eventId, { fingerprint, confirm }) =>
  (await api.post(API_PATHS.eventClosure(eventId), { fingerprint, confirm })).data;
