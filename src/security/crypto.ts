import { argon2id } from 'hash-wasm';
import {
  EncryptedVaultRecord,
  KdfParams,
  VaultHeader,
  VaultPayload,
  WrappedKeyEnvelope,
} from '../types/vault';

export const DEFAULT_KDF_PARAMS: KdfParams = {
  algorithm: 'argon2id',
  memoryCostKiB: 65536, // 64 MiB (RFC 9106)
  iterations: 3,
  parallelism: 4,
  hashLength: 32, // 256-bit
};

export const KDF_LIMITS = {
  minMemoryKiB: 8192,
  maxMemoryKiB: 131072, // 128 MiB browser safety cap
  minIterations: 1,
  maxIterations: 10,
  minParallelism: 1,
  maxParallelism: 16,
};

export function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

export function generateUuid(): string {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = randomBytes(16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function zeroizeBytes(buf: Uint8Array | null | undefined): void {
  if (!buf) return;
  try {
    buf.fill(0);
  } catch {
    // Best-effort zeroization
  }
}

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function validateKdfParams(kdf: KdfParams): boolean {
  return (
    kdf.algorithm === 'argon2id' &&
    kdf.memoryCostKiB >= KDF_LIMITS.minMemoryKiB &&
    kdf.memoryCostKiB <= KDF_LIMITS.maxMemoryKiB &&
    kdf.iterations >= KDF_LIMITS.minIterations &&
    kdf.iterations <= KDF_LIMITS.maxIterations &&
    kdf.parallelism >= KDF_LIMITS.minParallelism &&
    kdf.parallelism <= KDF_LIMITS.maxParallelism &&
    kdf.hashLength === 32
  );
}

export async function deriveKeyArgon2id(
  password: string,
  salt: Uint8Array,
  params: KdfParams = DEFAULT_KDF_PARAMS
): Promise<Uint8Array> {
  if (!validateKdfParams(params)) {
    throw new Error('ERR_EXCESSIVE_KDF');
  }
  const derived = await argon2id({
    password,
    salt,
    parallelism: params.parallelism,
    iterations: params.iterations,
    memorySize: params.memoryCostKiB,
    hashLength: params.hashLength,
    outputType: 'binary',
  });
  return new Uint8Array(derived);
}

async function importAesGcmKey(keyBytes: Uint8Array, usages: KeyUsage[]): Promise<CryptoKey> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto API (crypto.subtle) is unavailable. Open the app over HTTPS or http://localhost.');
  }
  return crypto.subtle.importKey(
    'raw',
    toArrayBuffer(keyBytes),
    { name: 'AES-GCM', length: 256 },
    false,
    usages
  );
}

export async function aesGcmEncrypt(
  plaintext: Uint8Array,
  keyBytes: Uint8Array,
  aad?: Uint8Array
): Promise<{ nonce: Uint8Array; ciphertext: Uint8Array }> {
  const nonce = randomBytes(12); // 96-bit unique nonce
  const key = await importAesGcmKey(keyBytes, ['encrypt']);
  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(nonce),
      tagLength: 128,
      ...(aad ? { additionalData: toArrayBuffer(aad) } : {}),
    },
    key,
    toArrayBuffer(plaintext)
  );
  return {
    nonce,
    ciphertext: new Uint8Array(encrypted),
  };
}

export async function aesGcmDecrypt(
  ciphertext: Uint8Array,
  nonce: Uint8Array,
  keyBytes: Uint8Array,
  aad?: Uint8Array
): Promise<Uint8Array> {
  const key = await importAesGcmKey(keyBytes, ['decrypt']);
  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(nonce),
      tagLength: 128,
      ...(aad ? { additionalData: toArrayBuffer(aad) } : {}),
    },
    key,
    toArrayBuffer(ciphertext)
  );
  return new Uint8Array(decrypted);
}

function buildHeaderAad(vaultId: string, schemaVersion: number, kdf: KdfParams): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(
    `PKU_VAULT_V1|${vaultId}|${schemaVersion}|${kdf.algorithm}|${kdf.memoryCostKiB}|${kdf.iterations}|${kdf.parallelism}`
  );
}

