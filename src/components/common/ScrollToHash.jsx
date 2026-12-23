// src/components/common/ScrollToHash.jsx
/**
 * Scopo: portare chi apre un indirizzo con un'ancora (es. /imprese#dipendenti)
 * alla sezione giusta, e riportare in cima quando si cambia pagina.
 *
 * React Router non lo fa da solo: senza questo un link del menu a una sezione
 * apriva la pagina in cima, e un cambio di pagina restava a metà scorrimento.
 *
 * - Con l'ancora: cerca l'elemento per qualche fotogramma, perché le sezioni
 *   possono comparire dopo il caricamento dei testi (i18n via http).
 * - Senza ancora: torna in cima solo se è cambiato il percorso, non quando
 *   cambiano i parametri (?next=, filtri delle liste).
 *
 * Nato con feat/struttura-sito (FE 2.1), 23/12/2026.
 */
import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

export default function ScrollToHash() {
  const { pathname, hash } = useLocation();
  const lastPath = useRef(pathname);

  useEffect(() => {
    const pathChanged = lastPath.current !== pathname;
    lastPath.current = pathname;

    if (!hash) {
      if (pathChanged) window.scrollTo(0, 0);
      return undefined;
    }

    const id = decodeURIComponent(hash.slice(1));
    let tries = 0;
    let frame = 0;
    const find = () => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (tries++ < 40) frame = window.requestAnimationFrame(find);
    };
    find();
    return () => window.cancelAnimationFrame(frame);
  }, [pathname, hash]);

  return null;
}
