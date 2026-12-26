// src/api/password.api.js
/**
 * Recupero della password e collegamento per sceglierla (8b, passo 1).
 *
 * ENDPOINT: POST /api/v1/auth/password/forgot { email }            → { ok: true } sempre
 *           POST /api/v1/auth/password/reset  { token, password }  → { ok: true }
 *                                              400 { error: 'invalid_or_expired' | 'password_too_short' }
 */
import { api, API_PATHS } from "@/api/client";

export async function requestPasswordReset(email) {
  const res = await api.post(API_PATHS.passwordForgot, { email });
  return res.data;
}

export async function choosePassword(token, password) {
  const res = await api.post(API_PATHS.passwordReset, { token, password });
  return res.data;
}
