import React, { createContext, useContext, useEffect, useState } from 'react';
import { LanguageCode } from '../types/vault';
import { idTranslations } from './id';
import { enTranslations } from './en';

const STORAGE_KEY = 'password-ku-language';

type TranslationDict = typeof idTranslations;

interface I18nContextValue {
  language: LanguageCode;
  locale: 'id-ID' | 'en-US';
  setLanguage: (lang: LanguageCode) => void;
  t: (path: string, params?: Record<string, string | number>) => string;
  formatDate: (isoString: string, includeTime?: boolean) => string;
  dict: TranslationDict;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function loadStoredLanguage(): LanguageCode {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'en') return 'en';
  } catch {
    // Ignore storage errors
  }
  return 'id'; // Default language per BP-PATCH-001
}

function getNestedValue(obj: unknown, path: string): string | undefined {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(loadStoredLanguage);

  const setLanguage = (lang: LanguageCode) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const dict = language === 'en' ? enTranslations : idTranslations;
  const locale = language === 'en' ? 'en-US' : 'id-ID';

  const t = (path: string, params?: Record<string, string | number>): string => {
    let text =
      getNestedValue(dict, path) ??
      getNestedValue(idTranslations, path) ??
      path;
    if (params) {
      for (const [key, val] of Object.entries(params)) {
        text = text.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), String(val));
      }
    }
    return text;
  };

  const formatDate = (isoString: string, includeTime = false): string => {
    try {
      const date = new Date(isoString);
      if (Number.isNaN(date.getTime())) return isoString;
      return new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        ...(includeTime ? { timeStyle: 'short' } : {}),
      }).format(date);
    } catch {
      return isoString;
    }
  };

  return React.createElement(
    I18nContext.Provider,
    { value: { language, locale, setLanguage, t, formatDate, dict } },
    children
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
