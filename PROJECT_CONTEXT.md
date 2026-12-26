# PROJECT_CONTEXT — Kit Escudo Ciudadano

- **Nombre completo:** Kit Escudo Ciudadano
- **Nombre breve (boca a boca):** Escudo Ciudadano
- **PWA `short_name`:** Kit Escudo
- **Repositorio:** kit-escudo-ciudadano
- **Licencia:** GNU General Public License v3.0 (GPL-3.0)
- **Aviso obligatorio:** Proyecto independiente y de código abierto (no gubernamental).
- **Última actualización:** 2026-12-26
- **Fase actual:** Fase 5 completada — v0.1.0 verificada en navegador local y lista para pruebas finales en móvil real, VM Windows y publicación en GitHub

## Misión
Herramienta de autodefensa digital abierta, gratuita, sin registro y pensada para ciudadanos poco técnicos en español. Combina la activación guiada de defensas nativas gratuitas con utilidades que se ejecutan en local dentro del propio dispositivo.

## Alcance congelado (V1)
1. **PWA estática sin backend** (Vite + TypeScript + CSS minimalista, mínimas dependencias):
   - **Guía DNS cifrado (3 toques):** Cloudflare `1.1.1.2` / `1.0.0.2` / `2606:4700:4700::1112` (`security.cloudflare-dns.com`) más alternativa reversible documentada y pasos para volver a DNS automático en Android, iOS y Windows.
   - **Protector de DNI local + registro cifrado de entregas:** procesado con `Canvas API` (escala de grises, recorte/censura por trámite —Hotel, Alquiler, Paquetería, Personalizado— y marca de agua diagonal con destinatario y fecha). Historial opcional en `IndexedDB` cifrado con `Web Crypto API` (AES-GCM + PBKDF2), exportar/importar copia cifrada y aviso visible de pérdida si se borran datos del navegador o se cambia de móvil sin backup.
   - **Verificador local de enlaces y QR:** lectura por cámara (`BarcodeDetector` + fallback local ligero) y entrada de URL con heurística en cliente (IP directa, Punycode/IDN, homógrafos, acortadores, subdominios trampa), cruzado con `public/data/es/dominios.json` y `public/data/es/patrones.json`. Sin servidor: acortadores o dominios desconocidos deben marcarse en **Amarillo**.
   - **Panel de avisos recientes:** lectura de `public/data/es/avisos.json` (mismo origen `'self'`) mostrando título, fecha y enlace literal oficial de INCIBE.
2. **Actualización automática segura de DATOS (no de código):**
   - GitHub Actions (`schedule`) en repositorio público ejecuta `scripts/update_incibe.py` sobre `https://www.incibe.es/ciudadania/avisos/feed`, valida URLs/texto plano y publica `public/data/es/avisos.json`.
3. **Blindaje reversible de Windows (PowerShell auditable):**
   - Scripts en `windows/` que aplican una línea base conservadora de Microsoft Defender (Network Protection, Controlled Folder Access en modo auditoría inicial y reglas ASR seguras identificadas por GUID), comprobando antes versión de SO, permisos de administrador, antivirus de terceros, políticas GPO/MDM y Tamper Protection. Incluye respaldo JSON local previo, script de restauración y `SHA256SUMS.txt`.

## Fuera de alcance en V1 (registrar solo en ROADMAP.md)
- Backend propio, cuentas, registro, telemetría o analítica.
- Código ofensivo, hack-back o inundación masiva de datos.
- Sysmon nativo, YARA-X, servidor DNS propio gestionado, apps nativas de tienda y Modo Cuidador conectado.
- Binarios `.exe` sin firma digital (en V1 solo scripts `.ps1` auditables con suma SHA-256).

## Reglas duras de seguridad y lenguaje
- Política CSP estricta en HTML (sin `connect-src` a terceros; solo `'self'`, y `data:`/`blob:` donde Canvas/PWA lo necesite).
- Nunca usar `innerHTML` con datos externos o JSON; usar `textContent`.
- Prohibido `iex (irm ...)` o cualquier descarga y ejecución silenciosa de código remoto.
- Lenguaje de semáforo (**Verde / Amarillo / Rojo**), tono sereno (sin estética hacker) y sin jerga innecesaria.
- Nunca prometer "Seguro garantizado": usar **"Sin señales conocidas de peligro"**.
- Aclarar siempre que el proyecto es **independiente y no gubernamental**, y no inventar resúmenes ni ejecutar HTML en avisos de INCIBE.