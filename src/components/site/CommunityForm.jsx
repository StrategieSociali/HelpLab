// src/components/site/CommunityForm.jsx
/**
 * Scopo: il modulo della community su Mautic (formId 1, «community»), quello
 * della vecchia pagina Unisciti, portato nella pagina Partecipa (FE 2.1).
 *
 * ⚠️ Le chiavi "mauticform[...]" e i valori degli interessi sono il CONTRATTO
 * con Mautic: non tradurli né rinominarli. Il modulo pubblico su
 * community.helplab.space/form/1 ha questi campi: nome, email,
 * aree_di_interesse (volontario, proponer, aspirante_formatore,
 * aspirante_giudice, aspirante_sponsor), iscriviti_alla_newsletter.
 *
 * Props:
 *   id         ancora della sezione
 *   preselect  interessi già spuntati (es. ["proponer"] quando si arriva da #proponi)
 */
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { routes } from "@/routes";
import { MAUTIC_BASE, COMMUNITY_FORM } from "@/config/contactForm";

const INTERESTS = ["volontario", "proponer", "aspirante_giudice", "aspirante_formatore", "aspirante_sponsor"];

export default function CommunityForm({ id = "iscriviti", preselect = [] }) {
  const { t } = useTranslation("pages/participate", { useSuspense: false });
  const [form, setForm] = useState({ name: "", email: "", interests: preselect, newsletter: false });
  const [state, setState] = useState("idle"); // idle | sending | ok | error | required

  // Arrivando da un'ancora diversa cambiano gli interessi già spuntati.
  const preKey = preselect.join(",");
  useEffect(() => {
    setForm((f) => ({ ...f, interests: preKey ? preKey.split(",") : [] }));
  }, [preKey]);

  const toggleInterest = (v) =>
    setForm((f) => {
      const s = new Set(f.interests);
      s.has(v) ? s.delete(v) : s.add(v);
      return { ...f, interests: Array.from(s) };
    });

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      setState("required");
      return;
    }
    setState("sending");
    try {
      const data = new FormData();
      data.append("mauticform[formId]", String(COMMUNITY_FORM.id));
      data.append("mauticform[formName]", COMMUNITY_FORM.name);
      data.append("mauticform[nome]", form.name.trim());
      data.append("mauticform[email]", form.email.trim());
      form.interests.forEach((v) => data.append("mauticform[aree_di_interesse][]", v));
      if (form.newsletter) data.append("mauticform[iscriviti_alla_newsletter][]", "newsletter");
      await fetch(`${MAUTIC_BASE}/form/submit?formId=${COMMUNITY_FORM.id}`, {
        method: "POST",
        body: data,
        mode: "no-cors",
      });
      setState("ok");
      setForm({ name: "", email: "", interests: [], newsletter: false });
    } catch (err) {
      console.error(err);
      setState("error");
    }
  };

  return (
    <form className="sito-form" id={id} onSubmit={onSubmit} noValidate>
      <div className="sito-form__row">
        <div className="sito-form__field">
          <label htmlFor={`${id}-name`}>{t("form.name")} *</label>
          <input id={`${id}-name`} type="text" autoComplete="name" value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
        </div>
        <div className="sito-form__field">
          <label htmlFor={`${id}-email`}>{t("form.email")} *</label>
          <input id={`${id}-email`} type="email" autoComplete="email" value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required />
        </div>
      </div>

      <fieldset className="sito-form__field" style={{ border: 0, padding: 0 }}>
        <legend style={{ fontWeight: 600, marginBottom: 6 }}>{t("form.interests")}</legend>
        <div className="sito-checks">
          {INTERESTS.map((v) => (
            <label key={v}>
              <input type="checkbox" checked={form.interests.includes(v)} onChange={() => toggleInterest(v)} />
              <span>{t(`form.interest.${v}`)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="sito-form__field sito-checks">
        <label>
          <input type="checkbox" checked={form.newsletter}
            onChange={(e) => setForm((f) => ({ ...f, newsletter: e.target.checked }))} />
          <span>{t("form.newsletter")}</span>
        </label>
      </div>

      <p className="sito-form__privacy">
        {t("form.privacy")} <a href={routes.privacy} target="_blank" rel="noopener noreferrer">{t("form.privacyLink")}</a>.
      </p>

      {state === "ok" && <p className="sito-form__message sito-form__message--ok" role="status">{t("form.ok")}</p>}
      {state === "error" && <p className="sito-form__message sito-form__message--error" role="alert">{t("form.error")}</p>}
      {state === "required" && <p className="sito-form__message sito-form__message--error" role="alert">{t("form.required")}</p>}

      <button type="submit" className="btn btn-primary" disabled={state === "sending"} aria-busy={state === "sending"}>
        {state === "sending" ? t("form.sending") : t("form.submit")}
      </button>
    </form>
  );
}
