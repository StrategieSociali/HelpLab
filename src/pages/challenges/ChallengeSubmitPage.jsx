/**
 * ChallengeSubmitPage.jsx
 * ----------------------
 * Pagina di invio contributo da parte di un volontario.
 *
 * Scopo:
 * - Consentire al volontario di raccontare cosa ha fatto
 * - Collegare la submission a un task specifico della challenge
 * - Raccogliere evidenze tramite upload foto (Cloudinary) e campi dinamici
 * - Preparare i dati per la validazione del giudice
 *
 * Flusso:
 * 1. Carica i task della challenge (con payload_schema)
 * 2. Il volontario sceglie a quale task si riferisce il contributo
 * 3. Il form si adatta dinamicamente ai campi dello schema del task scelto
 * 4. Se il task richiede "vehicle_id", carica il dropdown da /co2-factors/mobility
 * 5. Le foto vengono caricate direttamente su Cloudinary (unsigned preset)
 * 6. Invia → il giudice approverà o rifiuterà
 *
 * Dipendenze esterne:
 * - Cloudinary (upload diretto, unsigned): cloud_name e upload_preset da env
 *   VITE_CLOUDINARY_CLOUD_NAME e VITE_CLOUDINARY_UPLOAD_PRESET
 *
 * Aggiornato per Sprint 1 — supporto payload_schema dinamico e upload foto.
 */

import React, { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/api/client";
import { routes } from "@/routes";
import { getConsentRequests } from "@/api/events.api";
import ManagedAccountNote from "@/components/organizations/ManagedAccountNote";
import ConsentRequestsModal from "@/components/events/ConsentRequestsModal";
import "../../styles/dynamic-pages.css";

// ─── Costanti Cloudinary ──────────────────────────────────────────────────────
const CLOUDINARY_CLOUD_NAME =
  import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "dmxlulwdv";
const CLOUDINARY_UPLOAD_PRESET =
  import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || "HelpLab";
const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

// ─── Utility: upload singolo file su Cloudinary ───────────────────────────────
async function uploadToCloudinary(file) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(CLOUDINARY_UPLOAD_URL, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error("upload_failed");
  }

  const data = await response.json();
  return data.secure_url;
}

// ─── Componente: campo upload foto ────────────────────────────────────────────
/**
 * Gestisce l'upload di una singola foto verso Cloudinary.
 * Mostra anteprima, stato di caricamento e possibilità di rimozione.
 *
 * UX note: usiamo input file nascosto con bottone custom per compatibilità
 * mobile ottimale (iOS Safari e Android Chrome gestiscono meglio il click
 * su un elemento button che su un input[type=file] direttamente).
 */
function PhotoUploadField({ index, url, onUploaded, onRemove, t }) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ["image/jpeg", "image/png", "image/webp", "image/heic"];
    if (!allowed.includes(file.type) && !file.name.match(/\.(jpe?g|png|webp|heic)$/i)) {
      setUploadError(t("photo.errors.format"));
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setUploadError(t("photo.errors.size"));
      return;
    }

    setUploading(true);
    setUploadError("");

    try {
      const uploadedUrl = await uploadToCloudinary(file);
      onUploaded(index, uploadedUrl);
    } catch (err) {
      setUploadError(t("photo.errors.upload"));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="photo-upload-field">
      {url ? (
        <div className="photo-preview-row">
          <img
            src={url}
            alt={t("photo.altText", { index: index + 1 })}
            className="photo-thumb"
          />
          <div className="photo-preview-info">
            <span className="photo-uploaded-label">{t("photo.uploaded")}</span>
            <button
              type="button"
              className="btn btn-outline btn-small"
              onClick={() => onRemove(index)}
              aria-label={t("photo.removeAria", { index: index + 1 })}
            >
              {t("photo.remove")}
            </button>
          </div>
        </div>
      ) : (
        /*
          DUE pulsanti, non uno.
          `accept="image/*"` da solo non basta più: su Android recente Chrome apre
          il Photo Picker di sistema, che la fotocamera NON la offre (verificato dal
          PM su due telefoni diversi, 7/8/2026). L'unico modo per aprire davvero la
          fotocamera è un input con `capture`, che però esclude la galleria: da qui
          due controlli distinti, così la persona sceglie e nessuna delle due strade
          viene tolta. A un evento servono entrambe: chi scatta sul momento e chi
          carica una foto fatta poco prima.
        */
        uploading ? (
          <div className="btn btn-outline photo-upload-btn" aria-busy="true">
            <span className="upload-loading">
              <span className="spinner-inline" aria-hidden="true" />
              {t("photo.uploading")}
            </span>
          </div>
        ) : (
          <div className="photo-upload-actions">
            <label className="btn btn-primary photo-upload-btn">
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                style={{ display: "none" }}
                aria-label={t("photo.cameraAria", { index: index + 1 })}
              />
              <span>{t("photo.cameraBtn")}</span>
            </label>

            <label className="btn btn-outline photo-upload-btn">
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                style={{ display: "none" }}
                aria-label={t("photo.galleryAria", { index: index + 1 })}
              />
              <span>{t("photo.galleryBtn")}</span>
            </label>
          </div>
        )
      )}

      {uploadError && (
        <div className="callout error" role="alert" style={{ marginTop: 6 }}>
          {uploadError}
        </div>
      )}
    </div>
  );
}

