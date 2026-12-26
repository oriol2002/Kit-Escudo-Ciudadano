interface AvisoItem {
  title: string;
  date: string;
  url: string;
}

interface AvisosFeedData {
  source?: string;
  updatedAt?: string | null;
  items?: AvisoItem[];
}

function isSafeIncibeUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string') {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === 'www.incibe.es' &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

export function renderAvisosSection(): HTMLElement {
  const section = document.createElement('section');
  section.className = 'module-section';
  section.setAttribute('aria-labelledby', 'avisos-titulo');

  const introCard = document.createElement('article');
  introCard.className = 'card';

  const heading = document.createElement('h2');
  heading.id = 'avisos-titulo';
  heading.textContent = 'Avisos recientes de INCIBE';

  const lead = document.createElement('p');
  lead.textContent =
    'Listado informativo sincronizado desde el canal público de INCIBE Ciudadanía hacia este mismo repositorio, sin conexiones externas desde tu navegador ni resúmenes inventados.';

  const statusMeta = document.createElement('p');
  statusMeta.className = 'muted-note';
  statusMeta.textContent = 'Cargando avisos locales…';

  introCard.append(heading, lead, statusMeta);

  const listCard = document.createElement('article');
  listCard.className = 'card';

  const list = document.createElement('ul');
  list.className = 'avisos-list';
  listCard.append(list);

  async function loadAvisos(): Promise<void> {
    try {
      const response = await fetch('./data/es/avisos.json', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error('No se pudo leer el archivo local de avisos.');
      }
      const data = (await response.json()) as AvisosFeedData;
      const items = Array.isArray(data.items) ? data.items : [];

      if (data.updatedAt) {
        statusMeta.textContent = `Última actualización automática registrada: ${String(data.updatedAt)}`;
      } else {
        statusMeta.textContent =
          'Aún no se ha ejecutado ninguna sincronización automática (archivo inicial vacío).';
      }

      list.textContent = '';

      const validItems = items.filter(
        (item) =>
          item &&
          typeof item.title === 'string' &&
          item.title.trim().length > 0 &&
          typeof item.date === 'string' &&
          isSafeIncibeUrl(item.url)
      );

      if (validItems.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'muted-note';
        empty.textContent =
          'No hay avisos almacenados todavía. Cuando GitHub Actions ejecute la actualización cada 12 horas, aparecerán aquí los enlaces oficiales de INCIBE.';
        list.append(empty);
        return;
      }

      for (const item of validItems) {
        const li = document.createElement('li');
        li.className = 'aviso-item';

        const dateSpan = document.createElement('span');
        dateSpan.className = 'aviso-date';
        dateSpan.textContent = item.date.trim() || 'Sin fecha';

        const link = document.createElement('a');
        link.className = 'aviso-link';
        link.href = item.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = item.title.trim();

        li.append(dateSpan, link);
        list.append(li);
      }
    } catch {
      statusMeta.textContent = 'No se pudieron cargar los avisos locales.';
      list.textContent = '';
      const errLi = document.createElement('li');
      errLi.className = 'muted-note';
      errLi.textContent = 'Intenta recargar la página si acabas de actualizar la aplicación.';
      list.append(errLi);
    }
  }

  void loadAvisos();

  section.append(introCard, listCard);
  return section;
}
