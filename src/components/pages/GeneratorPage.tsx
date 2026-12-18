import React, { useEffect, useState } from 'react';
import { AlertTriangle, Copy, RefreshCw, ShieldCheck } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useVault } from '../../stores/VaultContext';
import { generateSecret, GeneratorOptions } from '../../security/crypto';

export const GeneratorPage: React.FC = () => {
  const { copySensitive, pushToast } = useVault();
  const { t } = useI18n();

  const [options, setOptions] = useState<GeneratorOptions>({
    mode: 'password',
    length: 24,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
    excludeAmbiguous: false,
    wordCount: 5,
    separator: '-',
    capitalize: true,
  });

  const [result, setResult] = useState(() => generateSecret(options));

  const regenerate = (nextOpts: GeneratorOptions = options) => {
    setResult(generateSecret(nextOpts));
  };

  useEffect(() => {
    regenerate(options);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options]);

  const updateOpt = <K extends keyof GeneratorOptions>(
    key: K,
    val: GeneratorOptions[K]
  ) => {
    setOptions((prev) => {
      const next = { ...prev, [key]: val };
      if (
        next.mode === 'password' &&
        !next.uppercase &&
        !next.lowercase &&
        !next.numbers &&
        !next.symbols
      ) {
        next.lowercase = true;
      }
      return next;
    });
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div
        className="border p-6 space-y-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div>
          <h2 className="font-display text-xl font-bold">{t('generator.title')}</h2>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {t('generator.subtitle')}
          </p>
        </div>

        {/* Mode Toggle */}
        <div
          className="inline-flex p-1 rounded-xl border"
          style={{
            backgroundColor: 'var(--bg-surface-subtle)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => updateOpt('mode', 'password')}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors"
            style={
              options.mode === 'password'
                ? {
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-text)',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            {t('generator.modePassword')}
          </button>
          <button
            type="button"
            onClick={() => updateOpt('mode', 'passphrase')}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors"
            style={
              options.mode === 'passphrase'
                ? {
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-primary-text)',
                  }
                : { color: 'var(--text-secondary)' }
            }
          >
            {t('generator.modePassphrase')}
          </button>
        </div>

        {/* Output Box */}
        <div
          className="p-4 border rounded-xl space-y-3"
          style={{
            backgroundColor: 'var(--bg-surface-subtle)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="font-mono text-lg sm:text-xl font-medium break-all select-all leading-relaxed">
            {result.value}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center gap-2 text-xs">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--status-success)' }} />
              <span style={{ color: 'var(--text-secondary)' }}>
                {t('generator.entropyLabel')}:
              </span>
              <span className="font-mono font-bold tabular-nums">
                {t('generator.entropyBits', { bits: result.entropyBits })}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => regenerate()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{t('generator.regenerate')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  copySensitive(result.value, true);
                  pushToast('success', t('common.copied'));
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t('generator.copyPassword')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Options */}
        {options.mode === 'password' ? (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs font-medium mb-2">
                <span>{t('generator.length')}</span>
                <span className="font-mono text-base font-bold tabular-nums">
                  {options.length}
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={128}
                value={options.length}
                onChange={(e) => updateOpt('length', Number(e.target.value))}
                className="w-full accent-[var(--accent-primary)] cursor-pointer"
              />
              <div className="flex justify-between text-xs font-mono tabular-nums mt-1" style={{ color: 'var(--text-muted)' }}>
                <span>8</span>
                <span>64</span>
                <span>128</span>
              </div>
              {options.length < 12 && (
                <div
                  className="mt-2 p-2.5 rounded-xl text-xs flex items-center gap-2 border"
                  style={{
                    backgroundColor: 'var(--status-warning-bg)',
                    borderColor: 'var(--status-warning)',
                    color: 'var(--status-warning)',
                  }}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{t('generator.shortWarning')}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <ToggleCheck
                label={t('generator.uppercase')}
                checked={options.uppercase}
                onChange={(v) => updateOpt('uppercase', v)}
              />
              <ToggleCheck
                label={t('generator.lowercase')}
                checked={options.lowercase}
                onChange={(v) => updateOpt('lowercase', v)}
              />
              <ToggleCheck
                label={t('generator.numbers')}
                checked={options.numbers}
                onChange={(v) => updateOpt('numbers', v)}
              />
              <ToggleCheck
                label={t('generator.symbols')}
                checked={options.symbols}
                onChange={(v) => updateOpt('symbols', v)}
              />
              <div className="sm:col-span-2">
                <ToggleCheck
                  label={t('generator.excludeAmbiguous')}
                  checked={options.excludeAmbiguous}
                  onChange={(v) => updateOpt('excludeAmbiguous', v)}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs font-medium mb-2">
                <span>{t('generator.wordCount')}</span>
                <span className="font-mono text-base font-bold tabular-nums">
                  {options.wordCount}
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={12}
                value={options.wordCount}
                onChange={(e) => updateOpt('wordCount', Number(e.target.value))}
                className="w-full accent-[var(--accent-primary)] cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  {t('generator.separator')}
                </label>
                <select
                  value={options.separator}
                  onChange={(e) => updateOpt('separator', e.target.value)}
                  className="w-full px-3 py-2 text-sm border"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <option value="-">Hyphen (-)</option>
                  <option value="_">Underscore (_)</option>
                  <option value=".">Dot (.)</option>
                  <option value=" ">Space ( )</option>
                </select>
              </div>
              <div className="flex items-end pb-1">
                <ToggleCheck
                  label={t('generator.capitalize')}
                  checked={options.capitalize}
                  onChange={(v) => updateOpt('capitalize', v)}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const ToggleCheck: React.FC<{
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}> = ({ label, checked, onChange }) => (
  <label
    className="flex items-center gap-2.5 p-3 border rounded-xl text-xs font-medium cursor-pointer"
    style={{
      backgroundColor: 'var(--bg-surface-subtle)',
      borderColor: 'var(--border-subtle)',
    }}
  >
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
    />
    <span>{label}</span>
  </label>
);
