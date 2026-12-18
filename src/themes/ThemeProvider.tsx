import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AppearancePreferences,
  ApplicationStyle,
  ColorMode,
  DEFAULT_APPEARANCE,
} from '../types/vault';

const STORAGE_KEY = 'password-ku-appearance';

interface ThemeContextValue {
  appearance: AppearancePreferences;
  resolvedDark: boolean;
  setStyle: (style: ApplicationStyle) => void;
  setColorMode: (mode: ColorMode) => void;
  setAnimationsEnabled: (enabled: boolean) => void;
  setReducedMotion: (mode: 'system' | 'enabled' | 'disabled') => void;
  resetAppearance: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function loadStoredAppearance(): AppearancePreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const parsed = JSON.parse(raw) as Partial<AppearancePreferences>;
    return {
      style: parsed.style === 'classic' ? 'classic' : 'feminine',
      colorMode:
        parsed.colorMode === 'dark' || parsed.colorMode === 'system'
          ? parsed.colorMode
          : 'light',
      animationsEnabled:
        typeof parsed.animationsEnabled === 'boolean'
          ? parsed.animationsEnabled
          : true,
      reducedMotion:
        parsed.reducedMotion === 'enabled' || parsed.reducedMotion === 'disabled'
          ? parsed.reducedMotion
          : 'system',
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setAppearance] = useState<AppearancePreferences>(
    loadStoredAppearance
  );
  const [systemDark, setSystemDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  const resolvedDark =
    appearance.colorMode === 'dark' ||
    (appearance.colorMode === 'system' && systemDark);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance));
    } catch {
      // Ignore storage quota errors
    }
    const root = document.documentElement;
    root.setAttribute('data-style', appearance.style);
    if (resolvedDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    root.classList.remove('reduce-motion', 'system-motion');
    if (!appearance.animationsEnabled || appearance.reducedMotion === 'enabled') {
      root.classList.add('reduce-motion');
    } else if (appearance.reducedMotion === 'system') {
      root.classList.add('system-motion');
    }
  }, [appearance, resolvedDark]);

  const value: ThemeContextValue = {
    appearance,
    resolvedDark,
    setStyle: (style) => setAppearance((prev) => ({ ...prev, style })),
    setColorMode: (colorMode) => setAppearance((prev) => ({ ...prev, colorMode })),
    setAnimationsEnabled: (animationsEnabled) =>
      setAppearance((prev) => ({ ...prev, animationsEnabled })),
    setReducedMotion: (reducedMotion) =>
      setAppearance((prev) => ({ ...prev, reducedMotion })),
    resetAppearance: () => setAppearance(DEFAULT_APPEARANCE),
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
