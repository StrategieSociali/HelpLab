// src/pages/reports/PublicReportPage.jsx
/**
 * Pagina pubblica del report di un evento a porte chiuse (8b, passo 7b): si apre dal
 * collegamento che l'organizzazione condivide, senza account. Non è in nessun elenco del
 * sito e chiede ai motori di ricerca di non indicizzarla.
 *
 * ROUTE: /rapporti/:code
 */
import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getPublicReport } from "@/api/publicReport.api";
import PublicReportView from "@/components/reports/PublicReportView";

export default function PublicReportPage() {
  const { code } = useParams();
  const { t, ready } = useTranslation("pages/publicReport", { useSuspense: false });
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null); // "notFound" | "error"

  useEffect(() => {
    let alive = true;
    setReport(null); setError(null);
    getPublicReport(code)
      .then((r) => { if (alive) setReport(r); })
      .catch((e) => { if (alive) setError(e?.response?.status === 404 ? "notFound" : "error"); });
    return () => { alive = false; };
  }, [code]);

  useEffect(() => {
    const m = document.createElement("meta");
    m.name = "robots"; m.content = "noindex";
    document.head.appendChild(m);
    return () => m.remove();
  }, []);

  if (!ready) return null;
  return (
    <section className="page-section page-text">
      <div className="container" style={{ maxWidth: 900 }}>
        {error && <div className="card-info" role="alert">{t(error)}</div>}
        {!error && !report && <p role="status">{t("loading")}</p>}
        {report && (
          <>
            <div className="no-print" style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
              <button type="button" className="btn btn-outline" onClick={() => window.print()}>{t("print")}</button>
            </div>
            <PublicReportView report={report} />
          </>
        )}
      </div>
    </section>
  );
}
