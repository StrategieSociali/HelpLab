// src/pages/HomepageStatic.jsx
/**
 * Scopo: la landing. Dice cos'è HelpLab e smista: non convince, apre le porte.
 *
 * FE 2.1 (feat/struttura-sito, 23/12/2026). Struttura approvata il 22/12
 * (docs/marketing/2026-12-22-struttura-sito-due-buste/confronto.md): approccio
 * misto, le porte si nominano per bisogno e sotto dicono per chi sono; ognuna
 * porta alla pagina del suo ruolo. Testi provvisori dal mockup, da riscrivere
 * con Ester a struttura montata.
 *
 * Blocchi, dall'alto:
 *   1. apertura, senza pulsanti: le porte sono subito sotto
 *   2. le porte (DOORS): una porta in più è una riga in più
 *   3. la fascia dei singoli: corta, non una porta grande
 *   4. come funziona in cinque passi, con cosa HelpLab non fa
 *   5. i numeri di oggi, dallo stesso riepilogo della pagina Impatto
 *   6. il modulo di contatto (consulenza gratuita)
 *
 * Tolti rispetto alla 2.0, e dove sono andati: i tre protagonisti → le porte e
 * le pagine per ruolo; «chi organizza» → /associazioni e /come-funziona; «cosa
 * fa e cosa non fa» → /come-funziona; «dall'investimento al dato» → /imprese.
 * Tolte le citazioni senza autore, la seconda apertura per i cittadini e la
 * tabella «chi fa cosa».
 */

import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "@/api/client";
import { routes } from "@/routes";
import ContactForm from "@/components/site/ContactForm";
import "@/styles/sito.css";

/* Le porte. `soon` = in arrivo: la porta c'è, con l'etichetta, e porta a ciò
   che oggi si può fare (una spiegazione o il modulo). */
const DOORS = [
  { key: "event",     to: routes.site.associations },
  { key: "company",   to: routes.site.business },
  { key: "support",   to: routes.community.sponsorGuide },
  { key: "employees", to: `${routes.site.business}#dipendenti`, soon: true },
  { key: "pa",        to: `${routes.home}?chi=pa#consulenza`, soon: true },
];

const asList = (v) => (Array.isArray(v) ? v : []);

/** Chilogrammi leggibili: sopra la tonnellata in tonnellate. */
function formatKg(kg, lng) {
  const n = Number(kg) || 0;
  const loc = lng?.startsWith("en") ? "en-GB" : "it-IT";
  if (n >= 1000) return `${(n / 1000).toLocaleString(loc, { maximumFractionDigits: 1 })} t`;
  return `${n.toLocaleString(loc, { maximumFractionDigits: 1 })} kg`;
}

export default function HomepageStatic() {
  const { t, i18n } = useTranslation("pages/home", { useSuspense: false });
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .get("/v1/impact/global-summary")
      .then(({ data }) => { if (alive) setSummary(data); })
      .catch(() => { if (alive) setSummaryError(true); });
    return () => { alive = false; };
  }, []);

  const lng = i18n.language;
  const numbers = summary
    ? [
        { key: "validated", value: (summary.total_submissions ?? 0).toLocaleString(lng) },
        { key: "people",    value: (summary.total_volunteers ?? 0).toLocaleString(lng) },
        { key: "co2Saved",  value: formatKg(summary.total_co2_saved_kg, lng) },
        { key: "co2Emitted", value: formatKg(summary.total_co2_emitted_kg, lng) },
      ]
    : [];

  return (
    <div className="sito-page">
      {/* 1) Apertura */}
      <section className="sito-hero">
        <div className="container">
          <h1 className="sito-hero__title">{t("hero.title")}</h1>
          <p className="sito-hero__lead">{t("hero.lead")}</p>
        </div>
      </section>

      {/* 2) Le porte, per bisogno */}
      <section className="sito-section" id="porte">
        <div className="container">
          <h2 className="sito-section__title">{t("doors.title")}</h2>
          <p className="sito-section__lead">{t("doors.lead")}</p>

          <div className="sito-grid">
            {DOORS.map((d) => (
              <Link key={d.key} to={d.to} className={`sito-card${d.soon ? " sito-card--soon" : ""}`}>
                <span className={`sito-tag ${d.soon ? "sito-tag--soon" : "sito-tag--today"}`}>
                  {d.soon ? t("tags.soon") : t("tags.today")}
                </span>
                <h3 className="sito-card__title">{t(`doors.items.${d.key}.title`)}</h3>
                <p className="sito-card__text">{t(`doors.items.${d.key}.text`)}</p>
                <span className="sito-card__go">{t(`doors.items.${d.key}.for`)} →</span>
              </Link>
            ))}

            <Link to={`${routes.home}?chi=altro#consulenza`} className="sito-card sito-card--plain">
              <h3 className="sito-card__title">{t("doors.other.title")}</h3>
              <p className="sito-card__text">{t("doors.other.text")}</p>
              <span className="sito-card__go">{t("doors.other.go")} →</span>
            </Link>
          </div>

          {/* 3) La fascia dei singoli */}
          <div className="sito-strip">
            <span className="sito-strip__label">{t("strip.label")}</span>
            <Link to={routes.events.list}>{t("strip.event")} →</Link>
            <Link to={`${routes.site.participate}#proponi`}>{t("strip.idea")} →</Link>
            <Link to={routes.site.howItWorks}>{t("strip.learn")} →</Link>
          </div>
        </div>
      </section>

      {/* 4) Come funziona */}
      <section className="sito-section sito-section--tint">
        <div className="container">
          <h2 className="sito-section__title">{t("how.title")}</h2>
          <ol className="sito-steps">
            {asList(t("how.steps", { returnObjects: true, defaultValue: [] })).map((s, i) => (
              <li key={i}><span className="sito-steps__title">{s}</span></li>
            ))}
          </ol>
          <p className="sito-note">
            {t("how.note")} <Link to={`${routes.site.howItWorks}#metodo`}>{t("how.method")} →</Link>
          </p>
        </div>
      </section>

      {/* 5) I numeri di oggi */}
      <section className="sito-section">
        <div className="container">
          <h2 className="sito-section__title">{t("numbers.title")}</h2>
          {summaryError ? (
            <p className="sito-section__lead">{t("numbers.error")}</p>
          ) : (
            <div className="sito-numbers" aria-busy={!summary}>
              {(summary ? numbers : [0, 1, 2, 3].map((i) => ({ key: `l${i}` }))).map((n) => (
                <div className="sito-number" key={n.key}>
                  <span className="sito-number__value">{n.value ?? "…"}</span>
                  <span className="sito-number__label">{n.value ? t(`numbers.items.${n.key}`) : "\u00a0"}</span>
                </div>
              ))}
            </div>
          )}
          <p className="sito-note">
            {t("numbers.note")} <Link to={routes.impact.page}>{t("numbers.all")} →</Link>
          </p>
        </div>
      </section>

      {/* 6) Modulo: consulenza gratuita */}
      <ContactForm page="home" />
    </div>
  );
}
