// src/components/site/ContactForm.jsx
/**
 * Scopo: il modulo di contatto unico, al posto dei mailto: delle pagine
 * (FE 2.1, feat/struttura-sito; decisione del 22/12/2026).
 *
 * Perché un modulo e non un mailto: un mailto non si conta, e senza un
 * programma di posta non fa niente (era il difetto di «Inizia ora»).
 *
 * Props:
 *   id             ancora della sezione (default "consulenza")
 *   defaultTarget  valore di «chi sei» già scelto (TARGETS in config/contactForm)
 *   page           da quale pagina arriva la richiesta (campo nascosto)
 *   titleKey, leadKey  chiavi nel namespace components/site/contactForm,
 *                  per titoli diversi da pagina a pagina
 *
 * «Chi sei» si può impostare anche dall'indirizzo: ?chi=pa (lo usa la voce del
 * menu per le pubbliche amministrazioni).
 *
 * Invio: Mautic con mode "no-cors", come il modulo della community: la risposta
 * non si legge, quindi «inviato» vuol dire che la richiesta è partita. Per questo
 * i campi obbligatori su Mautic (nome, email, chi sei) si controllano qui prima
 * dell'invio: un rifiuto di Mautic non lo vedremmo. Si mandano solo i campi che
 * il modulo ha (CONTACT_FORM.fields in config/contactForm.js).
 */
import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { routes } from "@/routes";
import { MAUTIC_BASE, CONTACT_FORM, CHI_SEI_MAUTIC, TARGETS } from "@/config/contactForm";

const HAS = (field) => CONTACT_FORM.fields.includes(field);

export default function ContactForm({
  id = "consulenza",
  defaultTarget = "",
  page = "",
  titleKey = "title",
  leadKey = "lead",
}) {
  const { t } = useTranslation("components/site/contactForm", { useSuspense: false });
  const [params] = useSearchParams();
  const fromUrl = params.get("chi");
  const initialTarget = TARGETS.includes(fromUrl) ? fromUrl : defaultTarget;

  const [form, setForm] = useState({ name: "", email: "", target: initialTarget, message: "" });
  const [state, setState] = useState("idle"); // idle | sending | ok | error | required

  // Se l'indirizzo cambia (?chi=pa da un'altra pagina), si aggiorna la scelta.
  useEffect(() => {
    if (TARGETS.includes(fromUrl)) setForm((f) => ({ ...f, target: fromUrl }));
  }, [fromUrl]);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.target) {
      setState("required");
      return;
    }
    setState("sending");
    const data = new FormData();
    data.append("mauticform[formId]", String(CONTACT_FORM.id));
    data.append("mauticform[formName]", CONTACT_FORM.name);
    data.append("mauticform[nome]", form.name.trim());
    data.append("mauticform[email]", form.email.trim());
    data.append("mauticform[chi_sei]", CHI_SEI_MAUTIC[form.target]);
    if (HAS("cosa_ti_serve")) data.append("mauticform[cosa_ti_serve]", form.message.trim());
    if (HAS("pagina")) data.append("mauticform[pagina]", page);
    try {
      await fetch(`${MAUTIC_BASE}/form/submit?formId=${CONTACT_FORM.id}`, {
        method: "POST",
        body: data,
        mode: "no-cors",
      });
      setState("ok");
      setForm({ name: "", email: "", target: initialTarget, message: "" });
    } catch (err) {
      console.error(err);
      setState("error");
    }
  };

  return (
    <section className="sito-section sito-section--tint" id={id}>
      <div className="container">
        <h2 className="sito-section__title">{t(titleKey)}</h2>
        <p className="sito-section__lead">{t(leadKey)}</p>

        <form className="sito-form" onSubmit={onSubmit} noValidate>
          <div className="sito-form__row">
            <div className="sito-form__field">
              <label htmlFor={`${id}-name`}>{t("fields.name")} *</label>
              <input id={`${id}-name`} name="name" type="text" autoComplete="name"
                value={form.name} onChange={onChange} required />
            </div>
            <div className="sito-form__field">
              <label htmlFor={`${id}-email`}>{t("fields.email")} *</label>
              <input id={`${id}-email`} name="email" type="email" autoComplete="email"
                value={form.email} onChange={onChange} required />
            </div>
          </div>

          <div className="sito-form__field">
            <label htmlFor={`${id}-target`}>{t("fields.target")} *</label>
            <select id={`${id}-target`} name="target" value={form.target} onChange={onChange} required>
              <option value="">{t("targets.choose")}</option>
              {TARGETS.map((v) => (
                <option key={v} value={v}>{t(`targets.${v}`)}</option>
              ))}
            </select>
          </div>

          {HAS("cosa_ti_serve") && (
            <div className="sito-form__field">
              <label htmlFor={`${id}-message`}>{t("fields.message")}</label>
              <textarea id={`${id}-message`} name="message" placeholder={t("fields.messagePlaceholder")}
                value={form.message} onChange={onChange} />
            </div>
          )}

          <p className="sito-form__privacy">
            {t("privacy")} <a href={routes.privacy} target="_blank" rel="noopener noreferrer">{t("privacyLink")}</a>.
          </p>

          {state === "ok" && <p className="sito-form__message sito-form__message--ok" role="status">{t("ok")}</p>}
          {state === "error" && <p className="sito-form__message sito-form__message--error" role="alert">{t("error")}</p>}
          {state === "required" && <p className="sito-form__message sito-form__message--error" role="alert">{t("required")}</p>}

          <button type="submit" className="btn btn-primary" disabled={state === "sending"} aria-busy={state === "sending"}>
            {state === "sending" ? t("sending") : t("submit")}
          </button>
        </form>
      </div>
    </section>
  );
}
