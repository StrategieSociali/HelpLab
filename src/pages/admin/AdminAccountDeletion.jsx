// src/pages/admin/AdminAccountDeletion.jsx
/**
 * AdminAccountDeletion.jsx — «Cancellazione di un account» (8a, passo 10)
 * ----------------------------------------------------------------------
 * Chi vuole cancellare l'account scrive all'admin (oggi non c'è un pulsante
 * nell'area personale; la richiesta ha un mese di tempo, art. 12 par. 3 GDPR).
 * Qui l'admin:
 *  1. cerca la persona (email, nickname o id) e vede l'anteprima: cosa si cancella,
 *     cosa resta col nome di ripiego, i blocchi, le foto vecchie da togliere a mano da
 *     Cloudinary (quelle sul nostro server si cancellano da sole) e i controlli su Mautic e sui moduli del sito;
 *  2. conferma riscrivendo il nickname;
 *  3. in un secondo momento, ritrova la prova a partire dall'email.
 *
 * L'account non si elimina: si svuota. Resta un'impronta dell'email per 5 anni:
 * è pseudonimizzazione, non anonimizzazione.
 *
 * Le pagine admin sono solo in italiano (scelta 5 del passo 3).
 *
 * ENDPOINT: GET  /api/v1/admin/account-deletion/:chiave
 *           POST /api/v1/admin/account-deletion/:id      { confirm }
 *           POST /api/v1/admin/account-deletion-proofs   { email }
 *           GET  /api/v1/admin/photos/stuck, POST /api/v1/admin/photos/cleanup
 */
import React, { useEffect, useState } from "react";
import { getAccountDeletionPreview, deleteAccount, findDeletionProofs } from "@/api/events.api";
import { getStuckPhotos, retryPhotoCleanup } from "@/api/photos.api";

function quando(d) {
  return d ? new Date(d).toLocaleString("it-IT", { dateStyle: "medium", timeStyle: "short" }) : "—";
}

function testoBlocco(b) {
  switch (b.tipo) {
    case "admin": return "È un amministratore: prima togli il ruolo.";
    case "se_stesso": return "Non puoi cancellare il tuo account da qui.";
    case "gia_cancellato": return "L'account è già stato svuotato.";
    case "unico_referente":
      return `È l'unico referente di ${b.enti.map((e) => `«${e.name}»`).join(", ")}: prima un altro referente, o decidi tu cosa fare dell'organizzazione.`;
    case "sponsor_con_contributi":
      return `È lo sponsor «${b.sponsor.name}» con sponsorizzazioni o candidature: possono esserci documenti fiscali, decidi tu.`;
    default: return b.tipo;
  }
}

const VOCI_CANCELLATE = [
  ["submissions_texts_and_photos", "contributi da cui escono descrizione, testi liberi e foto"],
  ["photos", "foto sul nostro server"],
  ["consents_to_revoke", "consensi attivi da revocare"],
  ["organizations_notified", "organizzazioni da avvisare (avevano scaricato i contatti)"],
  ["memberships_to_close", "appartenenze o inviti a organizzazioni da chiudere"],
  ["judge_grants_to_revoke", "incarichi da giudice da revocare"],
  ["role_request_texts", "richieste di ruolo (motivazione e nome azienda)"],
  ["sponsor_rating_texts", "commenti alle valutazioni degli sponsor"],
  ["judge_notes", "note scritte come giudice"],
  ["notes_on_submissions", "note dei giudici sui suoi contributi"],
  ["unapproved_proposal_texts", "proposte di sfida non approvate (testi)"],
  ["sponsor_profile", "profilo sponsor senza contributi"],
];

const ESITO_MOTIVO = { request: "su richiesta", inactivity: "per inattività" };

