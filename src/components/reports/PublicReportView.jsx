// src/components/reports/PublicReportView.jsx
/**
 * Il report pubblico di un evento a porte chiuse (8b, passo 7b; docs/contesto/
 * porte-chiuse-8b.md, scelta 8). Lo stesso componente nella pagina pubblica e
 * nell'anteprima del referente: chi pubblica vede esattamente ciò che uscirà.
 *
 * Una misura `null` ha dietro meno di 5 persone: si scrive, non si finge che sia zero.
 *
 * PROPS: report {Object} la copia fissa del BE; `title.comune` può mancare in anteprima.
 */
import React from "react";
import { useTranslation } from "react-i18next";
import styles from "../../styles/PublicReport.module.css";

const MISURE = [
  ["co2_saved_kg", "kg"], ["co2_emitted_kg", "kg"], ["km", "km"],
  ["volunteer_hours", "h"], ["social_value_eur", "€"], ["people_reached", ""],
];

export default function PublicReportView({ report }) {
  const { t, i18n } = useTranslation("pages/publicReport", { useSuspense: false });
  const lingua = i18n.language?.startsWith("en") ? "en-GB" : "it-IT";
  const num = (n) => Number(n).toLocaleString(lingua, { maximumFractionDigits: 1 });
  const valore = (v, unita) => (v === null ? t("hidden") : `${num(v)}${unita ? ` ${unita}` : ""}`);
  // Si mostrano le misure che in questo evento esistono: diverse da zero, o nascoste
  const usate = MISURE.filter(([k]) => report.totals[k] !== 0);
  const { kind, comune, period } = report.title;

  return (
    <article className={styles.report}>
      <header className={styles.header}>
        <p className={styles.kicker}>{t("kicker")}</p>
        <h1 className={styles.title}>
          {[t(`title.${kind ?? "other"}`), comune || t("title.noComune"), period].join(", ")}
        </h1>
        {report.organization && <p className={styles.org}>{report.organization}</p>}
        {report.published_at && (
          <p className={styles.muted}>
            {t("publishedAt", { date: new Date(report.published_at).toLocaleDateString(lingua, { day: "numeric", month: "long", year: "numeric" }) })}
          </p>
        )}
      </header>

      <section>
        <h2>{t("summary")}</h2>
        <dl className={styles.stats}>
          <div><dt>{t("participants")}</dt><dd>{num(report.participants)}</dd></div>
          <div><dt>{t("contributions")}</dt><dd>{num(report.contributions)}</dd></div>
          {usate.map(([k, u]) => (
            <div key={k}>
              <dt>{t(`measures.${k}`)}</dt>
              <dd className={report.totals[k] === null ? styles.hidden : undefined}>{valore(report.totals[k], u)}</dd>
            </div>
          ))}
        </dl>
        {report.trees_equivalent > 0 && <p>{t("treesEquivalent", { count: report.trees_equivalent })}</p>}
        {report.trees_to_absorb > 0 && <p>{t("treesToAbsorb", { count: report.trees_to_absorb })}</p>}
      </section>

      <section>
        <h2>{t("activities")}</h2>
        <div className={styles.activities}>
          {report.activities.map((a) => (
            <div key={a.type} className={styles.activity}>
              <h3>{t(`types.${a.type}`)}</h3>
              <dl>
                <div><dt>{t("participants")}</dt><dd>{num(a.participants)}</dd></div>
                <div><dt>{t("contributions")}</dt><dd>{num(a.contributions)}</dd></div>
                {usate.filter(([k]) => a[k] !== 0).map(([k, u]) => (
                  <div key={k}>
                    <dt>{t(`measures.${k}`)}</dt>
                    <dd className={a[k] === null ? styles.hidden : undefined}>{valore(a[k], u)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>

      {report.sponsors.length > 0 && (
        <section>
          <h2>{t("sponsors")}</h2>
          <p>{report.sponsors.join(", ")}</p>
        </section>
      )}

      <footer className={styles.notes}>
        <p>{t("notes.approved")}</p>
        <p>{t("notes.threshold", { n: report.threshold })}</p>
        <p>{t("notes.neutrality")}</p>
        <p>HelpLab, helplab.space</p>
      </footer>
    </article>
  );
}
