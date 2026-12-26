// src/pages/ForgotPassword.jsx
/**
 * «Password dimenticata» (8b, passo 1; docs/contesto/porte-chiuse-8b.md).
 *
 * Il messaggio dopo l'invio è sempre lo stesso, che l'email sia iscritta o no: la
 * pagina non deve dire chi ha un account (lo stesso fa il backend).
 *
 * ENDPOINT: POST /api/v1/auth/password/forgot { email } → { ok: true }
 */
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { requestPasswordReset } from "@/api/password.api";
import { routes } from "@/routes";

export default function ForgotPassword() {
  const { t } = useTranslation("pages/password", { useSuspense: false });
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [errorCode, setErrorCode] = useState(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setErrorCode(null);
    setBusy(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      const status = err?.response?.status;
      setErrorCode(status === 400 ? "invalid_email" : status === 429 ? "too_many" : "generic");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="registration-form">
      <div className="container">
        <h1 className="page-title">{t("forgot.title")}</h1>

        {sent ? (
          <div className="notice notice--info" role="status" aria-live="polite">
            <div className="notice__content">{t("forgot.sent")}</div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="registration-form">
            <p>{t("forgot.intro")}</p>
            <div className="form-group">
              <label htmlFor="email">{t("forgot.email")}</label>
              <input
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>

            {errorCode && (
              <p role="alert" style={{ color: "salmon", marginTop: 8 }}>{t(`errors.${errorCode}`)}</p>
            )}

            <button type="submit" className="submit-button" disabled={busy} aria-busy={busy}>
              {busy ? t("forgot.sending") : t("forgot.submit")}
            </button>
          </form>
        )}

        <div className="form-group" style={{ marginTop: "1rem", textAlign: "center" }}>
          <Link className="btn btn-outline" to={routes.auth.login}>{t("backToLogin")}</Link>
        </div>
      </div>
    </section>
  );
}
