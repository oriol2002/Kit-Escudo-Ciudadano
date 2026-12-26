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
  heading.textContent = 'Protección extra opcional: DNS cifrado';

  const lead = document.createElement('p');
  lead.textContent =
    'Esto es un ajuste de «configurar una vez» (o para ponérselo tú a un familiar en 2 minutos). Bloquea dominios engañosos conocidos antes de que carguen y siempre puedes volver a Automático.';

  const quickCopy = createCopyRow(
    'Dirección rápida para Android',
    PRIMARY_DNS_PROVIDER.hostnameDot
  );

  const badge = document.createElement('p');
  badge.className = 'traffic-pill traffic-verde';
  badge.textContent =
    'Si ahora solo necesitas enviar un DNI o comprobar un enlace, salta a «Protector DNI» o «Enlaces y QR».';

  introCard.append(heading, lead, quickCopy, badge);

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

    stepsContainer.append(title);

    if (platform === 'ios') {
      const profileBox = document.createElement('div');
      profileBox.className = 'subcard';

      const profileTitle = document.createElement('strong');
      profileTitle.textContent = 'Opción más cómoda en iPhone/iPad (Wi-Fi y 4G/5G):';

      const profileText = document.createElement('p');
      profileText.textContent =
        'Descarga este perfil de configuración estático (Cloudflare 1.1.1.2 sobre HTTPS) sin teclear ninguna IP. Después ve a Ajustes > Perfil descargado para activarlo. Al no estar firmado comercialmente, iOS te lo advertirá; puedes revisarlo o quitarlo en Ajustes > General > VPN y gestión de dispositivos.';

      const downloadLink = document.createElement('a');
      downloadLink.href = './cloudflare-dns.mobileconfig';
      downloadLink.download = 'cloudflare-dns.mobileconfig';
      downloadLink.className = 'btn btn-primary btn-small';
      downloadLink.textContent = 'Descargar perfil para iPhone/iPad';

      profileBox.append(profileTitle, profileText, downloadLink);
      stepsContainer.append(profileBox);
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

    stepsContainer.append(olActivate, tip, revertTitle, olRevert);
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

  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.className = 'details-summary';
  summary.textContent = 'Ver todas las direcciones IP y alternativa (Quad9) — para técnicos';

  details.append(
    summary,
    renderProviderCard(PRIMARY_DNS_PROVIDER, false),
    renderProviderCard(ALTERNATIVE_DNS_PROVIDER, true)
  );
  providersCard.append(details);

  section.append(introCard, guideCard, providersCard);
  return section;
}
