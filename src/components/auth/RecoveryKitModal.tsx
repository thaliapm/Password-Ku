import React, { useState } from 'react';
import { Check, Copy, Download, KeyRound, ShieldAlert } from 'lucide-react';
import { APP_BRANDING } from '../../config/branding';
import { useI18n } from '../../i18n';
import { useVault } from '../../stores/VaultContext';

export const RecoveryKitModal: React.FC = () => {
  const { pendingRecoveryKey, clearPendingRecoveryKey, copySensitive, pushToast } = useVault();
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  if (!pendingRecoveryKey) return null;

  const handleCopy = async () => {
    await copySensitive(pendingRecoveryKey, false);
    setCopied(true);
    pushToast('success', t('common.copied'));
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadKit = () => {
    const content = [
      `${APP_BRANDING.fullName} — RECOVERY KIT`,
      `Version: v${APP_BRANDING.version}`,
      `Created: ${new Date().toISOString()}`,
      '',
      'KEEP THIS RECOVERY KEY IN A SAFE, OFFLINE LOCATION.',
      'Anyone with this key can unlock your encrypted vault if your Master Password is lost.',
      '',
      `256-BIT RECOVERY KEY:`,
      pendingRecoveryKey,
      '',
      `Official Repository: ${APP_BRANDING.github.repositoryUrl}`,
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PasswordKu-RecoveryKit-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recovery-kit-title"
    >
      <div
        className="w-full max-w-lg border p-6 shadow-xl space-y-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="flex items-start gap-3">
          <div
            className="p-2.5 rounded-xl shrink-0"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-soft-text)',
            }}
          >
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 id="recovery-kit-title" className="text-lg font-bold">
              {t('auth.recoverySetupTitle')}
            </h2>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t('auth.recoverySetupDesc')}
            </p>
          </div>
        </div>

        <div
          className="p-4 border rounded-xl font-mono text-sm tracking-wider break-all select-all leading-relaxed"
          style={{
            backgroundColor: 'var(--bg-surface-subtle)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          {pendingRecoveryKey}
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 py-2.5 px-4 text-xs font-semibold border flex items-center justify-center gap-2 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{t('auth.copyRecoveryKey')}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadKit}
            className="flex-1 py-2.5 px-4 text-xs font-semibold border flex items-center justify-center gap-2 cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Download className="w-4 h-4" />
            <span>{t('auth.downloadRecoveryKit')}</span>
          </button>
        </div>

        <div
          className="p-3 rounded-xl border text-xs flex items-start gap-2"
          style={{
            backgroundColor: 'var(--status-warning-bg)',
            borderColor: 'var(--status-warning)',
            color: 'var(--status-warning)',
          }}
        >
          <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{t('auth.noBackdoorNote')}</span>
        </div>

        <label className="flex items-start gap-2.5 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5"
          />
          <span style={{ color: 'var(--text-secondary)' }}>
            {t('auth.recoveryAcknowledge')}
          </span>
        </label>

        <button
          type="button"
          disabled={!confirmed}
          onClick={() => {
            setConfirmed(false);
            clearPendingRecoveryKey();
          }}
          className="w-full py-3 px-4 text-sm font-semibold disabled:opacity-40 cursor-pointer"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--accent-primary-text)',
            borderRadius: 'var(--radius-control)',
          }}
        >
          {t('auth.finishSetup')}
        </button>
      </div>
    </div>
  );
};
