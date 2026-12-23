// src/components/site/RolePage.jsx
/**
 * Scopo: lo schema comune delle pagine per ruolo (associazioni, imprese, e
 * domani PA o altri), come nel mockup approvato il 22/12/2026 (riquadro
 * «Pagina per associazioni e cooperative», il modello delle pagine per ruolo).
 *
 * Una pagina nuova è un file di testi più poche righe: il disegno è questo.
 *
 * Blocchi, tutti facoltativi tranne apertura e modulo, nell'ordine:
 *   hero      crumb (la porta da cui si arriva), title, lead, cta, secondary
 *   today     «Cosa ottieni oggi»: schede con l'etichetta Oggi
 *   steps     «Come funziona per te»: passi numerati (stringhe o {title,text})
 *   sections  sezioni con un'ancora (id), ciascuna con lead, schede, collegamenti
 *   soon      «In arrivo»: schede con l'etichetta In arrivo (direzione del
 *             prodotto, non promesse con una data)
 *   case      un caso reale: si mostra solo se il testo c'è (serve il consenso
 *             di chi l'ha organizzato, domanda aperta del 22/12)
 *
 * Collegamenti nei testi: { label, to } dove `to` è un indirizzo ("/eventi",
 * "/imprese#dipendenti") oppure una chiave di routes.js ("organizations.request").
 *
 * Props: ns (namespace dei testi), target (valore di «chi sei» del modulo),
 *        page (nome della pagina, per il modulo).
 */
import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { routes } from "@/routes";
import ContactForm from "@/components/site/ContactForm";
import "@/styles/sito.css";

const asList = (v) => (Array.isArray(v) ? v : []);

/** "/eventi" resta com'è; "organizations.request" si cerca in routes.js. */
export function resolveTo(to) {
  if (!to) return null;
  if (to.startsWith("/") || to.startsWith("#")) return to;
  const v = to.split(".").reduce((o, k) => (o ? o[k] : undefined), routes);
  return typeof v === "string" ? v : null;
}

export function SmartLink({ link, className }) {
  const to = resolveTo(link?.to);
  if (!to) return null;
  if (to.startsWith("#")) return <a href={to} className={className}>{link.label}</a>;
  return <Link to={to} className={className}>{link.label}</Link>;
}

function Cards({ items, tag, tagLabel }) {
  return (
    <div className="sito-grid">
      {asList(items).map((c, i) => (
        <div className={`sito-card${tag === "soon" ? " sito-card--soon" : ""}`} key={i}>
          {tag && <span className={`sito-tag sito-tag--${tag}`}>{c.tag || tagLabel}</span>}
          <h3 className="sito-card__title">{c.title}</h3>
          {c.text && <p className="sito-card__text">{c.text}</p>}
          {c.link && <SmartLink link={c.link} className="sito-card__go" />}
        </div>
      ))}
    </div>
  );
}

export function Steps({ items }) {
  return (
    <ol className="sito-steps">
      {asList(items).map((s, i) =>
        typeof s === "string" ? (
          <li key={i}><span className="sito-steps__title">{s}</span></li>
        ) : (
          <li key={i}>
            <span className="sito-steps__title">{s.title}</span>
            {s.text && <span className="sito-steps__text">{s.text}</span>}
          </li>
        )
      )}
    </ol>
  );
}

export default function RolePage({ ns, target = "", page = "" }) {
  const { t } = useTranslation([ns, "components/site/rolePage"], { useSuspense: false });
  const get = (key) => t(key, { returnObjects: true, defaultValue: null });
  const common = (key) => t(key, { ns: "components/site/rolePage" });

  const hero = get("hero") || {};
  const today = get("today");
  const steps = get("steps");
  const sections = asList(get("sections"));
  const soon = get("soon");
  const realCase = get("case");

  let tint = false; // alterna il fondo delle sezioni
  const cls = () => {
    tint = !tint;
    return `sito-section${tint ? "" : " sito-section--tint"}`;
  };

  return (
    <div className="sito-page">
      <section className="sito-hero">
        <div className="container">
          {hero.crumb && (
            <p className="sito-hero__crumb">
              <Link to={`${routes.home}#porte`}>{common("crumbRoot")}</Link> › {hero.crumb}
            </p>
          )}
          <h1 className="sito-hero__title">{hero.title}</h1>
          {hero.lead && <p className="sito-hero__lead">{hero.lead}</p>}
          <div className="sito-hero__actions">
            <a href="#consulenza" className="btn btn-primary">{common("cta")}</a>
            {hero.secondary && <SmartLink link={hero.secondary} className="btn btn-ghost" />}
          </div>
        </div>
      </section>

      {today && (
        <section className={cls()}>
          <div className="container">
            <h2 className="sito-section__title">{today.title || common("todayTitle")}</h2>
            {today.lead && <p className="sito-section__lead">{today.lead}</p>}
            <Cards items={today.items} tag="today" tagLabel={common("today")} />
            {today.note && (
              <p className="sito-note">
                {today.note.text} {today.note.link && <SmartLink link={today.note.link} />}
              </p>
            )}
          </div>
        </section>
      )}

      {steps && (
        <section className={cls()}>
          <div className="container">
            <h2 className="sito-section__title">{steps.title || common("stepsTitle")}</h2>
            {steps.lead && <p className="sito-section__lead">{steps.lead}</p>}
            <Steps items={steps.items} />
            {steps.note && <p className="sito-note">{steps.note}</p>}
          </div>
        </section>
      )}

      {sections.map((s) => (
        <section className={cls()} id={s.id} key={s.id || s.title}>
          <div className="container">
            {s.tag && <span className={`sito-tag sito-tag--${s.tag}`}>{common(s.tag)}</span>}
            <h2 className="sito-section__title">{s.title}</h2>
            {s.lead && <p className="sito-section__lead">{s.lead}</p>}
            {s.items && <Cards items={s.items} />}
            {asList(s.links).length > 0 && (
              <div className="sito-hero__actions">
                {s.links.map((l, i) => (
                  <SmartLink key={i} link={l} className={i === 0 ? "btn btn-primary" : "btn btn-outline"} />
                ))}
              </div>
            )}
          </div>
        </section>
      ))}

      {soon && (
        <section className={cls()}>
          <div className="container">
            <h2 className="sito-section__title">{soon.title || common("soonTitle")}</h2>
            <p className="sito-section__lead">{soon.lead || common("soonLead")}</p>
            <Cards items={soon.items} tag="soon" tagLabel={common("soon")} />
          </div>
        </section>
      )}

      {realCase?.text && (
        <section className={cls()}>
          <div className="container">
            <h2 className="sito-section__title">{common("caseTitle")}</h2>
            <p className="sito-section__lead">{realCase.text}</p>
          </div>
        </section>
      )}

      <ContactForm page={page} defaultTarget={target} />
    </div>
  );
}
