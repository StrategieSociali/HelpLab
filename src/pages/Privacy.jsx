/**
 * /src/pages/Privacy.jsx
 * -----------
 * Pagina informativa sul trattamento dei dati personali (GDPR).
 * Rotta: /privacy (già definita in routes.js)
 *
 * Il testo sta in public/locales/<lingua>/pages/privacy.json (finché manca
 * l'inglese si vede l'italiano): **testo** diventa grassetto, email e siti
 * diventano collegamenti. A ogni revisione sostanziale si aggiorna anche
 * PRIVACY_POLICY_VERSION in Register.jsx.
 *
 * 21/12/2026: titolare Antonio Lazzari, contatti verso gli enti, tempi di
 * conservazione, età minima, Mautic. Da pubblicare in produzione solo con la
 * cancellazione dell'account (8a, passo 10).
 */
import React from "react";
import "../styles/dynamic-pages.css";
import { useTranslation } from "react-i18next";

const LINK = { color: "rgba(255,255,255,0.85)" };
const PARTI = /(\*\*[^*]+\*\*|[\w.-]+@[\w-]+(?:\.[\w-]+)+|(?:www\.garanteprivacy\.it|cloudinary\.com\/privacy|hostinger\.com\/legal\/dpa))/g;

/** Grassetti, email e siti dentro una riga di testo. */
function Testo({ children }) {
  return String(children).split(PARTI).map((x, i) => {
    if (i % 2 === 0) return x;
    if (x.startsWith("**")) return <strong key={i}>{x.slice(2, -2)}</strong>;
    if (x.includes("@")) return <a key={i} href={`mailto:${x}`} style={LINK}>{x}</a>;
    return <a key={i} href={`https://${x}`} target="_blank" rel="noopener noreferrer" style={LINK}>{x}</a>;
  });
}

function Blocco({ b }) {
  if (b.h) return <h3 style={{ fontSize: "1rem", fontWeight: 600, color: "rgba(255,255,255,0.95)", margin: "8px 0 0" }}>{b.h}</h3>;
  if (b.ul) {
    return (
      <ul style={{ paddingLeft: 20, margin: 0 }}>
        {b.ul.map((x, i) => <li key={i} style={{ marginBottom: 8 }}><Testo>{x}</Testo></li>)}
      </ul>
    );
  }
  return <p style={{ margin: 0 }}><Testo>{b.p}</Testo></p>;
}

export default function Privacy() {
  const { t } = useTranslation("pages/privacy", { useSuspense: false });
  const sezioni = t("sections", { returnObjects: true, defaultValue: [] });

  return (
    <section className="page-section page-text page-bg">
      <div className="container" style={{ maxWidth: 780, paddingBottom: 60 }}>
        <header style={{ marginBottom: 40 }}>
          <h1 className="page-title" style={{ marginBottom: 8 }}>{t("title")}</h1>
          <p className="page-subtitle">{t("subtitle")}</p>
          <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.9rem", marginTop: 8 }}>
            {t("updatedLabel")} {t("updated")}
          </p>
        </header>

        {(Array.isArray(sezioni) ? sezioni : []).map((s) => (
          <Section key={s.title} title={s.title}>
            {s.blocks.map((b, i) => <Blocco key={i} b={b} />)}
          </Section>
        ))}
      </div>
    </section>
  );
}

// ─── Componenti strutturali interni ───────────────────────────────────────────
// Usano solo classi e stili già esistenti nel design system.

function Section({ title, children }) {
  return (
    <section style={{ marginBottom: 36 }}>
      <h2
        style={{
          fontSize: "1.2rem",
          fontWeight: 700,
          color: "#ffffff",
          marginBottom: 12,
          paddingBottom: 8,
          borderBottom: "1px solid rgba(255,255,255,0.12)",
        }}
      >
        {title}
      </h2>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 10,
          color: "rgba(255,255,255,0.85)",
          lineHeight: 1.7,
          fontSize: "0.98rem",
        }}
      >
        {children}
      </div>
    </section>
  );
}