export async function wrapDek(
  dekBytes: Uint8Array,
  kekBytes: Uint8Array,
  saltBytes: Uint8Array,
  aad: Uint8Array
): Promise<WrappedKeyEnvelope> {
  const { nonce, ciphertext } = await aesGcmEncrypt(dekBytes, kekBytes, aad);
  return {
    saltBase64: toBase64(saltBytes),
    nonceBase64: toBase64(nonce),
    wrappedDekBase64: toBase64(ciphertext),
  };
}

export async function unwrapDek(
  envelope: WrappedKeyEnvelope,
  kekBytes: Uint8Array,
  aad: Uint8Array
): Promise<Uint8Array> {
  const nonce = fromBase64(envelope.nonceBase64);
  const ciphertext = fromBase64(envelope.wrappedDekBase64);
  return aesGcmDecrypt(ciphertext, nonce, kekBytes, aad);
}

export function generateRecoveryKeyString(): string {
  const bytes = randomBytes(32); // 256-bit
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join('');
  zeroizeBytes(bytes);
  // Group in 4-character blocks for human readability: XXXX-XXXX-... (16 groups = 64 hex chars)
  return hex.match(/.{1,4}/g)?.join('-') ?? hex;
}

export function normalizeRecoveryKeyString(input: string): string | null {
  const cleaned = input.replace(/[^a-fA-F0-9]/g, '').toUpperCase();
  if (cleaned.length !== 64) return null;
  return cleaned;
}

export async function createEncryptedVault(
  masterPassword: string,
  payload: VaultPayload
): Promise<{
  record: EncryptedVaultRecord;
  dekBytes: Uint8Array;
  recoveryKey: string;
}> {
  const dekBytes = randomBytes(32); // 256-bit DEK
  const masterSalt = randomBytes(16); // 128-bit salt
  const recoverySalt = randomBytes(16);
  const recoveryKey = generateRecoveryKeyString();
  const normalizedRecovery = normalizeRecoveryKeyString(recoveryKey)!;

  const kdf = { ...DEFAULT_KDF_PARAMS };
  const aad = buildHeaderAad(payload.vaultId, payload.schemaVersion, kdf);

  const masterKek = await deriveKeyArgon2id(masterPassword, masterSalt, kdf);
  const recoveryKek = await deriveKeyArgon2id(normalizedRecovery, recoverySalt, kdf);

  try {
    const masterEnvelope = await wrapDek(dekBytes, masterKek, masterSalt, aad);
    const recoveryEnvelope = await wrapDek(dekBytes, recoveryKek, recoverySalt, aad);

    const now = new Date().toISOString();
    const header: VaultHeader = {
      vaultId: payload.vaultId,
      schemaVersion: payload.schemaVersion,
      kdf,
      masterEnvelope,
      recoveryEnvelope,
      failedAttempts: 0,
      lockoutUntil: null,
      createdAt: now,
      updatedAt: now,
    };

    const record = await sealVaultPayload(header, payload, dekBytes);
    return { record, dekBytes, recoveryKey };
  } finally {
    zeroizeBytes(masterKek);
    zeroizeBytes(recoveryKek);
  }
}

export async function sealVaultPayload(
  header: VaultHeader,
  payload: VaultPayload,
  dekBytes: Uint8Array
): Promise<EncryptedVaultRecord> {
  const encoder = new TextEncoder();
  const jsonBytes = encoder.encode(JSON.stringify(payload));
  const aad = buildHeaderAad(header.vaultId, header.schemaVersion, header.kdf);
  const { nonce, ciphertext } = await aesGcmEncrypt(jsonBytes, dekBytes, aad);
  zeroizeBytes(jsonBytes);

  return {
    header: {
      ...header,
      updatedAt: new Date().toISOString(),
    },
    payloadNonceBase64: toBase64(nonce),
    encryptedPayloadBase64: toBase64(ciphertext),
  };
}

