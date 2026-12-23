// src/pages/site/Associations.jsx
/**
 * Scopo: la pagina per associazioni, cooperative sociali ed enti del terzo
 * settore (target principale). Ci porta la porta «Misurare e raccontare un
 * evento». Schema comune in RolePage, testi in pages/associations.json.
 * FE 2.1 (feat/struttura-sito), 23/12/2026.
 */
import React from "react";
import RolePage from "@/components/site/RolePage";

export default function Associations() {
  return <RolePage ns="pages/associations" target="associazione" page="associazioni" />;
}
