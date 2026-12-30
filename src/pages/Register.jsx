// src/pages/Register.jsx
/**
 * Scopo: permettere la registrazione degli utenti
 *
 * Attualmente supporta:
 * - Registrazione con presa visione della Privacy Policy e dichiarazione dei 18 anni
 *   (21/12/2026: niente «acconsento al trattamento», la base è il contratto)
 * - Nome di fantasia già scritto nel nickname (8b, passo 6a): si tiene, si cambia o se ne
 *   chiede un altro. Se la proposta non arriva, il campo resta vuoto come prima.
 *
 * Classi CSS usate da styles.css:
 *   .registration-form, .form-group, .submit-button,
 *   .checkbox-single, .form-message--error, .btn, .btn-outline
 */

import React, { useEffect, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useTranslation } from "react-i18next";
import { suggestNickname } from "@/api/password.api";
import { routes } from "@/routes";

// Versione della privacy policy accettata alla registrazione (formato YYYY-MM).
// AGGIORNARE a ogni revisione sostanziale della policy (coerente con Privacy.jsx).
const PRIVACY_POLICY_VERSION = "2027-01-v3";

export default function Register() {
  const { t } = useTranslation("pages/register", {
    useSuspense: false, // OBBLIGATORIO: pagina raggiunta da click
  });

  const navigate = useNavigate();
  const { register } = useAuth();

  const [form, setForm] = useState({
    email: "",
    password: "",
    nickname: "",
    privacy_consent: false,
  });

  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState(null);

  // La proposta non deve mai scrivere sopra a ciò che la persona ha già scritto
  const touched = useRef(false);
  useEffect(() => {
    let alive = true;
    suggestNickname()
      .then((n) => { if (alive && n && !touched.current) setForm((f) => ({ ...f, nickname: n })); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const another = async () => {
    try {
      const n = await suggestNickname();
      if (n) setForm((f) => ({ ...f, nickname: n }));
    } catch { /* resta il nome che c'è */ }
  };

  const onChange = (e) => {
    if (e.target.name === "nickname") touched.current = true;
    const { name, type, value, checked } = e.target;
    setForm({ ...form, [name]: type === "checkbox" ? checked : value });
  };

  const validateNickname = (nickname) => {
    const nicknameRegex = /^[a-zA-Z0-9_-]{3,40}$/;
    return nicknameRegex.test(nickname);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setErrorCode(null);

    if (!validateNickname(form.nickname)) {
      setErrorCode("invalid_nickname");
      return;
    }

    setBusy(true);
    try {
      await register({
        email: form.email,
        password: form.password,
        nickname: form.nickname,
        // Il checkbox è required nel form: se si arriva qui il consenso è dato
        privacy_consent: true,
        privacy_policy_version: PRIVACY_POLICY_VERSION,
      });
      navigate("/benvenuto");
    } catch (error) {
      console.error(error);

      const status = error?.response?.status;
      // Il BE distingue i due conflitti ("email already in use" / "nickname
      // already in use"): dirlo all'utente, altrimenti deve indovinare quale
      // dei due campi cambiare.
      const beError = String(error?.response?.data?.error || "");

      if (!error?.response) {
        // Nessuna risposta HTTP: server irraggiungibile, rete caduta o CORS.
        // NON dire "controlla i dati": i dati possono essere perfetti.
        setErrorCode("network");
      } else if (status === 409) {
        if (beError.includes("nickname")) setErrorCode("conflict_nickname");
        else if (beError.includes("email")) setErrorCode("conflict_email");
        else setErrorCode("conflict");
      } else if (status === 400) {
        setErrorCode("invalid_data");
      } else if (status === 429) {
        setErrorCode("rate_limit");
      } else if (status >= 500) {
        setErrorCode("server");
      } else {
        setErrorCode("generic");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="registration-form">
      <div className="container">

        <h1 className="page-title">
          {t("title")}
        </h1>

        {/* Messaggio di errore — usa classe esistente in styles.css */}
        {errorCode && (
          <div className="registration-form form-message form-message--error">
            {t(`errors.${errorCode}`, {
              defaultValue: t("errors.generic"),
            })}
            {errorCode === "conflict_email" && (
              <>{" "}<Link to={routes.auth.forgotPassword} style={{ color: "inherit", textDecoration: "underline", fontWeight: 600 }}>{t("errors.forgotLink")}</Link></>
            )}
          </div>
        )}

        <form onSubmit={onSubmit} className="registration-form">

          {/* Campo "Nome" rimosso il 4/8/2026 (decisione PM). Era raccolto e poi
              scartato in silenzio: `registerSchema` lato BE non prevede `name`, e
              lo `username` veniva derivato dal prefisso dell'email. Il nome reale
              servirà solo quando ci sarà il redeem dei punti (verifica incrociata
              con l'esercente); finché non serve, non si chiede — meno frizione in
              registrazione e minimizzazione dei dati (GDPR art. 5.1.c).
              Per la personalizzazione delle newsletter si usa il nickname. */}

          <div className="form-group">
            <label htmlFor="nickname">{t("nickname.label")}</label>
            <input
              id="nickname"
              name="nickname"
              type="text"
              placeholder={t("nickname.placeholder")}
              value={form.nickname}
              onChange={onChange}
              required
              autoComplete="off"
              aria-describedby="nickname_hint"
            />
            <small id="nickname_hint" className="muted">{t("nickname.hint")}</small>
            <div>
              <button type="button" className="btn btn-outline btn-small" style={{ marginTop: 8 }} onClick={another} disabled={busy}>
                {t("nickname.another")}
              </button>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="email">{t("email.label")}</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder={t("email.placeholder")}
              value={form.email}
              onChange={onChange}
              required
              autoComplete="email"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">{t("password.label")}</label>
            <input
              id="password"
              name="password"
              type="password"
              placeholder={t("password.placeholder")}
              value={form.password}
              onChange={onChange}
              required
              autoComplete="new-password"
            />
          </div>

          {/*
            Privacy Policy letta e almeno 18 anni — obbligatorio per procedere.
            Usa .checkbox-single già definita in styles.css:
            layout flex, checkbox a sinistra, testo a destra, sfondo glass.
          */}
          <div className="form-group">
            <div className="checkbox-single">
              <input
                id="privacy_consent"
                name="privacy_consent"
                type="checkbox"
                checked={form.privacy_consent}
                onChange={onChange}
                required
              />
              <label htmlFor="privacy_consent">
                {t("consent.before")}{" "}
                <a href="/privacy" target="_blank" rel="noopener noreferrer">
                  {t("consent.link")}
                </a>{" "}
                {t("consent.after")}
              </label>
            </div>
          </div>

          <button
            className="submit-button"
            type="submit"
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? t("actions.creating") : t("actions.submit")}
          </button>

          <div className="form-group" style={{ marginTop: "1rem", textAlign: "center" }}>
            <Link className="btn btn-outline" to="/login">
              {t("actions.loginLink")}
            </Link>
          </div>

        </form>
      </div>
    </section>
  );
}
