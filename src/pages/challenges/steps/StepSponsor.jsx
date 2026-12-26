// src/pages/challenges/steps/StepSponsor.jsx
/**
 * Scopo: step "Sponsor" del form multi-step di creazione sfida (CreateChallenge).
 * Gestisce sponsor associato e opzioni di visibilità (visibility_options) della sfida.
 */
import React from "react";

export default function StepSponsor({ value = {}, onChange }) {
  const v = value || {};
  const vis = v.visibility_options || {};
  const set = (patch) => onChange(patch);

  const termsOk = !!v.terms_consent;
  
   // ✅ validazione pitch: min 50 caratteri per far diventare verde il font
  const PITCH_MIN = 50;
  const pitchLen = (v.sponsor_pitch || "").trim().length;
  const pitchOk  = pitchLen >= PITCH_MIN;

  return (
    <>
      <h3>4) Sponsor & revisione</h3>

      <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input
          type="checkbox"
          checked={!!v.sponsor_interest}
          onChange={(e) => set({ sponsor_interest: e.target.checked })}
        />
        Cerco uno sponsor
      </label>

      {/* 8b, passo 3 (scelta 4, regola del PM del 24/12/2026): una sfida chiusa che cerca
          uno sponsor la vedono gli account sponsor, con titolo e descrizione */}
      {v.closed && v.sponsor_interest && (
        <div className="hint warn" role="note" style={{ marginTop: 8 }}>
          La sfida è a porte chiuse: cercando uno sponsor, <strong>titolo e descrizione diventano
          visibili agli account sponsor</strong> di HelpLab, per candidarsi. Non devono contenere nomi
          o dati che permettano di riconoscere qualcuno (per una scuola: istituto, classe, studenti).
          Compiti, contributi e classifiche restano visibili solo a chi partecipa.
        </div>
      )}

      {v.sponsor_interest && (
        <div className="form-grid" style={{ marginTop: 8 }}>
          <label>
            Presentati allo sponsor (50–500)
            <textarea
              className={`control ${pitchOk ? 'input-valid' : (pitchLen ? 'input-invalid' : '')}`}
              rows={4}
              value={v.sponsor_pitch || ""}
              onChange={(e) => set({ sponsor_pitch: e.target.value })}
              placeholder="Racconta chi siete, cosa farete, perché dovrebbero sostenervi…"
            />
          </label>

          <label>
            Budget richiesto (EUR)
            <input
              type="number"
              min={0}
              className="control"
              value={v.sponsor_budget_requested ?? ""}
              onChange={(e) =>
                set({
                  sponsor_budget_requested:
                    e.target.value === "" ? null : Number(e.target.value) || 0,
                })
              }
            />
          </label>

          <div className="form-row">
            <label>
              <input
                type="checkbox"
                checked={!!vis.logo}
                onChange={(e) => set({ visibility_options: { ...vis, logo: e.target.checked } })}
              />{" "}
              Logo
            </label>

            <label>
              <input
                type="checkbox"
                checked={!!vis.social_mentions}
                onChange={(e) =>
                  set({ visibility_options: { ...vis, social_mentions: e.target.checked } })
                }
              />{" "}
              Menzioni social
            </label>

            <label>
              <input
                type="checkbox"
                checked={!!vis.press_event}
                onChange={(e) =>
                  set({ visibility_options: { ...vis, press_event: e.target.checked } })
                }
              />{" "}
              Evento stampa
            </label>
          </div>
        </div>
      )}

      <div className="card" style={{ padding: 12, marginTop: 12 }}>
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <div><strong>Target:</strong> {v.target?.amount ?? "—"} {v.target?.unit || ""}</div>
          <div><strong>Durata:</strong> {v.start_date || "?"} → {v.deadline || "?"}</div>
          <div><strong>Luogo:</strong> {v.location?.address || "—"}</div>
        </div>
      </div>

      <label style={{ marginTop: 12 }}>
        <input
          type="checkbox"
          checked={!!v.terms_consent}
          onChange={(e) => set({ terms_consent: e.target.checked })}
        />{" "}
        Confermo termini e diritti sui media (obbligatorio)
      </label>
      <div className={`hint ${termsOk ? 'ok' : 'warn'}`}>
        {termsOk ? 'OK' : 'Devi confermare i termini per inviare la proposta'}
      </div>
    </>
  );
}

