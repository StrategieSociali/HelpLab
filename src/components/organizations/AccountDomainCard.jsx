// src/components/organizations/AccountDomainCard.jsx
/**
 * Dominio delle email degli account gestiti dall'organizzazione (8b, passo 6a;
 * docs/contesto/porte-chiuse-8b.md, passo 6, proposta 1). Lo scrive il referente, vale solo
 * dopo la conferma di HelpLab (pagina admin delle organizzazioni). Il BE rifiuta il cambio
 * finché esistono account creati con quello di adesso.
 *
 * PROPS: org {{ id, website, account_domain, account_domain_verified }}, onSaved {function}
 */
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { setAccountDomain } from "@/api/organizations.api";

/** Il dominio del sito, come suggerimento: spesso, ma non sempre, è lo stesso delle email. */
function siteDomain(website) {
  try { return new URL(website).hostname.replace(/^www\./, ""); } catch { return ""; }
}

export default function AccountDomainCard({ org, onSaved }) {
  const { t } = useTranslation("pages/organizations", { useSuspense: false });
  const [value, setValue] = useState(org.account_domain ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async (domain) => {
    setBusy(true);
    setError(null);
    try {
      const saved = await setAccountDomain(org.id, domain);
      setValue(saved.account_domain ?? "");
      onSaved(saved);
    } catch (err) {
      setError(err?.response?.data?.error || t("common.genericError"));
    } finally {
      setBusy(false);
    }
  };

  const clean = value.trim().toLowerCase().replace(/^@/, "");
  const state = !org.account_domain ? "none" : org.account_domain_verified ? "verified" : "waiting";

  return (
    <div className="card" style={{ padding: 16, marginTop: 24 }}>
      <h3 className="dynamic-title" style={{ marginTop: 0 }}>{t("domain.title")}</h3>
      <p className="muted">{t("domain.intro")}</p>
      <p style={{ margin: "12px 0" }}>
        {state !== "none" && <strong>{org.account_domain}</strong>}{" "}
        <span className={`chip ${state === "verified" ? "chip-success" : state === "waiting" ? "chip-warning" : "chip-neutral"}`} style={{ whiteSpace: "nowrap" }}>
          {t(`domain.state.${state}`)}
        </span>
      </p>
      <form
        onSubmit={(e) => { e.preventDefault(); if (clean) save(clean); }}
        style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
      >
        <input
          className="control" style={{ flex: "1 1 220px" }} type="text" autoCapitalize="none" spellCheck={false} maxLength={190}
          value={value} onChange={(e) => setValue(e.target.value)} disabled={busy}
          placeholder={siteDomain(org.website) || t("domain.placeholder")} aria-label={t("domain.label")}
        />
        <button type="submit" className="btn btn-outline btn-small" disabled={busy || !clean || clean === org.account_domain}>{t("domain.save")}</button>
        {state !== "none" && (
          <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => save(null)}>{t("domain.remove")}</button>
        )}
      </form>
      {error && <div className="callout error small" role="alert" style={{ marginTop: 8 }}>{error}</div>}
    </div>
  );
}
