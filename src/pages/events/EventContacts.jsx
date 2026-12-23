// src/pages/events/EventContacts.jsx
/**
 * EventContacts.jsx — «Contatti dell'evento» (8a, passo 9)
 * ---------------------------------------------------------
 * Decisione del PM del 18/12/2026: prima di scaricare i contatti il referente
 * legge le regole d'uso e le accetta per conto dell'ente; l'ente deve avere un
 * contatto privacy CONFERMATO dal link mandato a quell'indirizzo. A quel
 * contatto HelpLab scrive quando una persona revoca il consenso.
 *
 * Il file si scarica, non si manda per email. L'admin (HelpLab stesso) scarica
 * senza regole né contatto. Chi può aprire la pagina lo decide il BE: un membro
 * semplice riceve 403, chi è fuori dall'ente 404.
 *
 * Le pagine degli eventi sono solo in italiano (scelta 5 del passo 3).
 *
 * ENDPOINT: GET  /api/v1/events/:id/consents/terms
 *           POST /api/v1/events/:id/consents/export
 *           PUT  /api/v1/organizations/:id/privacy-contact
 */
import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getContactsTerms, downloadEventContacts } from "@/api/events.api";
import { setPrivacyContact } from "@/api/organizations.api";
import { routes } from "@/routes";

function data(d) {
  return d ? new Date(d).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" }) : "";
}

