// src/components/organizations/ManagedAccounts.jsx
/**
 * Creazione degli account gestiti dall'organizzazione, per esempio quelli scolastici
 * (8b, passo 6a; docs/contesto/porte-chiuse-8b.md, passo 6, proposte 3-6).
 * Sta sotto l'elenco dei partecipanti di un evento a porte chiuse: si incollano le email,
 * il BE risponde riga per riga e gli inviti partono da soli.
 *
 * Si mostra solo a chi può creare (referente, operatore che lavora nell'evento): il BE lo
 * dice con `managed` nella lettura dell'elenco.
 *
 * PROPS:
 *   eventId      {number|string}
 *   managed      {{ domain: string|null, verified: boolean }}
 *   pendingCount {number}  account che aspettano il primo accesso
 *   onChanged    {function}  rilegge l'elenco
 */
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { createManagedAccounts, resendManagedInvites } from "@/api/organizations.api";

const MAX_EMAILS = 50; // come nel backend: services/account/accountGestiti.ts
const GOOD = ["created", "added", "already_in"];

const splitEmails = (text) => [...new Set(text.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))];

export default function ManagedAccounts({ eventId, managed, pendingCount, onChanged }) {
  const { t } = useTranslation("pages/organizations", { useSuspense: false });
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState(null);
  const [notice, setNotice] = useState(null); // { type, text }

  const emails = splitEmails(text);
  const run = async (fn) => {
    setBusy(true);
    setNotice(null);
    try {
      await fn();
    } catch (err) {
      setNotice({ type: "error", text: err?.response?.data?.error || t("common.genericError") });
    } finally {
      await onChanged();
      setBusy(false);
    }
  };

  const create = () => run(async () => {
    const res = await createManagedAccounts(eventId, emails);
    setResults(res.items);
    // restano nella casella solo le email da correggere
    setText(res.items.filter((i) => !GOOD.includes(i.result)).map((i) => i.email).join("\n"));
  });

  const resendAll = () => run(async () => {
    const r = await resendManagedInvites(eventId);
    setNotice({ type: r.sent > 0 ? "success" : "neutral", text: t("managed.resent", { count: r.sent }) + (r.too_soon ? ` ${t("managed.tooSoon", { count: r.too_soon })}` : "") });
  });

  return (
    <div style={{ margin: "16px 0", borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 12 }}>
      <h4 style={{ margin: "0 0 4px" }}>{t("managed.title")}</h4>
      {!managed.verified ? (
        <p className="small muted">{t(managed.domain ? "managed.waiting" : "managed.noDomain", { domain: managed.domain })}</p>
      ) : (
        <>
          <p className="small muted" style={{ marginTop: 0 }}>{t("managed.intro", { domain: managed.domain })}</p>
          <textarea
            className="control control-multiline"
            rows={6}
            style={{ width: "100%" }}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("managed.placeholder", { domain: managed.domain })}
            aria-label={t("managed.label")}
            disabled={busy}
          />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
            <button type="button" className="btn btn-primary btn-small" disabled={busy || emails.length === 0 || emails.length > MAX_EMAILS} onClick={create}>
              {busy ? t("managed.creating") : t("managed.create", { count: emails.length })}
            </button>
            {emails.length > MAX_EMAILS && <span className="small">{t("managed.tooMany", { max: MAX_EMAILS })}</span>}
          </div>
        </>
      )}

      {results && (
        <div role="status" style={{ marginTop: 10 }}>
          <ul className="small" style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 4 }}>
            {results.map((r) => (
              <li key={r.email} style={{ overflowWrap: "anywhere" }}>
                <span aria-hidden="true">{GOOD.includes(r.result) ? "✓" : "✗"}</span> <strong>{r.email}</strong>: {t(`managed.results.${r.result}`, { domain: managed.domain })}
              </li>
            ))}
          </ul>
        </div>
      )}

      {pendingCount > 0 && (
        <button type="button" className="btn btn-outline btn-small" style={{ marginTop: 10 }} disabled={busy} onClick={resendAll}>
          {t("managed.resendAll", { count: pendingCount })}
        </button>
      )}
      {notice && <div className={`callout ${notice.type} small`} role="status" style={{ marginTop: 8 }}>{notice.text}</div>}
    </div>
  );
}
