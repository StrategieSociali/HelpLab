// src/components/reports/ClosureRecord.jsx
/**
 * Il documento della chiusura di un progetto (8b, passo 8b): «Anteprima» prima della
 * conferma, «Verbale di cancellazione» dopo. Solo conteggi, nessun nome di chi è cancellato:
 * altrimenti il documento conserverebbe proprio ciò che si cancella.
 *
 * `record` sono i numeri del BE; `closure` ({ closed_at, closed_by }) c'è solo nel verbale.
 */
import React from "react";
import styles from "../../styles/PublicReport.module.css";

const giorno = (d) => new Date(d).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
const giornoOra = (d) => new Date(d).toLocaleString("it-IT", { dateStyle: "long", timeStyle: "short" });

export default function ClosureRecord({ record: r, closure }) {
  const fatto = !!closure;
  const condivise = r.challenges.filter((c) => c.shared);
  const voci = [
    [fatto ? "Account cancellati" : "Account da cancellare", r.accounts.cleared + r.accounts.deleted],
    ["Contributi senza più foto né testi", r.contributions],
    [fatto ? "Foto cancellate" : "Foto da cancellare", r.photos],
    [fatto ? "Note di chi ha valutato, cancellate" : "Note di chi ha valutato, da cancellare", r.judge_notes],
  ];
  return (
    <article className={styles.report}>
      <header className={styles.header}>
        <p className={styles.kicker}>{fatto ? "Verbale di cancellazione" : "Anteprima della cancellazione"}</p>
        <h2 className={styles.title}>{r.event.name}</h2>
        <p className={styles.org}>{r.organization}</p>
        <p className={styles.muted}>
          Evento n. {r.event.id}, dal {giorno(r.event.start_date)} al {giorno(r.event.end_date)}.{" "}
          {fatto
            ? <>Progetto chiuso il {giornoOra(closure.closed_at)}{closure.closed_by && <>, confermato da {closure.closed_by}</>}.</>
            : <>Situazione al {giornoOra(new Date())}: non è stato ancora cancellato niente.</>}
        </p>
      </header>

      <section>
        <h2>{fatto ? "Che cosa è stato cancellato" : "Che cosa si cancella"}</h2>
        <dl className={styles.stats}>
          {voci.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        {r.accounts.deleted > 0 && (
          <p>Tra gli account, {r.accounts.deleted === 1 ? "1 non è mai stato attivato" : `${r.accounts.deleted} non sono mai stati attivati`}.</p>
        )}
        <p>
          Di ogni account si {fatto ? "sono cancellati" : "cancellano"} email, password, nome, date, consenso all&rsquo;informativa
          e appartenenza all&rsquo;organizzazione. Non resta nessun elenco delle persone cancellate.
        </p>
      </section>

      <section>
        <h2>Che cosa resta</h2>
        <ul>
          <li>I numeri dei contributi, i punti e l&rsquo;impatto, senza più un nome: i totali del progetto non cambiano.</li>
          {r.kept_in.map((k) => (
            <li key={k.event}>
              {k.accounts === 1 ? "1 account, perché serve" : `${k.accounts} account, perché servono`} al progetto ancora aperto «{k.event}».
              Di questo progetto se ne cancellano comunque foto e testi.
            </li>
          ))}
          {condivise.length > 0 && (
            <li>
              Foto e testi di {condivise.map((c) => `«${c.title}»`).join(", ")}: {condivise.length === 1 ? "la sfida fa" : "le sfide fanno"} parte
              anche di un altro progetto ancora aperto, e si cancellano alla chiusura di quello.
            </li>
          )}
          {r.others.people > 0 && (
            <li>
              I contributi di chi ha un account proprio, non creato dall&rsquo;organizzazione
              ({r.others.people === 1 ? "1 persona" : `${r.others.people} persone`}, {r.others.photos} foto): la cancellazione la chiede chi li ha inviati.
            </li>
          )}
        </ul>
      </section>

      <section>
        <h2>Sfide del progetto</h2>
        {r.challenges.length ? <ul>{r.challenges.map((c, i) => <li key={i}>{c.title}</li>)}</ul> : <p>Nessuna.</p>}
      </section>

      <footer className={styles.notes}>
        <p>
          I dati cancellati spariscono anche dalle copie di sicurezza del server entro 30 giorni. Il fornitore di posta conserva per 180 giorni il registro delle email inviate, con indirizzo, data ed esito.
        </p>
      </footer>
    </article>
  );
}
