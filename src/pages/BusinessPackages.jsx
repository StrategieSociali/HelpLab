// src/pages/BusinessPackages.jsx
/**
 * Scopo: presentare le modalità di collaborazione con HelpLab
 *
 * Principi:
 * - Gerarchia visiva chiara (featured vs standard services)
 * - Orientato al valore per l'azienda
 * - CTA soft e istituzionale
 * - Stili dedicati e namespaced (.business-*)
 * - Testi in public/locales/<lingua>/pages/businessPackages.json (1/12/2026:
 *   prima erano scritti qui, solo in italiano)
 * - Ciò che non è ancora prodotto sta in 'next', sotto l'etichetta "In roadmap"
 */

import React from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import "./../styles/businesspackages.css";

/* Una scheda: 'items' = oggi in produzione, 'next' = in roadmap.
   Le voci in roadmap si mostrano a parte, con la loro etichetta,
   perché nessuno le scambi per servizi già attivi. */
function PackageCard({ card, featured, nextLabel }) {
  const items = Array.isArray(card.items) ? card.items : [];
  const next = Array.isArray(card.next) ? card.next : [];
  return (
    <div className={`business-card${featured ? " business-card--featured" : ""}`}>
      <div className="business-card__icon">{card.icon}</div>
      <h3 className="business-card__title">{card.title}</h3>
      {featured && <hr className="business-card__divider" />}
      <div className="business-card__content">
        {items.map((item, i) => (
          <p className="business-card__item" key={i}>{item}</p>
        ))}
        {next.length > 0 && (
          <div className="business-card__next">
            <p className="business-card__next-label">{nextLabel}</p>
            {next.map((item, i) => (
              <p className="business-card__item business-card__item--next" key={i}>{item}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function BusinessPackages() {
  const navigate = useNavigate();

  const { t } = useTranslation("pages/businessPackages", {
    useSuspense: false,
  });

  const list = (key) => {
    const v = t(key, { returnObjects: true, defaultValue: [] });
    return Array.isArray(v) ? v : [];
  };

  const mailtoHref = `mailto:info@helplab.space?subject=${encodeURIComponent(
    t("mailto.subject")
  )}&body=${encodeURIComponent(t("mailto.body"))}`;

  return (
    <section className="page-section page-bg page-text">
      <div className="container">
        {/* ================= HERO ================= */}
        <header className="business-header">
          <h1 className="business-title">{t("hero.title")}</h1>
          <p className="business-subtitle">{t("hero.subtitle")}</p>
        </header>

        {/* ================= SERVIZI PRINCIPALI (Featured) ================= */}
        <div className="business-grid business-grid--featured">
          {list("featured").map((card, i) => (
            <PackageCard key={i} card={card} featured nextLabel={t("nextLabel")} />
          ))}
        </div>

        {/* ================= ALTRI SERVIZI (Standard) ================= */}
        <div className="business-grid business-grid--services">
          {list("services").map((card, i) => (
            <PackageCard key={i} card={card} nextLabel={t("nextLabel")} />
          ))}
        </div>

        {/* ================= CTA ================= */}
        <div className="business-cta">
          <h2 className="business-cta__title">{t("cta.title")}</h2>
          <p className="business-cta__subtitle">{t("cta.subtitle")}</p>
          <div className="business-cta__actions">
            <a className="btn btn-primary" href={mailtoHref}>
              {t("actions.requestDiscussion")}
            </a>
            <Link to="/sponsors" className="btn btn-outline">
              {t("actions.viewSponsors")}
            </Link>
            <button
              className="btn btn-outline"
              onClick={() => navigate("/challenges")}
            >
              {t("actions.exploreChallenges")}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
