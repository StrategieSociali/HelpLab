// src/components/common/Header.jsx
/**
 * Scopo: l'intestazione del sito, con il menu pubblico e quello dell'utente.
 *
 * Struttura (FE 2.1, feat/struttura-sito, 23/12/2026; approccio misto deciso il
 * 22/12 in docs/marketing/2026-12-22-struttura-sito-due-buste/confronto.md):
 * - «Cosa vuoi fare ▾»: quattro colonne per verbo (Misurare, Sostenere,
 *   Partecipare, Capire). Le voci portano alle pagine per ruolo.
 * - «Come funziona»
 * - «Eventi e sfide ▾»: le liste e come si partecipa
 * - «Impatto misurato»: ultima voce, verso la pagina dei numeri
 * - a destra: Accedi e Registrati, oppure «Il mio HelpLab ▾» con le voci del
 *   ruolo, il menu admin e l'area giudice come prima
 *
 * Le voci stanno in siteMenu.js: il componente le disegna, non le elenca.
 * Escono dal menu e passano nel piè di pagina: Percorsi formativi, Roadmap,
 * Sponsor. Esce la Classifica globale (la pagina resta al suo indirizzo).
 *
 * Comportamento dei sottomenu (invariato nella sostanza):
 * - desktop: si aprono al passaggio del mouse e al clic, si chiudono cliccando
 *   fuori o con Esc (B14: prima serviva un secondo clic sul pulsante)
 * - mobile (< 900px): dentro il burger, si aprono e si chiudono al tocco
 */

import React, { useState, useEffect, useRef, startTransition } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { routes } from "@/routes";
import { isAdmin } from "@/utils/roles";
import LogoutButton from "@/components/common/LogoutButton";
import { useTranslation } from "react-i18next";
import { NEEDS_MENU, EVENTS_MENU, USER_MENU } from "@/components/common/siteMenu";
import "@/styles/sito.css";

/* Voci del menu admin: un elenco solo per desktop e mobile (prima erano scritte
   due volte, e le etichette si erano già separate). */
const ADMIN_ITEMS = [
  { to: routes.admin.proposals,        key: "proposals",       fallback: "Gestione proposte" },
  { to: routes.admin.coverage,         label: "Copertura giudici" },
  { to: routes.admin.audit,            label: "Audit qualità" },
  { to: routes.admin.pointsCorrection, label: "Correzione punti" },
  { to: routes.admin.events,           key: "events",          fallback: "Gestione eventi" },
  { to: routes.admin.learningPaths,    key: "learningPaths",   fallback: "Gestione corsi" },
  { to: routes.admin.sponsorships,     key: "sponsorships",    fallback: "Gestione sponsorizzazioni" },
  { to: routes.admin.organizations,    key: "organizations",   fallback: "Gestione organizzazioni" },
  { to: routes.admin.consents,         key: "consents",        fallback: "Consensi di una persona" },
  { to: routes.admin.accountDeletion,  key: "accountDeletion", fallback: "Cancellazione di un account" },
];

