// src/api/password.api.js
/**
 * Recupero della password e collegamento per sceglierla (8b, passo 1).
 *
 * ENDPOINT: POST /api/v1/auth/password/forgot { email }            → { ok: true } sempre
 *           POST /api/v1/auth/password/reset  { token, password }  → { ok: true }
 *                                              400 { error: 'invalid_or_expired' | 'password_too_short' }
 *           Primo accesso di un account gestito (8b, passo 6a): reset accetta { nickname }
 *                                              409 { error: 'nickname_taken' }, 400 'invalid_nickname'
 *           POST /api/v1/auth/password/check  { token } → { activation, nickname?, organization? }
 *           GET  /api/v1/auth/nickname/suggest          → { nickname }
 */
import { api, API_PATHS } from "@/api/client";

export async function requestPasswordReset(email) {
  const res = await api.post(API_PATHS.passwordForgot, { email });
  return res.data;
}

export async function choosePassword(token, password, nickname) {
  const res = await api.post(API_PATHS.passwordReset, { token, password, ...(nickname ? { nickname } : {}) });
  return res.data;
}

/** Legge il codice senza usarlo. */
export async function checkPasswordCode(token) {
  const res = await api.post(API_PATHS.passwordCheck, { token });
  return res.data;
}

/** Un nome di fantasia libero. */
export async function suggestNickname() {
  const res = await api.get(API_PATHS.nicknameSuggest);
  return res.data?.nickname ?? "";
}
