import test from 'node:test';
import assert from 'node:assert/strict';

import { decryptText, encryptText, VaultError } from './crypto.ts';
import {
  clearAllRecords,
  createMemoryVaultBackend,
  deleteRecord,
  exportEncryptedBackup,
  importEncryptedBackup,
  listRecords,
  saveRecord,
} from './storage.ts';

const TEST_ITERATIONS = 100_000;

test('encryptText y decryptText cifran y descifran correctamente con AES-GCM + PBKDF2', async () => {
  const payload = await encryptText('Entrega de prueba', 'clave-segura-2026', TEST_ITERATIONS);
  assert.equal(payload.version, 1);
  assert.equal(payload.alg, 'AES-GCM');
  assert.equal(payload.kdf, 'PBKDF2-SHA256');
  assert.notEqual(payload.ciphertext, 'Entrega de prueba');

  const decoded = await decryptText(payload, 'clave-segura-2026');
  assert.equal(decoded, 'Entrega de prueba');
});

test('decryptText rechaza contraseña incorrecta sin filtrar datos', async () => {
  const payload = await encryptText('secreto', 'clave-buena', TEST_ITERATIONS);
  await assert.rejects(
    () => decryptText(payload, 'clave-erronea'),
    (err: unknown) => err instanceof VaultError && err.code === 'INVALID_PASSWORD'
  );
});

test('decryptText detecta ciphertext manipulado o paquete corrupto', async () => {
  const payload = await encryptText('secreto', 'clave-buena', TEST_ITERATIONS);
  const tampered = {
    ...payload,
    ciphertext: 'AAAA' + payload.ciphertext.slice(4),
  };

  await assert.rejects(
    () => decryptText(tampered, 'clave-buena'),
    (err: unknown) => err instanceof VaultError && err.code === 'INVALID_PASSWORD'
  );

  await assert.rejects(
    () => decryptText({ ...payload, iv: 'corto' }, 'clave-buena'),
    (err: unknown) => err instanceof VaultError && err.code === 'CORRUPTED_BACKUP'
  );
});

test('ciclo completo de crear, listar, borrar, exportar e importar copia cifrada', async () => {
  const backendA = createMemoryVaultBackend();
  const password = 'MiPasswordFuerte!2026';

  const saved = await saveRecord(
    {
      destinatario: 'Hotel Sol Poniente',
      tramite: 'Hotel',
      camposCensurados: ['Número de soporte', 'Foto', 'Firma'],
      fecha: '2026-12-26',
    },
    password,
    backendA,
    TEST_ITERATIONS
  );

  const listA = await listRecords(password, backendA);
  assert.equal(listA.length, 1);
  assert.equal(listA[0].destinatario, 'Hotel Sol Poniente');
  assert.deepEqual(listA[0].camposCensurados, ['Número de soporte', 'Foto', 'Firma']);

  const backupJson = await exportEncryptedBackup(password, backendA, TEST_ITERATIONS);
  assert.ok(!backupJson.includes('Hotel Sol Poniente'));

  const backendB = createMemoryVaultBackend();
  const imported = await importEncryptedBackup(backupJson, password, backendB, TEST_ITERATIONS);
  assert.equal(imported.length, 1);
  assert.equal(imported[0].id, saved.id);

  await deleteRecord(saved.id, backendB);
  assert.equal((await listRecords(password, backendB)).length, 0);

  await clearAllRecords(backendA);
  assert.equal((await listRecords(password, backendA)).length, 0);
});

test('importEncryptedBackup rechaza JSON corrupto o contraseña errónea', async () => {
  const backend = createMemoryVaultBackend();
  await assert.rejects(
    () => importEncryptedBackup('{no-es-json', 'clave', backend, TEST_ITERATIONS),
    (err: unknown) => err instanceof VaultError && err.code === 'CORRUPTED_BACKUP'
  );

  await saveRecord(
    {
      destinatario: 'Inmobiliaria Norte',
      tramite: 'Alquiler',
      camposCensurados: ['Foto'],
      fecha: '2026-12-26',
    },
    'clave-1',
    backend,
    TEST_ITERATIONS
  );

  const backup = await exportEncryptedBackup('clave-1', backend, TEST_ITERATIONS);
  const targetBackend = createMemoryVaultBackend();

  await assert.rejects(
    () => importEncryptedBackup(backup, 'clave-2', targetBackend, TEST_ITERATIONS),
    (err: unknown) => err instanceof VaultError && err.code === 'INVALID_PASSWORD'
  );
});
