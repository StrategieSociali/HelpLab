// src/components/common/Footer.jsx
/**
 * Scopo: il piè di pagina di tutte le pagine.
 *
 * Dal FE 2.1 (feat/struttura-sito, 23/12/2026) ha tre colonne di collegamenti,
 * come nel mockup approvato il 22/12: HelpLab, Partecipa, Contatti. Qui trova
 * posto ciò che è uscito dal menu principale (Roadmap, Sponsor, Percorsi
 * formativi), a un clic da ogni pagina. Sotto restano copyright e versione.
 */
import React from "react";
import { Link } from "react-router-dom";
import { APP_VERSION } from "@/config/constants";
import { useTranslation } from "react-i18next";
import { routes } from "@/routes";
import "@/styles/sito.css";

const COLUMNS = [
  {
    key: "helplab",
    links: [
      { key: "howItWorks", to: routes.site.howItWorks },
      { key: "impact",     to: routes.impact.page },
      { key: "roadmap",    to: routes.roadmap },
      { key: "sponsors",   to: routes.community.sponsors },
      { key: "github",     href: "https://github.com/StrategieSociali/HelpLab" },
    ],
  },
  {
    key: "participate",
    links: [
      { key: "events",      to: routes.events.list },
      { key: "challenges",  to: routes.dashboard.challenges },
      { key: "propose",     to: `${routes.site.participate}#proponi` },
      { key: "judge",       to: `${routes.site.participate}#giudice` },
      { key: "learning",    to: routes.dashboard.learningPaths },
    ],
  },
  {
    key: "contacts",
    links: [
      { key: "write",   to: `${routes.home}#consulenza` },
      { key: "privacy", to: routes.privacy },
    ],
  },
];

export default function Footer() {
  const { t } = useTranslation("components/common/footer", {
    useSuspense: false, // OBBLIGATORIO: componente globale
  });

  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="sito-footer__cols">
          <div className="sito-footer__col">
            <span className="brand-text">{t("brand.name")}</span>
            <span className="footer-claim">{t("brand.claim")}</span>
          </div>

          {COLUMNS.map((col) => (
            <nav className="sito-footer__col" key={col.key} aria-label={t(`columns.${col.key}`)}>
              <p className="sito-footer__title">{t(`columns.${col.key}`)}</p>
              {col.links.map((l) =>
                l.href ? (
                  <a key={l.key} className="footer-link" href={l.href} target="_blank" rel="noreferrer">
                    {t(`links.${l.key}`)}
                  </a>
                ) : (
                  <Link key={l.key} className="footer-link" to={l.to}>
                    {t(`links.${l.key}`)}
                  </Link>
                )
              )}
            </nav>
          ))}
        </div>

        <div className="footer-copy">
          © {year} {t("copyright")}
        </div>

        <div className="footer-version">
          {t("version.label")}: {APP_VERSION}
        </div>
      </div>
    </footer>
  );
}
