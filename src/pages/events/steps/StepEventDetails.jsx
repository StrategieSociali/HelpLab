// src/pages/events/steps/StepEventDetails.jsx
/**
 * StepEventDetails.jsx
 * --------------------
 * Step 1 del wizard di creazione evento.
 * Raccoglie: nome, descrizione, date, indirizzo, logo.
 *
 * PROPS:
 *   value    {Object}   - draft corrente
 *   onChange {Function} - patch parziale sul draft (come in CreateChallenge)
 *
 * VALIDAZIONE:
 * Feedback visivo inline — nessun blocco hard qui, la validazione
 * definitiva prima del submit è in CreateEvent.jsx.
 */

import React from "react";
import OrganizationChoice from "@/components/organizations/OrganizationChoice";
import AccessChoice from "@/components/organizations/AccessChoice";
import ComuneField from "@/components/ComuneField";

// Soglie validazione (allineate con i requisiti BE — handoff §8)
const NAME_MIN = 5;
// La descrizione è FACOLTATIVA, ma se compilata il BE ne pretende almeno 20
// caratteri (`createEventSchema`). Il vincolo non era dichiarato da nessuna parte
// e produceva un 400 apparentemente immotivato (B20, 6/8).
const DESCRIPTION_MIN = 20;

export default function StepEventDetails({ value = {}, onChange, operatorOrg = null }) {
  const v   = value || {};
  const set = (patch) => onChange(patch);

  // Feedback validazione
  const nameLen = (v.name || "").trim().length;
  const nameOk  = nameLen >= NAME_MIN;

  const descLen = (v.description || "").trim().length;
  const descOk  = descLen === 0 || descLen >= DESCRIPTION_MIN;

  const datesOk =
    !!v.start_date &&
    !!v.end_date &&
    new Date(v.end_date) >= new Date(v.start_date);

  return (
    <>
      <h3 className="dynamic-subtitle" style={{ marginBottom: 16 }}>
        1) Informazioni evento
      </h3>

      <div className="form-grid">

        {/* A NOME DI CHI (8a, passo 3): compare solo a chi è membro di un ente.
            Cambiare ente toglie le sfide scelte al passo 2: quelle collegabili
            dipendono dall'ente dell'evento. */}
        {operatorOrg && (
          <div className="callout neutral">
            Evento a porte chiuse dell'organizzazione <strong>{operatorOrg.name}</strong>. Nasce in bozza e
            sei già nel suo elenco; lo pubblica un referente.
          </div>
        )}
        {!operatorOrg && <OrganizationChoice
          value={v.organization_id ?? null}
          onChange={(id) => set({ organization_id: id, challengeIds: [] })}
          context="event"
        />}

        {/* PORTA (8b, passo 2a): solo alla creazione, e cambiarla toglie le sfide
            scelte, perché un evento chiuso accetta solo sfide chiuse.
            EditEvent non usa questo passo: in modifica la porta la cambia solo l'admin. */}
        {!operatorOrg && <AccessChoice
          kind="event"
          orgId={v.organization_id ?? null}
          closed={!!v.closed}
          onChange={(patch) => set({ ...patch, challengeIds: [] })}
        />}

        {/* NOME */}
        <label>
          Nome evento *
          <input
            className={`control ${
              nameOk ? "input-valid" : nameLen ? "input-invalid" : ""
            }`}
            placeholder={`Nome evento (min ${NAME_MIN} caratteri)`}
            value={v.name || ""}
            onChange={(e) => set({ name: e.target.value })}
            maxLength={200}
          />
          <div className={`hint ${nameOk ? "ok" : "warn"}`}>
            {nameOk
              ? "OK"
              : `Minimo ${NAME_MIN} caratteri (${nameLen}/${NAME_MIN})`}
          </div>
          {/* Lo slug viene generato dal BE dal nome — mai costruirlo qui */}
        </label>

        {/* DESCRIZIONE — facoltativa, ma con un minimo se compilata (B20) */}
        <label>
          Descrizione
          <textarea
            className={`control ${descLen === 0 ? "" : descOk ? "input-valid" : "input-invalid"}`}
            rows={4}
            placeholder="Descrivi l'evento, gli obiettivi, chi può partecipare…"
            value={v.description || ""}
            onChange={(e) => set({ description: e.target.value })}
          />
          <div className={`hint ${descOk ? "ok" : "warn"}`}>
            {descLen === 0
              ? `Facoltativa. Se la compili servono almeno ${DESCRIPTION_MIN} caratteri.`
              : descOk
              ? "OK"
              : `Ancora ${DESCRIPTION_MIN - descLen} caratteri (oppure lasciala vuota).`}
          </div>
        </label>

        {/* DATE */}
        <div className="form-row">
          <label>
            Data inizio *
            <input
              type="date"
              className={`control ${v.start_date ? "input-valid" : ""}`}
              value={v.start_date || ""}
              onChange={(e) => set({ start_date: e.target.value })}
            />
          </label>

          <label>
            Data fine *
            <input
              type="date"
              className={`control ${
                datesOk ? "input-valid" : v.end_date ? "input-invalid" : ""
              }`}
              value={v.end_date || ""}
              onChange={(e) => set({ end_date: e.target.value })}
            />
          </label>
        </div>
        {v.start_date && v.end_date && (
          <div className={`hint ${datesOk ? "ok" : "warn"}`}>
            {datesOk
              ? "OK"
              : "La data di fine deve essere uguale o successiva all'inizio"}
          </div>
        )}

        {/* INDIRIZZO */}
        <label>
          Indirizzo
          <input
            className="control"
            placeholder="Es: Bologna, Piazza Maggiore"
            value={v.location_address || ""}
            onChange={(e) => set({ location_address: e.target.value })}
          />
          <div className="hint">
            L'indirizzo sarà mostrato ai partecipanti con link a OpenStreetMap.
          </div>
        </label>

        {/* COMUNE (8b, passo 7a): solo a porte chiuse, l'unico luogo del report pubblico */}
        {v.closed && (
          <ComuneField
            id="event_comune"
            label="Comune"
            value={v.location_istat ?? null}
            onChange={(istat) => set({ location_istat: istat })}
            hint="Serve al report pubblico: se l'organizzazione lo pubblicherà, il luogo sarà solo il comune, mai l'indirizzo."
          />
        )}

        {/* LOGO URL
            Il logo viene caricato su Cloudinary dal creatore e incollato qui.
            Non gestiamo upload diretto in questo form — lo slug non esiste ancora
            e la challenge non è ancora creata. L'upload può essere fatto dopo
            tramite PATCH /events/:id dalla pagina di dettaglio (Fase 3). */}
        <label>
          URL logo (opzionale)
          <input
            className="control"
            type="url"
            placeholder="https://res.cloudinary.com/…"
            value={v.logo_url || ""}
            onChange={(e) => set({ logo_url: e.target.value })}
          />
          <div className="hint">
            Incolla l'URL del logo dopo averlo caricato su Cloudinary.
            Puoi aggiungerlo anche dopo la creazione dell'evento.
          </div>
        </label>

      </div>
    </>
  );
}
