# Checklist de Pruebas Manuales — Release `v0.1.0`

Ejecuta estas comprobaciones en dispositivos reales antes de anunciar públicamente la versión `v0.1.0`.

---

## 1. Pruebas en móvil real (Android Chrome y/o iOS Safari)

Sirve `dist/` por HTTPS (por ejemplo en GitHub Pages o túnel seguro local; recuerda que `Web Crypto` y cámara requieren HTTPS o `localhost`).

- [x] **Cabecera y diseño móvil (`390x844` verificados en navegador):**
  - Verificar que el aviso *"Proyecto independiente y de código abierto (no gubernamental)"* se lee sin recortes y sin desbordamiento horizontal.
  - [ ] Instalar/añadir a pantalla de inicio en un móvil físico y confirmar que el icono y el nombre corto aparecen como **Kit Escudo** (y probar funcionamiento sin conexión vía `sw.js`).
- [x] **Red y consola (verificado en navegador local):**
  - Confirmar **cero errores de CSP**, **cero errores JS** y **cero peticiones salientes a dominios de terceros**.
- [x] **Guía DNS cifrado (verificado en navegador local):**
  - Alternancia de botones **Android**, **iPhone / iPad** y **Windows 10/11** y presencia de `security.cloudflare-dns.com` y `1.1.1.2`.
  - [ ] Probar en un Android/Windows real la activación de DNS cifrado y la vuelta a **Automático**.
- [ ] **Protector de DNI + Bóveda cifrada (parcialmente verificado):**
  - [x] Guardar entrega en bóveda, rechazar contraseña incorrecta y vaciar bóveda verificados en navegador local.
  - [ ] Cargar una foto real en móvil físico, dibujar rectángulo negro con el dedo, descargar PNG y probar exportar/importar copia cifrada `.json`.
- [x] **Verificador de enlaces y QR (lógica verificada en navegador; cámara pendiente en móvil físico):**
  - [x] `https://sede.agenciatributaria.gob.es/` -> **VERDE — Sin señales conocidas de peligro**.
  - [x] `https://bit.ly/prueba` -> **AMARILLO**.
  - [x] `http://192.168.1.50/multa` -> **ROJO**.
  - [ ] En Android Chrome físico, probar **Escanear QR con cámara** y comprobar que se apaga al cambiar de pestaña; en iOS Safari, verificar el aviso de fallback manual.
- [x] **Avisos INCIBE (verificado en vivo):**
  - Carga `./data/es/avisos.json` con los 10 avisos reales sincronizados desde INCIBE.

---

## 2. Pruebas en máquina virtual Windows 10 / Windows 11

Usa una instantánea limpia de VM antes de ejecutar nada.

- [ ] **Verificación SHA-256:**
  - En PowerShell dentro de `windows\`:
    - `Get-FileHash .\blindaje-defender.ps1, .\restaurar-defender.ps1, .\README-windows.md -Algorithm SHA256`
    - Comparar cada hash con `Get-Content .\SHA256SUMS.txt` y confirmar coincidencia exacta.
- [ ] **Simulación en seco (`-WhatIf`):**
  - Abrir PowerShell **como Administrador** y ejecutar `.\blindaje-defender.ps1 -WhatIf`.
  - Confirmar que muestra las acciones previstas sin crear archivo ni cambiar la configuración real de Defender (`Get-MpPreference` sin cambios).
- [ ] **Aplicación del blindaje:**
  - Ejecutar `.\blindaje-defender.ps1`.
  - Confirmar que genera `defender-backup-AAAAMMDD-HHMMSS.json` con los valores previos reales.
  - Verificar con `Get-MpPreference`:
    - `EnableNetworkProtection` = `1` (`Enabled`)
    - `EnableControlledFolderAccess` = `2` (`AuditMode`)
    - `AttackSurfaceReductionRules_Ids` contiene los 7 GUIDs configurados.
  - Abrir apps cotidianas (navegador, editor, Office si hay) para comprobar que no hay bloqueos inesperados.
- [ ] **Restauración completa (Rollback):**
  - Ejecutar `.\restaurar-defender.ps1 -WhatIf` y luego `.\restaurar-defender.ps1`.
  - Confirmar con `Get-MpPreference` que `EnableNetworkProtection`, `EnableControlledFolderAccess` y las reglas ASR vuelven exactamente al estado anterior al script.

---

## 3. Verificación en GitHub (al subir el repositorio)

- [ ] Activar **GitHub Pages** desde *GitHub Actions* en Settings > Pages.
- [ ] Lanzar manualmente **Desplegar PWA en GitHub Pages** y comprobar que publica sin errores.
- [ ] Lanzar manualmente **Actualizar avisos de INCIBE** en la pestaña *Actions* y verificar que rellena `public/data/es/avisos.json` con avisos reales de `https://www.incibe.es/` y vuelve a desplegar Pages.
