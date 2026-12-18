import { EncryptedVaultRecord, LocalBackupEntry } from '../types/vault';

const DB_NAME = 'PasswordKuVaultDB';
const DB_VERSION = 1;
const STORE_VAULT = 'vault_store';
const STORE_BACKUPS = 'backup_store';
const VAULT_KEY = 'primary_vault';

const LS_VAULT_FALLBACK = 'password-ku-encrypted-vault';
const LS_BACKUPS_FALLBACK = 'password-ku-encrypted-backups';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_VAULT)) {
        db.createObjectStore(STORE_VAULT);
      }
      if (!db.objectStoreNames.contains(STORE_BACKUPS)) {
        db.createObjectStore(STORE_BACKUPS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadEncryptedVault(): Promise<EncryptedVaultRecord | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_VAULT, 'readonly');
      const store = tx.objectStore(STORE_VAULT);
      const req = store.get(VAULT_KEY);
      req.onsuccess = () => resolve((req.result as EncryptedVaultRecord) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_VAULT_FALLBACK);
      return raw ? (JSON.parse(raw) as EncryptedVaultRecord) : null;
    } catch {
      return null;
    }
  }
}

export async function saveEncryptedVault(record: EncryptedVaultRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_VAULT, 'readwrite');
      const store = tx.objectStore(STORE_VAULT);
      store.put(record, VAULT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem(LS_VAULT_FALLBACK, JSON.stringify(record));
  }
}

export async function deleteEncryptedVault(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_VAULT, STORE_BACKUPS], 'readwrite');
      tx.objectStore(STORE_VAULT).delete(VAULT_KEY);
      tx.objectStore(STORE_BACKUPS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
  localStorage.removeItem(LS_VAULT_FALLBACK);
  localStorage.removeItem(LS_BACKUPS_FALLBACK);
}

export async function loadLocalBackups(): Promise<LocalBackupEntry[]> {
  try {
    const db = await openDb();
    const list = await new Promise<LocalBackupEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_BACKUPS, 'readonly');
      const store = tx.objectStore(STORE_BACKUPS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as LocalBackupEntry[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    try {
      const raw = localStorage.getItem(LS_BACKUPS_FALLBACK);
      const parsed = raw ? (JSON.parse(raw) as LocalBackupEntry[]) : [];
      return parsed.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      return [];
    }
  }
}

export async function saveLocalBackup(
  entry: LocalBackupEntry,
  maxRetention = 5
): Promise<LocalBackupEntry[]> {
  const existing = await loadLocalBackups();
  const updated = [entry, ...existing].slice(0, Math.max(1, maxRetention));

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BACKUPS, 'readwrite');
      const store = tx.objectStore(STORE_BACKUPS);
      store.clear();
      for (const item of updated) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem(LS_BACKUPS_FALLBACK, JSON.stringify(updated));
  }

  return updated;
}
