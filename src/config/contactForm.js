// src/config/contactForm.js
/**
 * Modulo di contatto unico (FE 2.1, feat/struttura-sito): dove si inviano i dati.
 *
 * Decisione del 22/12/2026: il modulo unico va su Mautic; intanto si porta il
 * vecchio modulo nella struttura nuova anche se non basta.
 *
 * DA FARE PRIMA DEL RILASCIO (Tonino, su Mautic): creare il modulo «contatto»
 * con questi campi (alias esatti, sono il contratto con il frontend):
 *   nome        testo, obbligatorio
 *   email       email, obbligatorio
 *   chi_sei     elenco: associazione | impresa | pa | singolo | altro
 *   messaggio   testo lungo
 *   pagina      nascosto: da quale pagina arriva la richiesta
 * poi scrivere qui il suo id in CONTACT_FORM.id.
 *
 * Finché id è null il modulo usa quello della community (id 1), che ha solo
 * nome ed email: «chi sei» e «cosa ti serve» NON arrivano. Per questo il rilascio
 * della 2.1 aspetta il modulo nuovo e il paragrafo dell'informativa.
 */
export const MAUTIC_BASE = "https://community.helplab.space";

export const CONTACT_FORM = {
  id: null,
  name: "contatto",
};

export const COMMUNITY_FORM = {
  id: 1,
  name: "community",
};

/** Valori di «chi sei»: l'ordine è quello del menu a tendina. */
export const TARGETS = ["associazione", "impresa", "pa", "singolo", "altro"];
