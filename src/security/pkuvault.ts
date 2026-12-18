import {
  Category,
  CredentialItem,
  KdfParams,
  MarkDefinition,
} from '../types/vault';
import {
  aesGcmDecrypt,
  aesGcmEncrypt,
  DEFAULT_KDF_PARAMS,
  deriveKeyArgon2id,
  randomBytes,
  validateKdfParams,
  zeroizeBytes,
} from './crypto';

const MAGIC_BYTES = [0x50, 0x4b, 0x55, 0x56]; // "PKUV"
const FORMAT_VERSION = 1;
const ALGORITHM_ID_ARGON2ID_AES256GCM = 1;
const HEADER_BYTE_LENGTH = 44;
const MAX_IMPORT_BYTES = 50 * 1024 * 1024; // 50 MB safety cap (BR-018)

export interface PkuVaultExportPayload {
  format: 'pkuvault';
  schemaVersion: number;
  exportedAt: string;
  credentials: CredentialItem[];
  categories: Category[];
  marks: MarkDefinition[];
}

export interface InspectedPkuVaultHeader {
  formatVersion: number;
  algorithmName: string;
  kdf: KdfParams;
  payloadLength: number;
  headerBytes: Uint8Array;
  salt: Uint8Array;
  nonce: Uint8Array;
  encryptedPayload: Uint8Array;
}

export async function encodePkuVaultFile(
  exportPayload: PkuVaultExportPayload,
  exportPassword: string
): Promise<Uint8Array> {
  const salt = randomBytes(16);
  const kdf = { ...DEFAULT_KDF_PARAMS };
  const keyBytes = await deriveKeyArgon2id(exportPassword, salt, kdf);

  try {
    const encoder = new TextEncoder();
    const plaintext = encoder.encode(JSON.stringify(exportPayload));

    // Pre-generate nonce so it can be placed inside the AAD-authenticated header
    const nonce = randomBytes(12);
    // Wait: aesGcmEncrypt generates its own nonce; let's build header with exact nonce using WebCrypto directly or encrypt with explicit nonce
    // Let's encrypt via WebCrypto using the exact header as AAD!
    const header = new Uint8Array(HEADER_BYTE_LENGTH);
    const view = new DataView(header.buffer);

    // Magic: "PKUV"
    header.set(MAGIC_BYTES, 0);
    // Version (uint16)
    view.setUint16(4, FORMAT_VERSION, false);
    // Algorithm (uint8)
    view.setUint8(6, ALGORITHM_ID_ARGON2ID_AES256GCM);
    // Reserved (uint8)
    view.setUint8(7, 0);
    // KDF params
    view.setUint32(8, kdf.memoryCostKiB, false);
    view.setUint32(12, kdf.iterations, false);
    view.setUint32(16, kdf.parallelism, false);
    // Salt (16 bytes: offset 20..36)
    header.set(salt, 20);
    // Wait: 4 + 2 + 1 + 1 + 4 + 4 + 4 = 20. Salt = 16 -> 36. Nonce = 12 -> 48. Payload len = 4 -> 52!
    // Let's use 52-byte header cleanly!
    const fullHeader = new Uint8Array(52);
    const fView = new DataView(fullHeader.buffer);
    fullHeader.set(MAGIC_BYTES, 0);
    fView.setUint16(4, FORMAT_VERSION, false);
    fView.setUint8(6, ALGORITHM_ID_ARGON2ID_AES256GCM);
    fView.setUint8(7, 0);
    fView.setUint32(8, kdf.memoryCostKiB, false);
    fView.setUint32(12, kdf.iterations, false);
    fView.setUint32(16, kdf.parallelism, false);
    fullHeader.set(salt, 20); // 20..36
    fullHeader.set(nonce, 36); // 36..48
    // Ciphertext length will be plaintext.length + 16 (128-bit GCM tag)
    fView.setUint32(48, plaintext.length + 16, false);

    const keyCopy = new Uint8Array(keyBytes.byteLength);
    keyCopy.set(keyBytes);
    if (!globalThis.crypto?.subtle) {
      throw new Error('Web Crypto API (crypto.subtle) is unavailable. Open the app over HTTPS or http://localhost.');
    }
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      keyCopy.buffer,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt']
    );

    const ptCopy = new Uint8Array(plaintext.byteLength);
    ptCopy.set(plaintext);
    const nonceCopy = new Uint8Array(nonce.byteLength);
    nonceCopy.set(nonce);
    const aadCopy = new Uint8Array(fullHeader.byteLength);
    aadCopy.set(fullHeader);

    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: nonceCopy.buffer,
        tagLength: 128,
        additionalData: aadCopy.buffer,
      },
      cryptoKey,
      ptCopy.buffer
    );
    zeroizeBytes(plaintext);
    zeroizeBytes(ptCopy);

    const ciphertext = new Uint8Array(encrypted);
    const output = new Uint8Array(52 + ciphertext.length);
    output.set(fullHeader, 0);
    output.set(ciphertext, 52);
    return output;
  } finally {
    zeroizeBytes(keyBytes);
  }
}

