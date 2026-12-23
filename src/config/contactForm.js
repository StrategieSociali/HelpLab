// src/config/contactForm.js
/**
 * Modulo di contatto unico (FE 2.1, feat/struttura-sito): dove si inviano i dati.
 *
 * Decisione del 22/12/2026: il modulo unico va su Mautic. Il modulo «contatto»
 * è il numero 2 (creato da Tonino il 23/12/2026; letto dalla pagina pubblica
 * https://community.helplab.space/form/2). Campi che ha oggi, alias esatti:
 *   nome      testo, obbligatorio
 *   email     email, obbligatorio
 *   chi_sei        elenco, obbligatorio: no_profit | profit | PA | singolo | altro
 *   cosa_ti_serve  testo lungo, facoltativo (aggiunto da Tonino il 23/12/2026)
 *
 * Mautic scarta senza avvisare i campi che il modulo non ha: il frontend manda
 * solo quelli elencati in CONTACT_FORM.fields e mostra la casella «Cosa ti
 * serve» solo se c'è «cosa_ti_serve». Se un giorno serve anche «pagina»
 * (nascosto, da quale pagina arriva la richiesta): prima il campo su Mautic,
 * poi qui in fields.
 */
export const MAUTIC_BASE = "https://community.helplab.space";

export const CONTACT_FORM = {
  id: 2,
  name: "contatto",
  fields: ["nome", "email", "chi_sei", "cosa_ti_serve"],
};

/** Valore di «chi sei» del sito → valore dell'elenco su Mautic. */
export const CHI_SEI_MAUTIC = {
  associazione: "no_profit",
  impresa: "profit",
  pa: "PA",
  singolo: "singolo",
  altro: "altro",
};

export const COMMUNITY_FORM = {
  id: 1,
  name: "community",
};

/** Valori di «chi sei»: l'ordine è quello del menu a tendina. */
export const TARGETS = ["associazione", "impresa", "pa", "singolo", "altro"];
