// src/pages/events/EventClosure.jsx
/**
 * «Chiudi il progetto» (8b, passo 8b; docs/contesto/porte-chiuse-8b.md, passo 8, proposte
 * 1-7). Il referente legge l'anteprima, la stampa, scrive il nome dell'evento e conferma.
 * L'admin vede, non conferma. Dopo, la pagina mostra il verbale.
 *
 * L'anteprima porta un'impronta: se i dati cambiano prima della conferma il BE risponde 409,
 * e qui si rilegge. Le pagine degli eventi sono solo in italiano.
 *
 * ROUTE: /dashboard/eventi/:id/chiusura
 */
import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { closeProject, getProjectClosure } from "@/api/projectClosure.api";
import ClosureRecord from "@/components/reports/ClosureRecord";
import { routes } from "@/routes";

const quanti = (n, uno, tanti) => `${n} ${n === 1 ? uno : tanti}`;

export default function EventClosure() {
  const { id } = useParams();
  const [info, setInfo] = useState(null);
  const [pageError, setPageError] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      setInfo(await getProjectClosure(id));
    } catch (e) {
      setPageError(e?.response?.data?.error || "Non è stato possibile aprire la pagina. Riprova.");
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  async function chiudi(e) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      setInfo(await closeProject(id, { fingerprint: info.fingerprint, confirm }));
      setMsg("Progetto chiuso. Stampa o salva il verbale: lo ritrovi sempre in questa pagina.");
    } catch (x) {
      setErr(x?.response?.data?.error || "Operazione non riuscita. Riprova.");
      await load();
    } finally {
      setBusy(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  if (pageError) {
    return (
      <section className="page-section page-text">
        <div className="container"><div className="card-info" role="alert">{pageError}</div></div>
      </section>
    );
  }
  if (!info) return <section className="page-section page-text"><div className="container"><p role="status">Caricamento…</p></div></section>;

  const { closure, preview, missing = [], waiting = [] } = info;
  const nome = preview?.event.name ?? "";

  return (
    <section className="page-section page-text">
      <div className="container" style={{ maxWidth: 900 }}>
        <div className="no-print">
          <Link className="btn btn-ghost" to={routes.events.mine}>← I miei eventi</Link>
          <h2 className="page-title">{closure ? "Progetto chiuso" : "Chiudi il progetto"}</h2>
          {!closure && (
            <p style={{ marginBottom: 16 }}>
              Alla fine del progetto si cancellano gli account creati dall&rsquo;organizzazione, con le loro foto e i loro testi.
              I numeri restano. Non si può tornare indietro.
            </p>
          )}

          {msg && <div className="card-info success" role="status" style={{ marginBottom: 12 }}>{msg}</div>}
          {err && <div className="card-info error" role="alert" style={{ marginBottom: 12 }}>{err}</div>}

          {missing.length > 0 && (
            <div className="card-info" style={{ marginBottom: 16 }}>
              <strong>Non si può ancora chiudere:</strong>
              <ul style={{ margin: "8px 0 0", paddingLeft: 20 }}>
                {missing.includes("not_ended") && <li>l&rsquo;evento non è concluso. Lo conclude il team di HelpLab;</li>}
                {missing.includes("no_accounts") && <li>l&rsquo;organizzazione non ha account da cancellare;</li>}
                {waiting.map((w) => (
                  <li key={w.challenge}>
                    «{w.challenge}»:{" "}
                    {[
                      w.pending > 0 && quanti(w.pending, "contributo da valutare", "contributi da valutare"),
                      w.audits > 0 && quanti(w.audits, "ricontrollo da finire", "ricontrolli da finire"),
                    ].filter(Boolean).join(" e ")};
                  </li>
                ))}
              </ul>
            </div>
          )}

          {!closure && (
            <div className="card-info" style={{ marginBottom: 16 }}>
              <strong>Prima di confermare</strong>
              <ul style={{ margin: "8px 0 0", paddingLeft: 20 }}>
                <li>
                  Dopo non si potrà più sapere quale persona ha fatto cosa. Se vi servono i punti o le ore di ciascuno, per
                  esempio per la formazione scuola-lavoro, annotateli adesso.
                </li>
                <li>Scaricate le foto che volete conservare, se ne avete il diritto.</li>
                {!preview.report_published && (
                  <li>
                    Il <Link className="link-accent" to={routes.events.publicReport(id)}>report pubblico</Link> non è pubblicato.
                    Si può pubblicare anche dopo: i numeri non cambiano.
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <ClosureRecord record={closure ? closure.data : preview} closure={closure} />

        <div className="no-print" style={{ marginTop: 16 }}>
          <button type="button" className="btn btn-outline" onClick={() => window.print()}>
            {closure ? "Stampa o salva il verbale" : "Stampa o salva l'anteprima"}
          </button>

          {info.can_close && missing.length === 0 && (
            <form className="card" style={{ padding: 16, marginTop: 16 }} onSubmit={chiudi}>
              <h3 style={{ marginTop: 0 }}>Conferma</h3>
              <label htmlFor="conferma_chiusura">Per confermare scrivi il nome dell&rsquo;evento: <strong>{nome}</strong></label>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", marginTop: 8 }}>
                <div className="form-group" style={{ flex: "1 1 260px", margin: 0 }}>
                  <input id="conferma_chiusura" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" disabled={busy} />
                </div>
                <button type="submit" className="btn btn-primary" disabled={busy || confirm.trim() !== nome.trim()}>
                  {busy ? "Cancellazione in corso…" : "Chiudi il progetto e cancella gli account"}
                </button>
              </div>
            </form>
          )}
          {!closure && !info.can_close && <p className="small muted">Il progetto lo chiude un referente dell&rsquo;organizzazione.</p>}
        </div>
      </div>
    </section>
  );
}
