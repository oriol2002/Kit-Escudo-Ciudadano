import {
  ALTERNATIVE_DNS_PROVIDER,
  PLATFORM_DNS_GUIDES,
  PRIMARY_DNS_PROVIDER,
  type DevicePlatform,
  type DnsProviderInfo,
} from './data.ts';

function createCopyRow(label: string, value: string): HTMLElement {
  const row = document.createElement('div');
  row.className = 'copy-row';

  const meta = document.createElement('div');
  meta.className = 'copy-meta';

  const lbl = document.createElement('span');
  lbl.className = 'copy-label';
  lbl.textContent = label;

  const code = document.createElement('code');
  code.className = 'copy-value';
  code.textContent = value;

  meta.append(lbl, code);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-secondary btn-small';
  btn.textContent = 'Copiar';
  btn.addEventListener('click', async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
        btn.textContent = 'Copiado';
        window.setTimeout(() => {
          btn.textContent = 'Copiar';
        }, 1600);
      } else {
        btn.textContent = 'Copia manual';
      }
    } catch {
      btn.textContent = 'Copia manual';
    }
  });

  row.append(meta, btn);
  return row;
}

function renderProviderCard(provider: DnsProviderInfo, isAlternative: boolean): HTMLElement {
  const card = document.createElement('article');
  card.className = isAlternative ? 'subcard subcard-alt' : 'subcard';

  const title = document.createElement('h3');
  title.textContent = provider.label;

  const summary = document.createElement('p');
  summary.textContent = provider.summary;

  const list = document.createElement('div');
  list.className = 'copy-list';
  list.append(
    createCopyRow('DNS privado (DoT / Android)', provider.hostnameDot),
    createCopyRow('IPv4 principal', provider.ipv4Primary),
    createCopyRow('IPv4 secundario', provider.ipv4Secondary),
    createCopyRow('IPv6 principal', provider.ipv6Primary),
    createCopyRow('DNS sobre HTTPS (Windows 11)', provider.dohUrl)
  );

  const note = document.createElement('p');
  note.className = 'muted-note';
  note.textContent = provider.privacyNote;

  card.append(title, summary, list, note);
  return card;
}

export function renderDnsGuideSection(): HTMLElement {
  const section = document.createElement('section');
  section.className = 'module-section';
  section.setAttribute('aria-labelledby', 'dns-titulo');

  const introCard = document.createElement('article');
  introCard.className = 'card';

  const heading = document.createElement('h2');
  heading.id = 'dns-titulo';
  heading.textContent = 'Guía de DNS cifrado (3 toques)';

  const lead = document.createElement('p');
  lead.textContent =
    'Cambiar el DNS por uno con filtro de malware ayuda a bloquear dominios engañosos antes de que carguen en tu móvil u ordenador. No requiere instalar apps y puedes revertirlo en cualquier momento.';

  const badge = document.createElement('p');
  badge.className = 'traffic-pill traffic-verde';
  badge.textContent =
    'Verde — Defensa preventiva sin coste ni cuentas. Siempre reversible a automático.';

  introCard.append(heading, lead, badge);

  const guideCard = document.createElement('article');
  guideCard.className = 'card';

  const platformLabel = document.createElement('h3');
  platformLabel.textContent = 'Elige tu dispositivo';

  const selectorRow = document.createElement('div');
  selectorRow.className = 'segmented-group';
  selectorRow.setAttribute('role', 'group');
  selectorRow.setAttribute('aria-label', 'Selector de dispositivo');

  const stepsContainer = document.createElement('div');
  stepsContainer.className = 'dns-steps-container';

  let currentPlatform: DevicePlatform = 'android';

  const buttons: Record<DevicePlatform, HTMLButtonElement> = {
    android: document.createElement('button'),
    ios: document.createElement('button'),
    windows: document.createElement('button'),
  };

  const labels: Record<DevicePlatform, string> = {
    android: 'Android',
    ios: 'iPhone / iPad',
    windows: 'Windows 10/11',
  };

  function updatePlatformView(platform: DevicePlatform): void {
    currentPlatform = platform;
    (Object.keys(buttons) as DevicePlatform[]).forEach((key) => {
      const active = key === currentPlatform;
      buttons[key].className = active ? 'seg-btn is-active' : 'seg-btn';
      buttons[key].setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    const guide = PLATFORM_DNS_GUIDES[platform];
    stepsContainer.textContent = '';

    const title = document.createElement('h4');
    title.textContent = `Pasos para activar en ${guide.title}`;

    const olActivate = document.createElement('ol');
    olActivate.className = 'step-list';
    for (const step of guide.activateSteps) {
      const li = document.createElement('li');
      li.textContent = step;
      olActivate.append(li);
    }

    const tip = document.createElement('p');
    tip.className = 'tip-box';
    tip.textContent = `Consejo útil: ${guide.extraTip}`;

    const revertTitle = document.createElement('h4');
    revertTitle.textContent = 'Cómo volver a DNS automático (si lo necesitas)';

    const olRevert = document.createElement('ol');
    olRevert.className = 'step-list';
    for (const step of guide.revertSteps) {
      const li = document.createElement('li');
      li.textContent = step;
      olRevert.append(li);
    }

    stepsContainer.append(title, olActivate, tip, revertTitle, olRevert);
  }

  (Object.keys(buttons) as DevicePlatform[]).forEach((key) => {
    const btn = buttons[key];
    btn.type = 'button';
    btn.textContent = labels[key];
    btn.addEventListener('click', () => updatePlatformView(key));
    selectorRow.append(btn);
  });

  updatePlatformView('android');

  guideCard.append(platformLabel, selectorRow, stepsContainer);

  const providersCard = document.createElement('article');
  providersCard.className = 'card';

  const provHeading = document.createElement('h2');
  provHeading.textContent = 'Datos listos para copiar';

  providersCard.append(
    provHeading,
    renderProviderCard(PRIMARY_DNS_PROVIDER, false),
    renderProviderCard(ALTERNATIVE_DNS_PROVIDER, true)
  );

  section.append(introCard, guideCard, providersCard);
  return section;
}
