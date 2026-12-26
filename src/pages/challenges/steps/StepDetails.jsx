/**
 * StepDetails.jsx
 * ---------------
 * Step 1 del wizard di creazione challenge.
 * Raccoglie i dati base: titolo, descrizione, tipo impatto,
 * indirizzo, date e visibilità organizzatore.
 *
 * NOTA: impact_type è fondamentale — viene letto da StepTargets
 * per generare automaticamente il payload_schema dei task.
 * Ogni modifica ai valori delle option deve essere allineata
 * con la mappatura in StepTargets.jsx (IMPACT_SCHEMA_MAP).
 */

import React from "react";
import { challengeDatesOk } from "../schema";
import OrganizationChoice from "@/components/organizations/OrganizationChoice";
import AccessChoice from "@/components/organizations/AccessChoice";

export default function StepDetails({ value = {}, onChange }) {
  const v = value || {};
  const loc = v.location || {};
  const set = (patch) => onChange(patch);
  const setLoc = (patch) => onChange({ location: { ...loc, ...patch } });

  // Soglie validazione
  const TITLE_MIN = 5;
  const DESC_MIN  = 50;

  const titleLen = (v.title || "").trim().length;
  const descLen  = (v.description || "").trim().length;
  const addrOk   = !!(loc.address && loc.address.trim());
  const datesOk  = challengeDatesOk(v);

  return (
    <>
      <h3>1) Dettagli base</h3>

      <div className="form-grid">
        {/* A NOME DI CHI (8a, passo 3): solo per chi è membro di un ente.
            All'approvazione la sfida nasce dell'ente. */}
        <OrganizationChoice
          value={v.organization_id ?? null}
          onChange={(id) => set({ organization_id: id })}
          context="proposal"
        />

        {/* PORTA E GIOCO (8b, passo 2a) */}
        <AccessChoice
          kind="challenge"
          orgId={v.organization_id ?? null}
          closed={!!v.closed}
          inGame={v.in_game !== false}
          onChange={set}
        />

        {/* TITOLO */}
        <label>
          Titolo
          <input
            className={`control ${
              titleLen >= TITLE_MIN
                ? "input-valid"
                : titleLen
                ? "input-invalid"
                : ""
            }`}
            placeholder={`Titolo (${TITLE_MIN}–80)`}
            value={v.title || ""}
            onChange={(e) => set({ title: e.target.value })}
          />
          <div className={`hint ${titleLen >= TITLE_MIN ? "ok" : "warn"}`}>
            {titleLen >= TITLE_MIN
              ? "OK"
              : `Minimo ${TITLE_MIN} caratteri (${titleLen}/${TITLE_MIN})`}
          </div>
        </label>

        {/* DESCRIZIONE */}
        <label>
          Descrizione
          <textarea
            className={`control ${
              descLen >= DESC_MIN
                ? "input-valid"
                : descLen
                ? "input-invalid"
                : ""
            }`}
            rows={6}
            placeholder={`Descrivi cosa si farà (${DESC_MIN}–1200)`}
            value={v.description || ""}
            onChange={(e) => set({ description: e.target.value })}
          />
          <div className={`hint ${descLen >= DESC_MIN ? "ok" : "warn"}`}>
            {descLen >= DESC_MIN
              ? "OK"
              : `Minimo ${DESC_MIN} caratteri (${descLen}/${DESC_MIN})`}
          </div>
        </label>

        {/* TIPO IMPATTO
            ATTENZIONE: i valori delle option devono corrispondere
            alle chiavi di IMPACT_SCHEMA_MAP in StepTargets.jsx.
            Non modificare i value senza aggiornare anche quella mappa. */}
        <label>
          Tipo impatto
          <select
            className="control"
            value={v.impact_type || ""}
            onChange={(e) => set({ impact_type: e.target.value })}
          >
            <option value="">Seleziona…</option>
            <option value="tree_planting">Piantumazione alberi</option>
            <option value="no_waste">Riduzione rifiuti</option>
            <option value="reuse">Riuso tessile</option>
            <option value="mobility">Mobilità sostenibile</option>
            <option value="green_area">Riqualificazione aree verdi</option>
            <option value="social">Attività sociale</option>
            <option value="education">Educazione</option>
            <option value="other">Altro</option>
          </select>
          {/* Feedback visivo sul tipo scelto */}
          {v.impact_type && (
            <div className="hint ok">
              I task di questa sfida raccoglieranno automaticamente i dati
              rilevanti per questo tipo di impatto.
            </div>
          )}
        </label>

        {/* INDIRIZZO */}
        <label>
          Indirizzo
          <input
            className={`control ${
              addrOk ? "input-valid" : loc.address ? "input-invalid" : ""
            }`}
            placeholder="Via/Piazza…"
            value={loc.address || ""}
            onChange={(e) => setLoc({ address: e.target.value })}
          />
          <div className={`hint ${addrOk ? "ok" : "warn"}`}>
            {addrOk ? "OK" : "Inserisci un indirizzo"}
          </div>
        </label>

        {/* DATE */}
        <div className="form-row">
          <label>
            Inizio
            <input
              type="date"
              className="control"
              value={v.start_date || ""}
              onChange={(e) => set({ start_date: e.target.value })}
            />
          </label>

          <label>
            Scadenza
            <input
              type="date"
              className={`control ${
                datesOk ? "input-valid" : v.deadline ? "input-invalid" : ""
              }`}
              value={v.deadline || ""}
              onChange={(e) => set({ deadline: e.target.value })}
            />
            <div className={`hint ${datesOk ? "ok" : "warn"}`}>
              {datesOk
                ? "OK"
                : "La scadenza deve essere uguale o successiva all'inizio"}
            </div>
          </label>
        </div>

        {/* VISIBILITÀ ORGANIZZATORE */}
        <label>
          Visibilità organizzatore
          <select
            className="control"
            value={v.visibility_options?.organizer_visibility || "public"}
            onChange={(e) =>
              set({
                visibility_options: {
                  ...(v.visibility_options || {}),
                  organizer_visibility: e.target.value,
                },
              })
            }
          >
            <option value="public">Pubblico</option>
            <option value="private-to-participants">Solo partecipanti</option>
          </select>
        </label>
      </div>
    </>
  );
}
