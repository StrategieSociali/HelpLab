// src/pages/ChoosePassword.jsx
/**
 * «Scegli la password» (8b, passo 1; docs/contesto/porte-chiuse-8b.md).
 * Si arriva dal collegamento dell'email: recupero della password e, dal passo 6,
 * invito di un account creato dall'organizzazione.
 *
 * Il codice sta dopo il `#` (`/scegli-password#codice=…`): il browser non lo manda a
 * nessun server, nemmeno come pagina di provenienza (Referer) se si apre un link
 * esterno. Appena letto si toglie dalla barra degli indirizzi e dalla cronologia.
 *
 * Aprire la pagina non consuma il codice: serve il clic su «Salva la password»
 * (alcuni filtri antispam aprono da soli i link delle email).
 *
 * Dopo il cambio il backend chiude tutte le sessioni nate prima, anche quella di
 * questo browser: si chiude anche quella locale e si torna al login.
 *
 * ENDPOINT: POST /api/v1/auth/password/reset { token, password }
 */
import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { choosePassword } from "@/api/password.api";
import { useAuth } from "@/context/AuthContext";
import { routes } from "@/routes";

const PASSWORD_MIN = 8; // come all'iscrizione (backend: schemas/authSchemas.ts)

function readCodeFromHash() {
  const m = /(?:^#|&)codice=([A-Za-z0-9_-]+)/.exec(window.location.hash || "");
  return m ? m[1] : "";
}

export default function ChoosePassword() {
  const { t } = useTranslation("pages/password", { useSuspense: false });
  const { isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  // Letto una volta sola, prima di togliere il codice dalla barra
  const [code] = useState(readCodeFromHash);
  const [form, setForm] = useState({ password: "", confirm: "" });
  const [errorCode, setErrorCode] = useState(code ? null : "invalid_or_expired");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, []);

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setErrorCode(null);
    if (form.password.length < PASSWORD_MIN) return setErrorCode("password_too_short");
    if (form.password !== form.confirm) return setErrorCode("mismatch");
    setBusy(true);
    try {
      await choosePassword(code, form.password);
      if (isAuthenticated) await logout();
      navigate(routes.auth.login, { replace: true, state: { passwordChanged: true } });
    } catch (err) {
      const reason = err?.response?.data?.error;
      const status = err?.response?.status;
      setErrorCode(
        reason === "invalid_or_expired" || reason === "password_too_short" ? reason
          : status === 429 ? "too_many" : "generic"
      );
    } finally {
      setBusy(false);
    }
  };

  const invalid = errorCode === "invalid_or_expired";

  return (
    <section className="registration-form">
      <div className="container">
        <h1 className="page-title">{t("choose.title")}</h1>

        {invalid ? (
          <div className="notice notice--info" role="alert">
            <div className="notice__content">
              {t("errors.invalid_or_expired")}{" "}
              <Link to={routes.auth.forgotPassword}>{t("choose.askAgain")}</Link>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="registration-form">
            <div className="form-group">
              <label htmlFor="password">{t("choose.password")}</label>
              <input
                id="password"
                name="password"
                type="password"
                value={form.password}
                onChange={onChange}
                required
                minLength={PASSWORD_MIN}
                autoComplete="new-password"
              />
              <small className="muted">{t("choose.hint", { min: PASSWORD_MIN })}</small>
            </div>
            <div className="form-group">
              <label htmlFor="confirm">{t("choose.confirm")}</label>
              <input
                id="confirm"
                name="confirm"
                type="password"
                value={form.confirm}
                onChange={onChange}
                required
                autoComplete="new-password"
              />
            </div>

            {errorCode && (
              <p role="alert" style={{ color: "salmon", marginTop: 8 }}>
                {t(`errors.${errorCode}`, { min: PASSWORD_MIN })}
              </p>
            )}

            <button type="submit" className="submit-button" disabled={busy} aria-busy={busy}>
              {busy ? t("choose.saving") : t("choose.submit")}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
