// src/api/photos.api.js
/**
 * Foto dei contributi sul nostro server (8b, passo 8a).
 *
 * Endpoint: POST /v1/photos, GET /v1/admin/photos/stuck, POST /v1/admin/photos/cleanup
 *
 * - La foto si ridisegna e si rimpicciolisce nel browser prima dell'invio: pesa meno e
 *   perde i dati nascosti del file, posizione GPS compresa. Se il browser non sa aprirla,
 *   non parte: l'originale non si manda mai.
 * - Il BE restituisce un indirizzo relativo, firmato a scadenza. Nel contributo si rimanda
 *   così com'è; per mostrarlo si passa da `photoSrc`.
 */
import { api, API_BASE, API_PATHS } from "@/api/client";

/** Sotto il limite del BE, che è 1 MB. */
const MAX_BYTES = 950 * 1024;
/** Lato lungo e qualità, dal migliore al più leggero: ci si ferma al primo che basta. */
const STEPS = [[1600, 0.82], [1600, 0.65], [1280, 0.6], [1000, 0.5]];

/** Indirizzo da mettere in <img> e nei collegamenti. Le foto vecchie sono già complete. */
export function photoSrc(url) {
  return typeof url === "string" && url.startsWith("/v1/photos/") ? `${API_BASE}${url}` : url;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("unreadable_image")); };
    img.src = url;
  });
}

async function shrink(file) {
  const img = await loadImage(file);
  for (const [side, quality] of STEPS) {
    const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; // un PNG trasparente diventerebbe nero
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error("unreadable_image");
}

/** Carica una foto e restituisce il suo indirizzo. */
export async function uploadPhoto(file) {
  const blob = await shrink(file);
  const { data } = await api.post(API_PATHS.photos(), blob, { headers: { "Content-Type": "image/jpeg" } });
  return data.url;
}

export async function getStuckPhotos() {
  const { data } = await api.get(API_PATHS.adminPhotosStuck());
  return data;
}

export async function retryPhotoCleanup() {
  const { data } = await api.post(API_PATHS.adminPhotosCleanup(), {});
  return data;
}
