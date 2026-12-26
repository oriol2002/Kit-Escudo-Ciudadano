import {
  decryptText,
  encryptText,
  isValidEncryptedPayload,
  PBKDF2_ITERATIONS,
  VaultError,
  type EncryptedPayload,
} from './crypto.ts';

export type TramiteDni = 'Hotel' | 'Alquiler' | 'Paqueteria' | 'Personalizado';

export interface DniDeliveryRecordInput {
  destinatario: string;
  tramite: TramiteDni;
  camposCensurados: string[];
  fecha: string;
}

export interface DniDeliveryRecord extends DniDeliveryRecordInput {
  id: string;
  creadoEn: string;
}

export interface StoredEncryptedEntry {
  id: string;
  creadoEn: string;
  payload: EncryptedPayload;
}

export interface VaultBackend {
  getAll(): Promise<StoredEncryptedEntry[]>;
  put(entry: StoredEncryptedEntry): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

const DB_NAME = 'kit-escudo-dni-vault';
const DB_VERSION = 1;
const STORE_NAME = 'records';

export function createMemoryVaultBackend(): VaultBackend {
  const map = new Map<string, StoredEncryptedEntry>();
  return {
    async getAll(): Promise<StoredEncryptedEntry[]> {
      return Array.from(map.values());
    },
    async put(entry: StoredEncryptedEntry): Promise<void> {
      map.set(entry.id, structuredClone(entry));
    },
    async delete(id: string): Promise<void> {
      map.delete(id);
    },
    async clear(): Promise<void> {
      map.clear();
    },
  };
}

function openIndexedDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(
      new VaultError(
        'CRYPTO_UNAVAILABLE',
        'IndexedDB no está disponible en este navegador o contexto.'
      )
    );
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new VaultError('CRYPTO_UNAVAILABLE', 'No se pudo abrir la bóveda local IndexedDB.'));
  });
}

export function createIndexedDbBackend(): VaultBackend {
  return {
    async getAll(): Promise<StoredEncryptedEntry[]> {
      const db = await openIndexedDb();
      try {
        return await new Promise<StoredEncryptedEntry[]>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.getAll();
          req.onsuccess = () => resolve((req.result as StoredEncryptedEntry[]) ?? []);
          req.onerror = () =>
            reject(new VaultError('CORRUPTED_BACKUP', 'No se pudieron leer los registros locales.'));
        });
      } finally {
        db.close();
      }
    },
    async put(entry: StoredEncryptedEntry): Promise<void> {
      const db = await openIndexedDb();
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(entry);
          tx.oncomplete = () => resolve();
          tx.onerror = () =>
            reject(new VaultError('CRYPTO_UNAVAILABLE', 'No se pudo guardar el registro cifrado.'));
        });
      } finally {
        db.close();
      }
    },
    async delete(id: string): Promise<void> {
      const db = await openIndexedDb();
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(id);
          tx.oncomplete = () => resolve();
          tx.onerror = () =>
            reject(new VaultError('CRYPTO_UNAVAILABLE', 'No se pudo borrar el registro.'));
        });
      } finally {
        db.close();
      }
    },
    async clear(): Promise<void> {
      const db = await openIndexedDb();
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () =>
            reject(new VaultError('CRYPTO_UNAVAILABLE', 'No se pudo vaciar la bóveda local.'));
        });
      } finally {
        db.close();
      }
    },
  };
}

const defaultBackend = createIndexedDbBackend();