export async function unlockVaultWithMasterPassword(
  record: EncryptedVaultRecord,
  masterPassword: string
): Promise<{ payload: VaultPayload; dekBytes: Uint8Array }> {
  const { header } = record;
  const salt = fromBase64(header.masterEnvelope.saltBase64);
  const aad = buildHeaderAad(header.vaultId, header.schemaVersion, header.kdf);
  const kek = await deriveKeyArgon2id(masterPassword, salt, header.kdf);

  try {
    let dekBytes: Uint8Array;
    try {
      dekBytes = await unwrapDek(header.masterEnvelope, kek, aad);
    } catch {
      throw new Error('ERR_INVALID_PASSWORD');
    }

    try {
      const ciphertext = fromBase64(record.encryptedPayloadBase64);
      const nonce = fromBase64(record.payloadNonceBase64);
      const plaintext = await aesGcmDecrypt(ciphertext, nonce, dekBytes, aad);
      const decoder = new TextDecoder();
      const payload = JSON.parse(decoder.decode(plaintext)) as VaultPayload;
      zeroizeBytes(plaintext);
      return { payload, dekBytes };
    } catch {
      zeroizeBytes(dekBytes);
      throw new Error('ERR_CORRUPTED_FILE');
    }
  } finally {
    zeroizeBytes(kek);
  }
}

export async function unlockVaultWithRecoveryKey(
  record: EncryptedVaultRecord,
  recoveryKeyInput: string
): Promise<{ payload: VaultPayload; dekBytes: Uint8Array }> {
  const normalized = normalizeRecoveryKeyString(recoveryKeyInput);
  if (!normalized || !record.header.recoveryEnvelope) {
    throw new Error('ERR_INVALID_RECOVERY');
  }
  const { header } = record;
  const salt = fromBase64(header.recoveryEnvelope!.saltBase64);
  const aad = buildHeaderAad(header.vaultId, header.schemaVersion, header.kdf);
  const kek = await deriveKeyArgon2id(normalized, salt, header.kdf);

  try {
    let dekBytes: Uint8Array;
    try {
      dekBytes = await unwrapDek(header.recoveryEnvelope!, kek, aad);
    } catch {
      throw new Error('ERR_INVALID_RECOVERY');
    }

    try {
      const ciphertext = fromBase64(record.encryptedPayloadBase64);
      const nonce = fromBase64(record.payloadNonceBase64);
      const plaintext = await aesGcmDecrypt(ciphertext, nonce, dekBytes, aad);
      const decoder = new TextDecoder();
      const payload = JSON.parse(decoder.decode(plaintext)) as VaultPayload;
      zeroizeBytes(plaintext);
      return { payload, dekBytes };
    } catch {
      zeroizeBytes(dekBytes);
      throw new Error('ERR_CORRUPTED_FILE');
    }
  } finally {
    zeroizeBytes(kek);
  }
}

export async function rewrapMasterKey(
  header: VaultHeader,
  dekBytes: Uint8Array,
  newMasterPassword: string
): Promise<VaultHeader> {
  const newSalt = randomBytes(16);
  const aad = buildHeaderAad(header.vaultId, header.schemaVersion, header.kdf);
  const newKek = await deriveKeyArgon2id(newMasterPassword, newSalt, header.kdf);
  try {
    const newMasterEnvelope = await wrapDek(dekBytes, newKek, newSalt, aad);
    return {
      ...header,
      masterEnvelope: newMasterEnvelope,
      failedAttempts: 0,
      lockoutUntil: null,
      updatedAt: new Date().toISOString(),
    };
  } finally {
    zeroizeBytes(newKek);
  }
}

