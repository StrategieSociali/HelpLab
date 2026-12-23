// src/i18n/index.js
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import HttpApi from 'i18next-http-backend';
import { APP_VERSION } from '@/config/constants';

i18n
  .use(HttpApi)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    fallbackLng: 'it',
    supportedLngs: ['it', 'en'],
    
    
    
//risorse da precaricare
    ns: ['pages/login', 'components/common/header'], 
    defaultNS: 'pages/login',
    
    
    debug: false,
    interpolation: {
      escapeValue: false,
    },
    backend: {
      // La versione nell'indirizzo: a ogni rilascio il browser riscarica le
      // traduzioni. Il server non manda Cache-Control per questi file, e senza
      // il parametro il browser teneva i JSON vecchi (staging, 23/12/2026: home
      // con le chiavi al posto dei testi, perché le chiavi nuove non c'erano).
      loadPath: `/locales/{{lng}}/{{ns}}.json?v=${APP_VERSION}`,
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
  });

export default i18n;