function generateRecordId(): string {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `dni-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function isValidTramite(value: unknown): value is TramiteDni {
  return (
    value === 'Hotel' ||
    value === 'Alquiler' ||
    value === 'Paqueteria' ||
    value === 'Personalizado'
  );
}

function normalizeRecord(raw: unknown): DniDeliveryRecord {
  if (typeof raw !== 'object' || raw === null) {
    throw new VaultError('CORRUPTED_BACKUP', 'Registro descifrado con formato inválido.');
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.id !== 'string' ||
    typeof obj.destinatario !== 'string' ||
    !isValidTramite(obj.tramite) ||
    !Array.isArray(obj.camposCensurados) ||
    !obj.camposCensurados.every((c) => typeof c === 'string') ||
    typeof obj.fecha !== 'string' ||
    typeof obj.creadoEn !== 'string'
  ) {
    throw new VaultError('CORRUPTED_BACKUP', 'Uno o más campos del registro están dañados.');
  }

  return {
    id: obj.id,
    destinatario: obj.destinatario,
    tramite: obj.tramite,
    camposCensurados: [...obj.camposCensurados],
    fecha: obj.fecha,
    creadoEn: obj.creadoEn,
  };
}

export async function saveRecord(
  input: DniDeliveryRecordInput,
  password: string,
  backend: VaultBackend = defaultBackend,
  iterations: number = PBKDF2_ITERATIONS
): Promise<DniDeliveryRecord> {
  const cleanDestinatario = input.destinatario.trim();
  if (!cleanDestinatario) {
    throw new VaultError('CORRUPTED_BACKUP', 'El destinatario no puede estar vacío.');
  }

  const record: DniDeliveryRecord = {
    id: generateRecordId(),
    destinatario: cleanDestinatario,
    tramite: input.tramite,
    camposCensurados: input.camposCensurados.map((c) => c.trim()).filter(Boolean),
    fecha: input.fecha.trim() || new Date().toISOString().slice(0, 10),
    creadoEn: new Date().toISOString(),
  };

  const payload = await encryptText(JSON.stringify(record), password, iterations);
  await backend.put({ id: record.id, creadoEn: record.creadoEn, payload });
  return record;
}

export async function listRecords(
  password: string,
  backend: VaultBackend = defaultBackend
): Promise<DniDeliveryRecord[]> {
  const entries = await backend.getAll();
  const decoded: DniDeliveryRecord[] = [];

  for (const entry of entries) {
    const jsonText = await decryptText(entry.payload, password);
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new VaultError('CORRUPTED_BACKUP', 'Registro local corrupto tras descifrar.');
    }
    decoded.push(normalizeRecord(parsed));
  }

  decoded.sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
  return decoded;
}

export async function deleteRecord(
  id: string,
  backend: VaultBackend = defaultBackend
): Promise<void> {
  await backend.delete(id);
}

export async function clearAllRecords(
  backend: VaultBackend = defaultBackend
): Promise<void> {
  await backend.clear();
}

export interface VaultBackupEnvelope {
  schema: 'kit-escudo-dni-vault-backup';
  version: 1;
  exportedAt: string;
  count: number;
  payload: EncryptedPayload;
}

export async function exportEncryptedBackup(
  password: string,
  backend: VaultBackend = defaultBackend,
  iterations: number = PBKDF2_ITERATIONS
): Promise<string> {
  const records = await listRecords(password, backend);
  const payload = await encryptText(JSON.stringify(records), password, iterations);

  const envelope: VaultBackupEnvelope = {
    schema: 'kit-escudo-dni-vault-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    count: records.length,
    payload,
  };

  return JSON.stringify(envelope, null, 2);
}

export async function importEncryptedBackup(
  backupJson: string,
  password: string,
  backend: VaultBackend = defaultBackend,
  iterations: number = PBKDF2_ITERATIONS
): Promise<DniDeliveryRecord[]> {
  let parsedEnvelope: unknown;
  try {
    parsedEnvelope = JSON.parse(backupJson);
  } catch {
    throw new VaultError('CORRUPTED_BACKUP', 'El archivo de copia no contiene JSON válido.');
  }

  if (typeof parsedEnvelope !== 'object' || parsedEnvelope === null) {
    throw new VaultError('CORRUPTED_BACKUP', 'Formato de copia cifrada no reconocido.');
  }

  const envelope = parsedEnvelope as Record<string, unknown>;
  if (
    envelope.schema !== 'kit-escudo-dni-vault-backup' ||
    envelope.version !== 1 ||
    !isValidEncryptedPayload(envelope.payload)
  ) {
    throw new VaultError('CORRUPTED_BACKUP', 'La cabecera de la copia cifrada es inválida.');
  }

  const plaintext = await decryptText(envelope.payload, password);
  let rawRecords: unknown;
  try {
    rawRecords = JSON.parse(plaintext);
  } catch {
    throw new VaultError('CORRUPTED_BACKUP', 'Los datos internos de la copia están corruptos.');
  }

  if (!Array.isArray(rawRecords)) {
    throw new VaultError('CORRUPTED_BACKUP', 'Se esperaba una lista de entregas en la copia.');
  }

  const validated = rawRecords.map(normalizeRecord);
  for (const record of validated) {
    const entryPayload = await encryptText(JSON.stringify(record), password, iterations);
    await backend.put({ id: record.id, creadoEn: record.creadoEn, payload: entryPayload });
  }

  return listRecords(password, backend);
}
