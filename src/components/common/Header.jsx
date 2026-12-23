// src/components/common/Header.jsx
/**
 * Scopo: strutturare l'header del sito
 *
 * Attualmente supporta:
 * - Logo + language switch
 * - Menu utente non registrato
 * - Menu utente registrato
 * - Menu admin controllato (React state, non <details>)
 * - Tasto login/registrati/logout
 *
 * AGGIORNAMENTO sprint events v1.1:
 * - Dropdown "Sfide" rinominato in "Partecipa"
 * - Aggiunta voce "Eventi" nel dropdown "Partecipa"
 * - Aggiunta voce "Gestione eventi" nel menu admin (desktop + mobile)
 * - Chiavi i18n nuove: nav.participate, nav.events
 *   (da aggiungere ai file di traduzione — vedi nota in fondo)
 *
 * AGGIORNAMENTO impact page:
 * - Aggiunta voce "Impatto" nella nav principale (standalone, tra Corsi e Community)
 * - Chiave i18n nuova: nav.impact → "Impatto" (IT) / "Impact" (EN)
 *
 * FIX RC 1.0.7 (invariati):
 * - Admin menu ora controllato da stato (si chiude al click)
 * - Rimossa classe btn-pill (uniformità globale → border-radius: 10px)
 * - Admin menu desktop si chiude al click su link
 * - Admin menu mobile si chiude quando si chiude il burger
 */

import React, { useState, useEffect, useRef } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { routes } from "@/routes";
import { isAdmin } from "@/utils/roles";
import LogoutButton from "@/components/common/LogoutButton";
import { useTranslation } from "react-i18next";
import { startTransition } from "react";

