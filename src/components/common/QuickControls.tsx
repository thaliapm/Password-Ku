import React from 'react';
import { Globe, Moon, Sparkles, Shield, Sun, Monitor } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useTheme } from '../../themes/ThemeProvider';

interface QuickControlsProps {
  compact?: boolean;
}

export const QuickControls: React.FC<QuickControlsProps> = ({ compact = false }) => {
  const { language, setLanguage, t } = useI18n();
  const { appearance, setStyle, setColorMode } = useTheme();

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Language Switcher */}
      <div
        className="inline-flex items-center p-1 rounded-xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
        role="group"
        aria-label={t('common.language')}
      >
        <Globe className="w-3.5 h-3.5 mx-1.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
        <button
          type="button"
          onClick={() => setLanguage('id')}
          className="px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          style={
            language === 'id'
              ? {
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
        >
          ID
        </button>
        <button
          type="button"
          onClick={() => setLanguage('en')}
          className="px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          style={
            language === 'en'
              ? {
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
        >
          EN
        </button>
      </div>

      {/* Style Switcher (Feminine / Classic) */}
      <div
        className="inline-flex items-center p-1 rounded-xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
        role="group"
        aria-label={t('appearance.styleTitle')}
      >
        <button
          type="button"
          onClick={() => setStyle('feminine')}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          style={
            appearance.style === 'feminine'
              ? {
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          {!compact && <span>{t('appearance.feminineName')}</span>}
        </button>
        <button
          type="button"
          onClick={() => setStyle('classic')}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          style={
            appearance.style === 'classic'
              ? {
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
        >
          <Shield className="w-3.5 h-3.5 shrink-0" />
          {!compact && <span>{t('appearance.classicName')}</span>}
        </button>
      </div>

      {/* Color Mode Switcher */}
      <div
        className="inline-flex items-center p-1 rounded-xl border"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
        role="group"
        aria-label={t('appearance.colorModeTitle')}
      >
        <button
          type="button"
          onClick={() => setColorMode('light')}
          title={t('appearance.lightMode')}
          aria-label={t('appearance.lightMode')}
          className="p-1.5 rounded-lg transition-colors cursor-pointer"
          style={
            appearance.colorMode === 'light'
              ? {
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
        >
          <Sun className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setColorMode('dark')}
          title={t('appearance.darkMode')}
          aria-label={t('appearance.darkMode')}
          className="p-1.5 rounded-lg transition-colors cursor-pointer"
          style={
            appearance.colorMode === 'dark'
              ? {
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
        >
          <Moon className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setColorMode('system')}
          title={t('appearance.systemMode')}
          aria-label={t('appearance.systemMode')}
          className="p-1.5 rounded-lg transition-colors cursor-pointer"
          style={
            appearance.colorMode === 'system'
              ? {
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                }
              : { color: 'var(--text-secondary)' }
          }
        >
          <Monitor className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
