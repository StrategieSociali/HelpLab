// src/components/ComuneField.jsx
/**
 * Scelta di un comune italiano dall'elenco del BE (GET /v1/comuni): si scrive e si sceglie
 * dal suggerimento, al BE va il codice ISTAT (8b, passo 7a; docs/contesto/porte-chiuse-8b.md).
 *
 * Il testo si riconosce senza badare a maiuscole e spazi; il nome senza la sigla vale solo
 * se è di un comune solo. Se il testo non corrisponde a nessun comune lo dice subito: il
 * campo sembrerebbe compilato e sarebbe vuoto.
 *
 * PROPS:
 *   id        {string}
 *   label     {string}
 *   value     {string|null}  codice ISTAT
 *   onChange  {Function}     riceve il codice, o null se il testo non è un comune
 *   hint      {string}
 *   disabled  {boolean}
 */
import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api/client";

const norm = (x) => String(x ?? "").trim().toLowerCase();

export default function ComuneField({ id, label, value = null, onChange, hint, disabled = false }) {
  const [comuni, setComuni] = useState([]);
  const [failed, setFailed] = useState(false);
  // null: non ho ancora scritto, si mostra il comune salvato
  const [typed, setTyped] = useState(null);

  useEffect(() => {
    let alive = true;
    api.get("/v1/comuni")
      .then(({ data }) => { if (alive) setComuni(Array.isArray(data?.items) ? data.items : []); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  const codici = useMemo(() => {
    const m = new Map();
    for (const c of comuni) {
      const nome = norm(String(c.label).replace(/\s*\([^)]*\)\s*$/, ""));
      m.set(nome, m.has(nome) ? null : c.id);
    }
    for (const c of comuni) m.set(norm(c.label), c.id);
    return m;
  }, [comuni]);

  const text = typed ?? comuni.find((c) => c.id === value)?.label ?? "";

  return (
    <label htmlFor={id}>
      {label}
      <input
        id={id}
        className="control"
        list={`${id}-list`}
        placeholder="Scrivi il nome e scegli dall'elenco"
        autoComplete="off"
        value={text}
        disabled={disabled || failed || comuni.length === 0}
        onChange={(e) => {
          setTyped(e.target.value);
          onChange(codici.get(norm(e.target.value)) ?? null);
        }}
      />
      <datalist id={`${id}-list`}>
        {comuni.map((c) => <option key={c.id} value={c.label} />)}
      </datalist>
      {failed && <div className="hint warn">Elenco dei comuni non disponibile: ricarica la pagina.</div>}
      {typed?.trim() && !value && (
        <div className="hint warn">Comune non riconosciuto, o nome di più comuni: sceglilo dall&rsquo;elenco.</div>
      )}
      {hint && <div className="hint">{hint}</div>}
    </label>
  );
}
