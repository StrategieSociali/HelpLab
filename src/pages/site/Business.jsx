// src/pages/site/Business.jsx
/**
 * Scopo: la pagina per aziende e PMI. Ci portano le porte «Dimostrare cosa fa
 * la tua impresa» e «Far partecipare i tuoi dipendenti» (#dipendenti). Prende il
 * posto di /business/packages, che ora rimanda qui. Schema comune in RolePage,
 * testi in pages/business.json. FE 2.1 (feat/struttura-sito), 23/12/2026.
 */
import React from "react";
import RolePage from "@/components/site/RolePage";

export default function Business() {
  return <RolePage ns="pages/business" target="impresa" page="imprese" />;
}