export async function regenerateRecoveryEnvelope(
  header: VaultHeader,
  dekBytes: Uint8Array
): Promise<{ updatedHeader: VaultHeader; recoveryKey: string }> {
  const recoveryKey = generateRecoveryKeyString();
  const normalized = normalizeRecoveryKeyString(recoveryKey)!;
  const newSalt = randomBytes(16);
  const aad = buildHeaderAad(header.vaultId, header.schemaVersion, header.kdf);
  const recoveryKek = await deriveKeyArgon2id(normalized, newSalt, header.kdf);
  try {
    const recoveryEnvelope = await wrapDek(dekBytes, recoveryKek, newSalt, aad);
    return {
      updatedHeader: {
        ...header,
        recoveryEnvelope,
        updatedAt: new Date().toISOString(),
      },
      recoveryKey,
    };
  } finally {
    zeroizeBytes(recoveryKek);
  }
}

export async function rotateVaultDek(
  record: EncryptedVaultRecord,
  payload: VaultPayload,
  masterPassword: string
): Promise<{ newRecord: EncryptedVaultRecord; newDekBytes: Uint8Array; recoveryKey: string }> {
  // Verify current master password first
  await unlockVaultWithMasterPassword(record, masterPassword);
  const newDekBytes = randomBytes(32);
  const masterSalt = randomBytes(16);
  const recoverySalt = randomBytes(16);
  const recoveryKey = generateRecoveryKeyString();
  const normalizedRecovery = normalizeRecoveryKeyString(recoveryKey)!;
  const { header } = record;
  const aad = buildHeaderAad(header.vaultId, header.schemaVersion, header.kdf);

  const masterKek = await deriveKeyArgon2id(masterPassword, masterSalt, header.kdf);
  const recoveryKek = await deriveKeyArgon2id(normalizedRecovery, recoverySalt, header.kdf);

  try {
    const masterEnvelope = await wrapDek(newDekBytes, masterKek, masterSalt, aad);
    const recoveryEnvelope = await wrapDek(newDekBytes, recoveryKek, recoverySalt, aad);
    const updatedHeader: VaultHeader = {
      ...header,
      masterEnvelope,
      recoveryEnvelope,
      updatedAt: new Date().toISOString(),
    };
    const newRecord = await sealVaultPayload(updatedHeader, payload, newDekBytes);
    return { newRecord, newDekBytes, recoveryKey };
  } finally {
    zeroizeBytes(masterKek);
    zeroizeBytes(recoveryKek);
  }
}

// ==========================================
// CSPRNG Password Generator & Strength Engine
// ==========================================

export interface GeneratorOptions {
  mode: 'password' | 'passphrase';
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
  wordCount: number;
  separator: string;
  capitalize: boolean;
}

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const NUMBERS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?/';
const AMBIGUOUS_RE = /[0OIl1]/g;

const WORDLIST = [
  'amber', 'anchor', 'apricot', 'atlas', 'aurora', 'bamboo', 'beacon', 'blossom',
  'breeze', 'bridge', 'canyon', 'cascade', 'cedar', 'citadel', 'clover', 'cobalt',
  'comet', 'compass', 'coral', 'cosmos', 'crimson', 'crystal', 'cypress', 'daisy',
  'dawn', 'delta', 'diamond', 'dolphin', 'dune', 'echo', 'eclipse', 'emerald',
  'ember', 'falcon', 'fern', 'flint', 'flora', 'forest', 'fortress', 'garden',
  'garnet', 'glacier', 'granite', 'harbor', 'harmony', 'hazel', 'horizon', 'indigo',
  'iris', 'island', 'ivory', 'jade', 'jasmine', 'jasper', 'juniper', 'kestrel',
  'lagoon', 'lantern', 'lapis', 'laurel', 'lavender', 'lily', 'linden', 'lotus',
  'lunar', 'magnolia', 'maple', 'marble', 'meadow', 'melody', 'mercury', 'mist',
  'monarch', 'nectar', 'nebula', 'north', 'oak', 'oasis', 'obsidian', 'ocean',
  'olive', 'onyx', 'opal', 'orchid', 'orion', 'otter', 'palm', 'panther',
  'pebble', 'peony', 'petal', 'phoenix', 'pine', 'planet', 'plaza', 'plum',
  'polar', 'prism', 'quartz', 'quiet', 'radish', 'raven', 'redwood', 'reef',
  'ridge', 'river', 'robin', 'rose', 'ruby', 'saffron', 'sage', 'sapphire',
  'scarlet', 'sequoia', 'shadow', 'shield', 'silver', 'skyline', 'slate', 'solstice',
  'sparrow', 'spruce', 'starlight', 'summit', 'sunbeam', 'temple', 'thistle', 'thunder',
  'timber', 'topaz', 'tulip', 'umbra', 'valley', 'velvet', 'verbena', 'violet',
  'voyage', 'walnut', 'whisper', 'willow', 'winter', 'wisteria', 'zenith', 'zephyr',
];