export default function Header() {
  const { t, i18n } = useTranslation("components/common/header", {
    useSuspense: false,
  });

  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const isAdminUser = isAdmin(user?.role);

  const [menuOpen, setMenuOpen] = useState(false); // burger (mobile)
  const [isMobile, setIsMobile] = useState(false);
  const [ready, setReady] = useState(false);
  // Sottomenu aperto: "needs" | "events" | "user" | "admin" | null. Uno solo alla volta.
  const [openMenu, setOpenMenu] = useState(null);

  const headerRef = useRef(null);
  // Chiusura ritardata al passaggio del mouse: tra la voce e il riquadro c'è
  // spazio, e uscendo dalla voce il menu si chiudeva prima che il mouse ci
  // arrivasse (staging, 23/12/2026: «Cosa vuoi fare» impossibile da usare).
  const closeTimer = useRef(null);
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const closeAll = () => {
    setOpenMenu(null);
    setMenuOpen(false);
  };

  const toggle = (name) => setOpenMenu((prev) => (prev === name ? null : name));

  // Chiusura cliccando fuori dall'intestazione e con Esc (B14). `pointerdown` e
  // non `click`: il menu è già chiuso quando parte il clic sotto.
  useEffect(() => {
    if (!openMenu) return undefined;
    const onPointerDown = (e) => {
      if (headerRef.current?.contains(e.target)) return;
      setOpenMenu(null);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 900;
      setIsMobile(mobile);
      if (!mobile) {
        setMenuOpen(false);
        setOpenMenu(null);
      }
      setReady(true);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  if (!ready) return null;

  // Su desktop il passaggio del mouse apre e chiude; su mobile solo il tocco.
  const hoverProps = (name) =>
    isMobile
      ? {}
      : {
          onMouseEnter: () => {
            clearTimeout(closeTimer.current);
            setOpenMenu(name);
          },
          onMouseLeave: () => {
            clearTimeout(closeTimer.current);
            closeTimer.current = setTimeout(
              () => setOpenMenu((prev) => (prev === name ? null : prev)),
              250
            );
          },
        };

  const userItems = USER_MENU.filter(
    (it) => (!it.roles || it.roles.includes(user?.role)) && !(it.closedToManaged && user?.managed_by)
  );

  const goLogin = (e) => {
    e.preventDefault();
    closeAll();
    startTransition(() => { navigate(routes.auth.login); });
  };

  /* Una voce con etichetta e riga di spiegazione. Le voci «in arrivo» senza
     indirizzo restano testo. */
  const MenuItem = ({ item }) => {
    const label = t(`nav.items.${item.key}.label`);
    const hint = t(`nav.items.${item.key}.hint`);
    const body = (
      <>
        <span className="sito-menu__label">{label}</span>
        <span className="sito-menu__hint">
          {hint}
          {item.soon && <span className="sito-menu__soon"> · {t("nav.soon")}</span>}
        </span>
      </>
    );
    if (!item.to) return <span className="sito-menu__item sito-menu__item--off">{body}</span>;
    return (
      <Link to={item.to} className="sito-menu__item" onClick={closeAll}>
        {body}
      </Link>
    );
  };

  const AdminList = () => (
    <div className="admin-menu__list">
      {ADMIN_ITEMS.map((it) => (
        <NavLink key={it.to} to={it.to} className="btn btn-ghost" onClick={closeAll}>
          {it.key ? t(`auth.admin.${it.key}`, it.fallback) : it.label}
        </NavLink>
      ))}
    </div>
  );

  const UserList = ({ className }) => (
    <div className={className}>
      {userItems.map((it) => (
        <NavLink key={it.key} to={it.to} className="btn btn-ghost" onClick={closeAll}>
          {t(`user.${it.key}`)}
        </NavLink>
      ))}
      <LogoutButton onAfterLogout={closeAll} />
    </div>
  );

  return (
    <header className="site-header" ref={headerRef}>
      <div className="container header-row">

        {/* ── Marchio e lingua ──────────────────────────────────────────── */}
        <Link to={routes.home} className="brand-link" onClick={closeAll}>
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

        {/* ── Burger (solo mobile) ─────────────────────────────────────── */}
        <button
          className={`burger ${menuOpen ? "open" : ""}`}
          onClick={() => { setMenuOpen((p) => !p); setOpenMenu(null); }}
          aria-label={menuOpen ? t("auth.actions.closeMenu") : t("auth.actions.openMenu")}
          aria-expanded={menuOpen}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        {/* ── Menu principale ──────────────────────────────────────────── */}
        <nav className={`main-nav sito-nav ${menuOpen ? "open" : ""}`} aria-label="Primary">

          {/* Cosa vuoi fare: quattro colonne per verbo */}
          <div className={`sfide-menu sito-menu sito-menu--mega ${openMenu === "needs" ? "open" : ""}`} {...hoverProps("needs")}>
            <button
              type="button"
              className="nav-link sito-menu__trigger"
              aria-expanded={openMenu === "needs"}
              aria-haspopup="true"
              onClick={() => toggle("needs")}
            >
              {t("nav.needs")} {openMenu === "needs" ? "▴" : "▾"}
            </button>
            <div className="sfide-menu__list sito-mega">
              {NEEDS_MENU.map((col) => (
                <div className="sito-mega__col" key={col.key}>
                  <p className="sito-mega__title">{t(`nav.columns.${col.key}`)}</p>
                  {col.items.map((item) => <MenuItem key={item.key} item={item} />)}
                </div>
              ))}
            </div>
          </div>

          <NavLink to={routes.site.howItWorks} className="nav-link" onClick={closeAll}>
            {t("nav.howItWorks")}
          </NavLink>

          {/* Eventi e sfide */}
          <div className={`sfide-menu sito-menu ${openMenu === "events" ? "open" : ""}`} {...hoverProps("events")}>
            <button
              type="button"
              className="nav-link sito-menu__trigger"
              aria-expanded={openMenu === "events"}
              aria-haspopup="true"
              onClick={() => toggle("events")}
            >
              {t("nav.eventsChallenges")} {openMenu === "events" ? "▴" : "▾"}
            </button>
            <div className="sfide-menu__list">
              {EVENTS_MENU.map((it) => (
                <NavLink key={it.key} to={it.to} className="btn" onClick={closeAll}>
                  {t(`nav.events.${it.key}`)}
                </NavLink>
              ))}
            </div>
          </div>

          {/* Area giudice (solo ruolo judge), come prima */}
          {user?.role === "judge" && (
            <>
              <NavLink to={routes.judge.dashboard} className="nav-link" onClick={closeAll}>
                {t("nav.judge")}
              </NavLink>
              <NavLink to={routes.judge.marketplace} className="nav-link" onClick={closeAll}>
                {t("nav.marketplace")}
              </NavLink>
            </>
          )}

          {/* Impatto misurato: ultima voce a destra (decisione del 22/12) */}
          <NavLink to={routes.impact.page} className="nav-link sito-nav__impact" onClick={closeAll}>
            {t("nav.impact")}
          </NavLink>

          {/* ── Azioni dell'account, MOBILE (dentro il burger) ───────────── */}
          <div className="nav-auth-actions">
            {isAuthenticated ? (
              <>
                {isAdminUser && (
                  <div className="admin-menu">
                    <button className="btn btn-ghost" onClick={() => toggle("admin")}>
                      {t("auth.admin.label")} {openMenu === "admin" ? "▴" : "▾"}
                    </button>
                    {openMenu === "admin" && <AdminList />}
                  </div>
                )}
                <p className="sito-mega__title">{t("user.label")}</p>
                <UserList className="sito-user-mobile" />
              </>
            ) : (
              <>
                <NavLink to={routes.auth.login} className="btn btn-ghost" onClick={goLogin}>
                  {t("auth.actions.login")}
                </NavLink>
                <NavLink to={routes.auth.register} className="btn btn-outline" onClick={closeAll}>
                  {t("auth.actions.register")}
                </NavLink>
              </>
            )}
          </div>
        </nav>

        {/* ── Azioni dell'account, DESKTOP ──────────────────────────────── */}
        <div className="nav-auth-actions desktop-only">
          {isAuthenticated ? (
            <>
              {isAdminUser && (
                <div className="admin-menu">
                  <button
                    className="btn btn-ghost"
                    onClick={() => toggle("admin")}
                    aria-expanded={openMenu === "admin"}
                    aria-haspopup="true"
                  >
                    {t("auth.admin.label")} {openMenu === "admin" ? "▴" : "▾"}
                  </button>
                  {openMenu === "admin" && <AdminList />}
                </div>
              )}
              <div className="admin-menu">
                <button
                  className="btn btn-ghost"
                  onClick={() => toggle("user")}
                  aria-expanded={openMenu === "user"}
                  aria-haspopup="true"
                >
                  {t("user.label")} {openMenu === "user" ? "▴" : "▾"}
                </button>
                {openMenu === "user" && <UserList className="admin-menu__list" />}
              </div>
            </>
          ) : (
            <>
              <NavLink to={routes.auth.login} className="btn btn-ghost" onClick={goLogin}>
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
