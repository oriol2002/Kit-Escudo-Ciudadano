import type { TramiteDni } from '../dni-vault/storage.ts';

export interface NormalizedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RedactionFieldOption {
  id: string;
  label: string;
  rect: NormalizedRect;
}

export const REDACTION_FIELDS: RedactionFieldOption[] = [
  {
    id: 'foto',
    label: 'Fotografía principal y firma',
    rect: { x: 0.04, y: 0.22, width: 0.27, height: 0.65 },
  },
  {
    id: 'soporte',
    label: 'Número de soporte / CAN',
    rect: { x: 0.68, y: 0.72, width: 0.28, height: 0.16 },
  },
  {
    id: 'validez',
    label: 'Fecha de nacimiento y validez',
    rect: { x: 0.34, y: 0.56, width: 0.32, height: 0.24 },
  },
  {
    id: 'mrz',
    label: 'Zona inferior legible (MRZ / reverso)',
    rect: { x: 0.04, y: 0.76, width: 0.92, height: 0.2 },
  },
];

export const TRAMITE_PRESETS: Record<TramiteDni, string[]> = {
  Hotel: ['foto', 'soporte', 'mrz'],
  Alquiler: ['foto', 'soporte', 'validez', 'mrz'],
  Paqueteria: ['foto', 'soporte', 'validez', 'mrz'],
  Personalizado: [],
};

export interface DniRenderOptions {
  grayscale: boolean;
  selectedFieldIds: string[];
  manualRects: NormalizedRect[];
  destinatario: string;
  tramite: TramiteDni;
  fecha: string;
  watermarkOpacity: number;
}

const MAX_CANVAS_WIDTH = 1400;

export function getExportDimensions(
  naturalWidth: number,
  naturalHeight: number
): { width: number; height: number } {
  if (naturalWidth <= MAX_CANVAS_WIDTH) {
    return { width: naturalWidth, height: naturalHeight };
  }
  const scale = MAX_CANVAS_WIDTH / naturalWidth;
  return {
    width: Math.round(naturalWidth * scale),
    height: Math.round(naturalHeight * scale),
  };
}

export function renderProtectedDni(
  canvas: HTMLCanvasElement,
  sourceImage: HTMLImageElement,
  options: DniRenderOptions
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  const { width, height } = getExportDimensions(
    sourceImage.naturalWidth || sourceImage.width,
    sourceImage.naturalHeight || sourceImage.height
  );

  canvas.width = width;
  canvas.height = height;

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(sourceImage, 0, 0, width, height);

  if (options.grayscale) {
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      data[i] = lum;
      data[i + 1] = lum;
      data[i + 2] = lum;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  ctx.fillStyle = '#11161c';
  for (const field of REDACTION_FIELDS) {
    if (options.selectedFieldIds.includes(field.id)) {
      ctx.fillRect(
        Math.round(field.rect.x * width),
        Math.round(field.rect.y * height),
        Math.round(field.rect.width * width),
        Math.round(field.rect.height * height)
      );
    }
  }

  for (const rect of options.manualRects) {
    ctx.fillRect(
      Math.round(rect.x * width),
      Math.round(rect.y * height),
      Math.round(rect.width * width),
      Math.round(rect.height * height)
    );
  }

  const cleanDest = options.destinatario.trim() || 'USO EXCLUSIVO VERIFICADO';
  const cleanDate = options.fecha.trim() || new Date().toISOString().slice(0, 10);
  const watermarkText = `SOLO ${options.tramite.toUpperCase()} · ${cleanDest.toUpperCase()} · ${cleanDate}`;

  ctx.save();
  const fontSize = Math.max(16, Math.round(width * 0.026));
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = `rgba(27, 73, 101, ${Math.min(0.65, Math.max(0.15, options.watermarkOpacity))})`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.translate(width / 2, height / 2);
  ctx.rotate((-28 * Math.PI) / 180);

  const stepX = Math.max(280, Math.round(ctx.measureText(watermarkText).width * 1.25));
  const stepY = Math.max(95, Math.round(fontSize * 3.8));
  const span = Math.max(width, height) * 1.4;

  for (let y = -span; y <= span; y += stepY) {
    for (let x = -span; x <= span; x += stepX) {
      ctx.fillText(watermarkText, x, y);
    }
  }
  ctx.restore();
}