function randomIntUnbiased(maxExclusive: number): number {
  if (maxExclusive <= 0) return 0;
  const maxValid = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const arr = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(arr);
    if (arr[0] < maxValid) {
      return arr[0] % maxExclusive;
    }
  }
}

export function generateSecret(options: GeneratorOptions): {
  value: string;
  entropyBits: number;
} {
  if (options.mode === 'passphrase') {
    const words: string[] = [];
    const count = Math.max(3, Math.min(12, options.wordCount));
    for (let i = 0; i < count; i++) {
      let word = WORDLIST[randomIntUnbiased(WORDLIST.length)];
      if (options.capitalize) {
        word = word.charAt(0).toUpperCase() + word.slice(1);
      }
      words.push(word);
    }
    const entropyBits = Math.round(count * Math.log2(WORDLIST.length));
    return { value: words.join(options.separator), entropyBits };
  }

  let pool = '';
  const pools: string[] = [];
  const addPool = (chars: string) => {
    const filtered = options.excludeAmbiguous ? chars.replace(AMBIGUOUS_RE, '') : chars;
    if (filtered.length > 0) {
      pool += filtered;
      pools.push(filtered);
    }
  };

  if (options.uppercase) addPool(UPPER);
  if (options.lowercase) addPool(LOWER);
  if (options.numbers) addPool(NUMBERS);
  if (options.symbols) addPool(SYMBOLS);

  if (pool.length === 0) {
    addPool(LOWER);
  }

  const length = Math.max(8, Math.min(128, options.length));
  const chars: string[] = [];

  // Guarantee at least one char from each selected pool
  for (const p of pools) {
    if (chars.length < length) {
      chars.push(p[randomIntUnbiased(p.length)]);
    }
  }
  while (chars.length < length) {
    chars.push(pool[randomIntUnbiased(pool.length)]);
  }

  // Fisher-Yates shuffle with CSPRNG
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIntUnbiased(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  const entropyBits = Math.round(length * Math.log2(pool.length));
  return { value: chars.join(''), entropyBits };
}

export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4; // 0-1 weak, 2 fair, 3 strong, 4 very strong
  entropyBits: number;
  isWeak: boolean;
}

const COMMON_WEAK_PATTERNS = new Set([
  'password',
  '123456',
  '12345678',
  'qwerty',
  'admin123',
  'letmein',
  'welcome',
  'password123',
  'abc12345',
  '11111111',
]);

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return { score: 0, entropyBits: 0, isWeak: true };
  }
  const lower = password.toLowerCase();
  if (COMMON_WEAK_PATTERNS.has(lower)) {
    return { score: 0, entropyBits: 12, isWeak: true };
  }

  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^a-zA-Z0-9]/.test(password)) poolSize += 32;

  const uniqueChars = new Set(password).size;
  const effectiveLength = Math.min(password.length, uniqueChars * 1.4 + 2);
  const entropyBits = poolSize > 0 ? Math.round(effectiveLength * Math.log2(poolSize)) : 0;

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (password.length < 8 || entropyBits < 36) score = 1;
  else if (password.length < 12 || entropyBits < 56) score = 2;
  else if (password.length < 15 || entropyBits < 78) score = 3;
  else score = 4;

  return {
    score,
    entropyBits,
    isWeak: score <= 1,
  };
}
