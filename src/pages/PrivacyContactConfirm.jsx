// src/pages/PrivacyContactConfirm.jsx
/**
 * PrivacyContactConfirm.jsx — conferma del contatto privacy di un ente (8a, passo 9)
 * ---------------------------------------------------------------------------------
 * Si arriva dal link dell'email (`/contatto-privacy/conferma?t=…`), anche senza
 * account: il contatto privacy può non essere iscritto a HelpLab.
 *
 * Aprire la pagina NON conferma: serve il clic su «Confermo» (scelta 2 del PM,
 * 18/12/2026). Alcuni filtri antispam aprono da soli i link delle email, e
 * confermerebbero al posto della persona.
 *
 * Solo italiano, come le pagine degli eventi (scelta 4 del 18/12/2026).
 *
 * ENDPOINT: POST /api/v1/privacy-contact/lookup  { token }
 *           POST /api/v1/privacy-contact/confirm { token }
 */
import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { lookupPrivacyContact, confirmPrivacyContact } from "@/api/organizations.api";

const MOTIVI = {
  sconosciuto: "Il link non è valido. Controlla di averlo copiato per intero.",
  scaduto: "Il link è scaduto. Chiedi al referente dell'organizzazione di indicare di nuovo il tuo indirizzo.",
  usato: "Questo indirizzo è già stato confermato: non serve fare altro.",
  sostituito: "Il link non vale più: il referente ha indicato un altro indirizzo.",
};

export default function PrivacyContactConfirm() {
  const [params] = useSearchParams();
  const token = params.get("t") || "";
  const [info, setInfo] = useState(null);
  const [fatto, setFatto] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) { setErr(MOTIVI.sconosciuto); return; }
    lookupPrivacyContact(token)
      .then(setInfo)
      .catch((e) => setErr(MOTIVI[e?.response?.data?.reason] || "Non è stato possibile verificare il link. Riprova."));
  }, [token]);

  async function conferma() {
    setBusy(true); setErr("");
    try {
      setFatto(await confirmPrivacyContact(token));
    } catch (e) {
      setErr(MOTIVI[e?.response?.data?.reason] || "Conferma non riuscita. Riprova.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page-section page-text">
      <div className="container space-y-6" style={{ maxWidth: 720 }}>
        <header>
          <h1 className="page-title">Contatto privacy</h1>
        </header>

        {err && <div className="card-info error" role="alert">{err}</div>}

        {fatto ? (
          <div className="card glass">
            <p style={{ marginTop: 0 }}>
              Fatto: <strong>{fatto.email}</strong> è il contatto privacy di «{fatto.organization}» su HelpLab.
            </p>
            <p className="muted" style={{ marginBottom: 0 }}>
              Ti scriveremo quando una persona revoca il consenso a condividere i suoi contatti con l'organizzazione,
              perché l'organizzazione possa cancellare i dati ricevuti. Puoi chiudere questa pagina.
            </p>
          </div>
        ) : info ? (
          <div className="card glass">
            <p style={{ marginTop: 0 }}>
              Un referente di «{info.organization}» ha indicato <strong>{info.email}</strong> come contatto
              privacy dell'organizzazione su HelpLab.
            </p>
            <p className="muted">
              A questo indirizzo HelpLab scriverà quando una persona revoca il consenso a condividere i suoi
              contatti con l'organizzazione, perché l'organizzazione possa cancellare i dati ricevuti. Se non sai di cosa si tratta,
              chiudi la pagina: senza conferma l'indirizzo non viene usato.
            </p>
            <div className="dynamic-actions">
              <button className="btn btn-primary submit-button" type="button" onClick={conferma} disabled={busy}>
                {busy ? "Conferma…" : "Confermo"}
              </button>
            </div>
          </div>
        ) : !err ? (
          <p className="muted">Verifica del link…</p>
        ) : null}
      </div>
    </section>
  );
}
