// src/pages/site/Participate.jsx
/**
 * Scopo: la pagina dei singoli. Trova un evento o una sfida, proponi un'idea
 * per il tuo quartiere, candidati come giudice o formatore, iscriviti alla
 * community. Prende il posto di /unisciti, che ora rimanda qui.
 * FE 2.1 (feat/struttura-sito), 23/12/2026.
 *
 * Ancore usate dal menu e dalla landing: #eventi, #sfide, #proponi, #giudice,
 * #iscriviti. Il modulo si apre con gli interessi già spuntati se l'indirizzo
 * ha ?interesse=<valore Mautic> (es. dal pulsante della sezione «Proponi»).
 *
 * Il singolo ha un percorso corto: chi vuole partecipare va dritto agli eventi
 * (il percorso più frequente parte dal QR dell'evento e non passa di qui).
 * «Sostenere un progetto» non sta più qui: è per le imprese, che hanno la loro
 * pagina.
 */
import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { routes } from "@/routes";
import CommunityForm from "@/components/site/CommunityForm";
import "@/styles/sito.css";

const asList = (v) => (Array.isArray(v) ? v : []);
const MAUTIC_INTERESTS = ["volontario", "proponer", "aspirante_giudice", "aspirante_formatore", "aspirante_sponsor"];

export default function Participate() {
  const { t } = useTranslation("pages/participate", { useSuspense: false });
  const [params] = useSearchParams();
  const preselect = (params.get("interesse") || "")
    .split(",")
    .filter((v) => MAUTIC_INTERESTS.includes(v));

  return (
    <div className="sito-page">
      <section className="sito-hero">
        <div className="container">
          <h1 className="sito-hero__title">{t("hero.title")}</h1>
          <p className="sito-hero__lead">{t("hero.lead")}</p>
          <div className="sito-hero__actions">
            <Link to={routes.events.list} className="btn btn-primary">{t("hero.events")}</Link>
            <Link to={routes.dashboard.challenges} className="btn btn-ghost">{t("hero.challenges")}</Link>
          </div>
        </div>
      </section>

      {/* Partecipare: eventi e sfide */}
      <section className="sito-section">
        <div className="container">
          <h2 className="sito-section__title">{t("join.title")}</h2>
          <div className="sito-grid">
            <Link to={routes.events.list} className="sito-card" id="eventi">
              <h3 className="sito-card__title">{t("join.events.title")}</h3>
              <p className="sito-card__text">{t("join.events.text")}</p>
              <span className="sito-card__go">{t("join.events.go")} →</span>
            </Link>
            <Link to={routes.dashboard.challenges} className="sito-card" id="sfide">
              <h3 className="sito-card__title">{t("join.challenges.title")}</h3>
              <p className="sito-card__text">{t("join.challenges.text")}</p>
              <span className="sito-card__go">{t("join.challenges.go")} →</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Proporre un'idea */}
      <section className="sito-section sito-section--tint" id="proponi">
        <div className="container">
          <h2 className="sito-section__title">{t("propose.title")}</h2>
          <p className="sito-section__lead">{t("propose.text")}</p>
          <div className="sito-hero__actions">
            <Link to={`${routes.site.participate}?interesse=proponer#iscriviti`} className="btn btn-primary">
              {t("propose.form")}
            </Link>
            <Link to={routes.events.create} className="btn btn-outline">{t("propose.create")}</Link>
          </div>
          <p className="sito-note">{t("propose.note")}</p>
        </div>
      </section>

      {/* Giudici e formatori */}
      <section className="sito-section" id="giudice">
        <div className="container">
          <h2 className="sito-section__title">{t("judge.title")}</h2>
          <div className="sito-pair">
            <div className="sito-card">
              <h3 className="sito-card__title">{t("judge.judge.title")}</h3>
              <p className="sito-card__text">{t("judge.judge.text")}</p>
            </div>
            <div className="sito-card">
              <h3 className="sito-card__title">{t("judge.trainer.title")}</h3>
              <p className="sito-card__text">{t("judge.trainer.text")}</p>
            </div>
          </div>
          <div className="sito-hero__actions">
            <Link to={`${routes.site.participate}?interesse=aspirante_giudice,aspirante_formatore#iscriviti`} className="btn btn-primary">
              {t("judge.form")}
            </Link>
          </div>
        </div>
      </section>

      {/* Iscrizione alla community (Mautic, modulo 1) */}
      <section className="sito-section sito-section--tint">
        <div className="container">
          <h2 className="sito-section__title">{t("signup.title")}</h2>
          <ul className="sito-section__lead sito-list">
            {asList(t("signup.items", { returnObjects: true, defaultValue: [] })).map((it, i) => (
              <li key={i}>{it}</li>
            ))}
          </ul>
          <CommunityForm id="iscriviti" preselect={preselect} />
          <p className="sito-note">
            {t("signup.account")} <Link to={routes.auth.register}>{t("signup.accountLink")} →</Link>
          </p>
        </div>
      </section>

      {/* Per chi non è un singolo */}
      <section className="sito-section">
        <div className="container">
          <div className="sito-strip">
            <span className="sito-strip__label">{t("others.label")}</span>
            <Link to={routes.site.associations}>{t("others.organize")} →</Link>
            <Link to={routes.site.business}>{t("others.company")} →</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
