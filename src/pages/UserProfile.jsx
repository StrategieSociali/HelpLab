// src/pages/UserProfile.jsx
/**
 * Scopo: costruire una pagina utente con tutte le informazioni utili
 *
 * Attualmente supporta:
 * Esposizione anagrafica
 * Esposizione ruolo
 * Esposizione attività challenge
 * Logout.
 */
// src/pages/UserProfile.jsx
import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { api, API_PATHS } from "@/api/client";
import { useNavigate } from "react-router-dom";
import { isJudge } from "@/utils/roles";
import { getJudgeScore } from "@/api/judge.api";
import { useTranslation } from "react-i18next";
import LogoutButton from "@/components/common/LogoutButton";
import MyOrganizationsCard from "@/components/organizations/MyOrganizationsCard";
import "../styles/dynamic-pages.css";
import { routes } from "@/routes";


// Contributi mostrati nel profilo; l'elenco completo è in «I miei contributi».
const PROFILE_SUBMISSIONS = 5;

export default function UserProfile() {
  const { t } = useTranslation("pages/userProfile", {
  useSuspense: false, // pagina raggiunta da click
});

  const { user, token, loading } = useAuth();

  const navigate = useNavigate();

  const isJudgeUser = isJudge(user?.role);

  const [dashboard, setDashboard] = useState(null);

  // Punteggio come giudice: vive su un endpoint suo (`GET /judge/score`), non in
  // /auth/dashboard che espone solo le metriche da partecipante. Lo carichiamo
  // qui perché il profilo è il posto in cui l'utente si aspetta di vedere TUTTI
  // i propri numeri: trovarne solo metà, a zero, faceva sembrare l'app rotta.
  const [judgeScore, setJudgeScore] = useState(null);
  const [judgeScoreError, setJudgeScoreError] = useState(false);

  // Carica dati da /v1/dashboard
  const [errorCode, setErrorCode] = useState(null);
useEffect(() => {
  if (!token) return;

  api
    .get(API_PATHS.dashboard())
    .then((res) => {
      setDashboard(res.data);
    })
    .catch((err) => {
      console.error("Profile load error:", err);
      setErrorCode("profile_load_error");
    });
}, [token]);

useEffect(() => {
  if (!token || !isJudgeUser) return;
  let alive = true;
  // `getJudgeScore` NON passa dal client axios condiviso: usa axios diretto e
  // vuole il token esplicito. Ometterlo dà 401 (e uno 0 fasullo, vedi sotto).
  getJudgeScore(token)
    .then((res) => { if (alive) { setJudgeScore(res?.score ?? 0); setJudgeScoreError(false); } })
    // 0 è un valore LEGITTIMO (giudice senza riga): non va confuso con un errore,
    // altrimenti un guasto si traveste da dato vero e diventa invisibile.
    .catch(() => { if (alive) setJudgeScoreError(true); });
  return () => { alive = false; };
}, [token, isJudgeUser]);


  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");

  // UI: stati di attesa
  if (loading) {
    return (
      <section className="page-section page-text">
        <div className="container">{t("states.loading")}</div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="page-section page-text">
        <div className="container">{t("states.notAuthenticated")}</div>
      </section>
    );
  }

  const dashboardUser = dashboard?.user;

  return (
    <section className="page-section page-text">
      <div className="container">
        <h2 className="page-title">{t("title")}</h2>
        
        {/* Render errore di caricamento */}
        {errorCode && (
  <div className="callout error">
    {t(`errors.${errorCode}`, {
      defaultValue: t("errors.generic"),
    })}
  </div>
)}


        {/* Card utente – ordine B */}
        <div className="card" style={{ padding: 16, marginBottom: 16 }}>
          <div style={{ display: "grid", gap: 6 }}>
            {dashboardUser?.username && (
              <div><strong>{t("fields.username")}:</strong> {dashboardUser.username}</div>
            )}

            {dashboardUser?.nickname && (
              <div><strong>{t("fields.nickname")}:</strong> {dashboardUser.nickname}</div>
            )}

            <div><strong>{t("fields.email")}:</strong> {dashboardUser?.email ?? user.email}</div>

            {dashboardUser?.role && (
              <div><strong>{t("fields.role")}:</strong> {dashboardUser.role}</div>
            )}

            <div><strong>{t("fields.id")}:</strong> {dashboardUser?.id ?? user.id}</div>

            {/* Punteggi: due grandezze DISTINTE, mai sommate (decisione 4/8/2026,
                vedi decisioni.md). Quello da partecipante nasce dall'impatto
                misurato; quello da giudice conta l'attività di revisione. Per un
                giudice "0 come partecipante" è normale, non un guasto: da qui
                l'etichetta esplicita. */}
            {dashboard?.totalPoints != null && (
              <div><strong>{t("fields.totalPoints")}:</strong> {dashboard.totalPoints}</div>
            )}

            {dashboard?.totalVerified != null && (
              <div><strong>{t("fields.totalVerified")}:</strong> {dashboard.totalVerified}</div>
            )}

            {isJudgeUser && (
              <div>
                <strong>{t("fields.judgeScore")}:</strong>{" "}
                {judgeScoreError ? "—" : judgeScore === null ? "…" : judgeScore}
              </div>
            )}
          </div>

          <div style={{ marginTop: 12 }}>
            <LogoutButton />
          </div>
        </div>

        {/* Enti organizzatori (8a): enti di cui faccio parte e inviti in attesa */}
        <MyOrganizationsCard isAdmin={user.role === "admin"} managed={!!user.managed_by} />

        {/* Area sponsor subito sotto gli enti (PM, 17/12/2026): stava in fondo,
            dopo l'elenco completo dei contributi, e con molti contributi non
            si trovava più. */}
        {dashboardUser?.role === 'sponsor' && (
  <div className="card" style={{ padding: 16, marginTop: 24 }}>
    <h3 className="dynamic-title">Profilo Sponsor</h3>
    <p className="muted">
      Gestisci le informazioni pubbliche della tua organizzazione
    </p>

    <button
      className="btn btn-outline"
      onClick={() => navigate('/dashboard/sponsor')}
    >
      Modifica profilo sponsor
    </button>

    {/* «Le mie candidature» non aveva un ingresso: ci si arrivava solo dal modulo
        della candidatura (8a, passo 7, correzione 6, PM 2/12/2026) */}
    <button
      className="btn btn-outline"
      style={{ marginLeft: 8 }}
      onClick={() => navigate(routes.community.mySponsorships)}
    >
      Le mie candidature
    </button>
  </div>
)}

        {/* Contributi: gli ultimi PROFILE_SUBMISSIONS, poi «Vedi tutti» verso
            «I miei contributi», che ha già la paginazione (PM, 17/12/2026).
            Prima qui c'era l'elenco completo, senza limite. */}
        {dashboard?.submissions?.length > 0 && (
          <div className="card" style={{ padding: 16, marginTop: 24 }}>
            <h3 className="dynamic-title" style={{ marginBottom: 10 }}>
              {t("submissions.title")}
            </h3>
            <ul className="space-y-2">
              {dashboard.submissions.slice(0, PROFILE_SUBMISSIONS).map((sub) => (
                <li key={sub.id} className="border rounded p-3">
                  <div>
                    <strong>{t("submissions.challenge")}</strong> #{sub.challengeId}
                  </div>
                  <div>
                    <strong> {t("submissions.activity")}</strong> {sub.activity}
                  </div>
                  <div className="muted small">
                    {t("submissions.status")} {sub.status} &middot; {t("submissions.points")} {sub.points ?? 0}
                  </div>
                  <div className="muted small">
                   {t("submissions.submittedAt")} {fmtDate(sub.createdAt)} &middot; {t("submissions.reviewedAt")} {fmtDate(sub.reviewedAt)}
                  </div>
                </li>
              ))}
            </ul>
            {dashboard.submissions.length > PROFILE_SUBMISSIONS && (
              <p className="muted small" style={{ marginTop: 10 }}>
                {t("submissions.latest", { shown: PROFILE_SUBMISSIONS, total: dashboard.submissions.length })}
              </p>
            )}
            <button
              className="btn btn-outline"
              style={{ marginTop: 10 }}
              onClick={() => navigate(routes.me.contributions)}
            >
              {t("submissions.seeAll")}
            </button>
          </div>
        )}

        
        {/* Sezione giudice */}
        
        {isJudgeUser && (
  <div className="card" style={{ padding: 16, marginTop: 24 }}>
    <h3 className="dynamic-title">{t("judge.title")}</h3>
    <p className="muted">
      Accedi alla tua area di moderazione per valutare le challenge assegnate.
    </p>

    <button
      className="btn btn-outline"
      onClick={() => navigate("/judge")}
    >
      Vai all’area giudice
    </button>
  </div>
)}
        
      </div>
    </section>
  );
}

