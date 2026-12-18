export type LanguageCode = 'id' | 'en';
export type ApplicationStyle = 'feminine' | 'classic';
export type ColorMode = 'light' | 'dark' | 'system';

export interface AppearancePreferences {
  style: ApplicationStyle;
  colorMode: ColorMode;
  animationsEnabled: boolean;
  reducedMotion: 'system' | 'enabled' | 'disabled';
}

export const DEFAULT_APPEARANCE: AppearancePreferences = {
  style: 'feminine',
  colorMode: 'light',
  animationsEnabled: true,
  reducedMotion: 'system',
};

export type CredentialType =
  | 'login'
  | 'card'
  | 'note'
  | 'identity'
  | 'api'
  | 'wifi'
  | 'license'
  | 'recovery';

export interface PasswordHistoryItem {
  password: string;
  changedAt: string;
}

export interface CredentialExtraFields {
  // Payment Card
  cardholderName?: string;
  cardNumber?: string;
  expiryMonth?: string;
  expiryYear?: string;
  cvv?: string;
  pin?: string;
  // Identity
  fullName?: string;
  idNumber?: string;
  phone?: string;
  address?: string;
  // API
  apiKey?: string;
  apiSecret?: string;
  endpoint?: string;
  // Wi-Fi
  ssid?: string;
  securityType?: string;
  // Software License
  licenseKey?: string;
  licensedTo?: string;
  // Recovery Codes
  recoveryCodes?: string;
}

export interface CredentialItem {
  id: string;
  type: CredentialType;
  title: string;
  username: string;
  email: string;
  password: string;
  websiteUrl: string;
  notes: string;
  categoryId: string | null;
  tags: string[];
  extra: CredentialExtraFields;
  // BP-PATCH-003 Organization fields
  isFavorite: boolean;
  favoritedAt: string | null;
  isPinned: boolean;
  pinnedAt: string | null;
  pinOrder: number | null;
  markIds: string[];
  organizationUpdatedAt: string;
  // Timestamps & history
  passwordHistory: PasswordHistoryItem[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Category {
  id: string;
  name: string;
  isSystem?: boolean;
  createdAt: string;
}

export type MarkIconName =
  | 'flag'
  | 'alert'
  | 'clock'
  | 'refresh'
  | 'check'
  | 'briefcase'
  | 'heart'
  | 'archive'
  | 'star'
  | 'shield'
  | 'bookmark'
  | 'tag';

export interface MarkDefinition {
  id: string;
  presetKey: string | null;
  name: string;
  color: string;
  icon: MarkIconName;
  description: string;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SecurityEvent {
  id: string;
  eventType:
    | 'vault_created'
    | 'vault_unlocked'
    | 'vault_locked'
    | 'master_password_changed'
    | 'dek_rotated'
    | 'recovery_unlock'
    | 'recovery_key_regenerated'
    | 'vault_exported'
    | 'vault_imported'
    | 'backup_created'
    | 'backup_restored';
  timestamp: string;
  detail: string;
}

export interface VaultSecuritySettings {
  autoLockMinutes: number; // 0 = never, default 5
  lockOnHidden: boolean;
  clipboardClearSeconds: number; // 0 = off, default 30
  autoBackupEnabled: boolean;
  maxAutoBackups: number;
}

export const DEFAULT_VAULT_SETTINGS: VaultSecuritySettings = {
  autoLockMinutes: 5,
  lockOnHidden: true,
  clipboardClearSeconds: 30,
  autoBackupEnabled: true,
  maxAutoBackups: 5,
};

export interface VaultPayload {
  schemaVersion: number;
  vaultId: string;
  vaultName: string;
  credentials: CredentialItem[];
  categories: Category[];
  marks: MarkDefinition[];
  securityEvents: SecurityEvent[];
  settings: VaultSecuritySettings;
  createdAt: string;
  updatedAt: string;
}

export interface KdfParams {
  algorithm: 'argon2id';
  memoryCostKiB: number;
  iterations: number;
  parallelism: number;
  hashLength: number;
}

export interface WrappedKeyEnvelope {
  saltBase64: string;
  nonceBase64: string;
  wrappedDekBase64: string; // includes 128-bit GCM auth tag
}

export interface VaultHeader {
  vaultId: string;
  schemaVersion: number;
  kdf: KdfParams;
  masterEnvelope: WrappedKeyEnvelope;
  recoveryEnvelope: WrappedKeyEnvelope | null;
  failedAttempts: number;
  lockoutUntil: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface EncryptedVaultRecord {
  header: VaultHeader;
  payloadNonceBase64: string;
  encryptedPayloadBase64: string; // AES-256-GCM ciphertext + 128-bit auth tag
}

export interface LocalBackupEntry {
  id: string;
  createdAt: string;
  itemCount: number;
  reason: 'auto' | 'manual' | 'pre_restore';
  vaultRecord: EncryptedVaultRecord;
}

export type AppRoute =
  | 'dashboard'
  | 'all'
  | 'favorites'
  | 'pinned'
  | 'marked'
  | 'categories'
  | 'tags'
  | 'trash'
  | 'generator'
  | 'security'
  | 'backup'
  | 'settings'
  | 'appearance'
  | 'about';
