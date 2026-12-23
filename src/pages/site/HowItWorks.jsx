// src/pages/site/HowItWorks.jsx
/**
 * Scopo: il metodo, per chi deve fidarsi del numero (sponsor, finanziatori,
 * organizzazioni): il ciclo in cinque passi, la convalida di terzi, le fonti,
 * cosa HelpLab fa e cosa non fa, i calcoli su misura.
 * FE 2.1 (feat/struttura-sito), 23/12/2026. I testi vengono dai blocchi della
 * home della 2.0 («cosa fa e cosa non fa», «su misura», «chi organizza»).
 *
 * Ancore usate da menu e pagine: #metodo, #su-misura.
 */
import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { routes } from "@/routes";
import { Steps } from "@/components/site/RolePage";
import ContactForm from "@/components/site/ContactForm";
import "@/styles/sito.css";

const asList = (v) => (Array.isArray(v) ? v : []);

export default function HowItWorks() {
  const { t } = useTranslation("pages/howItWorks", { useSuspense: false });
  const list = (k) => asList(t(k, { returnObjects: true, defaultValue: [] }));

  return (
    <div className="sito-page">
      <section className="sito-hero">
        <div className="container">
          <h1 className="sito-hero__title">{t("hero.title")}</h1>
          <p className="sito-hero__lead">{t("hero.lead")}</p>
        </div>
      </section>

      <section className="sito-section">
        <div className="container">
          <h2 className="sito-section__title">{t("cycle.title")}</h2>
          <Steps items={list("cycle.steps")} />
        </div>
      </section>

      <section className="sito-section sito-section--tint" id="metodo">
        <div className="container">
          <h2 className="sito-section__title">{t("method.title")}</h2>
          <p className="sito-section__lead">{t("method.lead")}</p>
          <div className="sito-grid">
            {list("method.items").map((c, i) => (
              <div className="sito-card" key={i}>
                <h3 className="sito-card__title">{c.title}</h3>
                <p className="sito-card__text">{c.text}</p>
              </div>
            ))}
          </div>
          <p className="sito-note">
            {t("method.numbers")} <Link to={routes.impact.page}>{t("method.numbersLink")} →</Link>
          </p>
        </div>
      </section>

      <section className="sito-section">
        <div className="container">
          <h2 className="sito-section__title">{t("scope.title")}</h2>
          <div className="sito-pair">
            <div className="sito-card">
              <h3 className="sito-card__title">{t("scope.does.title")}</h3>
              <p className="sito-card__text">{t("scope.does.text")}</p>
            </div>
            <div className="sito-card">
              <h3 className="sito-card__title">{t("scope.doesnt.title")}</h3>
              <p className="sito-card__text">{t("scope.doesnt.text")}</p>
            </div>
          </div>
          <p className="sito-note">{t("scope.note")}</p>
        </div>
      </section>

      <section className="sito-section sito-section--tint" id="su-misura">
        <div className="container">
          <h2 className="sito-section__title">{t("custom.title")}</h2>
          <p className="sito-section__lead">{t("custom.text")}</p>
          <p className="sito-note">
            {t("custom.roadmap")} <Link to={routes.roadmap}>{t("custom.roadmapLink")} →</Link>
          </p>
        </div>
      </section>

      <ContactForm page="come-funziona" />
    </div>
  );
}
