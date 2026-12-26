// src/components/organizations/AccessChoice.jsx
/**
 * Porta chiusa e «in gioco» alla nascita (8b, passo 2a; docs/contesto/porte-chiuse-8b.md,
 * scelte 1 e 6). Si sceglie solo qui: dopo la nascita li cambia solo l'admin.
 *
 * - «A porte chiuse» solo con un'organizzazione scelta: il BE la rifiuta senza.
 * - «Fuori dal gioco» solo per le sfide (`kind="challenge"`).
 * - Chiusa e fuori dal gioco: la sfida nasce subito, senza l'approvazione dell'admin.
 *
 * Solo italiano, come il resto del wizard delle sfide e dei moduli degli eventi.
 *
 * PROPS:
 *   kind        {"challenge"|"event"}
 *   orgId       {number|null}   organizzazione scelta
 *   closed      {boolean}
 *   inGame      {boolean}       solo per le sfide
 *   onChange    {Function}      riceve { closed } o { in_game }
 */
import React, { useEffect } from "react";

export default function AccessChoice({ kind = "challenge", orgId = null, closed = false, inGame = true, onChange }) {
  const conEnte = orgId != null;
  // Senza organizzazione non si chiude: se la tolgo, la porta torna aperta
  useEffect(() => { if (!conEnte && closed) onChange({ closed: false }); }, [conEnte]); // eslint-disable-line react-hooks/exhaustive-deps

  const nome = kind === "event" ? "L'evento" : "La sfida";

  return (
    <fieldset className="form-group access-choice">
      <legend>Chi la vede</legend>

      <label className="checkbox-single">
        <input
          type="checkbox"
          checked={closed}
          disabled={!conEnte}
          onChange={(e) => onChange({ closed: e.target.checked })}
        />
        <span>
          <strong>A porte chiuse</strong>: {nome.toLowerCase()} la vedono solo le persone dell'organizzazione
          e chi metterete nell'elenco dei partecipanti.
          {!conEnte && " Si può scegliere solo a nome di un'organizzazione."}
        </span>
      </label>

      {kind === "challenge" && (
        <label className="checkbox-single">
          <input
            type="checkbox"
            checked={!inGame}
            onChange={(e) => onChange({ in_game: !e.target.checked })}
          />
          <span>
            <strong>Fuori dal gioco</strong>: niente punti né classifiche, per esempio un registro presenze
            o una raccolta di dati. L'impatto resta nel report dell'organizzazione.
          </span>
        </label>
      )}

      {kind === "challenge" && closed && !inGame && (
        <p className="hint ok">A porte chiuse e fuori dal gioco: la sfida nasce subito, senza l'approvazione di HelpLab.</p>
      )}
      <p className="hint">Si sceglie adesso: dopo la nascita non si cambia più.</p>
    </fieldset>
  );
}