// ─── Componente principale ────────────────────────────────────────────────────
export default function ChallengeSubmitPage() {
  const { t } = useTranslation("pages/challengeSubmit", { useSuspense: false });
  const { id: challengeId } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [tasksError, setTasksError] = useState("");
  const [mobilityOptions, setMobilityOptions] = useState([]);
  // Modo per cui sono state caricate le voci: «nessun mezzo» si legge
  // «A piedi o in bicicletta» nel modo `emits` (punto 6, 2/10/2026).
  const [mobilityOptionsMode, setMobilityOptionsMode] = useState(null);
  const [mobilityLoading, setMobilityLoading] = useState(false);
  const [comuniOptions, setComuniOptions] = useState([]);
  const [comuniLoading, setComuniLoading] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [activityDescription, setActivityDescription] = useState("");
  const [payloadFields, setPayloadFields] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Stato della sfida: se non è `open` non si contribuisce (regola lato BE dal
  // 4/8/2026). Lo leggiamo PRIMA di mostrare il form: far compilare campi e
  // caricare foto per poi rifiutare l'invio sarebbe la frizione peggiore.
  const [challengeStatus, setChallengeStatus] = useState(null);
  // 8b, passo 6b: falso solo per un account creato dall'organizzazione, dove non può contribuire
  const [canContribute, setCanContribute] = useState(true);
  // 8b, passo 7a (scelta 8.1): a porte chiuse, sotto ogni testo libero, l'avviso sui dati di altri
  const [isClosedDoor, setIsClosedDoor] = useState(false);

  useEffect(() => {
    if (!challengeId) return;
    let alive = true;
    api
      .get(`/v1/challenges/${challengeId}`)
      .then(({ data }) => {
        if (!alive) return;
        setChallengeStatus(data?.status ?? null);
        setCanContribute(data?.can_contribute !== false);
        setIsClosedDoor(!!data?.closed);
      })
      .catch(() => { /* non blocchiamo il form: decide comunque il BE all'invio */ });
    return () => { alive = false; };
  }, [challengeId]);

  const challengeIsOpen = challengeStatus === null || challengeStatus === "open";

  // Consenso all'ente organizzatore (8a, passo 5, scelta 6): si chiede all'apertura
  // del modulo, PRIMA della compilazione, così sul telefono non si perde quanto
  // compilato. Solo se la sfida è in eventi in corso con un ente a cui la persona
  // non ha ancora risposto: lo decide il BE. Non blocca mai: un errore qui non
  // mostra nulla e il modulo resta usabile.
  const [consentItems, setConsentItems] = useState([]);
  useEffect(() => {
    if (!challengeId || !token) return;
    let alive = true;
    getConsentRequests(challengeId)
      .then((items) => { if (alive) setConsentItems(items); })
      .catch(() => {});
    return () => { alive = false; };
  }, [challengeId, token]);

  // ── Caricamento task della challenge ──────────────────────────────────────
  useEffect(() => {
    if (!challengeId) return;

    const loadTasks = async () => {
      setTasksLoading(true);
      setTasksError("");
      try {
        const { data } = await api.get(`/v1/challenges/${challengeId}/tasks`);
        const list = Array.isArray(data) ? data : [];
        setTasks(list);
        if (list.length === 0) {
          setTasksError(t("errors.noTasks"));
        }
      } catch (err) {
        console.error("Errore caricamento task:", err?.response || err);
        setTasksError(t("errors.loadTasks"));
      } finally {
        setTasksLoading(false);
      }
    };

    loadTasks();
  }, [challengeId]);

  // ── Caricamento opzioni mobilità (condizionale) ───────────────────────────
  const loadMobilityOptions = useCallback(async (mode) => {
    const key = mode || "";
    if (mobilityOptions.length > 0 && mobilityOptionsMode === key) return;
    setMobilityLoading(true);
    try {
      const { data } = await api.get(
        `/v1/co2-factors/mobility${mode ? `?mode=${encodeURIComponent(mode)}` : ""}`
      );
      // Scarta le voci prive di id: `/co2-factors/mobility` include anche la
      // riga `_comment_tree` del file fattori, che lo schema di risposta
      // serializza come `{}`. Senza filtro diventava una SETTIMA opzione vuota
      // in fondo alla tendina, con value undefined → React usa il testo
      // dell'option, cioè "" → vehicle_id vuoto e submit rifiutato (30/8/2026).
      setMobilityOptions((data?.items || []).filter((o) => o && o.id));
      setMobilityOptionsMode(key);
    } catch (err) {
      console.error("Errore caricamento opzioni mobilità:", err);
    } finally {
      setMobilityLoading(false);
    }
  }, [mobilityOptions.length, mobilityOptionsMode]);

  // ── Caricamento elenco comuni (condizionale, mobility) ────────────────────
  // Lista { id (codice ISTAT), label } per il campo comune d'origine. Le
  // coordinate restano server-side: il FE usa solo id+label (come per i mezzi).
  const loadComuni = useCallback(async () => {
    if (comuniOptions.length > 0) return;
    setComuniLoading(true);
    try {
      const { data } = await api.get("/v1/comuni");
      setComuniOptions((data?.items || []).filter((o) => o && o.id));
    } catch (err) {
      console.error("Errore caricamento comuni:", err);
    } finally {
      setComuniLoading(false);
    }
  }, [comuniOptions.length]);

  // ── Cambio task ───────────────────────────────────────────────────────────
  const handleTaskChange = (taskId) => {
    setSelectedTaskId(taskId);
    setError("");

    if (!taskId) {
      setPayloadFields({});
      return;
    }

    const task = tasks.find((t) => String(t.id) === String(taskId));
    if (!task) return;

    const fields = task.payload_schema?.fields || [];
    const initial = {};
    fields.forEach((field) => {
      if (field.type === "url_array") {
        initial[field.name] = Array(field.minItems || 1).fill("");
      } else {
        initial[field.name] = "";
      }
    });
    setPayloadFields(initial);

    const needsMobility = fields.some((f) => f.name === "vehicle_id");
    if (needsMobility) {
      loadMobilityOptions(task.payload_schema?.mobility_config?.mode);
    }
    const needsComuni = fields.some((f) => f.name === "comune_origine");
    if (needsComuni) {
      loadComuni();
    }
  };

  const handleFieldChange = (fieldName, value) => {
    setPayloadFields((prev) => ({ ...prev, [fieldName]: value }));
  };

  const handlePhotoUploaded = (fieldName, photoIndex, url) => {
    setPayloadFields((prev) => {
      const updated = [...(prev[fieldName] || [])];
      updated[photoIndex] = url;
      return { ...prev, [fieldName]: updated };
    });
  };

  const handlePhotoRemove = (fieldName, photoIndex) => {
    setPayloadFields((prev) => {
      const updated = [...(prev[fieldName] || [])];
      updated[photoIndex] = "";
      return { ...prev, [fieldName]: updated };
    });
  };

  const handleAddPhoto = (fieldName) => {
    setPayloadFields((prev) => ({
      ...prev,
      [fieldName]: [...(prev[fieldName] || []), ""],
    }));
  };

  // ── Validazione frontend basata su payload_schema ─────────────────────────
  const validatePayload = (task) => {
    const fields = task.payload_schema?.fields || [];

    for (const field of fields) {
      const value = payloadFields[field.name];

      if (field.required) {
        if (field.type === "url_array") {
          const filled = (value || []).filter((v) => v.trim() !== "");
          if (filled.length < (field.minItems || 1)) {
            return t("validation.minPhotos", { count: field.minItems || 1 });
          }
        } else if (value === "" || value === null || value === undefined) {
          // fieldLabel vuole l'OGGETTO campo: passandogli field.name la label
          // usciva vuota e il messaggio diceva «Il campo "" è obbligatorio»,
          // cioè nascondeva proprio il campo da correggere (30/8/2026).
          const label = fieldLabel(field, t);
          return t("validation.required", { label });
        }
      }

      if (field.type === "number" && value !== "") {
        const num = parseFloat(value);
        if (isNaN(num) || (field.min !== undefined && num < field.min)) {
          return t("validation.minValue", {
            label: fieldLabel(field, t),
            min: field.min,
          });
        }
      }
    }

    return null;
  };

  // ── Invio form ────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!token) {
      setError(t("errors.notAuthenticated"));
      return;
    }

    if (!selectedTaskId) {
      setError(t("errors.noTaskSelected"));
      return;
    }

    const task = tasks.find((t) => String(t.id) === String(selectedTaskId));
    const validationError = validatePayload(task);
    if (validationError) {
      setError(validationError);
      return;
    }

    const fields = task?.payload_schema?.fields || [];
    const builtPayload = {};

    fields.forEach((field) => {
      const value = payloadFields[field.name];
      if (field.type === "number") {
        builtPayload[field.name] = parseFloat(value);
      } else if (field.type === "url_array") {
        builtPayload[field.name] = (value || []).filter((v) => v.trim() !== "");
      } else {
        builtPayload[field.name] = value;
      }
    });

    setLoading(true);

    try {
      await api.post(`/v1/challenges/${challengeId}/submissions`, {
        task_id: Number(selectedTaskId),
        visibility: "participants",
        activity_description: activityDescription.trim() || undefined,
        payload: builtPayload,
      });

      navigate(`${routes.me.contributions}?challenge=${challengeId}`);
    } catch (err) {
      console.error("Errore invio submission:", err);

      const backendErrors = err?.response?.data?.errors;
      // Rete di sicurezza: la sfida può essere stata chiusa mentre l'utente
      // compilava. Senza questo ramo mostreremmo il codice grezzo del BE.
      if (err?.response?.status === 409 && err?.response?.data?.error === "challenge_not_open") {
        setChallengeStatus(err?.response?.data?.status ?? "closed");
        setError(t("errors.challengeClosed"));
      } else if (err?.response?.status === 409 && err?.response?.data?.error === "already_submitted") {
        // Sulle sfide a fiducia si invia una volta sola (BE 0.18.11). Senza questo
        // ramo il fallback qui sotto mostrerebbe `error` per primo, cioè il codice
        // grezzo "already_submitted" a schermo — proprio ciò che il ramo della
        // sfida chiusa esiste per evitare.
        setError(t("errors.alreadySubmitted"));
      } else if (Array.isArray(backendErrors) && backendErrors.length > 0) {
        setError(backendErrors.join(" — "));
      } else {
        setError(
          err?.response?.data?.error ||
          err?.response?.data?.message ||
          t("errors.submitFailed")
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const selectedTask = tasks.find(
    (t) => String(t.id) === String(selectedTaskId)
  );
  const schemaFields = selectedTask?.payload_schema?.fields || [];

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <section className="page-section page-text">
      <div className="container space-y-6">

        <header>
          <h1 className="page-title">{t("title")}</h1>
          <p className="page-subtitle">{t("subtitle")}</p>
        </header>

        {error && (
          <div className="callout error" role="alert">
            {error}
          </div>
        )}

        {/* Sfida non più aperta: si spiega e ci si ferma qui, senza mostrare il
            form. Il BE rifiuterebbe comunque l'invio (409 challenge_not_open). */}
        {/* `card-info` e non `callout`: la CSS documenta che `.callout` ha sfondo
            CHIARO (pensato per pagine chiare) mentre `.card-info` è il vetro scuro
            delle pagine come questa. Stesso inciampo già corretto il 18/6 sul
            blocco "Configurazione mobilità". */}
        {!canContribute && <ManagedAccountNote textKey="challenge" />}

        {canContribute && !challengeIsOpen && (
          <div className="card-info neutral">
            <p>{t("status.challengeClosed")}</p>
            {/* Pulsante e non link testuale: su sfondo scuro il colore di default
                dei link visitati diventa illeggibile. `btn btn-outline` è già lo
                stile usato per le azioni sulle card scure (es. EventDetail). */}
            <p style={{ marginTop: 10 }}>
              <Link
                to={routes.dashboard.challengeLive(challengeId)}
                className="btn btn-outline"
              >
                {t("status.challengeClosedLink")}
              </Link>
            </p>
          </div>
        )}

        {canContribute && challengeIsOpen && tasksLoading && (
          <div className="card-info neutral">
            {t("status.loadingTasks")}
          </div>
        )}

        {canContribute && challengeIsOpen && tasksError && !tasksLoading && (
          <div className="callout error">{tasksError}</div>
        )}

        {canContribute && challengeIsOpen && !tasksLoading && tasks.length > 0 && (
          <form onSubmit={handleSubmit} noValidate>
            <div className="card">
              <div className="form-grid">

                {/* ── SELEZIONE TASK ────────────────────────────────────── */}
                <div className="form-group">
                  <label htmlFor="taskSelect">
                    {t("taskSelect.label")}
                  </label>

                  <select
                    id="taskSelect"
                    className="control"
                    value={selectedTaskId}
                    onChange={(e) => handleTaskChange(e.target.value)}
                    required
                  >
                    <option value="">{t("taskSelect.placeholder")}</option>
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title || `Task #${t.id}`}
                      </option>
                    ))}
                  </select>

                  <div className="hint">{t("taskSelect.hint")}</div>

                  {selectedTask?.description && (
                    <div
                      className="callout neutral"
                      style={{ marginTop: 8, padding: 10 }}
                    >
                      <small className="muted">
                        {selectedTask.description}
                      </small>
                    </div>
                  )}
                </div>

                {/* ── CAMPI DINAMICI DA payload_schema ─────────────────── */}
                {schemaFields.map((field) => (
                  <DynamicField
                    key={field.name}
                    field={field}
                    value={payloadFields[field.name]}
                    mobilityOptions={mobilityOptions}
                    mobilityLoading={mobilityLoading}
                    comuniOptions={comuniOptions}
                    comuniLoading={comuniLoading}
                    onFieldChange={handleFieldChange}
                    onPhotoUploaded={handlePhotoUploaded}
                    onPhotoRemove={handlePhotoRemove}
                    onAddPhoto={handleAddPhoto}
                    privacyNote={isClosedDoor}
                    t={t}
                  />
                ))}

                {/* ── DESCRIZIONE ATTIVITÀ ──────────────────────────────── */}
                {selectedTaskId && (
                  <div className="form-group">
                    <label htmlFor="activityDescription">
                      {t("activityDescription.label")}{" "}
                      <span className="muted">({t("activityDescription.optional")})</span>
                    </label>

                    <textarea
                      id="activityDescription"
                      value={activityDescription}
                      onChange={(e) => setActivityDescription(e.target.value)}
                      placeholder={t("activityDescription.placeholder")}
                      rows={3}
                    />

                    <div className="hint">{t("activityDescription.hint")}</div>
                    {isClosedDoor && <div className="hint warn">{t("closedDoor.noPersonalData")}</div>}
                  </div>
                )}
              </div>

              {/* CTA */}
              {selectedTaskId && (
                <div
                  className="cta-row"
                  style={{
                    marginTop: 24,
                    display: "flex",
                    justifyContent: "center",
                  }}
                >
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={loading}
                    aria-busy={loading}
                  >
                    {loading ? t("cta.submitting") : t("cta.submit")}
                  </button>
                </div>
              )}
            </div>
          </form>
        )}
      </div>
      {consentItems.length > 0 && (
        <ConsentRequestsModal items={consentItems} onDone={() => setConsentItems([])} />
      )}
    </section>
  );
}

