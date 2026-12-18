import React, { useState } from 'react';
import {
  Check,
  ExternalLink,
  Globe,
  Monitor,
  Moon,
  RotateCcw,
  Shield,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { APP_BRANDING } from '../../config/branding';
import { useI18n } from '../../i18n';
import { useTheme } from '../../themes/ThemeProvider';
import { useVault } from '../../stores/VaultContext';
import { AppLogo } from '../branding/AppLogo';

export const SettingsPage: React.FC = () => {
  const { payload, updatePayload, eraseLocalVault, pushToast } = useVault();
  const { language, setLanguage, t } = useI18n();
  const [confirmErase, setConfirmErase] = useState(false);

  if (!payload) return null;

  const updateSettings = async (
    patch: Partial<typeof payload.settings>
  ) => {
    await updatePayload((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
    pushToast('success', t('common.success'));
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Security & Session Protection */}
      <section
        className="border p-6 space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <h2 className="text-base font-bold">{t('settings.securitySection')}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              {t('settings.autoLockLabel')}
            </label>
            <select
              value={String(payload.settings.autoLockMinutes)}
              onChange={(e) =>
                updateSettings({ autoLockMinutes: Number(e.target.value) })
              }
              className="w-full px-3 py-2 text-sm border"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              {(['1', '5', '15', '30', '0'] as const).map((val) => (
                <option key={val} value={val}>
                  {t(`settings.autoLockOptions.${val}`)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              {t('settings.clipboardClearLabel')}
            </label>
            <select
              value={String(payload.settings.clipboardClearSeconds)}
              onChange={(e) =>
                updateSettings({ clipboardClearSeconds: Number(e.target.value) })
              }
              className="w-full px-3 py-2 text-sm border"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              {(['15', '30', '60', '0'] as const).map((val) => (
                <option key={val} value={val}>
                  {t(`settings.clipboardOptions.${val}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={payload.settings.lockOnHidden}
            onChange={(e) => updateSettings({ lockOnHidden: e.target.checked })}
          />
          <span>{t('settings.lockOnHiddenLabel')}</span>
        </label>

        <label className="flex items-center gap-2.5 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={payload.settings.autoBackupEnabled}
            onChange={(e) =>
              updateSettings({ autoBackupEnabled: e.target.checked })
            }
          />
          <span>{t('settings.autoBackupLabel')}</span>
        </label>
      </section>

      {/* Language Settings */}
      <section
        className="border p-6 space-y-3"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
          <h2 className="text-base font-bold">{t('settings.languageSection')}</h2>
        </div>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          {t('settings.languageDesc')}
        </p>
        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={() => setLanguage('id')}
            className="px-4 py-2 text-xs font-semibold border cursor-pointer"
            style={{
              backgroundColor:
                language === 'id' ? 'var(--accent-primary)' : 'var(--bg-surface-subtle)',
              color:
                language === 'id' ? 'var(--accent-primary-text)' : 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            Bahasa Indonesia (id-ID)
          </button>
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className="px-4 py-2 text-xs font-semibold border cursor-pointer"
            style={{
              backgroundColor:
                language === 'en' ? 'var(--accent-primary)' : 'var(--bg-surface-subtle)',
              color:
                language === 'en' ? 'var(--accent-primary-text)' : 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            English (en-US)
          </button>
        </div>
      </section>

      {/* Danger Zone */}
      <section
        className="border p-6 space-y-3"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--status-danger)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <h2 className="text-base font-bold" style={{ color: 'var(--status-danger)' }}>
          {t('settings.dangerZone')}
        </h2>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          {t('settings.resetVaultDesc')}
        </p>
        <button
          type="button"
          onClick={() => setConfirmErase(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          style={{
            backgroundColor: 'var(--status-danger)',
            borderRadius: 'var(--radius-control)',
          }}
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>{t('settings.resetVaultBtn')}</span>
        </button>
      </section>

      {confirmErase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true">
          <div
            className="w-full max-w-md border p-6 space-y-4 shadow-xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-card)',
            }}
          >
            <h3 className="text-base font-bold">{t('common.confirm')}</h3>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t('settings.resetVaultConfirm')}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmErase(false)}
                className="px-4 py-2 text-xs font-medium border cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', borderRadius: 'var(--radius-control)' }}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={eraseLocalVault}
                className="px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--status-danger)', borderRadius: 'var(--radius-control)' }}
              >
                {t('settings.resetVaultBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const AppearancePage: React.FC = () => {
  const {
    appearance,
    setStyle,
    setColorMode,
    setAnimationsEnabled,
    setReducedMotion,
    resetAppearance,
  } = useTheme();
  const { language, t } = useI18n();

  return (
    <div className="max-w-4xl space-y-6">
      <section
        className="border p-6 space-y-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div>
          <h2 className="font-display text-lg font-bold">{t('appearance.title')}</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {t('appearance.subtitle')}
          </p>
        </div>

        {/* Style Selector: Feminine (Default) vs Classic */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {t('appearance.styleTitle')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setStyle('feminine')}
              className="text-left p-4 border transition-colors cursor-pointer space-y-2"
              style={{
                backgroundColor:
                  appearance.style === 'feminine'
                    ? 'var(--accent-soft)'
                    : 'var(--bg-surface-subtle)',
                borderColor:
                  appearance.style === 'feminine'
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-bold text-sm">
                  <Sparkles className="w-4 h-4" style={{ color: '#BE527D' }} />
                  <span>{t('appearance.feminineName')}</span>
                </span>
                <span className="text-xs font-medium" style={{ color: 'var(--accent-soft-text)' }}>
                  {t('appearance.feminineBadge')}
                  {appearance.style === 'feminine' && ' · ✓'}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {t('appearance.feminineDesc')}
              </p>
              <div className="flex items-center gap-1.5 pt-1">
                <span className="w-4 h-4 rounded-full" style={{ backgroundColor: '#BE527D' }} />
                <span className="w-4 h-4 rounded-full" style={{ backgroundColor: '#EC8FB1' }} />
                <span className="w-4 h-4 rounded-full" style={{ backgroundColor: '#DCC8F5' }} />
                <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: '#FFF9FC' }} />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStyle('classic')}
              className="text-left p-4 border transition-colors cursor-pointer space-y-2"
              style={{
                backgroundColor:
                  appearance.style === 'classic'
                    ? 'var(--accent-soft)'
                    : 'var(--bg-surface-subtle)',
                borderColor:
                  appearance.style === 'classic'
                    ? 'var(--accent-primary)'
                    : 'var(--border-subtle)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-bold text-sm">
                  <Shield className="w-4 h-4" style={{ color: '#0D9488' }} />
                  <span>{t('appearance.classicName')}</span>
                </span>
                <span className="text-xs font-medium" style={{ color: 'var(--accent-soft-text)' }}>
                  {t('appearance.classicBadge')}
                  {appearance.style === 'classic' && ' · ✓'}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {t('appearance.classicDesc')}
              </p>
              <div className="flex items-center gap-1.5 pt-1">
                <span className="w-4 h-4 rounded-full" style={{ backgroundColor: '#0F172A' }} />
                <span className="w-4 h-4 rounded-full" style={{ backgroundColor: '#0D9488' }} />
                <span className="w-4 h-4 rounded-full" style={{ backgroundColor: '#2DD4BF' }} />
                <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: '#FFFFFF' }} />
              </div>
            </button>
          </div>
        </div>

        {/* Color Mode */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {t('appearance.colorModeTitle')}
          </h3>
          <div className="flex flex-wrap gap-2.5">
            {(
              [
                ['light', t('appearance.lightMode'), Sun],
                ['dark', t('appearance.darkMode'), Moon],
                ['system', t('appearance.systemMode'), Monitor],
              ] as const
            ).map(([mode, label, Icon]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setColorMode(mode)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border cursor-pointer"
                style={{
                  backgroundColor:
                    appearance.colorMode === mode
                      ? 'var(--accent-primary)'
                      : 'var(--bg-surface-subtle)',
                  color:
                    appearance.colorMode === mode
                      ? 'var(--accent-primary-text)'
                      : 'var(--text-primary)',
                  borderColor: 'var(--border-subtle)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Motion */}
        <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <h3 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {t('appearance.motionTitle')}
          </h3>
          <label className="flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={appearance.animationsEnabled}
              onChange={(e) => setAnimationsEnabled(e.target.checked)}
            />
            <span>{t('appearance.animationsLabel')}</span>
          </label>
          <div className="max-w-xs">
            <label className="block text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
              {t('appearance.reducedMotionLabel')}
            </label>
            <select
              value={appearance.reducedMotion}
              onChange={(e) =>
                setReducedMotion(e.target.value as 'system' | 'enabled' | 'disabled')
              }
              className="w-full px-3 py-2 text-xs border"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <option value="system">{t('appearance.motionSystem')}</option>
              <option value="enabled">{t('appearance.motionEnabled')}</option>
              <option value="disabled">{t('appearance.motionDisabled')}</option>
            </select>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={resetAppearance}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border cursor-pointer"
            style={{
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('appearance.resetDefault')}</span>
          </button>
        </div>
      </section>

      {/* Live Preview Card */}
      <section
        className="border p-6 space-y-3"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
          {t('appearance.previewTitle')}
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AppLogo size="md" />
            <div>
              <div className="font-display font-bold">{APP_BRANDING.name}</div>
              <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {APP_BRANDING.attribution} · {APP_BRANDING.tagline[language]}
              </div>
            </div>
          </div>
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-primary-text)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Check className="w-3.5 h-3.5" />
            <span>{t('common.vaultProtected')}</span>
          </span>
        </div>
      </section>
    </div>
  );
};

export const AboutPage: React.FC = () => {
  const { language, t } = useI18n();

  const specs = [
    [t('about.productLabel'), APP_BRANDING.name],
    [t('about.attributionLabel'), APP_BRANDING.authorName],
    [t('about.versionLabel'), `v${APP_BRANDING.version} (Blueprint v${APP_BRANDING.blueprintVersion})`],
    [t('about.encryptionLabel'), APP_BRANDING.crypto.cipher],
    [t('about.kdfLabel'), APP_BRANDING.crypto.kdf],
    [t('about.architectureLabel'), APP_BRANDING.crypto.architecture],
    [t('about.languagesLabel'), 'Bahasa Indonesia / English'],
    [t('about.exportFormatLabel'), APP_BRANDING.exportExtension],
    [t('about.internetLabel'), t('about.internetValue')],
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <section
        className="border p-8 space-y-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
          <AppLogo size="lg" />
          <div>
            <h2 className="font-display text-2xl font-bold">{APP_BRANDING.name}</h2>
            <p className="text-sm font-medium mt-0.5" style={{ color: 'var(--accent-soft-text)' }}>
              {APP_BRANDING.attribution}
            </p>
            <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>
              {APP_BRANDING.tagline[language]}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 divide-y border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          {specs.map(([label, value]) => (
            <div
              key={label}
              className="py-3 flex items-center justify-between gap-3 text-xs"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span style={{ color: 'var(--text-muted)' }}>{label}</span>
              <span className="font-semibold text-right">{value}</span>
            </div>
          ))}
        </div>

        <div className="pt-2 space-y-3">
          <h3 className="text-sm font-bold">{t('about.githubSection')}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <GitHubExternalLink
              label={t('about.devProfile')}
              sub="github.com/thaliapm"
              href={APP_BRANDING.github.profileUrl}
            />
            <GitHubExternalLink
              label={t('about.officialRepo')}
              sub="github.com/thaliapm/Password-Ku"
              href={APP_BRANDING.github.repositoryUrl}
            />
            <GitHubExternalLink
              label={t('about.checkUpdates')}
              sub="GitHub Releases"
              href={APP_BRANDING.github.releasesUrl}
            />
            <GitHubExternalLink
              label={t('about.reportIssue')}
              sub="GitHub Issues"
              href={APP_BRANDING.github.issuesUrl}
            />
          </div>
          <p className="text-xs leading-relaxed pt-1" style={{ color: 'var(--text-muted)' }}>
            {t('about.privacyNote')}
          </p>
        </div>

        <div
          className="pt-4 border-t text-center text-xs italic"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          {t('about.designedQuote')} · {APP_BRANDING.fullName}
        </div>
      </section>
    </div>
  );
};

const GitHubExternalLink: React.FC<{
  label: string;
  sub: string;
  href: string;
}> = ({ label, sub, href }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="p-3 border rounded-xl flex items-center justify-between gap-2 hover:opacity-85 transition-opacity"
    style={{
      backgroundColor: 'var(--bg-surface-subtle)',
      borderColor: 'var(--border-subtle)',
    }}
  >
    <div className="min-w-0">
      <div className="text-xs font-semibold">{label}</div>
      <div className="text-xs truncate font-mono" style={{ color: 'var(--text-muted)' }}>
        {sub}
      </div>
    </div>
    <ExternalLink className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
  </a>
);
