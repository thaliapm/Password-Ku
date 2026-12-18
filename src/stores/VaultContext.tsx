import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  EncryptedVaultRecord,
  LocalBackupEntry,
  SecurityEvent,
  VaultPayload,
} from '../types/vault';
import {
  createEncryptedVault,
  generateUuid,
  regenerateRecoveryEnvelope,
  rewrapMasterKey,
  rotateVaultDek,
  sealVaultPayload,
  unlockVaultWithMasterPassword,
  unlockVaultWithRecoveryKey,
  zeroizeBytes,
} from '../security/crypto';
import {
  deleteEncryptedVault,
  loadEncryptedVault,
  loadLocalBackups,
  saveEncryptedVault,
  saveLocalBackup,
} from '../storage/vaultStorage';
import { createInitialVaultPayload } from '../data/defaults';

export type VaultAuthStatus = 'booting' | 'onboarding' | 'locked' | 'unlocked';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  text: string;
}

interface VaultContextValue {
  status: VaultAuthStatus;
  vaultRecord: EncryptedVaultRecord | null;
  payload: VaultPayload | null;
  backups: LocalBackupEntry[];
  toasts: ToastMessage[];
  clipboardCountdown: number | null;
  pendingRecoveryKey: string | null;
  clearPendingRecoveryKey: () => void;
  pushToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
  copySensitive: (text: string, isSecret?: boolean) => Promise<void>;
  createVault: (
    vaultName: string,
    masterPassword: string,
    includeSamples: boolean
  ) => Promise<string>;
  createVaultFromImportedPayload: (
    importedPayload: VaultPayload,
    newMasterPassword: string
  ) => Promise<string>;
  unlockVault: (masterPassword: string) => Promise<void>;
  recoverWithKey: (recoveryKey: string, newMasterPassword: string) => Promise<void>;
  lockVault: () => void;
  updatePayload: (
    updater: (prev: VaultPayload) => VaultPayload,
    createSnapshotReason?: LocalBackupEntry['reason']
  ) => Promise<void>;
  verifyMasterPassword: (password: string) => Promise<boolean>;
  changeMasterPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  regenerateRecoveryKey: () => Promise<string>;
  rotateDek: (masterPassword: string) => Promise<string>;
  createManualSnapshot: () => Promise<void>;
  restoreFromSnapshot: (entry: LocalBackupEntry, masterPassword: string) => Promise<void>;
  eraseLocalVault: () => Promise<void>;
}

const VaultContext = createContext<VaultContextValue | null>(null);

