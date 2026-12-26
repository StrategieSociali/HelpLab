// src/pages/challenges/schema.js
/**
 * Scopo: stato iniziale e helper del form multi-step di creazione sfida.
 * Espone EMPTY_CHALLENGE (draft vuoto) e canProceedBasic (completezza dello step base).
 * Nota: da refactorare → canProceedBasic → isFormComplete senza soglie hardcoded (solo completezza formale, niente regole di business).
 */
export const EMPTY_CHALLENGE = {
  title: "",
  description: "",
  impact_type: "",
  location: { address: "", geo: null },
  start_date: "",
  deadline: "",
  target: { kind: "", unit: "", amount: null },
  tasks: [],
  co2e_estimate_kg: null,   // usa CO₂e OPPURE difficulty (mutuamente esclusivi)
  difficulty: null,
  complexity_notes: "",
  sponsor_interest: false,
  sponsor_pitch: "",
  sponsor_budget_requested: null,
  visibility_options: { logo: false, social_mentions: false, press_event: false },
  organizer_visibility: "public",
  terms_consent: false,
  organization_id: null,    // 8a, passo 3: null = proposta «a nome mio»
  closed: false,            // 8b, passo 2a: porta chiusa (solo con un'organizzazione)
  in_game: true,            // 8b, passo 2a: false = fuori dal gioco
};

// Una sfida può iniziare e finire lo stesso giorno (PM-1, 2/10/2026): è il caso di
// un evento di una giornata. Prima la scadenza doveva essere successiva all'inizio,
// e le sfide del 30/8 sono nate con scadenza 1/9. Regola unica per il passo del
// wizard (StepDetails) e per il controllo finale qui sotto.
export function challengeDatesOk(draft) {
  return !!draft.start_date && !!draft.deadline &&
         new Date(draft.deadline) >= new Date(draft.start_date);
}

export function canProceedBasic(draft) {
  const titleOk = (draft.title || "").trim().length >= 5;
  const descOk  = (draft.description || "").trim().length >= 50;
  const targetOk = true;
  const tasksOk  = Array.isArray(draft.tasks) && draft.tasks.length >= 1 &&
                   draft.tasks.some(t => t.evidence_required);
  const modeCO2  = draft.co2e_estimate_kg != null && !draft.difficulty;
  const modeDiff = draft.difficulty && draft.co2e_estimate_kg == null;
  const modeOk   = modeCO2 || modeDiff;
  const addrOk   = !!(draft.location?.address);
  const datesOk  = challengeDatesOk(draft);
  const termsOk  = !!draft.terms_consent;

  return titleOk && descOk && targetOk && tasksOk && modeOk && addrOk && datesOk && termsOk;
}

