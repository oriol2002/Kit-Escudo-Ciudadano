import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  analyzeUrlLocally,
  type LinkPatternsData,
  type OfficialDomainEntry,
} from './analyzer.ts';

const dominiosJson = JSON.parse(
  fs.readFileSync(path.resolve('public/data/es/dominios.json'), 'utf8')
) as { domains: OfficialDomainEntry[] };

const patronesJson = JSON.parse(
  fs.readFileSync(path.resolve('public/data/es/patrones.json'), 'utf8')
) as LinkPatternsData;

test('catálogo public/data/es/dominios.json contiene entre 50 y 80 dominios oficiales', () => {
  assert.ok(dominiosJson.domains.length >= 50 && dominiosJson.domains.length <= 80);
});

test('dominio oficial verificado con HTTPS devuelve Verde (Sin señales conocidas de peligro)', () => {
  const result = analyzeUrlLocally(
    'https://sede.agenciatributaria.gob.es/Sede/procedimientos.html',
    dominiosJson.domains,
    patronesJson
  );
  assert.equal(result.level, 'verde');
  assert.equal(result.headline, 'Sin señales conocidas de peligro.');
});

test('dominio pendiente_de_verificar devuelve Amarillo', () => {
  const sampleDomains: OfficialDomainEntry[] = [
    ...dominiosJson.domains,
    {
      domain: 'portal-en-revision.gob.es',
      name: 'Portal en revisión',
      category: 'Administración',
      status: 'pendiente_de_verificar',
    },
  ];
  const result = analyzeUrlLocally(
    'https://www.portal-en-revision.gob.es/tramite',
    sampleDomains,
    patronesJson
  );
  assert.equal(result.level, 'amarillo');
  assert.ok(result.findings.some((f) => f.code === 'PENDING_VERIFICATION'));
});

test('acortador de enlaces y dominio desconocido devuelven Amarillo', () => {
  const shortRes = analyzeUrlLocally('https://bit.ly/3abcXYZ', dominiosJson.domains, patronesJson);
  assert.equal(shortRes.level, 'amarillo');
  assert.ok(shortRes.findings.some((f) => f.code === 'URL_SHORTENER'));

  const unknownRes = analyzeUrlLocally(
    'https://panaderia-barrio-ejemplo.es/carta',
    dominiosJson.domains,
    patronesJson
  );
  assert.equal(unknownRes.level, 'amarillo');
  assert.ok(unknownRes.findings.some((f) => f.code === 'UNKNOWN_DOMAIN'));
});

test('IP directa, Punycode/homógrafo, truco @, esquema javascript: y subdominio trampa devuelven Rojo', () => {
  const ipRes = analyzeUrlLocally('http://192.168.1.50/dgt-multa', dominiosJson.domains, patronesJson);
  assert.equal(ipRes.level, 'rojo');
  assert.ok(ipRes.findings.some((f) => f.code === 'DIRECT_IP'));

  const punyRes = analyzeUrlLocally('https://xn--corros-bxa.es/pago', dominiosJson.domains, patronesJson);
  assert.equal(punyRes.level, 'rojo');
  assert.ok(punyRes.findings.some((f) => f.code === 'IDN_HOMOGRAPH'));

  const atRes = analyzeUrlLocally(
    'https://www.dgt.es@estafa-ejemplo.com/multa',
    dominiosJson.domains,
    patronesJson
  );
  assert.equal(atRes.level, 'rojo');
  assert.ok(atRes.findings.some((f) => f.code === 'USERINFO_TRICK'));

  const jsRes = analyzeUrlLocally('javascript:alert(1)', dominiosJson.domains, patronesJson);
  assert.equal(jsRes.level, 'rojo');
  assert.ok(jsRes.findings.some((f) => f.code === 'DANGEROUS_SCHEME'));

  const trapRes = analyzeUrlLocally(
    'https://sede.agenciatributaria.es.cobro-urgente-es.top/devolucion',
    dominiosJson.domains,
    patronesJson
  );
  assert.equal(trapRes.level, 'rojo');
  assert.ok(trapRes.findings.some((f) => f.code === 'BRAND_IMPERSONATION'));
});