function computeProgressiveDelaySeconds(attempts: number): number {
  if (attempts < 3) return 0;
  if (attempts === 3) return 2;
  if (attempts === 4) return 5;
  if (attempts === 5) return 15;
  return 30;
}

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<VaultAuthStatus>('booting');
  const [vaultRecord, setVaultRecord] = useState<EncryptedVaultRecord | null>(null);
  const [payload, setPayload] = useState<VaultPayload | null>(null);
  const [backups, setBackups] = useState<LocalBackupEntry[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [clipboardCountdown, setClipboardCountdown] = useState<number | null>(null);
  const [pendingRecoveryKey, setPendingRecoveryKey] = useState<string | null>(null);

  // Sensitive key material held strictly in memory while unlocked
  const dekRef = useRef<Uint8Array | null>(null);
  const clipboardTimerRef = useRef<number | null>(null);
  const clipboardValueRef = useRef<string | null>(null);
  const inactivityTimerRef = useRef<number | null>(null);

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = generateUuid();
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Boot: load encrypted vault (locked by default per BR-001)
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [rec, bks] = await Promise.all([loadEncryptedVault(), loadLocalBackups()]);
      if (!mounted) return;
      setBackups(bks);
      if (rec) {
        setVaultRecord(rec);
        setStatus('locked');
      } else {
        setStatus('onboarding');
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const lockVault = useCallback(() => {
    zeroizeBytes(dekRef.current);
    dekRef.current = null;
    setPayload(null);
    if (inactivityTimerRef.current) {
      window.clearTimeout(inactivityTimerRef.current);
      inactivityTimerRef.current = null;
    }
    setStatus((prev) => (prev === 'unlocked' ? 'locked' : prev));
  }, []);

  // Auto-lock inactivity & tab hide listener (BR-005, BR-017)
  useEffect(() => {
    if (status !== 'unlocked' || !payload) return;

    const timeoutMs = payload.settings.autoLockMinutes * 60 * 1000;
    const resetInactivity = () => {
      if (inactivityTimerRef.current) {
        window.clearTimeout(inactivityTimerRef.current);
      }
      if (timeoutMs > 0) {
        inactivityTimerRef.current = window.setTimeout(() => {
          lockVault();
        }, timeoutMs);
      }
    };

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetInactivity, { passive: true }));
    resetInactivity();

    const handleVisibility = () => {
      if (document.hidden && payload.settings.lockOnHidden) {
        lockVault();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetInactivity));
      document.removeEventListener('visibilitychange', handleVisibility);
      if (inactivityTimerRef.current) {
        window.clearTimeout(inactivityTimerRef.current);
      }
    };
  }, [status, payload, lockVault]);

  // Automatic Clipboard Clearing (BR-006)
  const copySensitive = useCallback(
    async (text: string, isSecret = true) => {
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        // Fallback copy
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }

      if (clipboardTimerRef.current) {
        window.clearInterval(clipboardTimerRef.current);
        clipboardTimerRef.current = null;
      }

      const clearSec = payload?.settings.clipboardClearSeconds ?? 30;
      if (!isSecret || clearSec <= 0) {
        setClipboardCountdown(null);
        return;
      }

      clipboardValueRef.current = text;
      let remaining = clearSec;
      setClipboardCountdown(remaining);

      clipboardTimerRef.current = window.setInterval(async () => {
        remaining -= 1;
        if (remaining <= 0) {
          if (clipboardTimerRef.current) {
            window.clearInterval(clipboardTimerRef.current);
            clipboardTimerRef.current = null;
          }
          setClipboardCountdown(null);
          try {
            const current = await navigator.clipboard.readText().catch(() => null);
            if (current === null || current === clipboardValueRef.current) {
              await navigator.clipboard.writeText('');
            }
          } catch {
            // Clipboard permission might restrict readText; best effort clear
            await navigator.clipboard.writeText('').catch(() => {});
          }
          clipboardValueRef.current = null;
        } else {
          setClipboardCountdown(remaining);
        }
      }, 1000);
    },
    [payload]
  );

  const appendEvent = (
    p: VaultPayload,
    eventType: SecurityEvent['eventType'],
    detail: string
  ): VaultPayload => ({
    ...p,
    updatedAt: new Date().toISOString(),
    securityEvents: [
      {
        id: generateUuid(),
        eventType,
        timestamp: new Date().toISOString(),
        detail,
      },
      ...p.securityEvents.slice(0, 49),
    ],
  });

  const createVault = async (
    vaultName: string,
    masterPassword: string,
    includeSamples: boolean
  ): Promise<string> => {
    const initial = createInitialVaultPayload(vaultName, includeSamples);
    const { record, dekBytes, recoveryKey } = await createEncryptedVault(
      masterPassword,
      initial
    );
    await saveEncryptedVault(record);
    const snap: LocalBackupEntry = {
      id: generateUuid(),
      createdAt: new Date().toISOString(),
      itemCount: initial.credentials.filter((c) => !c.deletedAt).length,
      reason: 'auto',
      vaultRecord: record,
    };
    const nextBackups = await saveLocalBackup(snap, initial.settings.maxAutoBackups);
    zeroizeBytes(dekRef.current);
    dekRef.current = dekBytes;
    setVaultRecord(record);
    setPayload(initial);
    setBackups(nextBackups);
    setPendingRecoveryKey(recoveryKey);
    setStatus('unlocked');
    return recoveryKey;
  };

  const createVaultFromImportedPayload = async (
    importedPayload: VaultPayload,
    newMasterPassword: string
  ): Promise<string> => {
    const cleanPayload = appendEvent(
      {
        ...importedPayload,
        vaultId: generateUuid(),
      },
      'vault_imported',
      'New local vault initialized from encrypted .pkuvault archive'
    );
    const { record, dekBytes, recoveryKey } = await createEncryptedVault(
      newMasterPassword,
      cleanPayload
    );
    await saveEncryptedVault(record);
    const snap: LocalBackupEntry = {
      id: generateUuid(),
      createdAt: new Date().toISOString(),
      itemCount: cleanPayload.credentials.filter((c) => !c.deletedAt).length,
      reason: 'auto',
      vaultRecord: record,
    };
    const nextBackups = await saveLocalBackup(snap, cleanPayload.settings.maxAutoBackups);
    zeroizeBytes(dekRef.current);
    dekRef.current = dekBytes;
    setVaultRecord(record);
    setPayload(cleanPayload);
    setBackups(nextBackups);
    setPendingRecoveryKey(recoveryKey);
    setStatus('unlocked');
    return recoveryKey;
  };

  const unlockVault = async (masterPassword: string): Promise<void> => {
    if (!vaultRecord) throw new Error('ERR_CORRUPTED_FILE');
    if (
      vaultRecord.header.lockoutUntil &&
      Date.now() < vaultRecord.header.lockoutUntil
    ) {
      const waitSec = Math.ceil((vaultRecord.header.lockoutUntil - Date.now()) / 1000);
      throw new Error(`LOCKOUT:${waitSec}`);
    }

    try {
      const { payload: decrypted, dekBytes } = await unlockVaultWithMasterPassword(
        vaultRecord,
        masterPassword
      );
      const updatedHeader = {
        ...vaultRecord.header,
        failedAttempts: 0,
        lockoutUntil: null,
      };
      const updatedPayload = appendEvent(
        decrypted,
        'vault_unlocked',
        'Vault unlocked with Master Password'
      );
      const sealed = await sealVaultPayload(updatedHeader, updatedPayload, dekBytes);
      await saveEncryptedVault(sealed);

      zeroizeBytes(dekRef.current);
      dekRef.current = dekBytes;
      setVaultRecord(sealed);
      setPayload(updatedPayload);
      setStatus('unlocked');
    } catch (err) {
      const nextAttempts = (vaultRecord.header.failedAttempts || 0) + 1;
      const delaySec = computeProgressiveDelaySeconds(nextAttempts);
      const updatedRecord: EncryptedVaultRecord = {
        ...vaultRecord,
        header: {
          ...vaultRecord.header,
          failedAttempts: nextAttempts,
          lockoutUntil: delaySec > 0 ? Date.now() + delaySec * 1000 : null,
        },
      };
      await saveEncryptedVault(updatedRecord);
      setVaultRecord(updatedRecord);
      if (delaySec > 0) {
        throw new Error(`LOCKOUT:${delaySec}`);
      }
      throw err;
    }
  };

  const recoverWithKey = async (
    recoveryKey: string,
    newMasterPassword: string
  ): Promise<void> => {
    if (!vaultRecord) throw new Error('ERR_CORRUPTED_FILE');
    const { payload: decrypted, dekBytes } = await unlockVaultWithRecoveryKey(
      vaultRecord,
      recoveryKey
    );
    const rewrappedHeader = await rewrapMasterKey(
      vaultRecord.header,
      dekBytes,
      newMasterPassword
    );
    const updatedPayload = appendEvent(
      decrypted,
      'recovery_unlock',
      'Vault recovered via 256-bit Recovery Key and Master Password reset'
    );
    const sealed = await sealVaultPayload(rewrappedHeader, updatedPayload, dekBytes);
    await saveEncryptedVault(sealed);

    zeroizeBytes(dekRef.current);
    dekRef.current = dekBytes;
    setVaultRecord(sealed);
    setPayload(updatedPayload);
    setStatus('unlocked');
  };

  const updatePayload = async (
    updater: (prev: VaultPayload) => VaultPayload,
    createSnapshotReason?: LocalBackupEntry['reason']
  ): Promise<void> => {
    if (!vaultRecord || !payload || !dekRef.current) return;
    const nextPayload: VaultPayload = {
      ...updater(payload),
      updatedAt: new Date().toISOString(),
    };
    const sealed = await sealVaultPayload(
      vaultRecord.header,
      nextPayload,
      dekRef.current
    );
    await saveEncryptedVault(sealed);
    setVaultRecord(sealed);
    setPayload(nextPayload);

    if (createSnapshotReason || nextPayload.settings.autoBackupEnabled) {
      const entry: LocalBackupEntry = {
        id: generateUuid(),
        createdAt: new Date().toISOString(),
        itemCount: nextPayload.credentials.filter((c) => !c.deletedAt).length,
        reason: createSnapshotReason ?? 'auto',
        vaultRecord: sealed,
      };
      const nextBackups = await saveLocalBackup(
        entry,
        nextPayload.settings.maxAutoBackups
      );
      setBackups(nextBackups);
    }
  };

  const verifyMasterPassword = async (password: string): Promise<boolean> => {
    if (!vaultRecord) return false;
    try {
      const { dekBytes } = await unlockVaultWithMasterPassword(vaultRecord, password);
      zeroizeBytes(dekBytes);
      return true;
    } catch {
      return false;
    }
  };

  const changeMasterPassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<void> => {
    if (!vaultRecord || !payload || !dekRef.current) {
      throw new Error('ERR_INVALID_PASSWORD');
    }
    const ok = await verifyMasterPassword(currentPassword);
    if (!ok) throw new Error('ERR_INVALID_PASSWORD');

    const newHeader = await rewrapMasterKey(
      vaultRecord.header,
      dekRef.current,
      newPassword
    );
    const nextPayload = appendEvent(
      payload,
      'master_password_changed',
      'Master Password updated (DEK re-wrapped)'
    );
    const sealed = await sealVaultPayload(newHeader, nextPayload, dekRef.current);
    await saveEncryptedVault(sealed);
    setVaultRecord(sealed);
    setPayload(nextPayload);
  };

  const regenerateRecoveryKey = async (): Promise<string> => {
    if (!vaultRecord || !payload || !dekRef.current) {
      throw new Error('ERR_CORRUPTED_FILE');
    }
    const { updatedHeader, recoveryKey } = await regenerateRecoveryEnvelope(
      vaultRecord.header,
      dekRef.current
    );
    const nextPayload = appendEvent(
      payload,
      'recovery_key_regenerated',
      'New 256-bit Recovery Key generated'
    );
    const sealed = await sealVaultPayload(updatedHeader, nextPayload, dekRef.current);
    await saveEncryptedVault(sealed);
    setVaultRecord(sealed);
    setPayload(nextPayload);
    setPendingRecoveryKey(recoveryKey);
    return recoveryKey;
  };

  const rotateDek = async (masterPassword: string): Promise<string> => {
    if (!vaultRecord || !payload) throw new Error('ERR_INVALID_PASSWORD');
    const nextPayload = appendEvent(
      payload,
      'dek_rotated',
      '256-bit DEK rotated and entire vault re-encrypted'
    );
    const { newRecord, newDekBytes, recoveryKey } = await rotateVaultDek(
      vaultRecord,
      nextPayload,
      masterPassword
    );
    await saveEncryptedVault(newRecord);
    zeroizeBytes(dekRef.current);
    dekRef.current = newDekBytes;
    setVaultRecord(newRecord);
    setPayload(nextPayload);
    setPendingRecoveryKey(recoveryKey);
    return recoveryKey;
  };

  const createManualSnapshot = async () => {
    if (!vaultRecord || !payload) return;
    const entry: LocalBackupEntry = {
      id: generateUuid(),
      createdAt: new Date().toISOString(),
      itemCount: payload.credentials.filter((c) => !c.deletedAt).length,
      reason: 'manual',
      vaultRecord,
    };
    const nextBackups = await saveLocalBackup(entry, Math.max(5, payload.settings.maxAutoBackups));
    setBackups(nextBackups);
  };

  const restoreFromSnapshot = async (
    entry: LocalBackupEntry,
    masterPassword: string
  ) => {
    const { payload: restoredPayload, dekBytes } = await unlockVaultWithMasterPassword(
      entry.vaultRecord,
      masterPassword
    );
    const withEvent = appendEvent(
      restoredPayload,
      'backup_restored',
      'Vault restored from encrypted local snapshot'
    );
    const sealed = await sealVaultPayload(entry.vaultRecord.header, withEvent, dekBytes);
    await saveEncryptedVault(sealed);
    zeroizeBytes(dekRef.current);
    dekRef.current = dekBytes;
    setVaultRecord(sealed);
    setPayload(withEvent);
    setStatus('unlocked');
  };

  const eraseLocalVault = async () => {
    zeroizeBytes(dekRef.current);
    dekRef.current = null;
    await deleteEncryptedVault();
    setVaultRecord(null);
    setPayload(null);
    setBackups([]);
    setStatus('onboarding');
  };

  return (
    <VaultContext.Provider
      value={{
        status,
        vaultRecord,
        payload,
        backups,
        toasts,
        clipboardCountdown,
        pendingRecoveryKey,
        clearPendingRecoveryKey: () => setPendingRecoveryKey(null),
        pushToast,
        dismissToast,
        copySensitive,
        createVault,
        createVaultFromImportedPayload,
        unlockVault,
        recoverWithKey,
        lockVault,
        updatePayload,
        verifyMasterPassword,
        changeMasterPassword,
        regenerateRecoveryKey,
        rotateDek,
        createManualSnapshot,
        restoreFromSnapshot,
        eraseLocalVault,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
}

export function useVault() {
  const ctx = useContext(VaultContext);
  if (!ctx) throw new Error('useVault must be used inside VaultProvider');
  return ctx;
}
