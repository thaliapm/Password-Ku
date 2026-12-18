import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Copy,
  Heart,
  KeyRound,
  Pin,
  Plus,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { AppRoute, CredentialItem } from '../../types/vault';
import { useI18n } from '../../i18n';
import { useVault } from '../../stores/VaultContext';
import { useTheme } from '../../themes/ThemeProvider';
import { evaluatePasswordStrength } from '../../security/crypto';
import { MarkInlineTag } from '../credentials/MarkHelpers';

interface DashboardPageProps {
  onNavigate: (route: AppRoute) => void;
  onOpenAdd: () => void;
  onOpenEdit: (item: CredentialItem) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onOpenAdd,
  onOpenEdit,
}) => {
  const { payload, copySensitive, pushToast } = useVault();
  const { appearance } = useTheme();
  const { t, formatDate } = useI18n();

  if (!payload) return null;

  const activeItems = payload.credentials.filter((c) => !c.deletedAt);
  const favorites = activeItems.filter((c) => c.isFavorite);
  const pinned = activeItems
    .filter((c) => c.isPinned)
    .sort((a, b) => (a.pinOrder ?? 9999) - (b.pinOrder ?? 9999));

  const marksMap = new Map(payload.marks.map((m) => [m.id, m]));

  // Local health check summary
  const withPasswords = activeItems.filter((c) => c.password && c.password.length > 0);
  const weakCount = withPasswords.filter(
    (c) => evaluatePasswordStrength(c.password).isWeak
  ).length;
  const passCounts = new Map<string, number>();
  for (const c of withPasswords) {
    passCounts.set(c.password, (passCounts.get(c.password) || 0) + 1);
  }
  const reusedCount = withPasswords.filter(
    (c) => (passCounts.get(c.password) || 0) > 1
  ).length;
  const sixMonthsMs = 180 * 24 * 60 * 60 * 1000;
  const oldCount = withPasswords.filter(
    (c) => Date.now() - new Date(c.updatedAt).getTime() > sixMonthsMs
  ).length;
  const alertTotal = weakCount + reusedCount;

  const recentItems = [...activeItems]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Hero Welcome Banner */}
      <section
        className="border p-6 flex flex-wrap items-center justify-between gap-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {t('dashboard.greeting')}
          </h2>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t('dashboard.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAdd}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
          style={{
            backgroundColor: 'var(--accent-primary)',
            color: 'var(--accent-primary-text)',
            borderRadius: 'var(--radius-control)',
          }}
        >
          <Plus className="w-4 h-4" />
          <span>{t('dashboard.quickAdd')}</span>
        </button>
      </section>

      {/* 4 KPI Strip (single elevation, tabular numerals) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={t('dashboard.totalItems')}
          value={activeItems.length}
          icon={<KeyRound className="w-4 h-4" />}
          onClick={() => onNavigate('all')}
        />
        <StatCard
          label={t('dashboard.favoritesCount')}
          value={favorites.length}
          icon={
            appearance.style === 'feminine' ? (
              <Heart className="w-4 h-4" />
            ) : (
              <Star className="w-4 h-4" />
            )
          }
          onClick={() => onNavigate('favorites')}
        />
        <StatCard
          label={t('dashboard.pinnedCount')}
          value={pinned.length}
          icon={<Pin className="w-4 h-4" />}
          onClick={() => onNavigate('pinned')}
        />
        <StatCard
          label={t('dashboard.weakAlerts')}
          value={alertTotal}
          icon={
            alertTotal > 0 ? (
              <AlertTriangle className="w-4 h-4" style={{ color: 'var(--status-warning)' }} />
            ) : (
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--status-success)' }} />
            )
          }
          onClick={() => onNavigate('security')}
        />
      </section>

      {/* Two-column Workspace Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Pinned Credentials Section (PIN-004) */}
        <section
          className="lg:col-span-7 border overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <div
            className="px-5 py-3.5 border-b flex items-center justify-between"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Pin className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t('dashboard.pinnedSectionTitle')}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pinned')}
              className="text-xs font-medium inline-flex items-center gap-1 hover:underline cursor-pointer"
              style={{ color: 'var(--accent-soft-text)' }}
            >
              <span>{t('dashboard.viewAll')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {pinned.length === 0 ? (
            <div className="p-6 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t('dashboard.pinnedEmpty')}
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {pinned.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="px-5 py-3 flex items-center justify-between gap-3"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div
                    className="min-w-0 flex-1 cursor-pointer"
                    onClick={() => onOpenEdit(item)}
                  >
                    <div className="text-sm font-semibold truncate">{item.title}</div>
                    <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      {item.email || item.username || t(`vault.types.${item.type}`)}
                    </div>
                    {item.markIds.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-1">
                        {item.markIds.slice(0, 2).map((mid) => {
                          const m = marksMap.get(mid);
                          return m ? <MarkInlineTag key={mid} mark={m} /> : null;
                        })}
                      </div>
                    )}
                  </div>
                  {item.password && (
                    <button
                      type="button"
                      onClick={() => {
                        copySensitive(item.password, true);
                        pushToast('success', t('common.copied'));
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border shrink-0 cursor-pointer"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{t('vault.actions.copyPassword')}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Health Summary & Recent */}
        <div className="lg:col-span-5 space-y-6">
          <section
            className="border p-5 space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-card)',
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">{t('dashboard.securityOverview')}</h3>
              {alertTotal === 0 ? (
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--status-success)' }} />
              ) : (
                <AlertTriangle className="w-4 h-4" style={{ color: 'var(--status-warning)' }} />
              )}
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {alertTotal === 0 && oldCount === 0
                ? t('dashboard.allHealthy')
                : t('dashboard.needsAttentionDesc', {
                    weak: weakCount,
                    reused: reusedCount,
                    old: oldCount,
                  })}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('security')}
              className="text-xs font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
              style={{ color: 'var(--accent-soft-text)' }}
            >
              <span>{t('dashboard.openSecurityCenter')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </section>

          <section
            className="border overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-card)',
            }}
          >
            <div
              className="px-5 py-3 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <h3 className="text-sm font-semibold">{t('dashboard.recentTitle')}</h3>
              <button
                type="button"
                onClick={() => onNavigate('all')}
                className="text-xs font-medium hover:underline cursor-pointer"
                style={{ color: 'var(--accent-soft-text)' }}
              >
                {t('dashboard.viewAll')}
              </button>
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {recentItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenEdit(item)}
                  className="w-full text-left px-5 py-2.5 flex items-center justify-between gap-3 hover:opacity-80 cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <span className="text-xs font-semibold truncate">{item.title}</span>
                  <span className="text-xs tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
                    {formatDate(item.updatedAt)}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

const StatCard: React.FC<{
  label: string;
  value: number;
  icon: React.ReactNode;
  onClick: () => void;
}> = ({ label, value, icon, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="text-left border p-4 transition-colors cursor-pointer hover:opacity-90"
    style={{
      backgroundColor: 'var(--bg-surface)',
      borderColor: 'var(--border-subtle)',
      borderRadius: 'var(--radius-card)',
    }}
  >
    <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
      <span>{label}</span>
      {icon}
    </div>
    <div className="font-display text-2xl font-bold mt-2 tabular-nums">{value}</div>
  </button>
);
