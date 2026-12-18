import React, { useRef, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  FileCheck,
  History,
  Lock,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { APP_BRANDING } from '../../config/branding';
import { useI18n } from '../../i18n';
import { useVault } from '../../stores/VaultContext';
import {
  analyzeImportConflicts,
  ConflictResolutionChoice,
  decryptPkuVaultFile,
  encodePkuVaultFile,
  ImportConflict,
  InspectedPkuVaultHeader,
  inspectPkuVaultBytes,
  PkuVaultExportPayload,
} from '../../security/pkuvault';
import { generateUuid } from '../../security/crypto';
import { LocalBackupEntry } from '../../types/vault';
import { PasswordStrengthMeter } from '../common/PasswordStrengthMeter';

export const BackupRestorePage: React.FC = () => {
  const {
    payload,
    backups,
    verifyMasterPassword,
    updatePayload,
    createVaultFromImportedPayload,
    createManualSnapshot,
    restoreFromSnapshot,
    pushToast,
  } = useVault();
  const { t, formatDate } = useI18n();

  // Export Wizard state
  const [exportScope, setExportScope] = useState<'all' | string>('all');
  const [exportMasterPass, setExportMasterPass] = useState('');
  const [exportPass, setExportPass] = useState('');
  const [exportPassConfirm, setExportPassConfirm] = useState('');
  const [exportBusy, setExportBusy] = useState(false);

  // Import Wizard state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [inspectedHeader, setInspectedHeader] = useState<InspectedPkuVaultHeader | null>(null);
  const [importExportPass, setImportExportPass] = useState('');
  const [decryptedExport, setDecryptedExport] = useState<PkuVaultExportPayload | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'restore' | 'new_vault'>('merge');
  const [conflicts, setConflicts] = useState<ImportConflict[]>([]);
  const [conflictChoices, setConflictChoices] = useState<Record<string, ConflictResolutionChoice>>({});
  const [newVaultMasterPass, setNewVaultMasterPass] = useState('');
  const [importBusy, setImportBusy] = useState(false);

  // Restore snapshot modal state
  const [restoreTarget, setRestoreTarget] = useState<LocalBackupEntry | null>(null);
  const [restorePass, setRestorePass] = useState('');

  if (!payload) return null;

  const activeItems = payload.credentials.filter((c) => !c.deletedAt);

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exportMasterPass || !exportPass) return;
    if (exportPass !== exportPassConfirm) {
      pushToast('error', t('auth.passwordMismatch'));
      return;
    }
    setExportBusy(true);
    try {
      const ok = await verifyMasterPassword(exportMasterPass);
      if (!ok) {
        pushToast('error', t('errors.ERR_INVALID_PASSWORD'));
        return;
      }

      const selectedCreds =
        exportScope === 'all'
          ? activeItems
          : activeItems.filter((c) => c.categoryId === exportScope);

      const exportPayload: PkuVaultExportPayload = {
        format: 'pkuvault',
        schemaVersion: 2,
        exportedAt: new Date().toISOString(),
        credentials: selectedCreds,
        categories: payload.categories,
        marks: payload.marks,
      };

      const binary = await encodePkuVaultFile(exportPayload, exportPass);
      const copy = new Uint8Array(binary.byteLength);
      copy.set(binary);
      const blob = new Blob([copy.buffer], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `password-ku-backup-${new Date().toISOString().slice(0, 10)}${APP_BRANDING.exportExtension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      await updatePayload((prev) => ({
        ...prev,
        securityEvents: [
          {
            id: generateUuid(),
            eventType: 'vault_exported',
            timestamp: new Date().toISOString(),
            detail: `Encrypted .pkuvault exported (${selectedCreds.length} items)`,
          },
          ...prev.securityEvents.slice(0, 49),
        ],
      }));

      setExportMasterPass('');
      setExportPass('');
      setExportPassConfirm('');
      pushToast('success', t('backup.exportSuccess'));
    } finally {
      setExportBusy(false);
    }
  };

  const handleImportFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const header = inspectPkuVaultBytes(bytes);
      setImportFileName(file.name);
      setInspectedHeader(header);
      setDecryptedExport(null);
      setConflicts([]);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_CORRUPTED_FILE';
      pushToast('error', t(`errors.${code}`));
    }
  };

  const handleDecryptImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectedHeader || !importExportPass) return;
    setImportBusy(true);
    try {
      const decrypted = await decryptPkuVaultFile(inspectedHeader, importExportPass);
      const analysis = analyzeImportConflicts(activeItems, decrypted.credentials);
      const initialChoices: Record<string, ConflictResolutionChoice> = {};
      for (const cf of analysis.conflicts) {
        initialChoices[cf.imported.id] = 'keep_existing';
      }
      setConflicts(analysis.conflicts);
      setConflictChoices(initialChoices);
      setDecryptedExport(decrypted);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERR_CORRUPTED_FILE';
      pushToast(
        'error',
        code === 'ERR_CORRUPTED_FILE'
          ? t('backup.wrongExportPassword')
          : t(`errors.${code}`)
      );
    } finally {
      setImportBusy(false);
    }
  };

  const handleApplyImport = async () => {
    if (!decryptedExport) return;
    setImportBusy(true);
    try {
      if (importMode === 'new_vault') {
        if (!newVaultMasterPass) {
          pushToast('error', t('auth.passwordRequired'));
          return;
        }
        const now = new Date().toISOString();
        await createVaultFromImportedPayload(
          {
            schemaVersion: 2,
            vaultId: generateUuid(),
            vaultName: payload.vaultName,
            credentials: decryptedExport.credentials,
            categories:
              decryptedExport.categories?.length > 0
                ? decryptedExport.categories
                : payload.categories,
            marks:
              decryptedExport.marks?.length > 0 ? decryptedExport.marks : payload.marks,
            securityEvents: [],
            settings: { ...payload.settings },
            createdAt: now,
            updatedAt: now,
          },
          newVaultMasterPass
        );
        setInspectedHeader(null);
        setDecryptedExport(null);
        setImportExportPass('');
        setNewVaultMasterPass('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        pushToast('success', t('common.success'));
        return;
      }

      if (importMode === 'restore') {
        // Pre-restore encrypted snapshot automatically created via 'pre_restore'
        await updatePayload(
          (prev) => ({
            ...prev,
            credentials: decryptedExport.credentials,
            categories:
              decryptedExport.categories?.length > 0
                ? decryptedExport.categories
                : prev.categories,
            marks:
              decryptedExport.marks?.length > 0 ? decryptedExport.marks : prev.marks,
            securityEvents: [
              {
                id: generateUuid(),
                eventType: 'vault_imported',
                timestamp: new Date().toISOString(),
                detail: `Vault restored from .pkuvault (${decryptedExport.credentials.length} items)`,
              },
              ...prev.securityEvents.slice(0, 49),
            ],
          }),
          'pre_restore'
        );
        setInspectedHeader(null);
        setDecryptedExport(null);
        setImportExportPass('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        pushToast(
          'success',
          t('backup.importSuccess', {
            added: decryptedExport.credentials.length,
            updated: 0,
            skipped: 0,
          })
        );
        return;
      }

      // Merge Mode with conflict resolution
      const analysis = analyzeImportConflicts(activeItems, decryptedExport.credentials);
      let added = analysis.newItems.length;
      let updated = 0;
      let skipped = analysis.identicalIds.length;

      for (const cf of analysis.conflicts) {
        const choice = conflictChoices[cf.imported.id] || 'keep_existing';
        if (choice === 'keep_existing') skipped += 1;
        else if (choice === 'overwrite') updated += 1;
        else if (choice === 'keep_both') added += 1;
      }

      await updatePayload((prev) => {
        // Merge categories & marks without overwriting existing custom definitions
        const existingCatIds = new Set(prev.categories.map((c) => c.id));
        const mergedCats = [
          ...prev.categories,
          ...(decryptedExport.categories || []).filter((c) => !existingCatIds.has(c.id)),
        ];

        const existingMarkIds = new Set(prev.marks.map((m) => m.id));
        const mergedMarks = [
          ...prev.marks,
          ...(decryptedExport.marks || []).filter((m) => !existingMarkIds.has(m.id)),
        ];

        let nextCreds = [...prev.credentials];
        const allExistingIds = new Set(nextCreds.map((c) => c.id));

        // Add truly new items (regenerate ID if it collides with a soft-deleted item)
        for (const item of analysis.newItems) {
          const safeItem = allExistingIds.has(item.id)
            ? { ...item, id: generateUuid() }
            : item;
          allExistingIds.add(safeItem.id);
          nextCreds.push(safeItem);
        }

        // Resolve conflicts
        for (const cf of analysis.conflicts) {
          const choice = conflictChoices[cf.imported.id] || 'keep_existing';
          if (choice === 'overwrite') {
            nextCreds = nextCreds.map((c) =>
              c.id === cf.existing.id ? { ...cf.imported, id: cf.existing.id } : c
            );
          } else if (choice === 'keep_both') {
            nextCreds.push({
              ...cf.imported,
              id: generateUuid(),
              title: `${cf.imported.title} (Imported)`,
            });
          }
        }

        return {
          ...prev,
          categories: mergedCats,
          marks: mergedMarks,
          credentials: nextCreds,
          securityEvents: [
            {
              id: generateUuid(),
              eventType: 'vault_imported',
              timestamp: new Date().toISOString(),
              detail: `Merged .pkuvault (+${added}, ~${updated}, skipped ${skipped})`,
            },
            ...prev.securityEvents.slice(0, 49),
          ],
        };
      }, 'auto');

      setInspectedHeader(null);
      setDecryptedExport(null);
      setImportExportPass('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      pushToast('success', t('backup.importSuccess', { added, updated, skipped }));
    } finally {
      setImportBusy(false);
    }
  };

  const handleRestoreSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreTarget || !restorePass) return;
    try {
      await restoreFromSnapshot(restoreTarget, restorePass);
      setRestoreTarget(null);
      setRestorePass('');
      pushToast('success', t('backup.snapshotRestored'));
    } catch {
      pushToast('error', t('errors.ERR_INVALID_PASSWORD'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* EXPORT WIZARD */}
        <form
          onSubmit={handleExport}
          className="border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <div className="flex items-start gap-3">
            <Download className="w-5 h-5 mt-0.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <div>
              <h2 className="text-base font-bold">{t('backup.exportTitle')}</h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                {t('backup.subtitle')}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t('backup.exportStep1')}
            </label>
            <select
              value={exportScope}
              onChange={(e) => setExportScope(e.target.value)}
              className="w-full px-3 py-2 text-sm border"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <option value="all">
                {t('backup.exportAll', { count: activeItems.length })}
              </option>
              {payload.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {t('backup.exportCategory')}: {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t('backup.exportStep2')}
            </label>
            <input
              type="password"
              required
              placeholder={t('auth.masterPasswordPlaceholder')}
              value={exportMasterPass}
              onChange={(e) => setExportMasterPass(e.target.value)}
              className="w-full px-3 py-2 text-sm border"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            />
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {t('backup.exportStep3')}
              </label>
              <p className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
                {t('backup.exportPasswordNote')}
              </p>
              <input
                type="password"
                required
                placeholder={t('backup.exportPasswordLabel')}
                value={exportPass}
                onChange={(e) => setExportPass(e.target.value)}
                className="w-full px-3 py-2 text-sm border"
                style={{
                  backgroundColor: 'var(--bg-input)',
                  borderColor: 'var(--border-subtle)',
                  borderRadius: 'var(--radius-control)',
                }}
              />
              {exportPass && <PasswordStrengthMeter password={exportPass} />}
            </div>

            <input
              type="password"
              required
              placeholder={t('backup.exportPasswordConfirm')}
              value={exportPassConfirm}
              onChange={(e) => setExportPassConfirm(e.target.value)}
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
            disabled={exportBusy}
            className="w-full py-2.5 px-4 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-primary-text)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Lock className="w-4 h-4" />
            <span>{exportBusy ? t('common.loading') : t('backup.exportBtn')}</span>
          </button>
        </form>

        {/* IMPORT WIZARD */}
        <div
          className="border p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <div className="flex items-start gap-3">
            <Upload className="w-5 h-5 mt-0.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <div>
              <h2 className="text-base font-bold">{t('backup.importTitle')}</h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                AES-256-GCM · Argon2id · AEAD
              </p>
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3 px-4 border border-dashed text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-strong)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <Archive className="w-4 h-4" />
              <span>{importFileName || t('backup.importSelectFile')}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pkuvault"
              onChange={handleImportFileSelect}
              className="hidden"
            />
          </div>

          {inspectedHeader && !decryptedExport && (
            <form onSubmit={handleDecryptImport} className="space-y-3 pt-2">
              <div
                className="p-3 rounded-xl border text-xs space-y-1"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="font-semibold flex items-center gap-1.5">
                  <FileCheck className="w-3.5 h-3.5" style={{ color: 'var(--status-success)' }} />
                  <span>{t('backup.importInspectHeader')}</span>
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {inspectedHeader.algorithmName} · v{inspectedHeader.formatVersion} ·{' '}
                  {Math.round(inspectedHeader.kdf.memoryCostKiB / 1024)} MiB ·{' '}
                  <span className="font-mono tabular-nums">{inspectedHeader.payloadLength} B</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  {t('backup.importPasswordLabel')}
                </label>
                <input
                  type="password"
                  required
                  value={importExportPass}
                  onChange={(e) => setImportExportPass(e.target.value)}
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
                disabled={importBusy}
                className="w-full py-2.5 px-4 text-xs font-semibold cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                {importBusy ? t('common.loading') : t('backup.importDecryptBtn')}
              </button>
            </form>
          )}

          {decryptedExport && (
            <div className="space-y-4 pt-2">
              <div
                className="p-3 rounded-xl border text-xs flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--status-success-bg)',
                  borderColor: 'var(--status-success)',
                  color: 'var(--status-success)',
                }}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {t('common.itemsCount', { count: decryptedExport.credentials.length })} ·{' '}
                  {formatDate(decryptedExport.exportedAt, true)}
                </span>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold">
                  {t('backup.importModeTitle')}
                </label>
                {(
                  [
                    ['merge', t('backup.modeMerge'), t('backup.modeMergeDesc')],
                    ['restore', t('backup.modeRestore'), t('backup.modeRestoreDesc')],
                    ['new_vault', t('backup.modeNewVault'), t('backup.modeNewVaultDesc')],
                  ] as const
                ).map(([key, label, desc]) => (
                  <label
                    key={key}
                    className="flex items-start gap-2.5 p-3 border rounded-xl text-xs cursor-pointer"
                    style={{
                      backgroundColor:
                        importMode === key ? 'var(--accent-soft)' : 'var(--bg-surface-subtle)',
                      borderColor:
                        importMode === key ? 'var(--accent-primary)' : 'var(--border-subtle)',
                    }}
                  >
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === key}
                      onChange={() => setImportMode(key)}
                      className="mt-0.5"
                    />
                    <div>
                      <div className="font-semibold">{label}</div>
                      <div className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {desc}
                      </div>
                    </div>
                  </label>
                ))}
              </div>

              {importMode === 'merge' && conflicts.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold">
                    {t('backup.conflictSection', { count: conflicts.length })}
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-2">
                    {conflicts.map((cf) => (
                      <div
                        key={cf.imported.id}
                        className="p-2.5 border rounded-xl text-xs space-y-1.5"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="font-semibold">{cf.imported.title}</div>
                        <select
                          value={conflictChoices[cf.imported.id] || 'keep_existing'}
                          onChange={(e) =>
                            setConflictChoices((prev) => ({
                              ...prev,
                              [cf.imported.id]: e.target.value as ConflictResolutionChoice,
                            }))
                          }
                          className="w-full px-2 py-1.5 text-xs border rounded-lg"
                          style={{
                            backgroundColor: 'var(--bg-input)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <option value="keep_existing">{t('backup.conflictKeepExisting')}</option>
                          <option value="overwrite">{t('backup.conflictOverwrite')}</option>
                          <option value="keep_both">{t('backup.conflictKeepBoth')}</option>
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {importMode === 'new_vault' && (
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {t('auth.newMasterPasswordLabel')}
                  </label>
                  <input
                    type="password"
                    value={newVaultMasterPass}
                    onChange={(e) => setNewVaultMasterPass(e.target.value)}
                    className="w-full px-3 py-2 text-sm border"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  />
                </div>
              )}

              <button
                type="button"
                disabled={importBusy}
                onClick={handleApplyImport}
                className="w-full py-2.5 px-4 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                {t('backup.applyImportBtn')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* LOCAL ENCRYPTED SNAPSHOT HISTORY */}
      <div
        className="border overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <div
          className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2 font-semibold text-sm">
            <History className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>{t('backup.historyTitle')}</span>
          </div>
          <button
            type="button"
            onClick={async () => {
              await createManualSnapshot();
              pushToast('success', t('backup.snapshotCreated'));
            }}
            className="px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-primary-text)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            {t('backup.createSnapshotBtn')}
          </button>
        </div>

        <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {backups.map((bk) => (
            <div
              key={bk.id}
              className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <div className="font-semibold tabular-nums">
                  {formatDate(bk.createdAt, true)}
                </div>
                <div style={{ color: 'var(--text-muted)' }}>
                  {t('common.itemsCount', { count: bk.itemCount })} · {bk.reason.toUpperCase()}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRestoreTarget(bk)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border font-medium cursor-pointer"
                style={{
                  borderColor: 'var(--border-subtle)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('backup.restoreSnapshotBtn')}</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Snapshot Restore Password Modal */}
      {restoreTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" role="dialog" aria-modal="true">
          <form
            onSubmit={handleRestoreSnapshot}
            className="w-full max-w-md border p-6 space-y-4 shadow-xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              borderRadius: 'var(--radius-card)',
            }}
          >
            <h3 className="text-base font-bold">{t('backup.restoreSnapshotBtn')}</h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {formatDate(restoreTarget.createdAt, true)} · {t('common.itemsCount', { count: restoreTarget.itemCount })}
            </p>
            <input
              type="password"
              required
              placeholder={t('auth.masterPasswordPlaceholder')}
              value={restorePass}
              onChange={(e) => setRestorePass(e.target.value)}
              className="w-full px-3 py-2 text-sm border"
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-control)',
              }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRestoreTarget(null);
                  setRestorePass('');
                }}
                className="px-4 py-2 text-xs font-medium border cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', borderRadius: 'var(--radius-control)' }}
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-primary-text)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                {t('common.restore')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
