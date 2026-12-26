export type TrafficLight = 'verde' | 'amarillo' | 'rojo';

export interface OfficialDomainEntry {
  domain: string;
  name: string;
  category: string;
  status: 'verificado' | 'pendiente_de_verificar';
}

export interface LinkPatternsData {
  shorteners: string[];
  brandKeywords: string[];
  highRiskTlds: string[];
}

export interface LinkAnalysisFinding {
  level: TrafficLight;
  code: string;
  title: string;
  detail: string;
}

export interface LinkAnalysisResult {
  level: TrafficLight;
  headline: string;
  normalizedUrl: string;
  hostname: string;
  matchedOfficialDomain: OfficialDomainEntry | null;
  findings: LinkAnalysisFinding[];
}

function isIpv4Address(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4) {
    return false;
  }
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) {
      return false;
    }
    const num = Number(part);
    return num >= 0 && num <= 255;
  });
}

function isIpv6Address(host: string): boolean {
  return host.startsWith('[') && host.endsWith(']') && host.includes(':');
}

function isNumericHost(host: string): boolean {
  return /^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host);
}

function hasNonAsciiOrMixedScripts(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) > 127) {
      return true;
    }
  }
  return false;
}

function matchesDomainOrSubdomain(hostname: string, baseDomain: string): boolean {
  return hostname === baseDomain || hostname.endsWith(`.${baseDomain}`);
}

function findMatchedOfficial(
  hostname: string,
  domains: OfficialDomainEntry[]
): OfficialDomainEntry | null {
  let bestMatch: OfficialDomainEntry | null = null;
  for (const entry of domains) {
    const clean = entry.domain.toLowerCase();
    if (matchesDomainOrSubdomain(hostname, clean)) {
      if (!bestMatch || clean.length > bestMatch.domain.length) {
        bestMatch = entry;
      }
    }
  }
  return bestMatch;
}

function elevateLevel(current: TrafficLight, incoming: TrafficLight): TrafficLight {
  const rank: Record<TrafficLight, number> = { verde: 0, amarillo: 1, rojo: 2 };
  return rank[incoming] > rank[current] ? incoming : current;
}

