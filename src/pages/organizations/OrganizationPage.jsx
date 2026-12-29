// src/pages/organizations/OrganizationPage.jsx
/**
 * Scopo: pagina dell'ente per i suoi membri (8a, passo 2, scelte 1 e 2-bis).
 *
 * - Profilo: lo vedono i membri attivi e l'admin. Sito, descrizione e logo li
 *   modificano i referenti (e l'admin); il nome no: è quello approvato.
 * - Membri: attivi e inviti in attesa, con il solo nome visibile.
 *   Il referente invita (email o nickname di un utente registrato), annulla un
 *   invito, toglie un membro, cambia i ruoli. Ogni membro può uscire da solo.
 *   Si invita come membro o come partecipante (8b, passo 2b): il partecipante
 *   gioca solo eventi e sfide a porte chiuse e questa pagina non la vede. L'operatore
 *   (passo 4a) nemmeno: la sua è OperatorWorkPage, con i soli progetti in cui lavora.
 * - Permessi dell'operatore (8b, passo 4b): crea e modifica eventi, legge i report. Li
 *   accende solo l'admin, da qui; il referente li vede, un membro semplice no (il BE non
 *   glieli manda).
 * - Sfide chiuse che stanno da sole: il loro elenco dei partecipanti (ParticipantsList).
 *   L'ultimo referente non si toglie e non si declassa: la regola la fa il BE,
 *   qui si nasconde solo il pulsante che darebbe un rifiuto certo.
 * - Chi non è membro riceve 404 dal BE: qui un unico messaggio «non trovato».
 * - Sfide dell'ente (8a, passo 3): le vedono i membri e l'admin; i referenti (e
 *   l'admin) ne cambiano titolo, luogo, descrizione e scadenza da «Modifica sfida».
 *   Il resto della sfida (tipo, obiettivi, calcolatori, stato) resta all'admin.
 * - Solo admin: assegna all'ente sfide ed eventi che esistono già (es. quelli di
 *   un ente che organizzava prima che gli enti esistessero) e li toglie.
 * - Proposte degli sponsor (8a, passo 7): le proposte di sponsorizzazione sugli
 *   eventi dell'ente e, dal 18/12/2026, sulle sue sfide (voce 2 del censimento),
 *   con l'esito. Le vedono i membri e l'admin; accetta o declina
 *   un referente (`can_answer` dal BE), e il primo che risponde decide. Il messaggio
 *   del rifiuto è facoltativo e lo legge lo sponsor. L'admin le vede ma non risponde
 *   al posto dell'ente. Dopo il sì decide HelpLab.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import AccountDomainCard from "@/components/organizations/AccountDomainCard";
import ParticipantsList from "@/components/organizations/ParticipantsList";
import { useTranslation } from "react-i18next";
import { routes } from "@/routes";
import { useAuth } from "@/context/AuthContext";
import {
  changeMemberRole,
  getOrganization,
  getOrganizationMembers,
  inviteMember,
  removeMember,
  updateOrganization,
  getOrganizationChallenges,
  adminSetChallengeOrganization,
  adminSetOperatorPermissions,
} from "@/api/organizations.api";
import { getAdminEvents, updateEvent } from "@/api/events.api";
import { api, API_PATHS } from "@/api/client";
import {
  getOrganizationSponsorshipRequests,
  answerOrganizationSponsorshipRequest,
} from "@/api/sponsorship.api";
import Modal from "@/components/UI/Modal";
import "../../styles/dynamic-pages.css";

// Come si entra in un'organizzazione su invito, con la spiegazione del ruolo
const INVITE_ROLES = [
  ["member", "detail.inviteRoleMember"],
  ["operator", "detail.inviteRoleOperator"],
  ["participant", "detail.inviteRoleParticipant"],
];

const beError = (err) => err?.response?.data?.error || null;

function OrgLogo({ url, alt, size = 56 }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [url]);
  if (!url || broken) return null;
  return (
    <img
      src={url}
      alt={alt}
      onError={() => setBroken(true)}
      style={{ width: size, height: size, objectFit: "contain", borderRadius: 8, background: "#fff" }}
    />
  );
}

// 8b, passo 7a: gli stessi valori di organization_kind nel BE
const ORG_KINDS = ["school", "association", "cooperative", "company", "public_body", "other"];

export default function OrganizationPage() {
  const { id } = useParams();
  const { t, ready } = useTranslation("pages/organizations", { useSuspense: false });
  const { user } = useAuth();

  const [org, setOrg] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [members, setMembers] = useState([]);
  const [membersError, setMembersError] = useState(false);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ website: "", description: "", logo_url: "", kind: "" });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null); // { type: "success"|"error", text }

  const [identifier, setIdentifier] = useState("");
  const [inviteRole, setInviteRole] = useState("member"); // 8b, passo 2b
  const [openList, setOpenList] = useState(null); // id della sfida con l'elenco aperto
  const [inviting, setInviting] = useState(false);
  const [busyMember, setBusyMember] = useState(null);

  // Sfide dell'ente (8a, passo 3)
  const [challenges, setChallenges] = useState([]);
  const [challengesError, setChallengesError] = useState(false);

  const loadMembers = useCallback(async () => {
    try {
      setMembers(await getOrganizationMembers(id));
      setMembersError(false);
    } catch {
      setMembersError(true);
    }
  }, [id]);

  const loadChallenges = useCallback(async () => {
    try {
      setChallenges(await getOrganizationChallenges(id));
      setChallengesError(false);
    } catch {
      setChallengesError(true);
    }
  }, [id]);

  const load = useCallback(async () => {
    setNotFound(false);
    setLoadError(false);
    try {
      setOrg(await getOrganization(id));
      await Promise.all([loadMembers(), loadChallenges()]);
    } catch (err) {
      if (err?.response?.status === 404) setNotFound(true);
      else setLoadError(true);
    }
  }, [id, loadMembers, loadChallenges]);

  useEffect(() => { load(); }, [load]);

  // Dall'elenco dei partecipanti si arriva al modulo di invito (#invita). ScrollToHash
  // cerca l'ancora per mezzo secondo, ma il modulo compare solo a organizzazione e membri
  // caricati. `key` cambia a ogni clic: il collegamento funziona anche la seconda volta.
  const { hash, key } = useLocation();
  const inviteReady = ready && !!org && members.length > 0;
  useEffect(() => {
    if (hash === "#invita" && inviteReady) {
      document.getElementById("invita")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [hash, key, inviteReady]);

  if (!ready) {
    return <section className="page-section page-text"><div className="container">…</div></section>;
  }

  const back = (
    <Link to={routes.dashboard.userProfile} className="btn btn-ghost btn-small">← {t("detail.back")}</Link>
  );

  if (notFound || loadError) {
    return (
      <section className="page-section page-text">
        <div className="container">
          <div className={`callout ${notFound ? "neutral" : "error"}`} style={{ marginBottom: 12 }}>
            {notFound ? t("detail.notFound") : t("common.genericError")}
          </div>
          {back}
        </div>
      </section>
    );
  }

  if (!org) {
    return <section className="page-section page-text"><div className="container">{t("common.loading")}</div></section>;
  }

  const myRole = org.my_role; // null per l'admin che non ne è membro
  const isReferent = myRole === "referent";
  // l'admin modifica il profilo anche senza esserne membro (regola del BE)
  const canEditProfile = isReferent || user?.role === "admin";
  const activeReferents = members.filter((m) => m.status === "active" && m.role === "referent").length;
  const me = members.find((m) => m.is_me && m.status === "active");

  const startEdit = () => {
    setDraft({ website: org.website ?? "", description: org.description ?? "", logo_url: org.logo_url ?? "", kind: org.kind ?? "" });
    setNotice(null);
    setEditing(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const updated = await updateOrganization(id, { ...draft, kind: draft.kind || null });
      setOrg(updated);
      setEditing(false);
      setNotice({ type: "success", text: t("detail.saved") });
    } catch (err) {
      setNotice({ type: "error", text: beError(err) || t("common.genericError") });
    } finally {
      setSaving(false);
    }
  };

  const invite = async (e) => {
    e.preventDefault();
    const value = identifier.trim();
    if (value.length < 2) return;
    setInviting(true);
    setNotice(null);
    try {
      const res = await inviteMember(id, value, inviteRole);
      setIdentifier("");
      setInviteRole("member");
      setNotice({ type: "success", text: t("detail.invited", { name: res.name }) });
      await loadMembers();
    } catch (err) {
      setNotice({ type: "error", text: beError(err) || t("common.genericError") });
    } finally {
      setInviting(false);
    }
  };

  const act = async (m, kind) => {
    const confirms = {
      remove: t("detail.removeConfirm", { name: m.name }),
      cancel: t("detail.cancelInviteConfirm", { name: m.name }),
      leave: t("detail.leaveConfirm", { name: org.name }),
      stepDown: t("detail.stepDownConfirm"),
    };
    if (confirms[kind] && !window.confirm(confirms[kind])) return;
    setBusyMember(m.member_id);
    setNotice(null);
    try {
      if (kind === "referent" || kind === "member" || kind === "participant" || kind === "operator" || kind === "stepDown") {
        await changeMemberRole(id, m.member_id, kind === "stepDown" ? "member" : kind);
        if (kind === "stepDown") {
          // non più referente: cambiano i pulsanti che vedo, si rilegge anche l'ente
          setOrg(await getOrganization(id));
        }
        await loadMembers();
      } else {
        await removeMember(id, m.member_id);
        if (kind === "leave") {
          // uscito: l'ente per lui non esiste più
          setNotFound(true);
          return;
        }
        await loadMembers();
      }
    } catch (err) {
      setNotice({ type: "error", text: beError(err) || t("common.genericError") });
    } finally {
      setBusyMember(null);
    }
  };

  // 8b, passo 4b: un permesso alla volta, si salva subito
  const setPermission = async (m, key, value) => {
    setBusyMember(m.member_id);
    setNotice(null);
    try {
      await adminSetOperatorPermissions(id, m.member_id, { [key]: value });
    } catch (err) {
      setNotice({ type: "error", text: beError(err) || t("common.genericError") });
    } finally {
      await loadMembers();
      setBusyMember(null);
    }
  };

  return (
    <section className="page-section page-text">
      <div className="container" style={{ maxWidth: 860 }}>
        {back}

        <div style={{ display: "flex", alignItems: "center", gap: 14, margin: "12px 0" }}>
          <OrgLogo url={org.logo_url} alt={t("detail.logoPreview")} />
          <div>
            <h2 className="page-title" style={{ margin: 0 }}>{org.name}</h2>
            {myRole && <span className="chip chip-role">{t(`common.roles.${myRole}`)}</span>}
          </div>
        </div>

        {notice && <div className={`callout ${notice.type}`} style={{ marginBottom: 12 }}>{notice.text}</div>}

        {/* ---------------- Profilo ---------------- */}
        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <h3 className="dynamic-title" style={{ margin: 0 }}>{t("detail.profileTitle")}</h3>
            {canEditProfile && !editing && (
              <button className="btn btn-outline btn-small" onClick={startEdit}>{t("detail.edit")}</button>
            )}
          </div>

          {!editing && (
            <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
              <div>
                <strong>{t("detail.kindLabel")}:</strong>{" "}
                {org.kind ? t(`detail.kinds.${org.kind}`) : <span className="muted">{t("detail.noKind")}</span>}
              </div>
              <div>
                <strong>{t("detail.websiteLabel")}:</strong>{" "}
                {org.website
                  ? <a className="link-accent" href={org.website} target="_blank" rel="noopener noreferrer">{org.website}</a>
                  : <span className="muted">{t("detail.noWebsite")}</span>}
              </div>
              <div>
                <strong>{t("detail.descriptionLabel")}:</strong>{" "}
                {org.description
                  ? <span style={{ whiteSpace: "pre-wrap" }}>{org.description}</span>
                  : <span className="muted">{t("detail.noDescription")}</span>}
              </div>
            </div>
          )}

          {editing && (
            <form onSubmit={save} className="registration-form" style={{ marginTop: 12 }}>
              <p className="small muted">{t("detail.nameNote")}</p>
              <div className="form-group">
                <label htmlFor="org_kind">{t("detail.kindLabel")}</label>
                <select id="org_kind" className="control" value={draft.kind} disabled={saving}
                  onChange={(e) => setDraft((d) => ({ ...d, kind: e.target.value }))} aria-describedby="org_kind_help">
                  <option value="">{t("detail.kindPlaceholder")}</option>
                  {ORG_KINDS.map((k) => <option key={k} value={k}>{t(`detail.kinds.${k}`)}</option>)}
                </select>
                <p id="org_kind_help" className="small muted" style={{ marginTop: 4 }}>{t("detail.kindHelp")}</p>
              </div>
              <div className="form-group">
                <label htmlFor="org_website">{t("detail.websiteLabel")}</label>
                <input id="org_website" type="url" maxLength={255} placeholder="https://"
                  value={draft.website} onChange={(e) => setDraft((d) => ({ ...d, website: e.target.value }))} disabled={saving} />
              </div>
              <div className="form-group">
                <label htmlFor="org_description">{t("detail.descriptionLabel")}</label>
                <textarea id="org_description" rows={4} maxLength={5000}
                  value={draft.description} onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))} disabled={saving} />
              </div>
              <div className="form-group">
                <label htmlFor="org_logo">{t("detail.logoLabel")}</label>
                <input id="org_logo" type="url" maxLength={255} placeholder="https://"
                  value={draft.logo_url} onChange={(e) => setDraft((d) => ({ ...d, logo_url: e.target.value }))} disabled={saving}
                  aria-describedby="org_logo_help" />
                <p id="org_logo_help" className="small muted" style={{ marginTop: 4 }}>{t("detail.logoHelp")}</p>
                <OrgLogo url={draft.logo_url.trim()} alt={t("detail.logoPreview")} size={72} />
              </div>
              <div className="dynamic-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? t("detail.saving") : t("detail.save")}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)} disabled={saving}>
                  {t("detail.cancel")}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* ---------------- Membri ---------------- */}
        <div className="card" style={{ padding: 16, marginTop: 24 }}>
          <h3 className="dynamic-title" style={{ marginTop: 0 }}>{t("detail.membersTitle")}</h3>
          <p className="muted">{t("detail.membersIntro")}</p>
          {membersError && <div className="callout error">{t("detail.membersLoadError")}</div>}

          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
            {members.map((m) => {
              const lastReferent = m.status === "active" && m.role === "referent" && activeReferents <= 1;
              const busy = busyMember === m.member_id;
              return (
                <li key={m.member_id} style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 10, display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <div>
                    <strong>{m.name}</strong>{m.is_me && <span className="muted"> ({t("detail.you")})</span>}{" "}
                    {m.status === "active"
                      ? <span className="chip chip-role" style={{ whiteSpace: "nowrap" }}>{t(`common.roles.${m.role}`)}</span>
                      : <span className="chip chip-warning" style={{ whiteSpace: "nowrap" }}>{t("common.statuses.invited")}</span>}
                    {m.managed && <div className="small muted">{t("managedAccount.member")}</div>}
                    {m.invited_by && <div className="small muted">{t("detail.invitedBy", { name: m.invited_by })}</div>}
                    {m.permissions && (
                      <fieldset style={{ border: 0, padding: 0, margin: "8px 0 0" }}>
                        <legend className="small muted" style={{ padding: 0 }}>
                          {user?.role === "admin" ? t("detail.permissionsAdmin") : t("detail.permissionsReadOnly")}
                        </legend>
                        {["can_edit_events", "can_read_reports", "can_evaluate"].map((key) => (
                          <label key={key} className="small" style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 4 }}>
                            <input
                              type="checkbox"
                              checked={!!m.permissions[key]}
                              disabled={user?.role !== "admin" || busy}
                              onChange={(e) => setPermission(m, key, e.target.checked)}
                            />
                            <span>{t(`detail.permissions.${key}`)}</span>
                          </label>
                        ))}
                      </fieldset>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                    {isReferent && m.status === "active" && m.role === "member" && (
                      <button className="btn btn-ghost btn-small" disabled={busy} onClick={() => act(m, "referent")}>{t("detail.makeReferent")}</button>
                    )}
                    {isReferent && m.status === "active" && m.role === "member" && (
                      <button className="btn btn-ghost btn-small" disabled={busy} onClick={() => act(m, "participant")}>{t("detail.makeParticipant")}</button>
                    )}
                    {isReferent && m.status === "active" && m.role === "operator" && (
                      <button className="btn btn-ghost btn-small" disabled={busy} onClick={() => act(m, "participant")}>{t("detail.makeParticipant")}</button>
                    )}
                    {isReferent && m.status === "active" && !m.managed && (m.role === "member" || m.role === "participant") && (
                      <button className="btn btn-ghost btn-small" disabled={busy} onClick={() => act(m, "operator")}>{t("detail.makeOperator")}</button>
                    )}
                    {isReferent && m.status === "active" && !m.managed && (m.role === "participant" || m.role === "operator") && (
                      <button className="btn btn-ghost btn-small" disabled={busy} onClick={() => act(m, "member")}>{t("detail.makeMemberFromParticipant")}</button>
                    )}
                    {isReferent && m.status === "active" && m.role === "referent" && !lastReferent && !m.is_me && (
                      <button className="btn btn-ghost btn-small" disabled={busy} onClick={() => act(m, "member")}>{t("detail.makeMember")}</button>
                    )}
                    {/* Il referente lascia il ruolo, se ce n'è un altro: niente referenti a vita */}
                    {isReferent && m.is_me && m.status === "active" && !lastReferent && (
                      <button className="btn btn-ghost btn-small" disabled={busy} onClick={() => act(m, "stepDown")}>{t("detail.stepDown")}</button>
                    )}
                    {isReferent && m.status === "invited" && (
                      <button className="btn btn-ghost btn-small" disabled={busy} onClick={() => act(m, "cancel")}>{t("detail.cancelInvite")}</button>
                    )}
                    {isReferent && m.status === "active" && !m.is_me && !lastReferent && (
                      <button className="btn btn-outline btn-small" disabled={busy} onClick={() => act(m, "remove")}>{t("detail.remove")}</button>
                    )}
                    {m.is_me && m.status === "active" && !lastReferent && (
                      <button className="btn btn-outline btn-small" disabled={busy} onClick={() => act(m, "leave")}>{t("detail.leave")}</button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {me && me.role === "referent" && activeReferents <= 1 && (
            <p className="small muted" style={{ marginTop: 10 }}>{t("detail.lastReferentNote")}</p>
          )}

          {isReferent && (
            <form id="invita" onSubmit={invite} style={{ marginTop: 20 }}>
              <h4 style={{ margin: "0 0 4px" }}>{t("detail.inviteTitle")}</h4>
              <p className="small muted" style={{ marginTop: 0 }}>{t("detail.inviteHelp")}</p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input
                  type="text"
                  className="control"
                  style={{ flex: "1 1 220px" }}
                  maxLength={255}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={t("detail.invitePlaceholder")}
                  aria-label={t("detail.invitePlaceholder")}
                  disabled={inviting}
                />
                <button type="submit" className="btn btn-primary" disabled={inviting || identifier.trim().length < 2}>
                  {inviting ? t("detail.inviting") : t("detail.invite")}
                </button>
              </div>
              <fieldset style={{ border: 0, padding: 0, margin: "10px 0 0" }} disabled={inviting}>
                <legend className="small" style={{ padding: 0 }}>{t("detail.inviteRoleLabel")}</legend>
                {INVITE_ROLES.map(([r, label]) => (
                  <label key={r} className="small" style={{ display: "flex", gap: 6, alignItems: "flex-start", marginTop: 4 }}>
                    <input type="radio" name="invite-role" value={r} checked={inviteRole === r} onChange={() => setInviteRole(r)} />
                    <span>{t(label)}</span>
                  </label>
                ))}
              </fieldset>
            </form>
          )}
        </div>

        {/* ---------------- Dominio degli account gestiti (8b, passo 6a) ---------------- */}
        {isReferent && <AccountDomainCard org={org} onSaved={(saved) => setOrg((o) => ({ ...o, ...saved }))} />}

        {/* ---------------- Sfide dell'ente ---------------- */}
        <div className="card" style={{ padding: 16, marginTop: 24 }}>
          <h3 className="dynamic-title" style={{ marginTop: 0 }}>{t("detail.challengesTitle")}</h3>
          <p className="muted">{isReferent || user?.role === "admin" ? t("detail.challengesIntroReferent") : t("detail.challengesIntroMember")}</p>
          {challengesError && <div className="callout error">{t("detail.challengesLoadError")}</div>}
          {!challengesError && challenges.length === 0 && <p className="muted small">{t("detail.challengesEmpty")}</p>}
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
            {challenges.map((ch) => (
              <li key={ch.id} style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 10, display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <div>
                  <strong>{ch.title}</strong>{" "}
                  <span className="chip chip-role" style={{ whiteSpace: "nowrap" }}>{t(`detail.challengeStatus.${ch.status}`, ch.status)}</span>
                  {ch.closed && <> <span className="status-badge status-badge--closed">{t("detail.challengeClosed")}</span></>}
                  {ch.in_game === false && <> <span className="chip chip-warning" style={{ whiteSpace: "nowrap" }}>{t("detail.challengeOutOfGame")}</span></>}
                  <div className="small muted">
                    {[ch.location, ch.deadline && t("detail.challengeDeadline", { date: new Date(ch.deadline).toLocaleDateString() })].filter(Boolean).join(" · ")}
                  </div>
                  {ch.closed && ch.in_event && <div className="small muted">{t("detail.challengeInEvent")}</div>}
                  {ch.judge_missing && <div className="small" style={{ color: "var(--warning, #d29922)" }}>{t("detail.challengeJudgeMissing")}</div>}
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  {ch.closed && !ch.in_event && (
                    <button type="button" className="btn btn-ghost btn-small" aria-expanded={openList === ch.id} onClick={() => setOpenList(openList === ch.id ? null : ch.id)}>
                      {openList === ch.id ? t("detail.challengeParticipantsHide") : t("detail.challengeParticipants")}
                    </button>
                  )}
                  {(ch.closed || ch.in_game === false) && (
                    <Link className="btn btn-ghost btn-small" to={routes.organizations.challengeContributions(id, ch.id)}>{t("contributions.open")}</Link>
                  )}
                  {ch.can_edit_texts && (
                    <Link className="btn btn-outline btn-small" to={routes.organizations.challengeEdit(id, ch.id)}>{t("detail.challengeEdit")}</Link>
                  )}
                  {user?.role === "admin" && (
                    <AdminUnassignChallenge t={t} challenge={ch} onDone={loadChallenges} />
                  )}
                </div>
                {openList === ch.id && (
                  <div style={{ flexBasis: "100%" }}>
                    <ParticipantsList kind="challenge" id={ch.id} bare inviteOrgId={isReferent ? id : null} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* ---------------- Proposte degli sponsor (8a, passo 7) ---------------- */}
        <SponsorProposals t={t} orgId={id} />

        {user?.role === "admin" && (
          <AdminAssignPanel t={t} orgId={id} orgName={org.name} onChallengeAssigned={loadChallenges} setNotice={setNotice} />
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Solo admin: togliere una sfida all'ente
// L'errore (per esempio il 409 delle proposte di sponsor in attesa) compare subito
// sotto il pulsante: l'avviso in cima alla pagina restava fuori dallo schermo
// (rilievo PM 18/12/2026).
// ---------------------------------------------------------------------------
function AdminUnassignChallenge({ t, challenge, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const go = async () => {
    if (!window.confirm(t("detail.adminUnassignConfirm", { title: challenge.title }))) return;
    setBusy(true);
    setError(null);
    try {
      await adminSetChallengeOrganization(challenge.id, null);
      await onDone();
    } catch (err) {
      setError(beError(err) || t("common.genericError"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button className="btn btn-ghost btn-small" disabled={busy} onClick={go}>{t("detail.adminUnassign")}</button>
      {error && (
        <div className="callout error small" role="alert" style={{ flexBasis: "100%", margin: "4px 0 0" }}>{error}</div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Solo admin: assegnare all'ente sfide ed eventi che esistono già
//   - sfide: le 50 più recenti senza ente (l'elenco pubblico ne dà al massimo 50)
//   - eventi: i 100 più recenti senza ente, anche conclusi (decisione C: un
//     evento concluso si assegna se non ha ente, non si cambia)
// ---------------------------------------------------------------------------
function AdminAssignPanel({ t, orgId, orgName, onChallengeAssigned, setNotice }) {
  const [freeChallenges, setFreeChallenges] = useState([]);
  const [events, setEvents] = useState([]);
  const [challengeId, setChallengeId] = useState("");
  const [eventId, setEventId] = useState("");
  const [busy, setBusy] = useState(false);
  // Esito sotto la riga del pulsante premuto, non in cima alla pagina (rilievo PM
  // 18/12/2026): { where: "event"|"challenge", type: "success"|"error", text }
  const [result, setResult] = useState(null);

  const loadLists = useCallback(async () => {
    try {
      const [{ data }, ev] = await Promise.all([
        api.get(API_PATHS.challenges("?limit=50")),
        getAdminEvents({ limit: 100 }),
      ]);
      setFreeChallenges((data?.items ?? []).filter((c) => !c.organization));
      setEvents(ev?.items ?? []);
    } catch {
      setNotice({ type: "error", text: t("detail.adminListsError") });
    }
  }, [setNotice, t]);

  useEffect(() => { loadLists(); }, [loadLists]);

  // Da «Gestione enti», pulsante «Assegna» (scelta 2 del passo 3): si arriva qui
  const { hash } = useLocation();
  const panelRef = useRef(null);
  useEffect(() => {
    if (hash === "#assegnazione") panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash]);

  const orgEvents = events.filter((e) => String(e.organization?.id ?? "") === String(orgId));
  const freeEvents = events.filter((e) => !e.organization);

  const assignChallenge = async () => {
    if (!challengeId) return;
    setBusy(true);
    setResult(null);
    try {
      await adminSetChallengeOrganization(Number(challengeId), Number(orgId));
      setChallengeId("");
      await Promise.all([onChallengeAssigned(), loadLists()]);
      setResult({ where: "challenge", type: "success", text: t("detail.adminAssigned", { name: orgName }) });
    } catch (err) {
      setResult({ where: "challenge", type: "error", text: beError(err) || t("common.genericError") });
    } finally {
      setBusy(false);
    }
  };

  const assignEvent = async () => {
    if (!eventId) return;
    setBusy(true);
    setResult(null);
    try {
      await updateEvent(Number(eventId), { organization_id: Number(orgId) });
      setEventId("");
      await loadLists();
      setResult({ where: "event", type: "success", text: t("detail.adminAssigned", { name: orgName }) });
    } catch (err) {
      setResult({ where: "event", type: "error", text: beError(err) || t("common.genericError") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="assegnazione" ref={panelRef} className="card" style={{ padding: 16, marginTop: 24, scrollMarginTop: 80 }}>
      <h3 className="dynamic-title" style={{ marginTop: 0 }}>{t("detail.adminTitle")}</h3>
      <p className="muted">{t("detail.adminIntro")}</p>

      <h4 style={{ margin: "12px 0 4px" }}>{t("detail.adminEventsTitle")}</h4>
      {orgEvents.length === 0
        ? <p className="small muted">{t("detail.adminNoEvents")}</p>
        : (
          <ul className="small" style={{ marginTop: 0 }}>
            {orgEvents.map((e) => <li key={e.id}>{e.name} <span className="muted">({t(`detail.eventStatus.${e.status}`, e.status)})</span></li>)}
          </ul>
        )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
        <select className="control" style={{ flex: "1 1 260px" }} value={eventId} onChange={(e) => setEventId(e.target.value)} disabled={busy} aria-label={t("detail.adminPickEvent")}>
          <option value="">{t("detail.adminPickEvent")}</option>
          {freeEvents.map((e) => (
            <option key={e.id} value={e.id}>{e.name} ({t(`detail.eventStatus.${e.status}`, e.status)})</option>
          ))}
        </select>
        <button className="btn btn-outline" onClick={assignEvent} disabled={busy || !eventId}>{t("detail.adminAssign")}</button>
      </div>
      {result?.where === "event" && (
        <div className={`callout ${result.type} small`} role={result.type === "error" ? "alert" : "status"} style={{ marginTop: 6 }}>{result.text}</div>
      )}
      <p className="small muted" style={{ marginTop: 4 }}>{t("detail.adminEventHelp")}</p>

      <h4 style={{ margin: "16px 0 4px" }}>{t("detail.adminChallengesTitle")}</h4>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <select className="control" style={{ flex: "1 1 260px" }} value={challengeId} onChange={(e) => setChallengeId(e.target.value)} disabled={busy} aria-label={t("detail.adminPickChallenge")}>
          <option value="">{t("detail.adminPickChallenge")}</option>
          {freeChallenges.map((c) => (
            <option key={c.id} value={c.id}>{c.title} ({t(`detail.challengeStatus.${c.status}`, c.status)})</option>
          ))}
        </select>
        <button className="btn btn-outline" onClick={assignChallenge} disabled={busy || !challengeId}>{t("detail.adminAssign")}</button>
      </div>
      {result?.where === "challenge" && (
        <div className={`callout ${result.type} small`} role={result.type === "error" ? "alert" : "status"} style={{ marginTop: 6 }}>{result.text}</div>
      )}
      <p className="small muted" style={{ marginTop: 4 }}>{t("detail.adminChallengeHelp")}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Proposte degli sponsor sugli eventi dell'ente (8a, passo 7) e, dal 18/12/2026,
// sulle sfide dell'ente (voce 2 del censimento): stessa risposta, testi per l'una
// o per l'altra secondo `target_type`.
// ---------------------------------------------------------------------------
function proposalTarget(t, p) {
  return p.target_type === "challenge"
    ? t("sponsors.targetChallenge", { name: p.challenge?.title ?? "" })
    : t("sponsors.targetEvent", { name: p.event?.name ?? "" });
}

function proposalWhat(t, p, fmt) {
  if (p.target_type === "challenge") {
    return p.challenge?.deadline
      ? t("sponsors.forChallengeDeadline", { title: p.challenge.title, date: fmt(p.challenge.deadline) })
      : t("sponsors.forChallenge", { title: p.challenge?.title ?? "" });
  }
  return t("sponsors.forEvent", { event: p.event?.name ?? "", date: fmt(p.event?.start_date) });
}

function proposalStatus(t, p) {
  if (p.waiting_for === "organization") return { cls: "chip-warning", text: t("sponsors.status.waitingOrg") };
  if (p.waiting_for === "admin") return { cls: "chip-role", text: t("sponsors.status.waitingAdmin") };
  if (p.organization_answer?.answer === "declined") return { cls: "chip-error", text: t("sponsors.status.declined") };
  if (p.status === "approved") return { cls: "chip-success", text: t("sponsors.status.approved") };
  if (p.status === "withdrawn") return { cls: "chip-role", text: t("sponsors.status.withdrawn") };
  return { cls: "chip-error", text: t("sponsors.status.rejectedByAdmin") };
}

function SponsorProposals({ t, orgId }) {
  const [items, setItems] = useState(null); // null = caricamento
  const [error, setError] = useState(false);
  const [modal, setModal] = useState(null); // { type: "accept"|"decline", item }
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [done, setDone] = useState(null);

  const load = useCallback(async () => {
    setError(false);
    try {
      const data = await getOrganizationSponsorshipRequests(orgId);
      setItems(data?.items ?? []);
    } catch {
      setError(true);
      setItems([]);
    }
  }, [orgId]);

  useEffect(() => { load(); }, [load]);

  const close = () => { setModal(null); setMessage(""); setActionError(null); };

  const answer = async () => {
    setSending(true);
    setActionError(null);
    try {
      const accept = modal.type === "accept";
      await answerOrganizationSponsorshipRequest(orgId, modal.item.id, {
        answer: accept ? "accept" : "decline",
        ...(!accept && message.trim() ? { message: message.trim() } : {}),
      });
      setDone(t(accept ? "sponsors.acceptedNotice" : "sponsors.declinedNotice", { sponsor: modal.item.sponsor.name }));
      close();
      load();
    } catch (err) {
      setActionError(beError(err) || t("common.genericError"));
    } finally {
      setSending(false);
    }
  };

  const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString() : "");

  return (
    <div className="card" style={{ padding: 16, marginTop: 24 }}>
      <h3 className="dynamic-title" style={{ marginTop: 0 }}>{t("sponsors.title")}</h3>
      <p className="muted">{t("sponsors.intro")}</p>

      {done && <div className="callout success" style={{ marginBottom: 12 }}>{done}</div>}
      {items === null && <p className="muted small">{t("common.loading")}</p>}
      {error && (
        <div className="callout error">
          {t("sponsors.loadError")}{" "}
          <button className="btn btn-ghost btn-small" onClick={load}>{t("sponsors.retry")}</button>
        </div>
      )}
      {!error && items && items.length === 0 && <p className="muted small">{t("sponsors.empty")}</p>}

      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
        {(items || []).map((p) => {
          const st = proposalStatus(t, p);
          const a = p.organization_answer;
          return (
            <li key={p.id} style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <div>
                  <strong>{p.sponsor.name}</strong>{" "}
                  <span className={`chip ${st.cls}`} style={{ whiteSpace: "nowrap" }}>{st.text}</span>
                  <div className="small muted">
                    {proposalWhat(t, p, fmt)}
                    {" · "}{t("sponsors.sentOn", { date: fmt(p.created_at) })}
                    {p.budget_proposed_eur ? ` · ${t("sponsors.budget", { amount: p.budget_proposed_eur })}` : ""}
                  </div>
                  {p.sponsor.website && (
                    <a className="small link-accent" href={p.sponsor.website} target="_blank" rel="noopener noreferrer">
                      {p.sponsor.website.replace(/^https?:\/\//, "")}
                    </a>
                  )}
                  {a && (
                    <div className="small muted">
                      {t(a.answer === "accepted" ? "sponsors.acceptedBy" : "sponsors.declinedBy", {
                        name: a.by?.name ?? "—", date: fmt(a.at),
                      })}
                      {a.message && <div style={{ whiteSpace: "pre-wrap", fontStyle: "italic" }}>«{a.message}»</div>}
                    </div>
                  )}
                </div>
                {p.can_answer && (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                    <button className="btn btn-primary btn-small" onClick={() => setModal({ type: "accept", item: p })}>
                      {t("sponsors.accept")}
                    </button>
                    <button className="btn btn-outline btn-small" onClick={() => setModal({ type: "decline", item: p })}>
                      {t("sponsors.decline")}
                    </button>
                  </div>
                )}
              </div>
              <details style={{ marginTop: 6 }}>
                <summary className="small muted" style={{ cursor: "pointer" }}>{t("sponsors.details")}</summary>
                <p className="small" style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{p.motivation}</p>
                {p.report_requests && (
                  <p className="small" style={{ whiteSpace: "pre-wrap" }}>
                    <strong>{t("sponsors.reportRequests")}</strong> {p.report_requests}
                  </p>
                )}
              </details>
            </li>
          );
        })}
      </ul>

      {modal && (
        <Modal
          title={t(modal.type === "accept" ? "sponsors.acceptTitle" : "sponsors.declineTitle")}
          onClose={close}
        >
          <p>
            {t(modal.type === "accept" ? "sponsors.acceptText" : "sponsors.declineText", {
              sponsor: modal.item.sponsor.name, target: proposalTarget(t, modal.item),
            })}
          </p>
          {modal.type === "decline" && (
            <div className="form-group">
              <label htmlFor="decline-message">{t("sponsors.messageLabel")}</label>
              <textarea
                id="decline-message"
                rows={4}
                maxLength={1000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t(modal.item.target_type === "challenge" ? "sponsors.messagePlaceholderChallenge" : "sponsors.messagePlaceholderEvent")}
                style={{ width: "100%" }}
              />
              <p className="small muted" style={{ marginTop: 4 }}>{t("sponsors.messageHelp")}</p>
            </div>
          )}
          {actionError && <div className="card-info error">{actionError}</div>}
          <div className="dynamic-actions" style={{ marginTop: 4 }}>
            <button className="btn btn-primary" style={{ flex: 1 }} disabled={sending} onClick={answer}>
              {sending
                ? t("sponsors.sending")
                : t(modal.type === "accept" ? "sponsors.acceptConfirm" : "sponsors.declineConfirm")}
            </button>
            <button className="btn btn-ghost" onClick={close} disabled={sending}>{t("detail.cancel")}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
