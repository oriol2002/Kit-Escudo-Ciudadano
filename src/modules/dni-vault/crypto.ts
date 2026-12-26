export type VaultErrorCode =
  | 'INVALID_PASSWORD'
  | 'CORRUPTED_BACKUP'
  | 'CRYPTO_UNAVAILABLE';

export class VaultError extends Error {
  public readonly code: VaultErrorCode;

  constructor(code: VaultErrorCode, message: string) {
    super(message);
    this.name = 'VaultError';
    this.code = code;
  }
}

export interface EncryptedPayload {
  version: 1;
  alg: 'AES-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

export const PBKDF2_ITERATIONS = 310_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

function getWebCrypto(): Crypto {
  const webCrypto = globalThis.crypto;
  if (!webCrypto || !webCrypto.subtle || !webCrypto.getRandomValues) {
    throw new VaultError(
      'CRYPTO_UNAVAILABLE',
      'Web Crypto API no está disponible en este entorno (requiere HTTPS o localhost).'
    );
  }
  return webCrypto;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(encoded: string): Uint8Array {
  if (typeof encoded !== 'string' || encoded.trim().length === 0) {
    throw new VaultError('CORRUPTED_BACKUP', 'Cadena cifrada vacía o inválida.');
  }
  const normalized = encoded.trim();
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(normalized) || normalized.length % 4 !== 0) {
    throw new VaultError('CORRUPTED_BACKUP', 'El formato Base64 del paquete cifrado no es válido.');
  }
  try {
    const binary = atob(normalized);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    throw new VaultError('CORRUPTED_BACKUP', 'El formato Base64 del paquete cifrado no es válido.');
  }
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function deriveAesKey(
  password: string,
  salt: Uint8Array,
  iterations: number,
  usage: KeyUsage[]
): Promise<CryptoKey> {
  if (!password || password.length === 0) {
    throw new VaultError('INVALID_PASSWORD', 'Debes introducir una contraseña no vacía.');
  }

  const webCrypto = getWebCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await webCrypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return webCrypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    usage
  );
}

export async function encryptText(
  plaintext: string,
  password: string,
  iterations: number = PBKDF2_ITERATIONS
): Promise<EncryptedPayload> {
  const webCrypto = getWebCrypto();
  const salt = new Uint8Array(SALT_BYTES);
  const iv = new Uint8Array(IV_BYTES);
  webCrypto.getRandomValues(salt);
  webCrypto.getRandomValues(iv);

  const key = await deriveAesKey(password, salt, iterations, ['encrypt']);
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuffer = await webCrypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    encoded
  );

  return {
    version: 1,
    alg: 'AES-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

export function isValidEncryptedPayload(value: unknown): value is EncryptedPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === 1 &&
    candidate.alg === 'AES-GCM' &&
    candidate.kdf === 'PBKDF2-SHA256' &&
    typeof candidate.iterations === 'number' &&
    Number.isInteger(candidate.iterations) &&
    candidate.iterations >= 100_000 &&
    typeof candidate.salt === 'string' &&
    typeof candidate.iv === 'string' &&
    typeof candidate.ciphertext === 'string'
  );
}

export async function decryptText(
  payload: EncryptedPayload,
  password: string
): Promise<string> {
  if (!isValidEncryptedPayload(payload)) {
    throw new VaultError(
      'CORRUPTED_BACKUP',
      'La estructura del paquete cifrado no es válida o está dañada.'
    );
  }

  const salt = base64ToBytes(payload.salt);
  const iv = base64ToBytes(payload.iv);
  const ciphertext = base64ToBytes(payload.ciphertext);

  if (salt.length < 8 || iv.length !== IV_BYTES || ciphertext.length < 16) {
    throw new VaultError(
      'CORRUPTED_BACKUP',
      'Los parámetros criptográficos del archivo están dañados.'
    );
  }

  const key = await deriveAesKey(password, salt, payload.iterations, ['decrypt']);
  const webCrypto = getWebCrypto();

  try {
    const plainBuffer = await webCrypto.subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(ciphertext)
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    throw new VaultError(
      'INVALID_PASSWORD',
      'Contraseña incorrecta o archivo cifrado alterado.'
    );
  }
}