export default function AdminAccountDeletion() {
  const [chiave, setChiave] = useState("");
  const [dati, setDati] = useState(null);
  const [conferma, setConferma] = useState("");
  const [esito, setEsito] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const [emailProva, setEmailProva] = useState("");
  const [prove, setProve] = useState(null);
  const [errProva, setErrProva] = useState("");

  async function cerca(e) {
    e.preventDefault();
    if (!chiave.trim()) return;
    setBusy(true); setErr(""); setDati(null); setEsito(null); setConferma("");
    try {
      setDati(await getAccountDeletionPreview(chiave.trim()));
    } catch (e2) {
      setErr(e2?.response?.status === 404
        ? "Nessuna persona con questa email, nickname o id."
        : e2?.response?.data?.error || "Ricerca non riuscita. Riprova.");
    } finally {
      setBusy(false);
    }
  }

  async function cancella() {
    setBusy(true); setErr("");
    try {
      setEsito(await deleteAccount(dati.user.id, conferma));
      setDati(null);
    } catch (e2) {
      const d = e2?.response?.data;
      setErr(d?.error || "Cancellazione non riuscita. Riprova.");
      if (d?.blocks?.length) setDati({ ...dati, blocks: d.blocks });
    } finally {
      setBusy(false);
    }
  }

  async function cercaProva(e) {
    e.preventDefault();
    if (!emailProva.trim()) return;
    setErrProva(""); setProve(null);
    try {
      setProve((await findDeletionProofs(emailProva.trim())).proofs);
    } catch (e2) {
      setErrProva(e2?.response?.data?.error || "Ricerca non riuscita. Riprova.");
    }
  }

  // Foto che il server non riesce a cancellare (8b, passo 8a): si vedono solo se ce ne sono
  const [ferme, setFerme] = useState(null);
  const [errFerme, setErrFerme] = useState("");
  useEffect(() => {
    getStuckPhotos().then(setFerme).catch(() => setErrFerme("Non riesco a sapere se ci sono foto ancora da cancellare."));
  }, [esito]);

  async function riprovaFoto() {
    setBusy(true); setErrFerme("");
    try {
      setFerme(await retryPhotoCleanup());
    } catch {
      setErrFerme("Tentativo non riuscito. Riprova.");
    } finally {
      setBusy(false);
    }
  }

  const nickname = dati ? (dati.user.nickname || dati.user.username) : "";
  const bloccato = dati && dati.blocks.length > 0;

  return (
    <section className="page-section page-text">
      <div className="container space-y-6">
        <header>
          <h1 className="page-title">Cancellazione di un account</h1>
          <p className="page-subtitle">
            Per chi chiede di cancellare il proprio account. L'account si svuota: email,
            nickname e password spariscono, i contributi restano nei totali con un nome di
            ripiego. Resta un'impronta dell'email per 5 anni, per ritrovare la prova.
          </p>
        </header>

        <form onSubmit={cerca} className="card glass" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div className="form-group" style={{ flex: "1 1 260px", margin: 0 }}>
            <label htmlFor="persona">Email, nickname o id</label>
            <input id="persona" className="input" value={chiave} onChange={(e) => setChiave(e.target.value)} autoComplete="off" />
          </div>
          <button className="btn btn-primary submit-button" type="submit" disabled={busy || !chiave.trim()}>
            {busy && !dati ? "Ricerca…" : "Anteprima"}
          </button>
        </form>

        {err && <div className="card-info error" role="alert">{err}</div>}

        {errFerme && <div className="card-info error" role="alert">{errFerme}</div>}
        {ferme?.count > 0 && (
          <div className="card-info error" role="alert">
            <p style={{ marginTop: 0 }}>
              {ferme.count === 1 ? "C'è 1 foto che il server non riesce" : `Ci sono ${ferme.count} foto che il server non riesce`} a cancellare
              ({ferme.error}). Riprova da solo ogni ora.
            </p>
            <button className="btn btn-outline" type="button" onClick={riprovaFoto} disabled={busy}>Riprova adesso</button>
          </div>
        )}

        {esito && (
          <div className="card glass" role="status">
            <h2 className="dynamic-subtitle">Account svuotato</h2>
            <p>
              {esito.deletion_id === null
                ? "Account creato da un'organizzazione: non resta nessuna prova."
                : `Prova n. ${esito.deletion_id} salvata.`}
              {esito.notices_queued > 0
                ? ` ${esito.notices_queued} avvisi della revoca in partenza: l'esito si vede in «Consensi di una persona».`
                : " Nessun avviso alle organizzazioni da mandare."}
            </p>
            <p className="muted small" style={{ margin: 0 }}>
              Ricorda i passi a mano della lista di controllo (foto vecchie su Cloudinary, Mautic, moduli del sito), se non li hai già fatti.
            </p>
          </div>
        )}

        {dati && (
          <>
            <div className="card glass">
              <h2 className="dynamic-subtitle">{nickname}</h2>
              <p className="muted" style={{ margin: 0 }}>
                {dati.user.email || "(senza email)"} · id {dati.user.id} · ruolo {dati.user.role}
                <br />
                Iscritto il {quando(dati.user.created_at)} · ultimo accesso {quando(dati.user.last_active_at)}
              </p>
            </div>

            {!dati.proof_secret_ok && (
              <div className="card-info error" role="alert">
                Manca il segreto della prova nel server (ACCOUNT_PROOF_SECRET): la cancellazione non si può fare finché non c'è.
              </div>
            )}

            {bloccato && (
              <div className="card-info error" role="alert">
                <strong>La cancellazione è bloccata.</strong>
                <ul style={{ margin: "8px 0 0" }}>
                  {dati.blocks.map((b, i) => <li key={i}>{testoBlocco(b)}</li>)}
                </ul>
              </div>
            )}

            <div className="card glass">
              <h2 className="dynamic-subtitle">Cosa si cancella</h2>
              <ul>
                <li>email, password, nickname e nome utente (diventano «{dati.will_keep.replacement_name}»)</li>
                {VOCI_CANCELLATE.filter(([k]) => dati.will_clear[k] > 0).map(([k, testo]) => (
                  <li key={k}>{dati.will_clear[k]} {testo}</li>
                ))}
              </ul>
              {dati.consents_to_revoke.length > 0 && (
                <p className="muted small">
                  Consensi revocati: {dati.consents_to_revoke.map((c) => c.event_name || `evento ${c.event_id}`).join(", ")}.
                  Le organizzazioni che li avevano scaricati e la persona ricevono l'avviso della revoca, prima che l'email sparisca.
                </p>
              )}
            </div>

            <div className="card glass">
              <h2 className="dynamic-subtitle">Cosa resta</h2>
              <ul>
                <li>{dati.will_keep.submissions} contributi, con i numeri e i dati del calcolo (comune di partenza e mezzo)</li>
                <li>{dati.will_keep.points_transactions} movimenti di punti e {dati.will_keep.impact_transactions} righe d'impatto: totali degli eventi e classifiche non cambiano</li>
                {dati.user.managed
                  ? <li>nessuna prova: l'account è stato creato da un'organizzazione, e se ne vanno anche date, consenso e appartenenze</li>
                  : <li>la traccia di consensi, scaricamenti e avvisi, per 5 anni</li>}
              </ul>
            </div>

            <div className="card glass">
              <h2 className="dynamic-subtitle">Da fare a mano</h2>
              <ol>
                <li>
                  Foto vecchie su Cloudinary: {dati.manual.cloudinary_photos.length === 0 ? "nessuna." : `${dati.manual.cloudinary_photos.length}, da cancellare dalla libreria multimediale:`}
                  {dati.manual.cloudinary_photos.length > 0 && (
                    <ul className="small" style={{ wordBreak: "break-all" }}>
                      {dati.manual.cloudinary_photos.map((u) => <li key={u}><a href={u} target="_blank" rel="noopener noreferrer">{u}</a></li>)}
                    </ul>
                  )}
                </li>
                <li>Mautic: cerca l'email tra i contatti e cancellalo.</li>
                <li>Moduli del sito (tabella form_submissions): cerca l'email e cancella le righe.</li>
              </ol>
              <p className="muted small" style={{ margin: 0 }}>Copia l'elenco prima di confermare: dopo la cancellazione le foto su Cloudinary non si ritrovano più da qui.</p>
            </div>

            {!bloccato && dati.proof_secret_ok && (
              <div className="card glass">
                <h2 className="dynamic-subtitle">Conferma</h2>
                <label htmlFor="conferma">Per confermare scrivi il nickname: <strong>{nickname}</strong></label>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", marginTop: 8 }}>
                  <div className="form-group" style={{ flex: "1 1 260px", margin: 0 }}>
                    <input id="conferma" value={conferma} onChange={(e) => setConferma(e.target.value)} autoComplete="off" />
                  </div>
                  <button className="btn btn-primary submit-button" type="button" onClick={cancella} disabled={busy || conferma !== nickname}>
                    {busy ? "Cancellazione…" : "Cancella l'account"}
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        <form onSubmit={cercaProva} className="card glass">
          <h2 className="dynamic-subtitle">Ritrova una prova</h2>
          <p className="muted small">Se una persona scrive dopo la cancellazione, con la sua email ritrovi data e motivo. Con un'altra email non si trova niente.</p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
            <div className="form-group" style={{ flex: "1 1 260px", margin: 0 }}>
              <label htmlFor="emailProva">Email</label>
              <input id="emailProva" type="email" className="input" value={emailProva} onChange={(e) => setEmailProva(e.target.value)} autoComplete="off" />
            </div>
            <button className="btn btn-outline submit-button" type="submit" disabled={!emailProva.trim()}>Cerca la prova</button>
          </div>
          {errProva && <div className="card-info error" role="alert" style={{ marginTop: 12 }}>{errProva}</div>}
          {prove && (
            prove.length === 0 ? (
              <p style={{ marginTop: 12 }}>Nessuna cancellazione con questa email negli ultimi 5 anni.</p>
            ) : (
              <ul style={{ marginTop: 12 }}>
                {prove.map((p) => (
                  <li key={p.id}>
                    Prova n. {p.id} · account id {p.user_id} · cancellato il {quando(p.deleted_at)} {ESITO_MOTIVO[p.reason] || p.reason}
                    {p.deleted_by ? ` dall'admin id ${p.deleted_by}` : ""} · si conserva fino al {quando(p.proof_expires_at)}
                  </li>
                ))}
              </ul>
            )
          )}
        </form>
      </div>
    </section>
  );
}
