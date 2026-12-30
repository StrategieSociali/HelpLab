// src/routes.js
export const routes = {
  /* ======================
   * AUTH
   * ====================== */
  auth: {
    login: '/login',
    register: '/register',
    // 8b, passo 1: recupero della password e collegamento dell'email
    forgotPassword: '/password-dimenticata',
    choosePassword: '/scegli-password',
  },

  /* ======================
   * HOME & COMMUNITY
   * ====================== */
  home: '/',
  // Struttura del sito (feat/struttura-sito, 2.1): le porte per bisogno portano
  // alle pagine per ruolo. Decisione del 22/12/2026, docs/marketing/
  // 2026-12-22-struttura-sito-due-buste/confronto.md
  site: {
    associations: '/associazioni',
    business:     '/imprese',
    participate:  '/partecipa',
    howItWorks:   '/come-funziona',
  },
  // Indirizzo vecchio: rimanda a site.participate
  joinHelpLab: '/unisciti',
  info: '/benvenuto',
  leaderboard: '/leaderboard',

  community: {
    sponsors:           '/sponsors',
    sponsorProfile:     (id = ':id') => `/sponsors/${id}`,
    sponsorEdit:        '/dashboard/sponsor',
    // Guida pubblica alla sponsorizzazione (accessibile senza login)
    sponsorGuide:       '/sponsorizza',
    // Form candidatura: raggiungibile dalla guida o dal dettaglio challenge
    sponsorshipRequest: (challengeId = '') =>
      challengeId
        ? `/dashboard/sponsor/candidatura?challenge=${challengeId}`
        : `/dashboard/sponsor/candidatura`,
    // 8a, passo 7: la stessa pagina con l'evento già scelto
    sponsorshipRequestEvent: (eventId) => `/dashboard/sponsor/candidatura?event=${eventId}`,
    // Dashboard personale dello sponsor: lista candidature e stati pagamento
    mySponsorships:     '/dashboard/sponsor/candidature',
  },

  /* ======================
   * IMPATTO GLOBALE & COMPENSAZIONE
   *
   * REGOLA: queste pagine sono pubbliche, nessun token richiesto.
   * adoptTree è un placeholder: la rotta esiste ma la pagina
   * mostra un messaggio "coming soon" fino all'implementazione.
   * ====================== */
  impact: {
    page:      '/impact',
    adoptTree: '/adotta-albero',
  },

  // 8b, passo 7b: report pubblico di un evento a porte chiuse, dal collegamento condiviso
  publicReport: (code = ':code') => `/rapporti/${code}`,

  /* ======================
   * EVENTI
   *
   * REGOLA: le route usano sempre lo slug dalla response BE.
   * Mai costruire lo slug dal nome lato client.
   * Il BE lo rigenera automaticamente ad ogni PATCH del nome.
   * ====================== */
  events: {
    list:      '/eventi',
    detail:    (slug = ':slug') => `/eventi/${slug}`,
    live:      (slug = ':slug') => `/eventi/${slug}/live`,
    mine:      '/me/eventi',
    create:    '/dashboard/eventi/crea',
    edit:      (id = ':id') => `/dashboard/eventi/${id}/modifica`,
    adminList: '/dashboard/admin/eventi',
    // 8a, passo 6: il report si apre per l'ente (membri) e per l'admin
    report:    (id = ':id') => `/dashboard/eventi/${id}/report`,
    // 8b, passo 7b: anteprima, pubblicazione e ritiro del report pubblico (referenti e admin)
    publicReport: (id = ':id') => `/dashboard/eventi/${id}/report-pubblico`,
    // 8b, passo 8b: chiusura del progetto e verbale (referenti e admin)
    closure:   (id = ':id') => `/dashboard/eventi/${id}/chiusura`,
    // 8a, passo 9: regole d'uso e scaricamento dei contatti (referenti e admin)
    contacts:  (id = ':id') => `/dashboard/eventi/${id}/contatti`,
  },

  /* ======================
   * CHALLENGES & LEARNING
   * ====================== */
  dashboard: {
    challenges:      '/challenges',
    challengeSubmit: '/challenges/:id/submit',
    challengeLive:   (id = ':id') => `/challenges/${id}/live`,
    learningPaths:   '/learning-paths',
    userProfile:     '/dashboard/profile',
    challengeCreate: '/dashboard/challenges/create',
  },

  /* ======================
   * USER / AREA PERSONALE
   * ====================== */
  me: {
    contributions: '/me/contributi',
  },

  /* ======================
   * ENTI ORGANIZZATORI (8a)
   * ====================== */
  organizations: {
    request: '/dashboard/enti/richiesta',
    detail:  (id = ':id') => `/dashboard/enti/${id}`,
    // 8b, passo 4a: i progetti in cui lavora un operatore, e i contributi di una sfida chiusa
    work:    (id = ':id') => `/dashboard/enti/${id}/progetti`,
    challengeContributions: (id = ':id', challengeId = ':challengeId') => `/dashboard/enti/${id}/sfide/${challengeId}/contributi`,
    // 8a, passo 3: i testi di una sfida dell'ente (referenti e admin)
    challengeEdit: (id = ':id', challengeId = ':challengeId') => `/dashboard/enti/${id}/sfide/${challengeId}/modifica`,
  },

  /* ======================
   * BUSINESS
   * ====================== */
  // Indirizzo vecchio: rimanda a site.business
  business: {
    packages: '/business/packages',
  },

  /* ======================
   * JUDGES
   * ====================== */
  judge: {
    dashboard:        '/judge',
    marketplace:      '/judge/marketplace',
    challengeOverview: (id = ':id') => `/judge/challenges/${id}`,
  },

  /* ======================
   * ADMIN
   * ====================== */
  admin: {
    proposals:   '/dashboard/admin/proposals',
    coverage:    '/dashboard/admin/coverage',
    audit:       '/dashboard/admin/audit',
    pointsCorrection: '/dashboard/admin/correzione-punti',
    events:      '/dashboard/admin/eventi',
    learningPaths: '/dashboard/admin/corsi',
    sponsorships: '/dashboard/admin/sponsorships',
    organizations: '/dashboard/admin/enti',
    consents:     '/dashboard/admin/consensi', // 8a, passo 5
    accountDeletion: '/dashboard/admin/cancellazione-account', // 8a, passo 10
    // Report evento: percorso con ID dinamico
    // Indirizzo vecchio del report: rimanda a events.report (8a, passo 6)
    eventReport:  (id = ':id') => `/dashboard/admin/events/${id}/report`,
  },

  /* ======================
   * MISC
   * ====================== */
  roadmap:  '/roadmap',
  privacy:  '/privacy',
  // 8a, passo 9: conferma del contatto privacy di un ente, dal link dell'email.
  // Il percorso è scritto anche nel BE (regoleContatti.ts, collegamentoConferma).
  privacyContactConfirm: '/contatto-privacy/conferma',
  notFound: '*',
};
