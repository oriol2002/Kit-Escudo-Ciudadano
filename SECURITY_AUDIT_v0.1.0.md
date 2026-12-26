# Auditoría de Seguridad previa a v0.1.0 (`T-04`)

- **Proyecto:** Kit Escudo Ciudadano (`v0.1.0`)
- **Fecha:** 2026-12-26
- **Alcance revisado:** `index.html`, `dist/index.html`, `public/manifest.webmanifest`, `public/sw.js`, `public/data/es/*.json`, `src/**/*.ts`, `scripts/update_incibe.py`, `scripts/test_update_incibe.py`, `.github/workflows/*.yml`, `windows/*.ps1`, `windows/README-windows.md`, `windows/SHA256SUMS.txt`, `README.md`, `SECURITY.md`, `ROADMAP.md`.

---

## Resumen de verificación ejecutada

- **Compilación y tipos (`npm run build`):** `tsc --noEmit` + `vite build` superados (`0` errores; 14 módulos transformados; sin código inline en `dist/index.html`).
- **Tests TypeScript (`npm test`):** `10/10` pruebas superadas en `node --test` (bóveda Web Crypto AES-GCM + PBKDF2 y motor heurístico de enlaces/QR).
- **Tests Python y sincronización en vivo (`python -m unittest -v scripts/test_update_incibe.py` + `python scripts/update_incibe.py`):** `4/4` pruebas offline superadas y prueba en vivo exitosa contra `https://www.incibe.es/ciudadania/avisos/feed` (10 avisos reales saneados en `public/data/es/avisos.json`).
- **Verificación en navegador real (`vite preview`, escritorio y móvil `390x844`):** `0` errores de JavaScript, `0` violaciones de CSP, `0` peticiones a terceros (todas las peticiones estrictamente a mismo origen `'self'`), comprobación interactiva de las 4 pestañas, bóveda cifrada y semáforo Verde / Amarillo / Rojo. Además se corrigió el limpiado de la lista visible si se introduce una contraseña incorrecta tras haber abierto la bóveda.
- **Service Worker (`public/sw.js`):** caché offline limitada estrictamente a peticiones `GET` del mismo origen (`url.origin === self.location.origin`).
- **PowerShell 5.1 AST y sumas (`windows/`):** sintaxis válida sin errores de parseo en `blindaje-defender.ps1` y `restaurar-defender.ps1`; coincidencia exacta de los 3 hashes en `windows/SHA256SUMS.txt`.
- **Escaneo estático de código fuente (`src/`, `index.html`, `scripts/`, `windows/`):**
  - `0` usos de `innerHTML`, `outerHTML`, `eval(`, `document.write`.
  - `0` usos ejecutables de `Invoke-Expression`, `iex`, `irm`.
  - `0` dependencias de runtime en `package.json` (solo `vite` y `typescript` en `devDependencies`).

---

## Hallazgos priorizados

### Crítico
Ninguno detectado.

### Alto
Ninguno detectado.

### Medio

