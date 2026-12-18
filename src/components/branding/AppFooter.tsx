import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { APP_BRANDING } from '../../config/branding';
import { useI18n } from '../../i18n';

interface AppFooterProps {
  compact?: boolean;
}

export const AppFooter: React.FC<AppFooterProps> = ({ compact = false }) => {
  const { t } = useI18n();

  return (
    <footer
      className={`w-full border-t px-4 ${compact ? 'py-2.5' : 'py-3'} text-xs flex flex-wrap items-center justify-between gap-2`}
      style={{
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-muted)',
      }}
    >
      <div className="flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
        <span>{t('common.vaultProtected')}</span>
        <span aria-hidden="true">·</span>
        <span>{t('common.offlineMode')}</span>
      </div>

      <div className="flex items-center gap-1.5 tabular-nums">
        <a
          href={APP_BRANDING.github.profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline font-medium transition-colors"
          style={{ color: 'var(--text-secondary)' }}
        >
          {APP_BRANDING.attribution}
        </a>
        <span aria-hidden="true">·</span>
        <span>v{APP_BRANDING.version}</span>
      </div>
    </footer>
  );
};
