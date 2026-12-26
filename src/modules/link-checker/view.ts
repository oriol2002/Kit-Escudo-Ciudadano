import {
  analyzeUrlLocally,
  type LinkAnalysisResult,
  type LinkPatternsData,
  type OfficialDomainEntry,
  type TrafficLight,
} from './analyzer.ts';

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue?: string }>>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
}

function getBarcodeDetectorCtor(): BarcodeDetectorConstructor | null {
  const win = window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor };
  return typeof win.BarcodeDetector === 'function' ? win.BarcodeDetector : null;
}

const LEVEL_CLASS: Record<TrafficLight, string> = {
  verde: 'traffic-verde',
  amarillo: 'traffic-amarillo',
  rojo: 'traffic-rojo',
};

const LEVEL_LABEL: Record<TrafficLight, string> = {
  verde: 'VERDE',
  amarillo: 'AMARILLO',
  rojo: 'ROJO',
};

export interface LinkCheckerController {
  element: HTMLElement;
  stopCamera: () => void;
}

export function renderLinkCheckerSection(): LinkCheckerController {
  const section = document.createElement('section');
  section.className = 'module-section';
  section.setAttribute('aria-labelledby', 'link-titulo');

  const introCard = document.createElement('article');
  introCard.className = 'card';

  const heading = document.createElement('h2');
  heading.id = 'link-titulo';
  heading.textContent = 'Verificador local de enlaces y códigos QR';

  const lead = document.createElement('p');
  lead.textContent =
    'Analiza direcciones web de SMS, correos o códigos QR sin abrirlos y sin enviar la URL a ningún servidor externo. Los acortadores y dominios desconocidos se marcan siempre en Amarillo por prudencia.';

  introCard.append(heading, lead);

  const inputCard = document.createElement('article');
  inputCard.className = 'card';

  const urlLabel = document.createElement('label');
  urlLabel.htmlFor = 'url-checker-input';
  urlLabel.textContent = 'Pega aquí el enlace o el texto leído del código QR';

  const urlRow = document.createElement('div');
  urlRow.className = 'inline-form';

  const urlInput = document.createElement('input');
  urlInput.id = 'url-checker-input';
  urlInput.type = 'text';
  urlInput.placeholder = 'Ejemplo: https://sede.agenciatributaria.gob.es/...';
  urlInput.className = 'input-control';

  const analyzeBtn = document.createElement('button');
  analyzeBtn.type = 'button';
  analyzeBtn.className = 'btn btn-primary';
  analyzeBtn.textContent = 'Analizar enlace';

  urlRow.append(urlInput, analyzeBtn);

  // QR controls
  const qrTools = document.createElement('div');
  qrTools.className = 'qr-tools';

  const qrTitle = document.createElement('h3');
  qrTitle.textContent = 'Leer código QR sin abrirlo';

  const qrButtons = document.createElement('div');
  qrButtons.className = 'button-row';

  const startCamBtn = document.createElement('button');
  startCamBtn.type = 'button';
  startCamBtn.className = 'btn btn-secondary';
  startCamBtn.textContent = 'Escanear QR con cámara';

  const stopCamBtn = document.createElement('button');
  stopCamBtn.type = 'button';
  stopCamBtn.className = 'btn btn-secondary is-hidden';
  stopCamBtn.textContent = 'Detener cámara';

  const qrFileLabel = document.createElement('label');
  qrFileLabel.className = 'btn btn-secondary file-btn-label';
  qrFileLabel.textContent = 'Leer QR desde captura / foto';
  const qrFileInput = document.createElement('input');
  qrFileInput.type = 'file';
  qrFileInput.accept = 'image/*';
  qrFileInput.className = 'sr-only';
  qrFileLabel.append(qrFileInput);

  qrButtons.append(startCamBtn, stopCamBtn, qrFileLabel);

  const qrStatus = document.createElement('p');
  qrStatus.className = 'muted-note';
  qrStatus.setAttribute('aria-live', 'polite');

  const video = document.createElement('video');
  video.className = 'qr-video is-hidden';
  video.setAttribute('playsinline', 'true');
  video.muted = true;

  qrTools.append(qrTitle, qrButtons, qrStatus, video);
  inputCard.append(urlLabel, urlRow, qrTools);

  const resultCard = document.createElement('article');
  resultCard.className = 'card is-hidden';
  resultCard.setAttribute('aria-live', 'polite');

  let cachedDomains: OfficialDomainEntry[] | null = null;
  let cachedPatterns: LinkPatternsData | null = null;
  let activeStream: MediaStream | null = null;
  let scanTimerId: number | null = null;

  async function ensureLocalDataLoaded(): Promise<{
    domains: OfficialDomainEntry[];
    patterns: LinkPatternsData;
  }> {
    if (cachedDomains && cachedPatterns) {
      return { domains: cachedDomains, patterns: cachedPatterns };
    }
    const [domResp, patResp] = await Promise.all([
      fetch('./data/es/dominios.json'),
      fetch('./data/es/patrones.json'),
    ]);
    if (!domResp.ok || !patResp.ok) {
      throw new Error('No se pudieron cargar las listas locales de verificación.');
    }
    const domData = (await domResp.json()) as { domains: OfficialDomainEntry[] };
    const patData = (await patResp.json()) as LinkPatternsData;
    cachedDomains = Array.isArray(domData.domains) ? domData.domains : [];
    cachedPatterns = patData;
    return { domains: cachedDomains, patterns: cachedPatterns };
  }

  function renderResult(result: LinkAnalysisResult): void {
    resultCard.className = 'card';
    resultCard.textContent = '';

    const banner = document.createElement('div');
    banner.className = `traffic-item ${LEVEL_CLASS[result.level]}`;

    const head = document.createElement('strong');
    head.textContent = `${LEVEL_LABEL[result.level]} — ${result.headline}`;

    const hostInfo = document.createElement('span');
    hostInfo.textContent = result.hostname
      ? `Dominio analizado: ${result.hostname}`
      : 'Sin dominio válido detectado.';

    banner.append(head, hostInfo);
    resultCard.append(banner);

    const listTitle = document.createElement('h3');
    listTitle.textContent = 'Detalle de comprobaciones locales';

    const ul = document.createElement('ul');
    ul.className = 'traffic-list';

    for (const f of result.findings) {
      const li = document.createElement('li');
      li.className = `traffic-item ${LEVEL_CLASS[f.level]}`;
      const strong = document.createElement('strong');
      strong.textContent = f.title;
      const detail = document.createElement('span');
      detail.textContent = f.detail;
      li.append(strong, detail);
      ul.append(li);
    }

    const safetyNote = document.createElement('p');
    safetyNote.className = 'muted-note';
    safetyNote.textContent =
      'Nota: este análisis es local y nunca abre el enlace automáticamente. Si dudas, accede escribiendo tú la dirección oficial en el navegador.';

    resultCard.append(listTitle, ul, safetyNote);
  }

  async function runAnalysis(): Promise<void> {
    try {
      const { domains, patterns } = await ensureLocalDataLoaded();
      const result = analyzeUrlLocally(urlInput.value, domains, patterns);
      renderResult(result);
    } catch (err) {
      resultCard.className = 'card';
      resultCard.textContent =
        err instanceof Error ? err.message : 'Error al cargar los datos locales.';
    }
  }

  function stopCamera(): void {
    if (scanTimerId !== null) {
      window.clearInterval(scanTimerId);
      scanTimerId = null;
    }
    if (activeStream) {
      for (const track of activeStream.getTracks()) {
        track.stop();
      }
      activeStream = null;
    }
    video.srcObject = null;
    video.className = 'qr-video is-hidden';
    stopCamBtn.className = 'btn btn-secondary is-hidden';
    startCamBtn.disabled = false;
  }

  analyzeBtn.addEventListener('click', () => {
    void runAnalysis();
  });

  urlInput.addEventListener('keydown', (evt) => {
    if (evt.key === 'Enter') {
      evt.preventDefault();
      void runAnalysis();
    }
  });

  startCamBtn.addEventListener('click', async () => {
    const Detector = getBarcodeDetectorCtor();
    if (!Detector) {
      qrStatus.textContent =
        'Este navegador no incluye BarcodeDetector para cámara. Usa la cámara nativa del móvil en modo vista previa (sin abrir el enlace), copia el texto y pégalo arriba.';
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      qrStatus.textContent =
        'La cámara no está disponible en este contexto (requiere HTTPS o localhost).';
      return;
    }

    try {
      stopCamera();
      startCamBtn.disabled = true;
      qrStatus.textContent = 'Apunta al código QR. No se abrirá automáticamente al leerlo.';
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      activeStream = stream;
      video.srcObject = stream;
      video.className = 'qr-video';
      stopCamBtn.className = 'btn btn-secondary';
      await video.play();

      const detector = new Detector({ formats: ['qr_code'] });
      scanTimerId = window.setInterval(async () => {
        if (!activeStream || video.readyState < 2) {
          return;
        }
        try {
          const codes = await detector.detect(video);
          const raw = codes.find((c) => typeof c.rawValue === 'string' && c.rawValue.trim())?.rawValue;
          if (raw) {
            urlInput.value = raw.trim();
            qrStatus.textContent = 'Código QR leído localmente (enlace no abierto). Analizando…';
            stopCamera();
            await runAnalysis();
          }
        } catch {
          // Ignorar errores puntuales de fotograma
        }
      }, 350);
    } catch {
      stopCamera();
      qrStatus.textContent =
        'No se pudo acceder a la cámara (permiso denegado o cámara ocupada). Puedes pegar el enlace manualmente arriba.';
    }
  });

  stopCamBtn.addEventListener('click', () => {
    stopCamera();
    qrStatus.textContent = 'Cámara detenida.';
  });

  qrFileInput.addEventListener('change', async () => {
    const file = qrFileInput.files?.[0];
    if (!file) {
      return;
    }
    const Detector = getBarcodeDetectorCtor();
    if (!Detector) {
      qrStatus.textContent =
        'Este navegador no soporta BarcodeDetector sobre imágenes. Copia el enlace del QR desde la app de cámara y pégalo arriba.';
      qrFileInput.value = '';
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const detector = new Detector({ formats: ['qr_code'] });
      const codes = await detector.detect(bitmap);
      bitmap.close();
      const raw = codes.find((c) => typeof c.rawValue === 'string' && c.rawValue.trim())?.rawValue;
      if (!raw) {
        qrStatus.textContent = 'No se detectó ningún código QR legible en la imagen seleccionada.';
        return;
      }
      urlInput.value = raw.trim();
      qrStatus.textContent = 'QR extraído de la imagen localmente. Analizando…';
      await runAnalysis();
    } catch {
      qrStatus.textContent = 'No se pudo procesar la imagen del código QR.';
    } finally {
      qrFileInput.value = '';
    }
  });

  section.append(introCard, inputCard, resultCard);
  return { element: section, stopCamera };
}