export default function EventContacts() {
  const { id } = useParams();
  const [info, setInfo] = useState(null);
  const [errPagina, setErrPagina] = useState("");
  const [email, setEmail] = useState("");
  const [cambio, setCambio] = useState(false);
  const [accetto, setAccetto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const carica = useCallback(async () => {
    try {
      setInfo(await getContactsTerms(id));
    } catch (e) {
      const s = e?.response?.status;
      setErrPagina(s === 403
        ? "I contatti li scaricano solo i referenti dell'organizzazione."
        : s === 404 ? "Evento non trovato." : "Non è stato possibile aprire la pagina. Riprova.");
    }
  }, [id]);

  useEffect(() => { carica(); }, [carica]);

  async function indicaContatto(e) {
    e.preventDefault();
    setBusy(true); setErr(""); setMsg("");
    try {
      await setPrivacyContact(info.organization.id, email.trim());
      setMsg(`Abbiamo mandato un link di conferma a ${email.trim()}. Lo scaricamento si sblocca quando la persona conferma.`);
      setEmail(""); setCambio(false);
      await carica();
    } catch (e2) {
      setErr(e2?.response?.data?.error || "Non è stato possibile salvare l'indirizzo. Riprova.");
    } finally {
      setBusy(false);
    }
  }

  async function scarica() {
    setBusy(true); setErr(""); setMsg("");
    try {
      const accettazione = info.terms_required
        ? { accept_terms: true, terms_version: info.terms.version }
        : undefined;
      await downloadEventContacts(info.event_id, `contatti_evento_${info.event_id}.csv`, accettazione);
      setMsg("Scaricamento registrato.");
    } catch (e) {
      setErr(e?.response?.data?.error || "Scaricamento non riuscito. Riprova.");
      // Regole cambiate o contatto non più valido: si ricarica lo stato.
      if (e?.response?.status === 409) { setAccetto(false); await carica(); }
    } finally {
      setBusy(false);
    }
  }

  if (errPagina) {
    return (
      <section className="page-section page-text">
        <div className="container"><div className="card-info error" role="alert">{errPagina}</div></div>
      </section>
    );
  }
  if (!info) {
    return <section className="page-section page-text"><div className="container"><p className="muted">Caricamento…</p></div></section>;
  }

  const ente = info.organization?.name;
  const confermato = info.privacy_contact?.confirmed;
  const inAttesa = info.privacy_contact?.pending;
  const puoScaricare = !info.terms_required || (confermato && accetto);

  return (
    <section className="page-section page-text">
      <div className="container space-y-6">
        <header>
          <h1 className="page-title">Contatti dell'evento</h1>
          <p className="page-subtitle">
            «{info.event_name}»{ente ? `, organizzato da «${ente}»` : ""}. Il file contiene nickname ed email
            delle persone che oggi condividono i loro contatti con l'organizzazione.
          </p>
        </header>

        {!info.terms_required ? (
          <div className="card glass">
            <p style={{ marginTop: 0 }}>
              Come admin scarichi per HelpLab: niente regole d'uso né contatto privacy. Lo scaricamento resta registrato.
            </p>
          </div>
        ) : (
          <>
            <div className="card glass">
              <h2 className="dynamic-subtitle">1. Contatto privacy dell'organizzazione</h2>
              <p className="muted small" style={{ marginTop: 0 }}>
                L'indirizzo a cui HelpLab scrive quando una persona revoca il consenso, perché l'organizzazione cancelli i suoi dati.
                Vale solo dopo la conferma dal link che mandiamo a quell'indirizzo: chi lo riceve deve saperlo.
              </p>

              {confermato && (
                <p><strong>Confermato:</strong> {confermato.email}, dal {data(confermato.confirmed_at)}.</p>
              )}
              {inAttesa && (
                <p>
                  <strong>In attesa di conferma:</strong> {inAttesa.email}. Il link scade il {data(inAttesa.expires_at)}.
                  {confermato ? " Fino alla conferma resta valido l'indirizzo confermato." : ""}
                </p>
              )}
              {!confermato && !inAttesa && (
                <p>L'organizzazione non ha ancora un contatto privacy: indicalo per poter scaricare.</p>
              )}

              {(!confermato && !inAttesa) || cambio ? (
                <form onSubmit={indicaContatto} style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
                  <div className="form-group" style={{ flex: "1 1 260px", margin: 0 }}>
                    <label htmlFor="contatto-privacy">Email del contatto privacy (obbligatoria)</label>
                    <input
                      id="contatto-privacy" type="email" required className="input" autoComplete="email"
                      value={email} onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <button className="btn btn-primary btn-small submit-button" type="submit" disabled={busy || !email.trim()}>
                    Manda il link di conferma
                  </button>
                  {cambio && (
                    <button className="btn btn-ghost btn-small" type="button" onClick={() => setCambio(false)} disabled={busy}>
                      Annulla
                    </button>
                  )}
                </form>
              ) : (
                <div className="dynamic-actions">
                  <button className="btn btn-outline btn-small" type="button" onClick={() => setCambio(true)}>
                    {inAttesa ? "Indica un altro indirizzo o rimanda il link" : "Cambia il contatto privacy"}
                  </button>
                </div>
              )}
            </div>

            <div className="card glass">
              <h2 className="dynamic-subtitle">2. {info.terms?.titolo}</h2>
              <ol style={{ paddingLeft: 20 }}>
                {info.terms?.punti.map((p, i) => <li key={i} style={{ marginBottom: 8 }}>{p}</li>)}
              </ol>
              <label style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                <input type="checkbox" checked={accetto} onChange={(e) => setAccetto(e.target.checked)} />
                <span>{info.terms?.accettazione}</span>
              </label>
              <p className="muted small">Versione delle regole: {info.terms?.version}. L'accettazione si registra a ogni scaricamento.</p>
            </div>
          </>
        )}

        {msg && <div className="card-info success" role="status">{msg}</div>}
        {err && <div className="card-info error" role="alert">{err}</div>}

        <div className="dynamic-actions">
          <button className="btn btn-primary submit-button" type="button" onClick={scarica} disabled={busy || !puoScaricare}>
            Scarica i contatti (CSV)
          </button>
          {info.terms_required && !confermato && (
            <span className="muted small">Si sblocca quando il contatto privacy è confermato.</span>
          )}
          <Link className="btn btn-ghost" to={routes.events.mine}>Torna ai miei eventi</Link>
        </div>
      </div>
    </section>
  );
}
