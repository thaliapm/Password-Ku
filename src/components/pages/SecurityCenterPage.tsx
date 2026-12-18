import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { CredentialItem } from '../../types/vault';
import { useI18n } from '../../i18n';
import { useVault } from '../../stores/VaultContext';
import { evaluatePasswordStrength } from '../../security/crypto';
import { PasswordStrengthMeter } from '../common/PasswordStrengthMeter';

interface SecurityCenterPageProps {
  onOpenEdit: (item: CredentialItem) => void;
}

export const SecurityCenterPage: React.FC<SecurityCenterPageProps> = ({
  onOpenEdit,
}) => {
  const {
    payload,
    changeMasterPassword,
    regenerateRecoveryKey,
    rotateDek,
    pushToast,
  } = useVault();
  const { t, formatDate } = useI18n();

  const [currMaster, setCurrMaster] = useState('');
  const [newMaster, setNewMaster] = useState('');
  const [confirmNewMaster, setConfirmNewMaster] = useState('');
  const [rotatePass, setRotatePass] = useState('');
  const [busy, setBusy] = useState(false);

  if (!payload) return null;

  const active = payload.credentials.filter(
    (c) => !c.deletedAt && c.password && c.password.length > 0
  );

  const weakItems = active.filter((c) => evaluatePasswordStrength(c.password).isWeak);
  const countMap = new Map<string, number>();
  for (const c of active) {
    countMap.set(c.password, (countMap.get(c.password) || 0) + 1);
  }
  const reusedItems = active.filter((c) => (countMap.get(c.password) || 0) > 1);

  const sixMonthsMs = 180 * 24 * 60 * 60 * 1000;
  const oldItems = active.filter(
    (c) => Date.now() - new Date(c.updatedAt).getTime() > sixMonthsMs
  );

  const healthyCount = active.filter(
    (c) =>
      !evaluatePasswordStrength(c.password).isWeak &&
      (countMap.get(c.password) || 0) === 1
  ).length;

  const handleUpdateMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currMaster || !newMaster) return;
    if (newMaster !== confirmNewMaster) {
      pushToast('error', t('auth.passwordMismatch'));
      return;
    }
    setBusy(true);
    try {
      await changeMasterPassword(currMaster, newMaster);
      setCurrMaster('');
      setNewMaster('');
      setConfirmNewMaster('');
      pushToast('success', t('security.masterUpdated'));
    } catch {
      pushToast('error', t('errors.ERR_INVALID_PASSWORD'));
    } finally {
      setBusy(false);
    }
  };

  const handleRotateDek = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rotatePass) return;
    setBusy(true);
    try {
      await rotateDek(rotatePass);
      setRotatePass('');
      pushToast('success', t('security.dekRotated'));
    } catch {
      pushToast('error', t('errors.ERR_INVALID_PASSWORD'));
    } finally {
      setBusy(false);
    }
  };

  const handleRegenerateRecovery = async () => {
    setBusy(true);
    try {
      await regenerateRecoveryKey();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Health Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <HealthCard
          label={t('security.weakPasswords')}
          count={weakItems.length}
          tone={weakItems.length > 0 ? 'danger' : 'success'}
          icon={<ShieldAlert className="w-4 h-4" />}
        />
        <HealthCard
          label={t('security.reusedPasswords')}
          count={reusedItems.length}
          tone={reusedItems.length > 0 ? 'warning' : 'success'}
          icon={<AlertTriangle className="w-4 h-4" />}
        />
        <HealthCard
          label={t('security.oldPasswords')}
          count={oldItems.length}
          tone={oldItems.length > 0 ? 'warning' : 'success'}
          icon={<RefreshCw className="w-4 h-4" />}
        />
        <HealthCard
          label={t('security.healthyPasswords')}
          count={healthyCount}
          tone="success"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
      </div>

      {/* Findings Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <IssueListCard
          title={t('security.weakPasswords')}
          items={weakItems}
          emptyLabel={t('security.noIssuesFound')}
          onEdit={onOpenEdit}
        />
        <IssueListCard
          title={t('security.reusedPasswords')}
          items={reusedItems}
          emptyLabel={t('security.noIssuesFound')}
          onEdit={onOpenEdit}
        />
      </div>

      {/* Key Management Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Change Master Password */}
        <form
          onSubmit={handleUpdateMaster}
          className="border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <div className="flex items-start gap-3">
            <KeyRound className="w-5 h-5 mt-0.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <div>
              <h3 className="text-base font-bold">{t('security.changeMasterTitle')}</h3>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                {t('security.changeMasterDesc')}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">{t('security.currentMaster')}</label>
            <input
              type="password"
              required
              value={currMaster}
              onChange={(e) => setCurrMaster(e.target.value)}
              className="w-full px-3 py-2 text-sm border"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">{t('security.newMaster')}</label>
            <input
              type="password"
              required
              value={newMaster}
              onChange={(e) => setNewMaster(e.target.value)}
              className="w-full px-3 py-2 text-sm border"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            />
            <PasswordStrengthMeter password={newMaster} showAdvisory />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">{t('security.confirmNewMaster')}</label>
            <input
              type="password"
              required
              value={confirmNewMaster}
              onChange={(e) => setConfirmNewMaster(e.target.value)}
              className="w-full px-3 py-2 text-sm border"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-primary-text)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            {t('security.updateMasterBtn')}
          </button>
        </form>

        {/* Recovery Key & DEK Rotation */}
        <div className="space-y-6">
          <div
            className="border p-6 space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-card)',
            }}
          >
            <h3 className="text-base font-bold">{t('security.recoveryKeyTitle')}</h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {t('security.recoveryKeyDesc')}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={handleRegenerateRecovery}
              className="px-4 py-2 text-xs font-semibold border cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              {t('security.regenerateRecoveryBtn')}
            </button>
          </div>

          <form
            onSubmit={handleRotateDek}
            className="border p-6 space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-card)',
            }}
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <h3 className="text-base font-bold">{t('security.rotateDekTitle')}</h3>
            </div>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {t('security.rotateDekDesc')}
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="password"
                required
                placeholder={t('security.currentMaster')}
                value={rotatePass}
                onChange={(e) => setRotatePass(e.target.value)}
                className="flex-1 min-w-[180px] px-3 py-2 text-sm border"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  borderRadius: 'var(--radius-control)',
                }}
              />
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                {t('security.rotateDekBtn')}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Non-Secret Security Event Log */}
      <div
        className="border overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div className="px-5 py-3.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <h3 className="text-sm font-bold">{t('security.eventsTitle')}</h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {t('security.eventsDesc')}
          </p>
        </div>
        <div className="divide-y max-h-64 overflow-y-auto" style={{ borderColor: 'var(--border-subtle)' }}>
          {payload.securityEvents.map((ev) => (
            <div
              key={ev.id}
              className="px-5 py-2.5 flex items-center justify-between gap-3 text-xs"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span className="font-medium">{ev.detail}</span>
              <span className="tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
                {formatDate(ev.timestamp, true)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const HealthCard: React.FC<{
  label: string;
  count: number;
  tone: 'success' | 'warning' | 'danger';
  icon: React.ReactNode;
}> = ({ label, count, tone, icon }) => {
  const colorVar =
    tone === 'danger'
      ? 'var(--status-danger)'
      : tone === 'warning'
      ? 'var(--status-warning)'
      : 'var(--status-success)';

  return (
    <div
      className="border p-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        borderRadius: 'var(--radius-card)',
      }}
    >
      <div className="flex items-center justify-between text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
        <span>{label}</span>
        <span style={{ color: colorVar }}>{icon}</span>
      </div>
      <div className="font-display text-2xl font-bold mt-2 tabular-nums" style={{ color: colorVar }}>
        {count}
      </div>
    </div>
  );
};

const IssueListCard: React.FC<{
  title: string;
  items: CredentialItem[];
  emptyLabel: string;
  onEdit: (item: CredentialItem) => void;
}> = ({ title, items, emptyLabel, onEdit }) => (
  <div
    className="border overflow-hidden"
    style={{
      backgroundColor: 'var(--bg-surface)',
      borderColor: 'var(--border-subtle)',
      borderRadius: 'var(--radius-card)',
    }}
  >
    <div className="px-5 py-3.5 border-b font-semibold text-sm" style={{ borderColor: 'var(--border-subtle)' }}>
      {title}
    </div>
    {items.length === 0 ? (
      <div className="p-5 text-xs" style={{ color: 'var(--text-muted)' }}>
        {emptyLabel}
      </div>
    ) : (
      <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {items.map((item) => (
          <div
            key={item.id}
            className="px-5 py-3 flex items-center justify-between gap-3"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{item.title}</div>
              <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                {item.email || item.username}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="px-3 py-1.5 text-xs font-medium border cursor-pointer shrink-0"
              style={{
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              Edit
            </button>
          </div>
        ))}
      </div>
    )}
  </div>
);