export function inspectPkuVaultBytes(fileBytes: Uint8Array): InspectedPkuVaultHeader {
  if (fileBytes.byteLength > MAX_IMPORT_BYTES || fileBytes.byteLength < 52 + 16) {
    throw new Error('ERR_CORRUPTED_FILE');
  }

  for (let i = 0; i < MAGIC_BYTES.length; i++) {
    if (fileBytes[i] !== MAGIC_BYTES[i]) {
      throw new Error('ERR_CORRUPTED_FILE');
    }
  }

  const view = new DataView(fileBytes.buffer, fileBytes.byteOffset, 52);
  const formatVersion = view.getUint16(4, false);
  if (formatVersion !== FORMAT_VERSION) {
    throw new Error('ERR_UNSUPPORTED_VERSION');
  }

  const algo = view.getUint8(6);
  if (algo !== ALGORITHM_ID_ARGON2ID_AES256GCM) {
    throw new Error('ERR_UNSUPPORTED_VERSION');
  }

  const kdf: KdfParams = {
    algorithm: 'argon2id',
    memoryCostKiB: view.getUint32(8, false),
    iterations: view.getUint32(12, false),
    parallelism: view.getUint32(16, false),
    hashLength: 32,
  };

  if (!validateKdfParams(kdf)) {
    throw new Error('ERR_EXCESSIVE_KDF');
  }

  const salt = fileBytes.slice(20, 36);
  const nonce = fileBytes.slice(36, 48);
  const payloadLength = view.getUint32(48, false);
  const encryptedPayload = fileBytes.slice(52);

  if (encryptedPayload.length !== payloadLength) {
    throw new Error('ERR_CORRUPTED_FILE');
  }

  return {
    formatVersion,
    algorithmName: 'Argon2id + AES-256-GCM (128-bit AEAD)',
    kdf,
    payloadLength,
    headerBytes: fileBytes.slice(0, 52),
    salt,
    nonce,
    encryptedPayload,
  };
}

export async function decryptPkuVaultFile(
  inspected: InspectedPkuVaultHeader,
  exportPassword: string
): Promise<PkuVaultExportPayload> {
  const keyBytes = await deriveKeyArgon2id(exportPassword, inspected.salt, inspected.kdf);
  try {
    const plaintext = await aesGcmDecrypt(
      inspected.encryptedPayload,
      inspected.nonce,
      keyBytes,
      inspected.headerBytes
    );
    const decoder = new TextDecoder();
    const parsed = JSON.parse(decoder.decode(plaintext)) as PkuVaultExportPayload;
    zeroizeBytes(plaintext);

    if (parsed.format !== 'pkuvault' || !Array.isArray(parsed.credentials)) {
      throw new Error('ERR_CORRUPTED_FILE');
    }
    return parsed;
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('ERR_')) {
      throw err;
    }
    throw new Error('ERR_CORRUPTED_FILE');
  } finally {
    zeroizeBytes(keyBytes);
  }
}

export interface ImportConflict {
  imported: CredentialItem;
  existing: CredentialItem;
  reason: 'same_id' | 'same_account_different_password';
}

export type ConflictResolutionChoice = 'keep_existing' | 'overwrite' | 'keep_both';

export function analyzeImportConflicts(
  existingCredentials: CredentialItem[],
  importedCredentials: CredentialItem[]
): {
  newItems: CredentialItem[];
  identicalIds: string[];
  conflicts: ImportConflict[];
} {
  const byId = new Map(existingCredentials.map((c) => [c.id, c]));
  const newItems: CredentialItem[] = [];
  const identicalIds: string[] = [];
  const conflicts: ImportConflict[] = [];

  for (const imp of importedCredentials) {
    const sameId = byId.get(imp.id);
    if (sameId) {
      const sameContent =
        sameId.title === imp.title &&
        sameId.username === imp.username &&
        sameId.email === imp.email &&
        sameId.password === imp.password &&
        sameId.isFavorite === imp.isFavorite &&
        sameId.isPinned === imp.isPinned &&
        JSON.stringify(sameId.markIds) === JSON.stringify(imp.markIds);

      if (sameContent) {
        identicalIds.push(imp.id);
      } else {
        conflicts.push({
          imported: imp,
          existing: sameId,
          reason: 'same_id',
        });
      }
      continue;
    }

    // Check username/title match with different password
    const sameAccount = existingCredentials.find(
      (ex) =>
        !ex.deletedAt &&
        ex.title.toLowerCase() === imp.title.toLowerCase() &&
        (ex.username || ex.email) &&
        (ex.username === imp.username || ex.email === imp.email)
    );

    if (sameAccount && sameAccount.password !== imp.password) {
      conflicts.push({
        imported: imp,
        existing: sameAccount,
        reason: 'same_account_different_password',
      });
    } else if (sameAccount && sameAccount.password === imp.password) {
      identicalIds.push(imp.id);
    } else {
      newItems.push(imp);
    }
  }

  return { newItems, identicalIds, conflicts };
}

// Keep unused aesGcmEncrypt reference clean if needed
export { aesGcmEncrypt };
