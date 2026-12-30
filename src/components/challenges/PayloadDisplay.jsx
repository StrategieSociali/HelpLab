// src/components/challenges/PayloadDisplay.jsx
/**
 * Mostra in sola lettura i dati dichiarati in un contributo (numeri, mezzo, comune, foto).
 * Nato nella pagina di revisione del giudice; dall'8b, passo 4a, lo usa anche la pagina
 * «Contributi» di chi gestisce o segue una sfida a porte chiuse.
 *
 * vehicleLabels è solo per display: non usare per logica o calcoli (li fa il backend).
 *
 * PROPS:
 *   payload     {object}  payload del contributo
 *   comuniById  {Map|null} codice ISTAT → nome del comune
 */
import React from "react";
import { photoSrc } from "@/api/photos.api";

const vehicleLabels = {
  car_petrol_old: "Auto Benzina (Pre-Euro 5)",
  car_petrol_new: "Auto Benzina (Euro 6d/7)",
  car_diesel:     "Auto Diesel (Media)",
  car_electric:   "Auto Elettrica (BEV)",
  motorbike:      "Moto / Scooter",
  none:           "Nessun mezzo alternativo",
};

export default function PayloadDisplay({ payload, comuniById }) {
  if (!payload || typeof payload !== "object") return null;

  const { comune_origine, km_percorsi, vehicle_id, evidences, kg_rifiuti, num_alberi, n_capi, volunteer_hours, people_reached } = payload;
  const comuneLabel = comune_origine
    ? (comuniById?.get(comune_origine) || comune_origine)
    : null;
  const hasData = comune_origine || km_percorsi != null || vehicle_id || kg_rifiuti != null || num_alberi != null || n_capi != null || volunteer_hours != null || people_reached != null;
  const photos  = Array.isArray(evidences) ? evidences.filter(Boolean).map(photoSrc) : [];

  return (
    <div
      style={{
        margin: "10px 0",
        padding: "10px 14px",
        background: "rgba(255,255,255,0.06)",
        borderRadius: 8,
        borderLeft: "3px solid rgba(255,255,255,0.2)",
      }}
    >
      <div className="muted small" style={{ marginBottom: 8, fontWeight: 600, letterSpacing: "0.03em" }}>
        DATI DICHIARATI
      </div>

      {/* Dati numerici e testuali */}
      {hasData && (
        <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 16px", margin: 0 }}>
          {comune_origine && (
            <>
              <dt className="muted small">Comune di partenza</dt>
              <dd style={{ margin: 0, fontWeight: 600 }}>{comuneLabel}</dd>
            </>
          )}
          {km_percorsi != null && (
            <>
              <dt className="muted small">Km percorsi in bici</dt>
              <dd style={{ margin: 0, fontWeight: 600 }}>{km_percorsi} km</dd>
            </>
          )}
          {vehicle_id && (
            <>
              <dt className="muted small">Mezzo alternativo</dt>
              <dd style={{ margin: 0, fontWeight: 600 }}>
                {vehicleLabels[vehicle_id] || vehicle_id}
              </dd>
            </>
          )}
          {kg_rifiuti != null && (
            <>
              <dt className="muted small">Kg rifiuti raccolti</dt>
              <dd style={{ margin: 0, fontWeight: 600 }}>{kg_rifiuti} kg</dd>
            </>
          )}
          {num_alberi != null && (
            <>
              <dt className="muted small">Alberi piantati</dt>
              <dd style={{ margin: 0, fontWeight: 600 }}>{num_alberi}</dd>
            </>
          )}
          {n_capi != null && (
            <>
              <dt className="muted small">Capi riusati</dt>
              <dd style={{ margin: 0, fontWeight: 600 }}>{n_capi}</dd>
            </>
          )}
          {volunteer_hours != null && (
            <>
              <dt className="muted small">Ore di volontariato</dt>
              <dd style={{ margin: 0, fontWeight: 600 }}>{volunteer_hours} h</dd>
            </>
          )}
          {people_reached != null && (
            <>
              <dt className="muted small">Persone raggiunte</dt>
              <dd style={{ margin: 0, fontWeight: 600 }}>{people_reached}</dd>
            </>
          )}
        </dl>
      )}

      {/* Foto caricate — miniature cliccabili */}
      {photos.length > 0 && (
        <div style={{ marginTop: hasData ? 10 : 0 }}>
          <div className="muted small" style={{ marginBottom: 6 }}>
            Foto caricate ({photos.length})
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {photos.map((url, i) => (
              <a
                key={i}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                title={`Apri foto ${i + 1} in una nuova scheda`}
                aria-label={`Foto evidenza ${i + 1}`}
                style={{ display: "block", flexShrink: 0 }}
              >
                <img
                  src={url}
                  alt={`Evidenza ${i + 1}`}
                  style={{
                    width: 72,
                    height: 72,
                    objectFit: "cover",
                    borderRadius: 6,
                    border: "2px solid rgba(255,255,255,0.15)",
                    cursor: "pointer",
                    transition: "border-color 0.2s",
                  }}
                  onMouseOver={(e) => e.currentTarget.style.borderColor = "rgba(255,255,255,0.5)"}
                  onMouseOut={(e) => e.currentTarget.style.borderColor = "rgba(255,255,255,0.15)"}
                />
              </a>
            ))}
          </div>
        </div>
      )}

      {!hasData && photos.length === 0 && (
        <span className="muted small">Nessun dato aggiuntivo dichiarato.</span>
      )}
    </div>
  );
}
