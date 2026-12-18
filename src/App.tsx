import React from 'react';
import { CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { ThemeProvider } from './themes/ThemeProvider';
import { I18nProvider, useI18n } from './i18n';
import { VaultProvider, useVault } from './stores/VaultContext';
import { AuthScreens } from './components/auth/AuthScreens';
import { VaultWorkspace } from './components/layout/VaultWorkspace';
import { RecoveryKitModal } from './components/auth/RecoveryKitModal';
import { AppLogo } from './components/branding/AppLogo';
import { APP_BRANDING } from './config/branding';

function AppShell() {
  const { status, toasts, dismissToast } = useVault();
  const { t } = useI18n();

  return (
    <>
      {status === 'booting' && (
        <div
          className="min-h-screen flex flex-col items-center justify-center gap-3 p-6"
          style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
        >
          <AppLogo size="lg" />
          <div className="font-display font-bold text-xl">{APP_BRANDING.name}</div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {APP_BRANDING.attribution} · {t('common.loading')}
          </div>
        </div>
      )}

      {(status === 'onboarding' || status === 'locked') && <AuthScreens />}

      {status === 'unlocked' && <VaultWorkspace />}

      <RecoveryKitModal />

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
          aria-live="polite"
        >
          {toasts.map((toast) => {
            const color =
              toast.type === 'error'
                ? 'var(--status-danger)'
                : toast.type === 'warning'
                ? 'var(--status-warning)'
                : toast.type === 'success'
                ? 'var(--status-success)'
                : 'var(--accent-primary)';
            return (
              <div
                key={toast.id}
                className="pointer-events-auto border px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: color,
                  color: 'var(--text-primary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {toast.type === 'error' ? (
                    <ShieldAlert className="w-4 h-4 shrink-0" style={{ color }} />
                  ) : toast.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color }} />
                  ) : (
                    <Info className="w-4 h-4 shrink-0" style={{ color }} />
                  )}
                  <span className="truncate">{toast.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="p-0.5 opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                  aria-label={t('common.close')}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <VaultProvider>
          <AppShell />
        </VaultProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
