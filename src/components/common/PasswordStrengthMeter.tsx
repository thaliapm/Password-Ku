import React from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { evaluatePasswordStrength } from '../../security/crypto';
import { useI18n } from '../../i18n';

interface PasswordStrengthMeterProps {
  password: string;
  showAdvisory?: boolean;
}

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({
  password,
  showAdvisory = false,
}) => {
  const { t } = useI18n();
  const { score, entropyBits } = evaluatePasswordStrength(password);

  const label =
    score <= 1
      ? t('auth.strengthWeak')
      : score === 2
      ? t('auth.strengthFair')
      : score === 3
      ? t('auth.strengthStrong')
      : t('auth.strengthVeryStrong');

  const colorVar =
    score <= 1
      ? 'var(--status-danger)'
      : score === 2
      ? 'var(--status-warning)'
      : 'var(--status-success)';

  const segments = [1, 2, 3, 4];

  return (
    <div className="space-y-1.5 mt-2">
      <div className="flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: colorVar }}>
          {score <= 1 ? (
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          ) : score === 2 ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>
            {t('auth.passwordStrengthLabel')}: {password ? label : '—'}
          </span>
        </span>
        {password && (
          <span className="font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {entropyBits} bits
          </span>
        )}
      </div>

      <div className="grid grid-cols-4 gap-1.5 h-1.5">
        {segments.map((seg) => (
          <div
            key={seg}
            className="rounded-full transition-colors"
            style={{
              backgroundColor:
                password && score >= seg ? colorVar : 'var(--border-subtle)',
            }}
          />
        ))}
      </div>

      {showAdvisory && password.length > 0 && password.length < 15 && (
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {t('auth.lengthAdvisory')}
        </p>
      )}
    </div>
  );
};
