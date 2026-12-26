# Hoja de Ruta (ROADMAP) — Kit Escudo Ciudadano

> Proyecto independiente y de código abierto (no gubernamental).

## Fases de la versión V1 (alcance congelado)

- **Fase 0 — Esqueleto y confianza (completada):**
  - Estructura Vite + TypeScript estricto y CSS minimalista sin dependencias externas.
  - `LICENSE` (GPL-3.0), `.gitignore`, `README.md` (ciudadanos + técnicos), `SECURITY.md`, `ROADMAP.md`.
  - `public/manifest.webmanifest` (`Kit Escudo Ciudadano` / `Kit Escudo`), CSP estricta en `index.html` y workflow de despliegue en GitHub Pages.
- **Fase 1 — Núcleo sin riesgo:**
  - Shell PWA móvil-first.
  - Guía interactiva de DNS cifrado (Cloudflare `1.1.1.2` / `1.0.0.2` / `2606:4700:4700::1112` y `security.cloudflare-dns.com`) con alternativa reversible para Android, iOS y Windows.
  - Protector de DNI local en `Canvas` (escala de grises, censura por trámite y marca de agua diagonal).
  - Bóveda local cifrada opcional en `IndexedDB` + `Web Crypto API` (Ticket `T-01`).
- **Fase 2 — Verificador local de enlaces y QR:**
  - Lector QR por cámara con fallback local y análisis heurístico en cliente (IP directa, Punycode/IDN, homógrafos, acortadores, subdominios trampa).
  - Listas locales `public/data/es/dominios.json` y `public/data/es/patrones.json` (acortadores y desconocidos en Amarillo).
- **Fase 3 — Autoactualización segura de avisos:**
  - Script `scripts/update_incibe.py` + tests offline (Ticket `T-02`).
  - Workflow `.github/workflows/update-avisos.yml` cada 12 horas para actualizar únicamente `public/data/es/avisos.json`.
- **Fase 4 — Windows auditable:**
  - Scripts PowerShell reversibles de Microsoft Defender (`windows/blindaje-defender.ps1`, `windows/restaurar-defender.ps1`, `windows/README-windows.md` y `windows/SHA256SUMS.txt`, Ticket `T-03`).
- **Fase 5 — Auditoría y lanzamiento `v0.1.0`:**
  - Auditoría de seguridad completa del repositorio (Ticket `T-04`), correcciones finales y checklist de pruebas manuales en móvil real y máquina virtual Windows.

---

## Fuera de alcance en V1 (no implementar todavía)

Los siguientes elementos quedan **explícitamente excluidos de V1** y no deben desarrollarse hasta completar, auditar y estabilizar la V1:

- **Sysmon nativo** y recolección avanzada de telemetría de eventos en Windows.
- **YARA-X** u otros motores locales de escaneo profundo de ficheros.
- **Servidor DNS propio gestionado** o infraestructura de resolución mantenida por el proyecto.
- **Aplicaciones nativas de tienda** (Google Play / Apple App Store / Microsoft Store).
- **Modo Cuidador conectado** (supervisión o alertas remotas para familiares).
- **Binarios `.exe` firmados digitalmente** (en V1 solo scripts `.ps1` auditables con suma SHA-256).

### Exclusiones permanentes de principio

- Sin backend propio, cuentas de usuario, registro, telemetría ni analítica.
- Sin acciones ofensivas, hack-back ni generación de tráfico masivo.
- Sin descarga y ejecución remota silenciosa (`iex` / `irm`).
