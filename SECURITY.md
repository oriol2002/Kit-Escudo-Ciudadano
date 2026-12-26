# Política de Seguridad — Kit Escudo Ciudadano

> Proyecto independiente y de código abierto (no gubernamental), bajo licencia GPL-3.0.

## 1. Modelo de confianza y garantías de diseño

Kit Escudo Ciudadano está diseñado para minimizar la superficie de ataque y evitar depender de servidores propios:

- **Sin backend, sin cuentas y sin analítica:** la aplicación web es 100 % estática. No recoge direcciones IP en una base de datos propia, no instala cookies de seguimiento y no envía eventos de uso.
- **Política de Seguridad de Contenidos (CSP) estricta:** `index.html` restringe scripts, estilos, conexiones y manifiestos a `'self'` (`connect-src 'self'`, `script-src 'self'`, `style-src 'self'`, `object-src 'none'`), permitiendo únicamente `data:` y `blob:` en imágenes y medios para que el procesado local con Canvas y la cámara funcionen sin salir del dispositivo.
- **Prevención de XSS en el cliente:** está prohibido usar `innerHTML` con datos externos, entradas de usuario o JSON estático; toda salida textual debe insertarse con `textContent`.
- **Procesado local de documentos:** el Protector de DNI trabaja exclusivamente en memoria del navegador mediante `Canvas API`. Si el usuario activa el historial cifrado opcional, los metadatos se cifran en cliente con `Web Crypto API` (AES-GCM + PBKDF2) antes de guardarse en `IndexedDB`.
- **Validación estricta de avisos públicos (Fase 3):** el script de actualización leerá únicamente el feed oficial de INCIBE (`https://www.incibe.es/ciudadania/avisos/feed`), evitará vulnerabilidades XML/XXE, saneará todo a texto plano, validará que los enlaces pertenezcan a `https://www.incibe.es/` y realizará escritura atómica para no corromper `avisos.json`.
- **Scripts de Windows auditables y reversibles (Fase 4):** prohibido cualquier patrón de ejecución remota (`iex`, `irm`, descargas silenciosas). Todo script en `windows/` requerirá revisión previa del usuario, verificación de hash con `windows/SHA256SUMS.txt`, copia de seguridad JSON del estado anterior y script de restauración.

## 2. Limitaciones conocidas (transparencia)

- **Nunca "Seguro garantizado":** las heurísticas locales de enlaces, QR y avisos solo pueden indicar **"Sin señales conocidas de peligro"** (Verde), **Precaución** (Amarillo) o **Riesgo probable** (Rojo). Un enlace desconocido o nuevo sin historial puede no ser detectado.
- **Pérdida de historial local sin copia de seguridad:** si el usuario borra los datos del navegador, cambia de dispositivo o olvida la contraseña de la bóveda local de DNI, los registros cifrados no son recuperables porque no existe copia en la nube.
- **Limitaciones de meta-CSP en alojamiento estático:** GitHub Pages no permite definir cabeceras HTTP `Content-Security-Policy` ni `X-Frame-Options` personalizadas por archivo; por ello la CSP se aplica mediante etiqueta `<meta http-equiv="Content-Security-Policy">` en `index.html`. Directivas como `frame-ancestors` no tienen efecto en etiquetas `<meta>`.
- **SmartScreen en Windows:** los scripts `.ps1` sin firma comercial en V1 pueden mostrar avisos de Microsoft Defender SmartScreen; por eso se entregan en texto claro auditable junto con `SHA256SUMS.txt`.

## 3. Cómo reportar una vulnerabilidad

Si encuentras un fallo de seguridad (por ejemplo, un posible XSS, una brecha en la CSP, un problema de cifrado en la bóveda local o un error peligroso en los scripts de Windows):

1. **No publiques un exploit activo en abierto** si puede poner en riesgo a personas usuarias antes de corregirlo.
2. Si el repositorio dispone de **GitHub Security Advisories** privados (*Report a vulnerability* en la pestaña *Security*), utilízalo como vía preferente.
3. Si no está habilitado o no tienes acceso, abre un *Issue* descriptivo sin incluir datos personales ni payloads destructivos, indicando archivo, pasos para reproducir e impacto estimado.