1. **GitHub Pages no permite cabeceras HTTP de seguridad personalizadas (`frame-ancestors`)**
   - **Archivo:** [index.html](file:///c:/Users/oriol/Documents/Personal/APPs/kit-escudo-ciudadano/index.html) (líneas 6–9) y [SECURITY.md](file:///c:/Users/oriol/Documents/Personal/APPs/kit-escudo-ciudadano/SECURITY.md) (línea 20).
   - **Detalle:** La CSP se entrega por etiqueta `<meta http-equiv="Content-Security-Policy">`, donde directivas como `frame-ancestors 'none'` son ignoradas por los navegadores. La ejecución de scripts, estilos y conexiones queda restringida a `'self'` correctamente, pero el embedding en iframes no puede bloquearse desde GitHub Pages puro sin proxy.
   - **Corrección mínima / mitigación:** Documentado en `SECURITY.md`. No requiere cambios para V1 sin backend; si en el futuro se usa un CDN o servidor propio con cabeceras HTTP, añadir `Content-Security-Policy` por cabecera con `frame-ancestors 'none'`.

2. **`BarcodeDetector` no está disponible en todos los navegadores móviles (p. ej. iOS Safari / Firefox)**
   - **Archivo:** [src/modules/link-checker/view.ts](file:///c:/Users/oriol/Documents/Personal/APPs/kit-escudo-ciudadano/src/modules/link-checker/view.ts) (líneas 11–14, 187–194, 240–246).
   - **Detalle:** Para mantener cero dependencias externas y bundle mínimo en V1, el lector QR nativo depende de `window.BarcodeDetector`. En navegadores sin soporte, el botón de cámara y el selector de captura avisan claramente y remiten a pegar la URL leída por la cámara nativa del sistema.
   - **Corrección mínima:** Mitigado con mensaje claro sin fallo silencioso. En V1.1 puede valorarse un decodificador WASM/JS puro local auditado si se prioriza soporte directo en iOS Safari.

### Bajo

3. **Zonas automáticas de censura de DNI dependientes del encuadre de la foto**
   - **Archivo:** [src/modules/dni-protector/processor.ts](file:///c:/Users/oriol/Documents/Personal/APPs/kit-escudo-ciudadano/src/modules/dni-protector/processor.ts) (líneas 12–34).
   - **Detalle:** Los rectángulos por plantilla usan coordenadas normalizadas para un DNI horizontal encuadrado en el marco. Si la persona sube una foto vertical o con mucho margen alrededor, las cajas predefinidas pueden desplazarse respecto a los datos reales.
   - **Corrección mínima ya aplicada:** La UI avisa explícitamente (*"orientativas; ajusta dibujando abajo si tu foto está recortada distinto"*) y permite dibujar rectángulos negros manuales con el dedo o ratón sobre la vista previa antes de descargar.

4. **Comportamiento real de `Remove-MpPreference` / `Set-MpPreference` bajo Tamper Protection o sin reglas previas**
   - **Archivo:** [windows/blindaje-defender.ps1](file:///c:/Users/oriol/Documents/Personal/APPs/kit-escudo-ciudadano/windows/blindaje-defender.ps1) (líneas 94–118) y [windows/restaurar-defender.ps1](file:///c:/Users/oriol/Documents/Personal/APPs/kit-escudo-ciudadano/windows/restaurar-defender.ps1) (líneas 56–77).
   - **Detalle:** La sintaxis AST en PowerShell 5.1 es válida, pero no se ha ejecutado en vivo con privilegios de administrador en este entorno ni contra una máquina virtual Windows con distintas ediciones (Home vs Pro). Algunas versiones de Windows Home o políticas corporativas pueden restringir determinados parámetros de `Set-MpPreference`.
   - **Corrección mínima:** Ejecutar obligatoriamente la prueba en máquina virtual descrita en [CHECKLIST_PRUEBAS_v0.1.0.md](file:///c:/Users/oriol/Documents/Personal/APPs/kit-escudo-ciudadano/CHECKLIST_PRUEBAS_v0.1.0.md) antes de publicar el tag `v0.1.0`.

5. **Catálogo local de dominios verificado (`63` entradas)**
   - **Archivo:** [public/data/es/dominios.json](file:///c:/Users/oriol/Documents/Personal/APPs/kit-escudo-ciudadano/public/data/es/dominios.json).
   - **Estado:** Todas las entradas oficiales han sido contrastadas y marcadas como `"verificado"` (incluyendo `digimobil.es`, `correosexpress.es`, `unicajabanco.es`, `yoigo.com`, `educacionfpydeportes.gob.es`, `consumo.gob.es` y `dsca.gob.es`, retirando los dominios obsoletos). El comportamiento de `"pendiente_de_verificar"` -> Amarillo sigue cubierto en las pruebas unitarias.

---

## Verificación de reglas innegociables

- [x] Aviso *"Proyecto independiente y de código abierto (no gubernamental)"* visible en cabecera de `index.html` y arriba de `README.md`.
- [x] `public/manifest.webmanifest` tiene `name = "Kit Escudo Ciudadano"` y `short_name = "Kit Escudo"`.
- [x] Cero backend propio, cero cuentas, cero analítica/telemetría.
- [x] Sin promesas de seguridad absoluta en la interfaz ni en documentación (usa *"Sin señales conocidas de peligro"*).
- [x] Permisos mínimos en workflows: `contents: write` aislado únicamente en `.github/workflows/update-avisos.yml`.
- [x] Todo lo fuera de V1 anotado exclusivamente en `ROADMAP.md`.
