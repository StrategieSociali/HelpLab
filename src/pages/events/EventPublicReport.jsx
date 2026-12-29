// src/pages/events/EventPublicReport.jsx
/**
 * «Report pubblico» di un evento a porte chiuse (8b, passo 7b; docs/contesto/
 * porte-chiuse-8b.md, passo 7). Il referente guarda l'anteprima, sceglie comune e nome,
 * pubblica, ripubblica o ritira. L'admin vede e può ritirare, non pubblicare.
 *
 * I numeri pubblicati sono una copia fissa. L'anteprima porta un'impronta: se i dati
 * cambiano prima del clic il BE risponde 409, e qui l'anteprima si rilegge.
 *
 * Le pagine degli eventi sono solo in italiano; il report è anche in inglese.
 *
 * ROUTE: /dashboard/eventi/:id/report-pubblico
 */
import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getPublicReportDraft, publishPublicReport, withdrawPublicReport } from "@/api/publicReport.api";
import ComuneField from "@/components/ComuneField";
import PublicReportView from "@/components/reports/PublicReportView";
import { api } from "@/api/client";
import { routes } from "@/routes";

const giorno = (d) => new Date(d).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });

export default function EventPublicReport() {
  const { id } = useParams();
  const [info, setInfo] = useState(null);
  const [pageError, setPageError] = useState("");
  const [comune, setComune] = useState(null); // codice ISTAT
  const [comuneNome, setComuneNome] = useState("");
  const [showName, setShowName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(async ({ first = false } = {}) => {
    try {
      const d = await getPublicReportDraft(id);
      setInfo(d);
      if (first) {
        setComune(d.location_istat);
        setShowName(!!d.current?.show_name);
      }
    } catch (e) {
      const s = e?.response?.status;
      setPageError(s === 404 ? "Evento non trovato."
        : e?.response?.data?.error || "Non è stato possibile aprire la pagina. Riprova.");
    }
  }, [id]);
  useEffect(() => { load({ first: true }); }, [load]);

  // Nel titolo va il nome del comune senza la sigla, come nella copia pubblicata
  useEffect(() => {
    let alive = true;
    if (!comune) { setComuneNome(""); return undefined; }
    api.get("/v1/comuni")
      .then(({ data }) => {
        const label = data?.items?.find((c) => c.id === comune)?.label ?? "";
        if (alive) setComuneNome(label.replace(/\s*\([^)]*\)\s*$/, ""));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [comune]);

  async function run(action, done) {
    setBusy(true); setErr(""); setMsg("");
    try {
      await action();
      setMsg(done);
    } catch (e) {
      setErr(e?.response?.data?.error || "Operazione non riuscita. Riprova.");
    } finally {
      await load();
      setBusy(false);
      window.scrollTo({ top: 0, behavior: "smooth" }); // l'esito e il collegamento stanno in cima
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

  const { current, missing, numbers, organization } = info;
  const link = current ? `${window.location.origin}${routes.publicReport(current.code)}` : "";
  const ready = missing.length === 0 && !!comune && info.can_publish;
  const preview = numbers && {
    threshold: info.threshold,
    title: { kind: organization.kind, comune: comuneNome, period: info.period },
    organization: showName ? organization.name : null,
    sponsors: showName ? info.sponsors : [],
    ...numbers,
  };

  return (
    <section className="page-section page-text">
      <div className="container" style={{ maxWidth: 900 }}>
        <Link className="btn btn-ghost" to={routes.events.mine}>← I miei eventi</Link>
        <h2 className="page-title">Report pubblico</h2>
        <p style={{ marginBottom: 16 }}>
          Una pagina con i soli numeri d&rsquo;insieme dell&rsquo;evento, che apre chiunque abbia il collegamento.
          Non contiene nomi di persone, titoli, testi né l&rsquo;indirizzo, e non comprende le sfide fuori dal gioco:
          quelle restano nel <Link className="link-accent" to={routes.events.report(id)}>rapporto interno</Link>.
        </p>

        {msg && <div className="card-info success" role="status" style={{ marginBottom: 12 }}>{msg}</div>}
        {err && <div className="card-info error" role="alert" style={{ marginBottom: 12 }}>{err}</div>}

        {current && (
          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <h3 style={{ marginTop: 0 }}>Pubblicato il {giorno(current.published_at)}</h3>
            <p style={{ overflowWrap: "anywhere" }}>
              <a className="link-accent" href={link} target="_blank" rel="noopener noreferrer">{link}</a>
            </p>
            <p className="small muted">
              I numeri sono quelli del giorno della pubblicazione. Se ripubblichi il collegamento resta lo stesso;
              se lo ritiri smette di funzionare, e una nuova pubblicazione ne crea un altro.
            </p>
            <button type="button" className="btn btn-outline" disabled={busy}
              onClick={() => {
                if (window.confirm("Ritiri il report pubblico? Il collegamento già condiviso smetterà di funzionare.")) {
                  run(() => withdrawPublicReport(id), "Report ritirato: il collegamento non funziona più.");
                }
              }}>
              Ritira il report
            </button>
          </div>
        )}

        {missing.length > 0 && (
          <div className="card-info" style={{ marginBottom: 16 }}>
            <strong>Non si può ancora pubblicare:</strong>
            <ul style={{ margin: "8px 0 0", paddingLeft: 20 }}>
              {missing.includes("not_ended") && <li>l&rsquo;evento non è concluso. Lo conclude il team di HelpLab;</li>}
              {missing.includes("no_kind") && (
                <li>
                  manca il tipo di organizzazione: si sceglie nel{" "}
                  <Link className="link-accent" to={routes.organizations.detail(organization.id)}>profilo dell&rsquo;organizzazione</Link>;
                </li>
              )}
              {missing.includes("below_threshold") && (
                <li>hanno contribuito meno di {info.threshold} persone: il report potrebbe far riconoscere qualcuno.</li>
              )}
            </ul>
          </div>
        )}

        {info.can_publish && numbers && (
          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <h3 style={{ marginTop: 0 }}>Cosa mostrare</h3>
            <div className="form-grid" style={{ gridTemplateColumns: "minmax(0, 420px)" }}>
            <ComuneField id="report_comune" label="Comune" value={comune} onChange={setComune} disabled={busy}
              hint="È l'unico luogo che compare nel report." />
            </div>
            <label className="checkbox-single" style={{ marginTop: 12 }}>
              <input type="checkbox" checked={showName} disabled={busy} onChange={(e) => setShowName(e.target.checked)} />
              <span>
                Mostra il nome <strong>{organization.name}</strong>
                {info.sponsors.length > 0 && <> e gli sponsor ({info.sponsors.join(", ")})</>}
              </span>
            </label>
            <p className="small muted">
              Attenzione: anche senza nome, in un comune piccolo il tipo di organizzazione può bastare a riconoscerla,
              per esempio se c&rsquo;è una sola scuola.
            </p>
          </div>
        )}

        {info.pending > 0 && (
          <div className="card-info" style={{ marginBottom: 16 }}>
            Contributi ancora da valutare: {info.pending}. Entrano nel report solo se approvati prima della
            pubblicazione; dopo, serve ripubblicarlo.
          </div>
        )}

        {preview && (
          <>
            <h3>Anteprima</h3>
            <PublicReportView report={preview} />
          </>
        )}

        {info.can_publish && numbers && (
          <div style={{ marginTop: 16 }}>
            {missing.length === 0 && !comune && <p className="small muted">Scegli il comune per pubblicare.</p>}
            <button type="button" className="btn btn-primary" disabled={!ready || busy}
              onClick={() => run(
                () => publishPublicReport(id, { fingerprint: info.fingerprint, locationIstat: comune, showName }),
                "Report pubblicato. Il collegamento da condividere è qui sotto.",
              )}>
              {busy ? "Attendi…" : current ? "Ripubblica con questi dati" : "Pubblica il report"}
            </button>
          </div>
        )}
        {!info.can_publish && <p className="small muted">Il report lo pubblica un referente dell&rsquo;organizzazione.</p>}
      </div>
    </section>
  );
}
