// src/components/organizations/ManagedAccountNote.jsx
/**
 * Spiega a chi ha un account creato dalla sua organizzazione perché qui manca un'azione
 * (8b, passo 6b; docs/contesto/porte-chiuse-8b.md, passo 6, proposta 11). Non mostra
 * niente a chi ha un account normale.
 *
 * PROPS: textKey {"profile"|"page"|"challenge"}  la frase, in managedAccount.*
 */
import React from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";

export default function ManagedAccountNote({ textKey }) {
  const { t } = useTranslation("pages/organizations", { useSuspense: false });
  const { user } = useAuth();
  if (!user?.managed_by) return null;
  return (
    <div className="card-info neutral" role="note">
      {t(`managedAccount.${textKey}`, { name: user.managed_by })}
    </div>
  );
}
