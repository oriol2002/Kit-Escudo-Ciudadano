import {
  clearAllRecords,
  deleteRecord,
  exportEncryptedBackup,
  importEncryptedBackup,
  listRecords,
  saveRecord,
  type DniDeliveryRecord,
  type TramiteDni,
} from '../dni-vault/storage.ts';
import { VaultError } from '../dni-vault/crypto.ts';
import {
  REDACTION_FIELDS,
  renderProtectedDni,
  TRAMITE_PRESETS,
  type NormalizedRect,
} from './processor.ts';

function formatErrorMessage(err: unknown): string {
  if (err instanceof VaultError) {
    return err.message;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return 'No se pudo completar la operación solicitada.';
}

export function renderDniProtectorSection(): HTMLElement {
  const section = document.createElement('section');
  section.className = 'module-section';
  section.setAttribute('aria-labelledby', 'dni-titulo');

  const introCard = document.createElement('article');
  introCard.className = 'card';

  const heading = document.createElement('h2');
  heading.id = 'dni-titulo';
  heading.textContent = 'Protector local de DNI';

  const lead = document.createElement('p');
  lead.textContent =
    'Prepara una copia segura antes de enviarla por correo o mensajería: pasa a escala de grises, tapa campos innecesarios según el trámite y añade una marca de agua diagonal con destinatario y fecha.';

  const privacyBanner = document.createElement('p');
  privacyBanner.className = 'traffic-pill traffic-verde';
  privacyBanner.textContent =
    'Verde — Tu imagen no sale de este dispositivo. Se procesa en el navegador y al exportar se eliminan metadatos EXIF.';

  introCard.append(heading, lead, privacyBanner);

  // --- Editor Card ---
  const editorCard = document.createElement('article');
  editorCard.className = 'card';

  const formGrid = document.createElement('div');
  formGrid.className = 'form-grid';

  const fileGroup = document.createElement('div');
  fileGroup.className = 'field-group';
  const fileLabel = document.createElement('label');
  fileLabel.htmlFor = 'dni-file-input';
  fileLabel.textContent = '1. Selecciona la foto de tu documento (anverso o reverso)';
  const fileInput = document.createElement('input');
  fileInput.id = 'dni-file-input';
  fileInput.type = 'file';
  fileInput.accept = 'image/*';
  fileInput.className = 'input-control';
  fileGroup.append(fileLabel, fileInput);

  const tramiteGroup = document.createElement('div');
  tramiteGroup.className = 'field-group';
  const tramiteLabel = document.createElement('label');
  tramiteLabel.htmlFor = 'dni-tramite-select';
  tramiteLabel.textContent = '2. Trámite (aplica plantilla de censura)';
  const tramiteSelect = document.createElement('select');
  tramiteSelect.id = 'dni-tramite-select';
  tramiteSelect.className = 'input-control';
  const tramiteOptions: Array<{ value: TramiteDni; label: string }> = [
    { value: 'Hotel', label: 'Hotel / Alojamiento turístico' },
    { value: 'Alquiler', label: 'Alquiler de vivienda' },
    { value: 'Paqueteria', label: 'Paquetería / Recogida' },
    { value: 'Personalizado', label: 'Personalizado' },
  ];
  for (const opt of tramiteOptions) {
    const o = document.createElement('option');
    o.value = opt.value;
    o.textContent = opt.label;
    tramiteSelect.append(o);
  }
  tramiteGroup.append(tramiteLabel, tramiteSelect);

  const destGroup = document.createElement('div');
  destGroup.className = 'field-group';
  const destLabel = document.createElement('label');
  destLabel.htmlFor = 'dni-dest-input';
  destLabel.textContent = '3. Destinatario (aparece en la marca de agua)';
  const destInput = document.createElement('input');
  destInput.id = 'dni-dest-input';
  destInput.type = 'text';
  destInput.placeholder = 'Ej. Hotel Costa Brava o Inmobiliaria Norte';
  destInput.maxLength = 60;
  destInput.className = 'input-control';
  destGroup.append(destLabel, destInput);

  const dateGroup = document.createElement('div');
  dateGroup.className = 'field-group';
  const dateLabel = document.createElement('label');
  dateLabel.htmlFor = 'dni-date-input';
  dateLabel.textContent = '4. Fecha de entrega';
  const dateInput = document.createElement('input');
  dateInput.id = 'dni-date-input';
  dateInput.type = 'date';
  dateInput.value = new Date().toISOString().slice(0, 10);
  dateInput.className = 'input-control';
  dateGroup.append(dateLabel, dateInput);

  formGrid.append(fileGroup, tramiteGroup, destGroup, dateGroup);

  const optionsBar = document.createElement('div');
  optionsBar.className = 'options-panel';

  const grayLabel = document.createElement('label');
  grayLabel.className = 'checkbox-row';
  const grayCheck = document.createElement('input');
  grayCheck.type = 'checkbox';
  grayCheck.checked = true;
  const grayText = document.createElement('span');
  grayText.textContent = 'Convertir a escala de grises (recomendado para dificultar copias en color)';
  grayLabel.append(grayCheck, grayText);

  const fieldsTitle = document.createElement('p');
  fieldsTitle.className = 'sub-label';
  fieldsTitle.textContent = 'Zonas automáticas a tapar (orientativas; ajusta dibujando abajo si tu foto está recortada distinto):';

  const fieldsList = document.createElement('div');
  fieldsList.className = 'checkbox-grid';
  const fieldCheckboxes = new Map<string, HTMLInputElement>();

  for (const field of REDACTION_FIELDS) {
    const lbl = document.createElement('label');
    lbl.className = 'checkbox-row';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.value = field.id;
    cb.checked = TRAMITE_PRESETS.Hotel.includes(field.id);
    const txt = document.createElement('span');
    txt.textContent = field.label;
    lbl.append(cb, txt);
    fieldsList.append(lbl);
    fieldCheckboxes.set(field.id, cb);
  }

  optionsBar.append(grayLabel, fieldsTitle, fieldsList);

  const canvasHelp = document.createElement('p');
  canvasHelp.className = 'muted-note';
  canvasHelp.textContent =
    'Consejo: puedes arrastrar el dedo o ratón sobre la vista previa para dibujar rectángulos negros adicionales encima de cualquier dato que quieras ocultar.';

  const canvasWrap = document.createElement('div');
  canvasWrap.className = 'canvas-wrap';

  const emptyHint = document.createElement('p');
  emptyHint.className = 'canvas-empty';
  emptyHint.textContent = 'Selecciona una imagen para generar aquí la vista previa protegida.';

  const canvas = document.createElement('canvas');
  canvas.className = 'dni-canvas is-hidden';
  canvas.setAttribute('aria-label', 'Vista previa del documento protegido');
  canvasWrap.append(emptyHint, canvas);

  const actionRow = document.createElement('div');
  actionRow.className = 'button-row';

  const clearRectsBtn = document.createElement('button');
  clearRectsBtn.type = 'button';
  clearRectsBtn.className = 'btn btn-secondary';
  clearRectsBtn.textContent = 'Borrar trazos manuales';
  clearRectsBtn.disabled = true;

  const downloadPngBtn = document.createElement('button');
  downloadPngBtn.type = 'button';
  downloadPngBtn.className = 'btn btn-primary';
  downloadPngBtn.textContent = 'Descargar PNG protegido';
  downloadPngBtn.disabled = true;

  const downloadJpgBtn = document.createElement('button');
  downloadJpgBtn.type = 'button';
  downloadJpgBtn.className = 'btn btn-secondary';
  downloadJpgBtn.textContent = 'Descargar JPEG protegido';
  downloadJpgBtn.disabled = true;

  actionRow.append(clearRectsBtn, downloadPngBtn, downloadJpgBtn);

  const editorMsg = document.createElement('p');
  editorMsg.className = 'feedback-msg';
  editorMsg.setAttribute('aria-live', 'polite');

  editorCard.append(formGrid, optionsBar, canvasHelp, canvasWrap, actionRow, editorMsg);

  let loadedImage: HTMLImageElement | null = null;
  let manualRects: NormalizedRect[] = [];
  let dragStart: { x: number; y: number } | null = null;

  function getSelectedFields(): string[] {
    const selected: string[] = [];
    fieldCheckboxes.forEach((cb, id) => {
      if (cb.checked) {
        selected.push(id);
      }
    });
    return selected;
  }

  function getSelectedFieldLabels(): string[] {
    const labels: string[] = [];
    for (const field of REDACTION_FIELDS) {
      if (fieldCheckboxes.get(field.id)?.checked) {
        labels.push(field.label);
      }
    }
    if (manualRects.length > 0) {
      labels.push(`${manualRects.length} zona(s) manual(es)`);
    }
    return labels;
  }

  function redraw(): void {
    if (!loadedImage) {
      return;
    }
    renderProtectedDni(canvas, loadedImage, {
      grayscale: grayCheck.checked,
      selectedFieldIds: getSelectedFields(),
      manualRects,
      destinatario: destInput.value,
      tramite: tramiteSelect.value as TramiteDni,
      fecha: dateInput.value,
      watermarkOpacity: 0.34,
    });
  }

  function downloadCanvas(mimeType: 'image/png' | 'image/jpeg', ext: string): void {
    if (!loadedImage) {
      return;
    }
    const cleanDate = dateInput.value || new Date().toISOString().slice(0, 10);
    const filename = `dni-protegido-${tramiteSelect.value.toLowerCase()}-${cleanDate}.${ext}`;
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          editorMsg.textContent = 'No se pudo generar el archivo de descarga.';
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        editorMsg.textContent = `Archivo ${filename} descargado en tu dispositivo.`;
      },
      mimeType,
      0.92
    );
  }

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0];
    if (!file) {
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      loadedImage = img;
      manualRects = [];
      emptyHint.className = 'canvas-empty is-hidden';
      canvas.className = 'dni-canvas';
      clearRectsBtn.disabled = false;
      downloadPngBtn.disabled = false;
      downloadJpgBtn.disabled = false;
      editorMsg.textContent = 'Imagen cargada localmente. Revisa las zonas tapadas antes de descargar.';
      redraw();
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      editorMsg.textContent = 'No se pudo leer la imagen seleccionada. Prueba con PNG o JPEG.';
    };
    img.src = objectUrl;
  });

  tramiteSelect.addEventListener('change', () => {
    const preset = TRAMITE_PRESETS[tramiteSelect.value as TramiteDni];
    if (tramiteSelect.value !== 'Personalizado') {
      fieldCheckboxes.forEach((cb, id) => {
        cb.checked = preset.includes(id);
      });
    }
    redraw();
  });

  grayCheck.addEventListener('change', redraw);
  destInput.addEventListener('input', redraw);
  dateInput.addEventListener('change', redraw);
  fieldCheckboxes.forEach((cb) => cb.addEventListener('change', redraw));

  clearRectsBtn.addEventListener('click', () => {
    manualRects = [];
    redraw();
  });

  downloadPngBtn.addEventListener('click', () => downloadCanvas('image/png', 'png'));
  downloadJpgBtn.addEventListener('click', () => downloadCanvas('image/jpeg', 'jpg'));

  function getCanvasNormalizedCoords(evt: PointerEvent): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (evt.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (evt.clientY - rect.top) / rect.height));
    return { x, y };
  }

  canvas.addEventListener('pointerdown', (evt) => {
    if (!loadedImage) {
      return;
    }
    canvas.setPointerCapture(evt.pointerId);
    dragStart = getCanvasNormalizedCoords(evt);
  });

  canvas.addEventListener('pointerup', (evt) => {
    if (!loadedImage || !dragStart) {
      return;
    }
    const end = getCanvasNormalizedCoords(evt);
    const x = Math.min(dragStart.x, end.x);
    const y = Math.min(dragStart.y, end.y);
    const width = Math.abs(end.x - dragStart.x);
    const height = Math.abs(end.y - dragStart.y);
    dragStart = null;

    if (width >= 0.015 && height >= 0.015) {
      manualRects.push({ x, y, width, height });
      redraw();
    }
  });

  // --- Bóveda cifrada opcional ---
  const vaultCard = document.createElement('article');
  vaultCard.className = 'card';

  const vaultHeading = document.createElement('h3');
  vaultHeading.textContent = 'Registro cifrado de entregas (opcional en este dispositivo)';

  const vaultWarn = document.createElement('p');
  vaultWarn.className = 'traffic-pill traffic-amarillo';
  vaultWarn.textContent =
    'Amarillo — Aviso importante: este historial se cifra con Web Crypto (AES-GCM) en tu navegador sin guardar imágenes ni contraseña. Si olvidas la contraseña, borras datos del navegador o cambias de móvil sin exportar copia, perderás estos registros.';

  const passGroup = document.createElement('div');
  passGroup.className = 'field-group';
  const passLabel = document.createElement('label');
  passLabel.htmlFor = 'vault-password-input';
  passLabel.textContent = 'Contraseña de tu bóveda local (nunca se guarda)';
  const passInput = document.createElement('input');
  passInput.id = 'vault-password-input';
  passInput.type = 'password';
  passInput.autocomplete = 'off';
  passInput.placeholder = 'Introduce tu contraseña para guardar o abrir';
  passInput.className = 'input-control';
  passGroup.append(passLabel, passInput);

  const vaultActions = document.createElement('div');
  vaultActions.className = 'button-row';

  const saveDeliveryBtn = document.createElement('button');
  saveDeliveryBtn.type = 'button';
  saveDeliveryBtn.className = 'btn btn-primary';
  saveDeliveryBtn.textContent = 'Guardar entrega en bóveda';

  const loadVaultBtn = document.createElement('button');
  loadVaultBtn.type = 'button';
  loadVaultBtn.className = 'btn btn-secondary';
  loadVaultBtn.textContent = 'Abrir historial';

  const exportVaultBtn = document.createElement('button');
  exportVaultBtn.type = 'button';
  exportVaultBtn.className = 'btn btn-secondary';
  exportVaultBtn.textContent = 'Exportar copia cifrada';

  const importLabel = document.createElement('label');
  importLabel.className = 'btn btn-secondary file-btn-label';
  importLabel.textContent = 'Importar copia cifrada';
  const importInput = document.createElement('input');
  importInput.type = 'file';
  importInput.accept = 'application/json,.json';
  importInput.className = 'sr-only';
  importLabel.append(importInput);

  const clearVaultBtn = document.createElement('button');
  clearVaultBtn.type = 'button';
  clearVaultBtn.className = 'btn btn-danger-outline';
  clearVaultBtn.textContent = 'Vaciar bóveda';

  vaultActions.append(saveDeliveryBtn, loadVaultBtn, exportVaultBtn, importLabel, clearVaultBtn);

  const vaultStatus = document.createElement('p');
  vaultStatus.className = 'feedback-msg';
  vaultStatus.setAttribute('aria-live', 'polite');

  const recordsList = document.createElement('ul');
  recordsList.className = 'vault-list';

  function renderVaultRecords(records: DniDeliveryRecord[]): void {
    recordsList.textContent = '';
    if (records.length === 0) {
      const emptyLi = document.createElement('li');
      emptyLi.className = 'muted-note';
      emptyLi.textContent = 'No hay entregas guardadas todavía en este dispositivo.';
      recordsList.append(emptyLi);
      return;
    }

    for (const rec of records) {
      const li = document.createElement('li');
      li.className = 'vault-item';

      const info = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = `${rec.destinatario} (${rec.tramite})`;

      const meta = document.createElement('span');
      meta.className = 'vault-meta';
      const censuraTxt =
        rec.camposCensurados.length > 0 ? rec.camposCensurados.join(', ') : 'Sin campos marcados';
      meta.textContent = `Fecha: ${rec.fecha} · Censurado: ${censuraTxt}`;

      info.append(title, meta);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-secondary btn-small';
      delBtn.textContent = 'Borrar';
      delBtn.addEventListener('click', async () => {
        try {
          await deleteRecord(rec.id);
          li.remove();
          vaultStatus.textContent = 'Registro eliminado de la bóveda local.';
        } catch (err) {
          vaultStatus.textContent = formatErrorMessage(err);
        }
      });

      li.append(info, delBtn);
      recordsList.append(li);
    }
  }

  saveDeliveryBtn.addEventListener('click', async () => {
    try {
      const password = passInput.value;
      const dest = destInput.value.trim();
      if (!dest) {
        vaultStatus.textContent = 'Escribe el destinatario antes de guardar el registro.';
        return;
      }
      await saveRecord(
        {
          destinatario: dest,
          tramite: tramiteSelect.value as TramiteDni,
          camposCensurados: getSelectedFieldLabels(),
          fecha: dateInput.value,
        },
        password
      );
      const records = await listRecords(password);
      renderVaultRecords(records);
      vaultStatus.textContent = 'Entrega cifrada y guardada localmente.';
    } catch (err) {
      vaultStatus.textContent = formatErrorMessage(err);
    }
  });

  loadVaultBtn.addEventListener('click', async () => {
    try {
      const records = await listRecords(passInput.value);
      renderVaultRecords(records);
      vaultStatus.textContent = `Bóveda abierta (${records.length} registro(s)).`;
    } catch (err) {
      recordsList.textContent = '';
      vaultStatus.textContent = formatErrorMessage(err);
    }
  });

  exportVaultBtn.addEventListener('click', async () => {
    try {
      const jsonBackup = await exportEncryptedBackup(passInput.value);
      const blob = new Blob([jsonBackup], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `escudo-dni-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      vaultStatus.textContent = 'Copia cifrada exportada en JSON.';
    } catch (err) {
      vaultStatus.textContent = formatErrorMessage(err);
    }
  });

  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      const records = await importEncryptedBackup(text, passInput.value);
      renderVaultRecords(records);
      vaultStatus.textContent = `Copia importada correctamente (${records.length} registro(s) totales).`;
    } catch (err) {
      vaultStatus.textContent = formatErrorMessage(err);
    } finally {
      importInput.value = '';
    }
  });

  clearVaultBtn.addEventListener('click', async () => {
    try {
      await clearAllRecords();
      recordsList.textContent = '';
      vaultStatus.textContent = 'Todos los registros locales han sido eliminados.';
    } catch (err) {
      vaultStatus.textContent = formatErrorMessage(err);
    }
  });

  vaultCard.append(vaultHeading, vaultWarn, passGroup, vaultActions, vaultStatus, recordsList);

  section.append(introCard, editorCard, vaultCard);
  return section;
}