export default function Header() {
  const { t, i18n } = useTranslation("components/common/header", {
    useSuspense: false,
  });

  const { isAuthenticated, user } = useAuth();

  const [menuOpen, setMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [ready, setReady] = useState(false);

  // Sottomenu
  const [partecipaOpen, setPartecipaOpen] = useState(false);
  const [communityOpen, setCommunityOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminDesktopOpen, setAdminDesktopOpen] = useState(false);

  const isAdminUser = isAdmin(user?.role);
  const navigate = useNavigate();

  const toggleMenu = () => {
    setMenuOpen((prev) => {
      if (prev) {
        setPartecipaOpen(false);
        setCommunityOpen(false);
        setAdminOpen(false);
      }
      return !prev;
    });
  };

  // Menu admin desktop: chiusura cliccando FUORI e con Esc (B14).
  //
  // Il pulsante ha sempre alternato correttamente lo stato; mancava ogni altra via
  // d'uscita. Chi lo apriva e poi cliccava altrove non lo vedeva chiudersi, doveva
  // tornare sul pulsante: due clic per chiudere, che è il difetto segnalato.
  //
  // `pointerdown` e non `click`: scatta prima, così il menu è già chiuso quando
  // parte il clic sull'elemento sottostante. Il listener vive solo a menu aperto.
  const adminMenuRef = useRef(null);

  useEffect(() => {
    if (!adminDesktopOpen) return;

    const onPointerDown = (e) => {
      // Dentro il menu (pulsante compreso) non si chiude qui: al pulsante pensa
      // il suo onClick, che deve restare l'alternanza aperto/chiuso.
      if (adminMenuRef.current?.contains(e.target)) return;
      setAdminDesktopOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setAdminDesktopOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [adminDesktopOpen]);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 900;
      setIsMobile(mobile);
      if (!mobile) {
        setMenuOpen(false);
        setPartecipaOpen(false);
        setCommunityOpen(false);
        setAdminOpen(false);
        setAdminDesktopOpen(false);
      }
      setReady(true);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  if (!ready) return null;

  return (
    <header className="site-header">
      <div className="container header-row">

        {/* ── Brand + Language Switch ──────────────────────────────────── */}
        <Link to={routes.home} className="brand-link">
          <strong>{t("brand.title")}</strong>
          <span className="muted small">{t("brand.subtitle")}</span>
          <span className="muted small language-switch">
            <button
              type="button"
              onClick={(e) => { e.preventDefault(); i18n.changeLanguage("it"); }}
              aria-label="Italiano"
              className="lang-btn"
            >
              🇮🇹
            </button>
            <button
              type="button"
              onClick={(e) => { e.preventDefault(); i18n.changeLanguage("en"); }}
              aria-label="English"
              className="lang-btn"
            >
              🇬🇧
            </button>
          </span>
        </Link>

        {/* ── Burger (mobile only) ─────────────────────────────────────── */}
        <button
          className={`burger ${menuOpen ? "open" : ""}`}
          onClick={toggleMenu}
          aria-label={menuOpen ? "Chiudi menu" : "Apri menu"}
          aria-expanded={menuOpen}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        {/* ── Nav principale ───────────────────────────────────────────── */}
        <nav className={`main-nav ${menuOpen ? "open" : ""}`} aria-label="Primary">

          {/* ── Partecipa dropdown (ex Sfide) ────────────────────────── */}
          <div
            className={`sfide-menu ${partecipaOpen ? "open" : ""}`}
            onMouseEnter={() => { if (!isMobile) setPartecipaOpen(true); }}
            onMouseLeave={() => { if (!isMobile) setPartecipaOpen(false); }}
          >
            <span
              className="nav-link"
              onClick={() => { if (isMobile) setPartecipaOpen((prev) => !prev); }}
            >
              {t("nav.participate", "Partecipa")} ▾
            </span>
            <div className="sfide-menu__list">

              {/* Eventi */}
              <NavLink
                to={routes.events.list}
                className="btn"
                onClick={() => { setMenuOpen(false); setPartecipaOpen(false); }}
              >
                {t("nav.events", "Eventi")}
              </NavLink>

              {/* Tutte le sfide */}
              <NavLink
                to={routes.dashboard.challenges}
                className="btn"
                onClick={(e) => {
                  e.preventDefault();
                  setMenuOpen(false);
                  setPartecipaOpen(false);
                  startTransition(() => { navigate(routes.dashboard.challenges); });
                }}
              >
                {t("nav.allChallenges")}
              </NavLink>

              {/* Classifica */}
              <NavLink
                to={routes.leaderboard}
                className="btn"
                onClick={() => { setMenuOpen(false); setPartecipaOpen(false); }}
              >
                {t("nav.leaderboard")}
              </NavLink>

              {/* I miei eventi + Crea evento — solo se autenticato */}
              {isAuthenticated && (
                <>
                  <NavLink
                    to={routes.events.mine}
                    className="btn"
                    onClick={() => { setMenuOpen(false); setPartecipaOpen(false); }}
                  >
                    {t("nav.myEvents", "I miei eventi")}
                  </NavLink>
                  <NavLink
                    to={routes.events.create}
                    className="btn"
                    onClick={() => { setMenuOpen(false); setPartecipaOpen(false); }}
                  >
                    {t("nav.createEvent", "Crea evento")}
                  </NavLink>
                </>
              )}

            </div>
          </div>

          {/* Learning Paths */}
          <NavLink
            to={routes.dashboard.learningPaths}
            className="nav-link"
            onClick={() => setMenuOpen(false)}
          >
            {t("nav.learningPaths")}
          </NavLink>

          {/* ── IMPATTO — voce standalone, pubblica ──────────────────── */}
          {/* Pagina narrativa pubblica: funnel verso adozione alberi.
              Visibile a tutti, autenticati e non. Posizionata tra Corsi
              e Community per massima visibilità senza rompere il flusso. */}
          <NavLink
            to={routes.impact.page}
            className="nav-link"
            onClick={() => setMenuOpen(false)}
          >
            {t("nav.impact", "Impatto")}
          </NavLink>

          {/* Community dropdown */}
          <div
            className={`sfide-menu ${communityOpen ? "open" : ""}`}
            onMouseEnter={() => { if (!isMobile) setCommunityOpen(true); }}
            onMouseLeave={() => { if (!isMobile) setCommunityOpen(false); }}
          >
            <span
              className="nav-link"
              onClick={() => { if (isMobile) setCommunityOpen((prev) => !prev); }}
            >
              {t("nav.community")} ▾
            </span>
            <div className="sfide-menu__list">
              <NavLink
                to={routes.joinHelpLab}
                className="btn"
                onClick={() => { setMenuOpen(false); setCommunityOpen(false); }}
              >
                {t("nav.join")}
              </NavLink>
              <NavLink
                to={routes.info}
                className="btn"
                onClick={() => { setMenuOpen(false); setCommunityOpen(false); }}
              >
                {t("nav.info")}
              </NavLink>
              <NavLink
                to={routes.community.sponsors}
                className="btn"
                onClick={() => { setMenuOpen(false); setCommunityOpen(false); }}
              >
                {t("nav.sponsors")}
              </NavLink>
            </div>
          </div>

          {/* Business */}
          <NavLink
            to={routes.business.packages}
            className="nav-link"
            onClick={() => setMenuOpen(false)}
          >
            {t("nav.business")}
          </NavLink>

          {/* Roadmap */}
          <NavLink
            to={routes.roadmap}
            className="nav-link"
            onClick={() => setMenuOpen(false)}
          >
            {t("nav.roadmap")}
          </NavLink>

          {/* Menu giudice (solo se ruolo judge) */}
          {user?.role === "judge" && (
            <>
              <NavLink
                to="/judge"
                className="nav-link"
                onClick={() => setMenuOpen(false)}
              >
                {t("nav.judge")}
              </NavLink>
              <NavLink
                to={routes.judge.marketplace}
                className="nav-link"
                onClick={() => setMenuOpen(false)}
              >
                Marketplace
              </NavLink>
            </>
          )}

          {/* ── Auth actions MOBILE ──────────────────────────────────── */}
          <div className="nav-auth-actions">
            {isAuthenticated ? (
              <>
                {isAdminUser && (
                  <div className="admin-menu">
                    <button
                      className="btn btn-ghost"
                      onClick={() => setAdminOpen((prev) => !prev)}
                    >
                      {t("auth.admin.label")} {adminOpen ? "▴" : "▾"}
                    </button>
                    {adminOpen && (
                      <div className="admin-menu__list">
                        <NavLink
                          to={routes.admin.proposals}
                          className="btn btn-ghost"
                          onClick={() => { setMenuOpen(false); setAdminOpen(false); }}
                        >
                          {t("auth.admin.proposals")}
                        </NavLink>
                        <NavLink
                          to={routes.admin.coverage}
                          className="btn btn-ghost"
                          onClick={() => { setMenuOpen(false); setAdminOpen(false); }}
                        >
                          Copertura giudici
                        </NavLink>
                        <NavLink
                          to={routes.admin.audit}
                          className="btn btn-ghost"
                          onClick={() => { setMenuOpen(false); setAdminOpen(false); }}
                        >
                          Audit qualità
                        </NavLink>
                        {/* Correzione punti (PM-4, 2/10/2026): l'override in due clic */}
                        <NavLink
                          to={routes.admin.pointsCorrection}
                          className="btn btn-ghost"
                          onClick={() => { setMenuOpen(false); setAdminOpen(false); }}
                        >
                          Correzione punti
                        </NavLink>
                        {/* Gestione eventi */}
                        <NavLink
                          to={routes.admin.events}
                          className="btn btn-ghost"
                          onClick={() => { setMenuOpen(false); setAdminOpen(false); }}
                        >
                          {t("nav.title.adminEvents", "Gestione eventi")}
                        </NavLink>
                        {/* Gestione corsi */}
                        <NavLink
                          to={routes.admin.learningPaths}
                          className="btn btn-ghost"
                          onClick={() => { setMenuOpen(false); setAdminOpen(false); }}
                        >
                          {t("auth.admin.learningPaths", "Gestione corsi")}
                        </NavLink>
                        {/* Gestione sponsorizzazioni */}
                        <NavLink
                          to={routes.admin.sponsorships}
                          className="btn btn-ghost"
                          onClick={() => { setMenuOpen(false); setAdminOpen(false); }}
                        >
                          {t("auth.admin.sponsorships", "Gestione sponsorizzazioni")}
                        </NavLink>
                        {/* Gestione enti (8a) */}
                        <NavLink
                          to={routes.admin.organizations}
                          className="btn btn-ghost"
                          onClick={() => { setMenuOpen(false); setAdminOpen(false); }}
                        >
                          {t("auth.admin.organizations", "Gestione organizzazioni")}
                        </NavLink>
                        {/* Consensi di una persona (8a, passo 5) */}
                        <NavLink
                          to={routes.admin.consents}
                          className="btn btn-ghost"
                          onClick={() => { setMenuOpen(false); setAdminOpen(false); }}
                        >
                          {t("auth.admin.consents", "Consensi di una persona")}
                        </NavLink>
                        {/* Cancellazione di un account (8a, passo 10) */}
                        <NavLink
                          to={routes.admin.accountDeletion}
                          className="btn btn-ghost"
                          onClick={() => { setMenuOpen(false); setAdminOpen(false); }}
                        >
                          {t("auth.admin.accountDeletion", "Cancellazione di un account")}
                        </NavLink>
                      </div>
                    )}
                  </div>
                )}
                <NavLink
                  to={routes.dashboard.challengeCreate}
                  className="btn btn-ghost"
                  onClick={() => setMenuOpen(false)}
                >
                  {t("auth.actions.createChallenge")}
                </NavLink>
                <NavLink
                  to={routes.dashboard.userProfile}
                  className="btn btn-ghost"
                  onClick={() => setMenuOpen(false)}
                >
                  {t("auth.actions.profile")}
                </NavLink>
                <LogoutButton onAfterLogout={() => setMenuOpen(false)} />
              </>
            ) : (
              <>
                <NavLink
                  to={routes.auth.login}
                  className="btn btn-ghost"
                  onClick={(e) => {
                    e.preventDefault();
                    setMenuOpen(false);
                    startTransition(() => { navigate(routes.auth.login); });
                  }}
                >
                  {t("auth.actions.login")}
                </NavLink>
                <NavLink
                  to={routes.auth.register}
                  className="btn btn-outline"
                  onClick={() => setMenuOpen(false)}
                >
                  {t("auth.actions.register")}
                </NavLink>
              </>
            )}
          </div>
        </nav>

        {/* ── Auth actions DESKTOP ─────────────────────────────────────── */}
        <div className="nav-auth-actions desktop-only">
          {isAuthenticated ? (
            <>
              {isAdminUser && (
                <div className="admin-menu" ref={adminMenuRef}>
                  <button
                    className="btn btn-ghost"
                    onClick={() => setAdminDesktopOpen((prev) => !prev)}
                    aria-expanded={adminDesktopOpen}
                    aria-haspopup="true"
                  >
                    {t("auth.admin.label")} {adminDesktopOpen ? "▴" : "▾"}
                  </button>
                  {adminDesktopOpen && (
                    <div className="admin-menu__list">
                      <NavLink
                        to={routes.admin.proposals}
                        className="btn btn-ghost"
                        onClick={() => setAdminDesktopOpen(false)}
                      >
                        {t("auth.admin.proposals")}
                      </NavLink>
                      <NavLink
                        to={routes.admin.coverage}
                        className="btn btn-ghost"
                        onClick={() => setAdminDesktopOpen(false)}
                      >
                        Copertura giudici
                      </NavLink>
                      <NavLink
                        to={routes.admin.audit}
                        className="btn btn-ghost"
                        onClick={() => setAdminDesktopOpen(false)}
                      >
                        Audit qualità
                      </NavLink>
                      {/* Correzione punti (PM-4, 2/10/2026): l'override in due clic */}
                      <NavLink
                        to={routes.admin.pointsCorrection}
                        className="btn btn-ghost"
                        onClick={() => setAdminDesktopOpen(false)}
                      >
                        Correzione punti
                      </NavLink>
                      {/* Gestione eventi */}
                      <NavLink
                        to={routes.admin.events}
                        className="btn btn-ghost"
                        onClick={() => setAdminDesktopOpen(false)}
                      >
                        {t("auth.admin.events", "Gestione eventi")}
                      </NavLink>
                      {/* Gestione corsi */}
                      <NavLink
                        to={routes.admin.learningPaths}
                        className="btn btn-ghost"
                        onClick={() => setAdminDesktopOpen(false)}
                      >
                        {t("auth.admin.learningPaths", "Gestione corsi")}
                      </NavLink>
                      {/* Gestione sponsorizzazioni */}
                      <NavLink
                        to={routes.admin.sponsorships}
                        className="btn btn-ghost"
                        onClick={() => setAdminDesktopOpen(false)}
                      >
                        {t("auth.admin.sponsorships", "Gestione sponsorizzazioni")}
                      </NavLink>
                      {/* Gestione enti (8a) */}
                      <NavLink
                        to={routes.admin.organizations}
                        className="btn btn-ghost"
                        onClick={() => setAdminDesktopOpen(false)}
                      >
                        {t("auth.admin.organizations", "Gestione organizzazioni")}
                      </NavLink>
                      {/* Consensi di una persona (8a, passo 5) */}
                      <NavLink
                        to={routes.admin.consents}
                        className="btn btn-ghost"
                        onClick={() => setAdminDesktopOpen(false)}
                      >
                        {t("auth.admin.consents", "Consensi di una persona")}
                      </NavLink>
                      {/* Cancellazione di un account (8a, passo 10) */}
                      <NavLink
                        to={routes.admin.accountDeletion}
                        className="btn btn-ghost"
                        onClick={() => setAdminDesktopOpen(false)}
                      >
                        {t("auth.admin.accountDeletion", "Cancellazione di un account")}
                      </NavLink>
                    </div>
                  )}
                </div>
              )}
              <NavLink to={routes.dashboard.challengeCreate} className="btn btn-ghost">
                {t("auth.actions.createChallenge")}
              </NavLink>
              <NavLink to={routes.dashboard.userProfile} className="btn btn-ghost">
                {t("auth.actions.profile")}
              </NavLink>
              <LogoutButton />
            </>
          ) : (
            <>
              <NavLink
                to={routes.auth.login}
                className="btn btn-ghost"
                onClick={(e) => {
                  e.preventDefault();
                  startTransition(() => { navigate(routes.auth.login); });
                }}
              >
                {t("auth.actions.login")}
              </NavLink>
              <NavLink to={routes.auth.register} className="btn btn-outline">
                {t("auth.actions.register")}
              </NavLink>
            </>
          )}
        </div>

      </div>
    </header>
  );
}

/*
 * ── NOTE PER L'AGENTE TRADUZIONI ─────────────────────────────────────────────
 *
 * Chiavi NUOVE da aggiungere al namespace "components/common/header":
 *
 *   nav.impact             → "Impatto"          (IT) / "Impact"         (EN)
 *
 * Chiavi già presenti (invariate):
 *   nav.participate        → "Partecipa"         (IT) / "Get involved"   (EN)
 *   nav.events             → "Eventi"            (IT) / "Events"         (EN)
 *   nav.title.adminEvents  → "Gestione eventi"   (IT) / "Manage events"  (EN)
 *   auth.admin.events      → "Gestione eventi"   (IT) / "Manage events"  (EN)
 *   auth.admin.learningPaths  → "Gestione corsi"            (IT) / "Manage courses"       (EN)
 *   auth.admin.sponsorships   → "Gestione sponsorizzazioni" (IT) / "Manage sponsorships"  (EN)
 *   auth.admin.organizations  → "Gestione enti"             (IT) / "Manage organizations" (EN)
 *   auth.admin.consents       → "Consensi di una persona"   (IT) / "A person's consents" (EN)
 *   auth.admin.accountDeletion → "Cancellazione di un account" (IT) / "Account deletion" (EN)
 *
 * Le chiavi con fallback hardcodato (secondo parametro di t()) funzionano
 * già senza aggiornare i file di traduzione — l'aggiornamento è comunque
 * necessario per coerenza e per la versione EN.
 * ─────────────────────────────────────────────────────────────────────────── */