// ─── Componente: campo dinamico ────────────────────────────────────────────────
/**
 * Renderizza un singolo campo del form in base al tipo definito nel payload_schema.
 * Tipi supportati: "number", "string" (con vehicle_id → select), "url_array"
 * Il parametro `t` viene passato dall'alto per rispettare le regole sugli hook.
 */
function DynamicField({
  field,
  value,
  mobilityOptions,
  mobilityLoading,
  comuniOptions,
  comuniLoading,
  onFieldChange,
  onPhotoUploaded,
  onPhotoRemove,
  onAddPhoto,
  privacyNote = false,
  t,
}) {
  const label = fieldLabel(field, t);

  // Testo grezzo digitato nel campo comune. Serve a distinguere «non ho ancora
  // scritto niente» da «ho scritto un nome che non corrisponde a nessun comune»:
  // solo il secondo caso va segnalato, e va segnalato SUBITO, non all'invio.
  const [comuneTyped, setComuneTyped] = useState("");

  // ── Comune d'origine (mobility) — input con datalist (typeahead) ──────────
  // L'utente digita e seleziona dalla lista; al backend va il codice ISTAT (id).
  // Datalist anziché select per gestire bene ~8.000 voci con ricerca incrementale.
  if (field.type === "string" && field.name === "comune_origine") {
    // Mappa label→id per risolvere la scelta dell'utente nel codice ISTAT.
    // Confronto normalizzato (spazi + maiuscole): chi digita "ravenna (ra)" o
    // lascia uno spazio in coda intende lo stesso comune di chi tocca il
    // suggerimento, e prima si ritrovava il campo vuoto senza capire perché.
    const normalize = (x) => String(x ?? "").trim().toLowerCase();
    const byLabel = new Map(comuniOptions.map((o) => [normalize(o.label), o.id]));

    // Nome senza la sigla di provincia, accettato SOLO se identifica un unico
    // comune: gli omonimi ("Peschiera") restano ambigui e vanno scelti dalla
    // lista, altrimenti si assegnerebbe una distanza sbagliata in silenzio.
    const byName = new Map();
    for (const o of comuniOptions) {
      const n = normalize(String(o.label).replace(/\s*\([^)]*\)\s*$/, ""));
      byName.set(n, byName.has(n) ? null : o.id);
    }

    const resolveComune = (text) => {
      const k = normalize(text);
      if (!k) return "";
      return byLabel.get(k) || byName.get(k) || "";
    };

    const selectedLabel =
      comuniOptions.find((o) => o.id === value)?.label ?? "";
    // Ha scritto qualcosa, ma non corrisponde a nessun comune: il campo SEMBRA
    // compilato ed è vuoto. È il caso che il 30/8 ha bloccato l'invio.
    const comuneUnresolved = comuneTyped.trim() !== "" && !value;
    return (
      <div className="form-group">
        <label htmlFor="field-comune_origine">
          {label}
          {field.required && <span aria-hidden="true"> *</span>}
        </label>

        {comuniLoading ? (
          <div className="callout neutral">{t("comune.loading")}</div>
        ) : (
          <>
            <input
              id="field-comune_origine"
              className="control"
              list="comuni-list"
              defaultValue={selectedLabel}
              placeholder={t("comune.placeholder")}
              required={field.required}
              aria-required={field.required}
              onChange={(e) => {
                // Salva il codice ISTAT corrispondente alla label scelta;
                // stringa vuota se il testo non corrisponde a nessun comune.
                setComuneTyped(e.target.value);
                onFieldChange(field.name, resolveComune(e.target.value));
              }}
            />
            <datalist id="comuni-list">
              {comuniOptions.map((opt) => (
                <option key={opt.id} value={opt.label} />
              ))}
            </datalist>
          </>
        )}

        {comuneUnresolved && (
          <div className="hint warn">{t("comune.notFound")}</div>
        )}

        {fieldHint(field, t) && <div className="hint">{fieldHint(field, t)}</div>}
      </div>
    );
  }

  // ── Campo numerico ────────────────────────────────────────────────────────
  if (field.type === "number") {
    return (
      <div className="form-group">
        <label htmlFor={`field-${field.name}`}>
          {label}
          {field.required && <span aria-hidden="true"> *</span>}
        </label>

        <input
          id={`field-${field.name}`}
          type="number"
          className="control"
          value={value ?? ""}
          onChange={(e) => onFieldChange(field.name, e.target.value)}
          min={field.min ?? 0}
          step="0.1"
          required={field.required}
          placeholder={fieldPlaceholder(field, t)}
          aria-required={field.required}
        />

        {fieldHint(field, t) && <div className="hint">{fieldHint(field, t)}</div>}
      </div>
    );
  }

  // ── Dropdown mezzo di trasporto alternativo ───────────────────────────────
  if (field.type === "string" && field.name === "vehicle_id") {
    return (
      <div className="form-group">
        <label htmlFor="field-vehicle_id">
          {label}
          {field.required && <span aria-hidden="true"> *</span>}
        </label>

        {mobilityLoading ? (
          <div className="callout neutral">
            {t("mobility.loading")}
          </div>
        ) : (
          <select
            id="field-vehicle_id"
            className="control"
            value={value ?? ""}
            onChange={(e) => onFieldChange(field.name, e.target.value)}
            required={field.required}
            aria-required={field.required}
          >
            <option value="">{t("mobility.placeholder")}</option>
            {mobilityOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        )}

        {fieldHint(field, t) && <div className="hint">{fieldHint(field, t)}</div>}
      </div>
    );
  }

  // ── Upload foto (url_array) ───────────────────────────────────────────────
  if (field.type === "url_array") {
    const photos = Array.isArray(value) ? value : [];
    const minItems = field.minItems || 1;
    const uploadedCount = photos.filter((p) => p.trim() !== "").length;

    return (
      <div className="form-group">
        <label>
          {label}
          {field.required && <span aria-hidden="true"> *</span>}
        </label>

        <div className="hint" style={{ marginBottom: 10 }}>
          {fieldHint(field, t, minItems)}
        </div>

        <div className="photo-upload-list">
          {photos.map((url, idx) => (
            <PhotoUploadField
              key={idx}
              index={idx}
              url={url}
              onUploaded={(photoIndex, uploadedUrl) =>
                onPhotoUploaded(field.name, photoIndex, uploadedUrl)
              }
              onRemove={(photoIndex) =>
                onPhotoRemove(field.name, photoIndex)
              }
              t={t}
            />
          ))}
        </div>

        {photos.length < 5 && (
          <button
            type="button"
            className="btn btn-outline"
            style={{ marginTop: 8 }}
            onClick={() => onAddPhoto(field.name)}
          >
            {t("photo.addMore")}
          </button>
        )}

        {uploadedCount > 0 && (
          <div className="hint" style={{ marginTop: 6 }}>
            {t("photo.counter", { uploaded: uploadedCount, total: photos.length })}
            {uploadedCount < minItems && (
              <span className="text-warning">
                {" "}
                {t("photo.counterMissing", { missing: minItems - uploadedCount })}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  // ── Fallback: input testo generico ───────────────────────────────────────
  return (
    <div className="form-group">
      <label htmlFor={`field-${field.name}`}>
        {label}
        {field.required && <span aria-hidden="true"> *</span>}
      </label>
      <input
        id={`field-${field.name}`}
        type="text"
        className="control"
        value={value ?? ""}
        onChange={(e) => onFieldChange(field.name, e.target.value)}
        required={field.required}
        aria-required={field.required}
      />
      {privacyNote && <div className="hint warn">{t("closedDoor.noPersonalData")}</div>}
    </div>
  );
}

// ─── Utility: label, placeholder e hint per i campi del payload ───────────────
// `t` viene passato come parametro perché queste funzioni sono fuori
// dai componenti React e non possono usare hook direttamente.

function fieldLabel(field, t) {
  if (field.label) return field.label;
  const result = t(`fields.${field.name}.label`, { defaultValue: "" });
  return result || field.name;
}

function fieldPlaceholder(field, t) {
  if (field.placeholder) return field.placeholder;
  return t(`fields.${field.name}.placeholder`, { defaultValue: "" });
}

function fieldHint(field, t, minItems) {
  if (field.hint) return field.hint;
  return t(`fields.${field.name}.hint`, { count: minItems, defaultValue: "" });
}
