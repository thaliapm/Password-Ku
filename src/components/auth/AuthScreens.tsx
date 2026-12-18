import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  FileUp,
  KeyRound,
  Lock,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { APP_BRANDING } from '../../config/branding';
import { useI18n } from '../../i18n';
import { useVault } from '../../stores/VaultContext';
import { AppLogo } from '../branding/AppLogo';
import { AppFooter } from '../branding/AppFooter';
import { QuickControls } from '../common/QuickControls';
import { PasswordStrengthMeter } from '../common/PasswordStrengthMeter';
import {
  decryptPkuVaultFile,
  inspectPkuVaultBytes,
  InspectedPkuVaultHeader,
} from '../../security/pkuvault';
import { createDefaultCategories, createDefaultMarks } from '../../data/defaults';
import { DEFAULT_VAULT_SETTINGS, VaultPayload } from '../../types/vault';
import { generateUuid } from '../../security/crypto';

type AuthView = 'welcome' | 'create' | 'recovery_setup' | 'unlock' | 'recover' | 'import_pre';

export const AuthScreens: React.FC = () => {
  const { status, vaultRecord, createVault, createVaultFromImportedPayload, unlockVault, recoverWithKey } =
    useVault();
  const { language, t } = useI18n();

  const [view, setView] = useState<AuthView>(
    status === 'locked' ? 'unlock' : 'welcome'
  );

  useEffect(() => {
    if (status === 'locked' && view !== 'recover' && view !== 'import_pre') {
      setView('unlock');
    } else if (status === 'onboarding' && view === 'unlock') {
      setView('welcome');
    }
  }, [status, view]);

  // Create Vault state
  const [vaultName, setVaultName] = useState('');
  const [masterPassword, setMasterPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showMaster, setShowMaster] = useState(false);
  const [includeSamples, setIncludeSamples] = useState(true);

  // Unlock state
  const [unlockPass, setUnlockPass] = useState('');
  const [showUnlockPass, setShowUnlockPass] = useState(false);
  const [lockoutSeconds, setLockoutSeconds] = useState<number>(0);

  // Recover state
  const [recoveryInput, setRecoveryInput] = useState('');
  const [recoverNewPass, setRecoverNewPass] = useState('');
  const [recoverConfirmPass, setRecoverConfirmPass] = useState('');

  // Pre-unlock Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [inspectedHeader, setInspectedHeader] = useState<InspectedPkuVaultHeader | null>(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [importExportPass, setImportExportPass] = useState('');
  const [importNewMaster, setImportNewMaster] = useState('');
  const [importNewMasterConfirm, setImportNewMasterConfirm] = useState('');

  // Shared UI state
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (vaultRecord?.header.lockoutUntil && Date.now() < vaultRecord.header.lockoutUntil) {
      setLockoutSeconds(
        Math.ceil((vaultRecord.header.lockoutUntil - Date.now()) / 1000)
      );
    }
  }, [vaultRecord]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const handleCreateVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!masterPassword) {
      setErrorMsg(t('auth.passwordRequired'));
      return;
    }
    if (masterPassword !== confirmPassword) {
      setErrorMsg(t('auth.passwordMismatch'));
      return;
    }
    setBusy(true);
    try {
      await createVault(
        vaultName || t('auth.vaultNamePlaceholder'),
        masterPassword,
        includeSamples
      );
      setMasterPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusy(false);
    }
  };

  // Better flow: trigger a localStorage/session flag or callback? Even cleaner: createVault returns recoveryKey AND VaultContext keeps an optional `pendingRecoveryKey`? Let's keep AuthScreens simple and pass recovery key via sessionStorage/state in App or VaultContext? Wait: we shouldn't put recoveryKey in sessionStorage!
  // Let's instead use `window` event or even better, keep `recoverySetup` right inside `AuthScreens` BEFORE calling `createVault`? No, DEK creates the recoveryKey. Wait: if `createVault` unlocks, let's check if we can store `justCreatedRecoveryKey` in `App.tsx` or let `AuthScreens` not unmount until user clicks Finish Setup!
  // Let's check: in `VaultContext`, `status` becomes `'unlocked'` right after `createVault`. We can render a non-dismissable Recovery Kit Setup modal in `App.tsx` whenever `pendingRecoveryKey` is set! Wait — let's check `AuthScreens` if user wants Recovery Kit Setup during onboarding: let's add a callback or pass `onVaultCreated` prop to `AuthScreens`! That's super clean and keeps zero secrets in storage.

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!unlockPass) {
      setErrorMsg(t('auth.passwordRequired'));
      return;
    }
    if (lockoutSeconds > 0) {
      setErrorMsg(t('auth.progressiveDelayMsg', { seconds: lockoutSeconds }));
      return;
    }
    setBusy(true);
    try {
      await unlockVault(unlockPass);
      setUnlockPass('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ERR_INVALID_PASSWORD';
      if (msg.startsWith('LOCKOUT:')) {
        const sec = Number(msg.split(':')[1] || 5);
        setLockoutSeconds(sec);
        setErrorMsg(t('auth.progressiveDelayMsg', { seconds: sec }));
      } else {
        setErrorMsg(t('auth.wrongPassword'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!recoveryInput.trim()) {
      setErrorMsg(t('auth.wrongRecoveryKey'));
      return;
    }
    if (!recoverNewPass) {
      setErrorMsg(t('auth.passwordRequired'));
      return;
    }
    if (recoverNewPass !== recoverConfirmPass) {
      setErrorMsg(t('auth.passwordMismatch'));
      return;
    }
    setBusy(true);
    try {
      await recoverWithKey(recoveryInput, recoverNewPass);
      setRecoveryInput('');
      setRecoverNewPass('');
      setRecoverConfirmPass('');
    } catch {
      setErrorMsg(t('auth.wrongRecoveryKey'));
    } finally {
      setBusy(false);
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const inspected = inspectPkuVaultBytes(buf);
      setInspectedHeader(inspected);
      setSelectedFileName(file.name);
      setView('import_pre');
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_CORRUPTED_FILE';
      setErrorMsg(t(`errors.${code}`));
    }
  };

  const handlePreUnlockImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!inspectedHeader) return;
    if (!importNewMaster || importNewMaster !== importNewMasterConfirm) {
      setErrorMsg(t('auth.passwordMismatch'));
      return;
    }
    setBusy(true);
    try {
      const exported = await decryptPkuVaultFile(inspectedHeader, importExportPass);
      const now = new Date().toISOString();
      const newPayload: VaultPayload = {
        schemaVersion: 2,
        vaultId: generateUuid(),
        vaultName: 'Imported Vault',
        credentials: exported.credentials,
        categories:
          exported.categories?.length > 0
            ? exported.categories
            : createDefaultCategories(now),
        marks: exported.marks?.length > 0 ? exported.marks : createDefaultMarks(now),
        securityEvents: [],
        settings: { ...DEFAULT_VAULT_SETTINGS },
        createdAt: now,
        updatedAt: now,
      };
      await createVaultFromImportedPayload(newPayload, importNewMaster);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_CORRUPTED_FILE';
      setErrorMsg(
        code === 'ERR_CORRUPTED_FILE'
          ? t('backup.wrongExportPassword')
          : t(`errors.${code}`)
      );
    } finally {
      setBusy(false);
    }
  };

  const tagline = APP_BRANDING.tagline[language];

  return (
    <div
      className="min-h-screen flex flex-col justify-between"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Top Bar: Language & Theme controls available before unlock (LNG-005, APP-011) */}
      <header className="w-full max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <AppLogo size="sm" />
          <span className="font-display font-bold text-lg tracking-tight whitespace-nowrap">
            {APP_BRANDING.name}
          </span>
        </div>
        <QuickControls />
      </header>

      {/* Center Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div
          className="w-full max-w-lg border p-8 shadow-sm transition-colors"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          {/* Brand Lockup Header */}
          <div className="flex flex-col items-center text-center mb-6">
            <AppLogo size="lg" className="mb-3" />
            <h1 className="font-display text-2xl font-bold tracking-tight">
              {APP_BRANDING.name}
            </h1>
            <a
              href={APP_BRANDING.github.profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium mt-0.5 hover:underline"
              style={{ color: 'var(--accent-soft-text)' }}
            >
              {APP_BRANDING.attribution}
            </a>
            <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>
              {tagline}
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 p-3 text-sm rounded-xl border flex items-start gap-2.5"
              style={{
                backgroundColor: 'var(--status-danger-bg)',
                borderColor: 'var(--status-danger)',
                color: 'var(--status-danger)',
              }}
            >
              <Lock className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* WELCOME VIEW */}
          {view === 'welcome' && (
            <div className="space-y-5">
              <div className="text-center space-y-2">
                <h2 className="text-lg font-semibold">{t('auth.welcomeTitle')}</h2>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t('auth.welcomeSubtitle')}
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setView('create');
                  }}
                  className="w-full py-3 px-4 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-text)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{t('auth.createVaultBtn')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-3 px-4 font-medium text-sm border flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <FileUp className="w-4 h-4" />
                  <span>{t('auth.importExistingBtn')}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pkuvault"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </div>

              <div
                className="pt-4 border-t flex items-center justify-center gap-3 text-xs"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                <span>{APP_BRANDING.crypto.cipher}</span>
                <span aria-hidden="true">·</span>
                <span>{APP_BRANDING.crypto.kdf}</span>
                <span aria-hidden="true">·</span>
                <span>Local-First</span>
              </div>
            </div>
          )}

          {/* CREATE VAULT VIEW */}
          {view === 'create' && (
            <form onSubmit={handleCreateVault} className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setView('welcome');
                  }}
                  className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                  style={{ color: 'var(--text-secondary)' }}
                  aria-label={t('common.back')}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <h2 className="text-lg font-semibold">{t('auth.createVaultTitle')}</h2>
                </div>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {t('auth.createVaultDesc')}
              </p>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {t('auth.vaultNameLabel')}
                </label>
                <input
                  type="text"
                  value={vaultName}
                  onChange={(e) => setVaultName(e.target.value)}
                  placeholder={t('auth.vaultNamePlaceholder')}
                  className="w-full px-3.5 py-2.5 text-sm border focus:outline-none focus:ring-2"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-control)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {t('auth.masterPasswordLabel')}
                </label>
                <div className="relative">
                  <input
                    type={showMaster ? 'text' : 'password'}
                    value={masterPassword}
                    onChange={(e) => setMasterPassword(e.target.value)}
                    placeholder={t('auth.masterPasswordPlaceholder')}
                    required
                    className="w-full px-3.5 py-2.5 pr-10 text-sm border focus:outline-none focus:ring-2"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                      borderRadius: 'var(--radius-control)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowMaster((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={t('vault.actions.showPassword')}
                  >
                    {showMaster ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <PasswordStrengthMeter password={masterPassword} showAdvisory />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {t('auth.confirmPasswordLabel')}
                </label>
                <input
                  type={showMaster ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t('auth.confirmPasswordPlaceholder')}
                  required
                  className="w-full px-3.5 py-2.5 text-sm border focus:outline-none focus:ring-2"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-control)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={includeSamples}
                  onChange={(e) => setIncludeSamples(e.target.checked)}
                  className="mt-0.5 rounded"
                />
                <span style={{ color: 'var(--text-secondary)' }}>
                  {t('auth.seedSampleLabel')}
                </span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 px-4 font-semibold text-sm flex items-center justify-center gap-2 transition-opacity disabled:opacity-60 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{busy ? t('auth.unlockingProgress') : t('auth.createVaultBtn')}</span>
              </button>
            </form>
          )}

          {/* UNLOCK VIEW */}
          {view === 'unlock' && (
            <form onSubmit={handleUnlock} className="space-y-4">
              <div className="text-center mb-2">
                <h2 className="text-lg font-semibold">{t('auth.unlockTitle')}</h2>
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  {t('auth.unlockSubtitle')}
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {t('auth.masterPasswordLabel')}
                </label>
                <div className="relative">
                  <input
                    type={showUnlockPass ? 'text' : 'password'}
                    value={unlockPass}
                    onChange={(e) => setUnlockPass(e.target.value)}
                    placeholder={t('auth.masterPasswordPlaceholder')}
                    autoFocus
                    className="w-full px-3.5 py-2.5 pr-10 text-sm border focus:outline-none focus:ring-2"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                      borderRadius: 'var(--radius-control)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowUnlockPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={t('vault.actions.showPassword')}
                  >
                    {showUnlockPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || lockoutSeconds > 0}
                className="w-full py-3 px-4 font-semibold text-sm flex items-center justify-center gap-2 transition-opacity disabled:opacity-60 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Lock className="w-4 h-4" />
                <span>
                  {busy
                    ? t('auth.unlockingProgress')
                    : lockoutSeconds > 0
                    ? `${t('auth.unlockButton')} (${lockoutSeconds}s)`
                    : t('auth.unlockButton')}
                </span>
              </button>

              <div className="flex flex-col items-center gap-2 pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setView('recover');
                  }}
                  className="hover:underline cursor-pointer"
                  style={{ color: 'var(--accent-soft-text)' }}
                >
                  {t('auth.forgotPasswordLink')}
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t('auth.importExistingBtn')}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pkuvault"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </div>
            </form>
          )}

          {/* RECOVERY VIEW */}
          {view === 'recover' && (
            <form onSubmit={handleRecover} className="space-y-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setView('unlock');
                  }}
                  className="p-1.5 rounded-lg cursor-pointer"
                  style={{ color: 'var(--text-secondary)' }}
                  aria-label={t('common.back')}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <h2 className="text-lg font-semibold">{t('auth.recoveryTitle')}</h2>
              </div>

              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {t('auth.recoveryDesc')}
              </p>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {t('auth.recoveryKeyLabel')}
                </label>
                <textarea
                  rows={3}
                  value={recoveryInput}
                  onChange={(e) => setRecoveryInput(e.target.value)}
                  placeholder={t('auth.recoveryKeyPlaceholder')}
                  className="w-full px-3.5 py-2.5 text-xs font-mono border focus:outline-none focus:ring-2"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-control)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {t('auth.newMasterPasswordLabel')}
                </label>
                <input
                  type="password"
                  value={recoverNewPass}
                  onChange={(e) => setRecoverNewPass(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border focus:outline-none focus:ring-2"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-control)',
                    color: 'var(--text-primary)',
                  }}
                />
                <PasswordStrengthMeter password={recoverNewPass} showAdvisory />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {t('auth.confirmPasswordLabel')}
                </label>
                <input
                  type="password"
                  value={recoverConfirmPass}
                  onChange={(e) => setRecoverConfirmPass(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border focus:outline-none focus:ring-2"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-control)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 px-4 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <KeyRound className="w-4 h-4" />
                <span>{busy ? t('common.loading') : t('auth.recoverVaultBtn')}</span>
              </button>
            </form>
          )}

          {/* PRE-UNLOCK IMPORT VIEW */}
          {view === 'import_pre' && inspectedHeader && (
            <form onSubmit={handlePreUnlockImport} className="space-y-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setView(vaultRecord ? 'unlock' : 'welcome');
                  }}
                  className="p-1.5 rounded-lg cursor-pointer"
                  style={{ color: 'var(--text-secondary)' }}
                  aria-label={t('common.back')}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <h2 className="text-lg font-semibold">{t('backup.modeNewVault')}</h2>
              </div>

              <div
                className="p-3 rounded-xl border text-xs space-y-1"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="font-semibold">{selectedFileName}</div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {inspectedHeader.algorithmName} · v{inspectedHeader.formatVersion} ·{' '}
                  {Math.round(inspectedHeader.kdf.memoryCostKiB / 1024)} MiB Argon2id
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {t('backup.importPasswordLabel')}
                </label>
                <input
                  type="password"
                  required
                  value={importExportPass}
                  onChange={(e) => setImportExportPass(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-control)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {t('auth.newMasterPasswordLabel')}
                </label>
                <input
                  type="password"
                  required
                  value={importNewMaster}
                  onChange={(e) => setImportNewMaster(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-control)',
                    color: 'var(--text-primary)',
                  }}
                />
                <PasswordStrengthMeter password={importNewMaster} showAdvisory />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  {t('auth.confirmPasswordLabel')}
                </label>
                <input
                  type="password"
                  required
                  value={importNewMasterConfirm}
                  onChange={(e) => setImportNewMasterConfirm(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-control)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 px-4 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Upload className="w-4 h-4" />
                <span>{busy ? t('common.loading') : t('backup.applyImportBtn')}</span>
              </button>
            </form>
          )}

        </div>
      </main>

      <AppFooter />
    </div>
  );
};
