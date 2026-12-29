// src/components/common/siteMenu.js
/**
 * Scopo: la struttura del menu pubblico, come dati.
 *
 * Il menu si genera da questi elenchi (Header.jsx): una voce o una colonna in
 * più è una riga in più qui, senza toccare il componente. È il criterio di
 * modularità della struttura approvata il 22/12/2026 (approccio misto: le voci
 * di primo livello si nominano per bisogno, le pagine sotto restano per ruolo).
 *
 * Ogni voce:
 *   key    chiave nel namespace components/common/header (nav.<key>.label / .hint)
 *   to     indirizzo; può avere un'ancora (/imprese#dipendenti)
 *   soon   true = funzione in arrivo: la voce si vede, con l'etichetta, e non è
 *          un collegamento se non ha 'to'
 *   roles  solo per questi ruoli (menu dell'utente)
 *   closedToManaged  non per gli account creati dall'organizzazione (8b, passo 6b)
 *
 * Fonte: mockup dell'approccio misto (canvas claude.ai 7oxE5smyTSausZRo8kSwQU),
 * riquadro «Menu aperto».
 */
import { routes } from "@/routes";

/** «Cosa vuoi fare»: quattro colonne per verbo. */
export const NEEDS_MENU = [
  {
    key: "measure",
    items: [
      { key: "measureEvent",   to: routes.site.associations },
      { key: "measureCompany", to: routes.site.business },
      // Il percorso per la PA si costruisce dopo la 2.0 (decisione del 22/12):
      // intanto la voce porta al modulo, con «Pubblica amministrazione» già scelto.
      { key: "measurePath",    to: `${routes.home}?chi=pa#consulenza`, soon: true },
    ],
  },
  {
    key: "support",
    items: [
      { key: "sponsorChallenge", to: routes.community.sponsorGuide },
      { key: "sponsorsToday",    to: routes.community.sponsors },
    ],
  },
  {
    key: "join",
    items: [
      { key: "joinEvent",      to: routes.events.list },
      { key: "joinChallenge",  to: routes.dashboard.challenges },
      { key: "proposeIdea",    to: `${routes.site.participate}#proponi` },
      { key: "becomeJudge",    to: `${routes.site.participate}#giudice` },
      { key: "employees",      to: `${routes.site.business}#dipendenti`, soon: true },
    ],
  },
  {
    key: "understand",
    items: [
      { key: "howItWorks", to: routes.site.howItWorks },
      { key: "method",     to: `${routes.site.howItWorks}#metodo` },
      { key: "roadmap",    to: routes.roadmap },
    ],
  },
];

/** «Eventi e sfide»: le liste e come si partecipa. */
export const EVENTS_MENU = [
  { key: "allEvents",     to: routes.events.list },
  { key: "allChallenges", to: routes.dashboard.challenges },
  { key: "howToJoin",     to: routes.site.participate },
];

/** Menu dell'utente con l'accesso: le voci dipendono dal ruolo. */
export const USER_MENU = [
  { key: "myEvents",        to: routes.events.mine },
  { key: "myChallenges",    to: routes.me.contributions },
  { key: "mySponsorships",  to: routes.community.mySponsorships, roles: ["sponsor"] },
  { key: "createEvent",     to: routes.events.create, closedToManaged: true },
  { key: "createChallenge", to: routes.dashboard.challengeCreate, closedToManaged: true },
  { key: "profile",         to: routes.dashboard.userProfile },
];