export function analyzeUrlLocally(
  rawInput: string,
  officialDomains: OfficialDomainEntry[],
  patterns: LinkPatternsData
): LinkAnalysisResult {
  const trimmed = rawInput.trim();
  const findings: LinkAnalysisFinding[] = [];

  if (!trimmed) {
    return {
      level: 'amarillo',
      headline: 'Introduce o escanea un enlace para analizarlo.',
      normalizedUrl: '',
      hostname: '',
      matchedOfficialDomain: null,
      findings: [
        {
          level: 'amarillo',
          code: 'EMPTY_INPUT',
          title: 'Sin dirección introducida',
          detail: 'Pega una dirección web completa o escanea un código QR.',
        },
      ],
    };
  }

  const lowerRaw = trimmed.toLowerCase();
  if (
    lowerRaw.startsWith('javascript:') ||
    lowerRaw.startsWith('data:') ||
    lowerRaw.startsWith('vbscript:') ||
    lowerRaw.startsWith('file:')
  ) {
    return {
      level: 'rojo',
      headline: 'Riesgo probable detectado: esquema no seguro.',
      normalizedUrl: trimmed,
      hostname: '',
      matchedOfficialDomain: null,
      findings: [
        {
          level: 'rojo',
          code: 'DANGEROUS_SCHEME',
          title: 'Esquema peligroso o ejecutable',
          detail:
            'Este enlace no apunta a una página web normal (usa javascript:, data:, vbscript: o file:). No lo abras.',
        },
      ],
    };
  }

  const hasExplicitProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed);
  const candidate = hasExplicitProtocol ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      level: 'rojo',
      headline: 'Riesgo probable detectado: dirección web malformada.',
      normalizedUrl: trimmed,
      hostname: '',
      matchedOfficialDomain: null,
      findings: [
        {
          level: 'rojo',
          code: 'MALFORMED_URL',
          title: 'Formato de enlace inválido',
          detail: 'La dirección tiene una sintaxis anómala que impide validarla de forma segura.',
        },
      ],
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      level: 'rojo',
      headline: 'Riesgo probable detectado: protocolo no web.',
      normalizedUrl: parsed.href,
      hostname: parsed.hostname.toLowerCase(),
      matchedOfficialDomain: null,
      findings: [
        {
          level: 'rojo',
          code: 'UNSUPPORTED_PROTOCOL',
          title: `Protocolo inesperado (${parsed.protocol})`,
          detail: 'Solo se admiten enlaces web estándar (https:// o http://).',
        },
      ],
    };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
  const matchedOfficial = findMatchedOfficial(hostname, officialDomains);
  let level: TrafficLight = 'verde';

  if (parsed.username || parsed.password || trimmed.includes('@')) {
    const authorityPart = candidate.split('://')[1]?.split('/')[0] ?? '';
    if (authorityPart.includes('@')) {
      level = elevateLevel(level, 'rojo');
      findings.push({
        level: 'rojo',
        code: 'USERINFO_TRICK',
        title: 'Uso sospechoso de «@» en la dirección',
        detail:
          'Algunas estafas ponen un nombre oficial antes de «@» para engañar, pero el navegador te lleva al dominio que va después.',
      });
    }
  }

  if (isIpv4Address(hostname) || isIpv6Address(hostname) || isNumericHost(hostname)) {
    level = elevateLevel(level, 'rojo');
    findings.push({
      level: 'rojo',
      code: 'DIRECT_IP',
      title: 'Dirección IP directa en lugar de nombre de dominio',
      detail:
        'Las entidades legítimas casi nunca envían enlaces ciudadanos usando una IP numérica directa.',
    });
  }

  if (hostname.includes('xn--') || hasNonAsciiOrMixedScripts(rawInput.split('/')[2] ?? hostname)) {
    level = elevateLevel(level, 'rojo');
    findings.push({
      level: 'rojo',
      code: 'IDN_HOMOGRAPH',
      title: 'Posible dominio internacionalizado o homógrafo (Punycode / caracteres parecidos)',
      detail:
        'El dominio contiene caracteres especiales o codificación «xn--», técnica usada a veces para imitar visualmente letras latinas.',
    });
  }

  const isShortener = patterns.shorteners.some((s) =>
    matchesDomainOrSubdomain(hostname, s.toLowerCase())
  );
  if (isShortener) {
    level = elevateLevel(level, 'amarillo');
    findings.push({
      level: 'amarillo',
      code: 'URL_SHORTENER',
      title: 'Enlace acortado',
      detail:
        'Oculta el destino real hasta abrirlo. Como esta herramienta no se conecta a internet para seguir redirecciones, trátalo con precaución.',
    });
  }

  const labels = hostname.split('.').filter(Boolean);
  const tld = labels.length > 0 ? labels[labels.length - 1] : '';
  const registrableHint = labels.length >= 2 ? labels.slice(-2).join('.') : hostname;

  if (!matchedOfficial && !isShortener) {
    const compactHost = hostname.replace(/[^a-z0-9]/g, '');
    const spoofedKeyword = patterns.brandKeywords.find((kw) => {
      const cleanKw = kw.toLowerCase().replace(/[^a-z0-9]/g, '');
      return cleanKw.length >= 3 && (hostname.includes(kw.toLowerCase()) || compactHost.includes(cleanKw));
    });

    if (spoofedKeyword) {
      level = elevateLevel(level, 'rojo');
      findings.push({
        level: 'rojo',
        code: 'BRAND_IMPERSONATION',
        title: `Posible suplantación o subdominio trampa («${spoofedKeyword}»)`,
        detail: `El enlace menciona «${spoofedKeyword}» dentro de «${hostname}», pero no pertenece al dominio oficial registrado en la lista local.`,
      });
    }
  }

  if (!matchedOfficial && patterns.highRiskTlds.includes(tld)) {
    level = elevateLevel(level, 'amarillo');
    findings.push({
      level: 'amarillo',
      code: 'RISKY_TLD',
      title: `Terminación de dominio poco habitual (.${tld})`,
      detail: 'Esta terminación aparece con frecuencia en campañas temporales de suplantación.',
    });
  }

  if (labels.length >= 4 && !matchedOfficial) {
    level = elevateLevel(level, 'amarillo');
    findings.push({
      level: 'amarillo',
      code: 'DEEP_SUBDOMAIN',
      title: 'Muchos subdominios encadenados',
      detail: `El dominio real que controla la página es «${registrableHint}»; todo lo anterior puede escribirlo cualquiera.`,
    });
  }

  if (parsed.protocol === 'http:') {
    level = elevateLevel(level, 'amarillo');
    findings.push({
      level: 'amarillo',
      code: 'INSECURE_HTTP',
      title: 'Conexión sin cifrado HTTPS (usa http://)',
      detail: 'Evita introducir contraseñas, datos bancarios o DNI en páginas sin HTTPS.',
    });
  }

  if (matchedOfficial) {
    if (matchedOfficial.status === 'pendiente_de_verificar') {
      level = elevateLevel(level, 'amarillo');
      findings.push({
        level: 'amarillo',
        code: 'PENDING_VERIFICATION',
        title: `Dominio en revisión (${matchedOfficial.name})`,
        detail:
          'Figura en el catálogo local como «pendiente_de_verificar». Comprueba manualmente que coincide con la web oficial antes de dar datos.',
      });
    } else if (level === 'verde') {
      findings.push({
        level: 'verde',
        code: 'KNOWN_OFFICIAL_DOMAIN',
        title: `Coincide con dominio conocido: ${matchedOfficial.name}`,
        detail: `Dominio base «${matchedOfficial.domain}» (${matchedOfficial.category}) en HTTPS sin señales locales sospechosas.`,
      });
    }
  } else if (level === 'verde') {
    level = 'amarillo';
    findings.push({
      level: 'amarillo',
      code: 'UNKNOWN_DOMAIN',
      title: 'Dominio desconocido en el catálogo local',
      detail:
        'No se han visto trucos técnicos evidentes, pero al no estar en la lista oficial local y no consultar servidores externos, mantenemos cautela.',
    });
  }

  let headline = 'Precaución o verificación pendiente.';
  if (level === 'verde') {
    headline = 'Sin señales conocidas de peligro.';
  } else if (level === 'rojo') {
    headline = 'Riesgo probable detectado.';
  }

  return {
    level,
    headline,
    normalizedUrl: parsed.href,
    hostname,
    matchedOfficialDomain: matchedOfficial,
    findings,
  };
}
