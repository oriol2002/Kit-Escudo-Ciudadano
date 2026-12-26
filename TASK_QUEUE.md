# TASK_QUEUE — Cola de tickets (Antigravity <-> Claude Code Desktop)

Estados válidos: `PENDIENTE` | `EN_CURSO (Claude Code)` | `LISTO_PARA_REVISION` | `CERRADO`

---

## T-01 · Bóveda local cifrada para historial de entregas de DNI
- **Estado:** `LISTO_PARA_REVISION`
- **Responsable:** Antigravity / Claude Code Desktop (implementado y probado con `node --test`; listo para revisión independiente si se desea)
- **Objetivo:** Implementar el almacenamiento opcional cifrado en `IndexedDB` usando `Web Crypto API` (AES-GCM 256 + derivación PBKDF2 con sal aleatoria e iteraciones robustas) y funciones de exportar/importar copia cifrada en JSON.
- **Archivos permitidos:** `src/modules/dni-vault/storage.ts`, `src/modules/dni-vault/crypto.ts` (y tests unitarios en la misma carpeta).
- **Archivos prohibidos:** `src/ui/**`, `windows/**`, `scripts/**`, `.github/**`, `ROADMAP.md`.
- **Restricciones:** Sin librerías criptográficas externas; sin guardar la contraseña en `localStorage`; manejo limpio de contraseña incorrecta y archivo de backup corrupto; aviso documentado de pérdida si se olvida la contraseña.
- **Criterios de aceptación:** Crear, listar, borrar y exportar/importar registros (destinatario, trámite, campos censurados, fecha, sin obligar a guardar la imagen completa) con pruebas unitarias passing y compatibilidad CSP `'self'`.

---

## T-02 · Script seguro de actualización RSS de INCIBE
- **Estado:** `LISTO_PARA_REVISION`
- **Responsable:** Antigravity / Claude Code Desktop (implementado y probado con `unittest` offline; listo para revisión independiente si se desea)
- **Objetivo:** Crear `scripts/update_incibe.py` para leer `https://www.incibe.es/ciudadania/avisos/feed`, sanear los campos a texto plano y actualizar `public/data/es/avisos.json` de forma atómica.
- **Archivos permitidos:** `scripts/update_incibe.py`, `scripts/test_update_incibe.py` (y `public/data/es/avisos.json` solo como ejemplo válido vacío/inicial si hace falta).
- **Archivos prohibidos:** `src/**`, `windows/**`, `ROADMAP.md`.
- **Restricciones:** Evitar XXE (preferir `defusedxml` si se documenta dependencia mínima o parseo XML seguro sin entidades externas), límite de tamaño/timeout en HTTP, validar host exacto `https://www.incibe.es/`, deduplicar y limitar a los últimos 20–30 avisos, conservar el `avisos.json` previo si el feed falla o llega vacío. Solo título, fecha y URL literal (sin resúmenes inventados ni HTML).
- **Criterios de aceptación:** Tests offline con XML válido, XML malformado, enlace malicioso (`javascript:` / dominio externo) y feed vacío pasando correctamente.

---

## T-03 · Blindaje reversible de Windows Defender (PowerShell)
- **Estado:** `LISTO_PARA_REVISION`
- **Responsable:** Antigravity / Claude Code Desktop (implementado, AST PowerShell 5.1 validado y `SHA256SUMS.txt` generado; pendiente de prueba en VM Windows)
- **Objetivo:** Escribir `windows/blindaje-defender.ps1`, `windows/restaurar-defender.ps1` y documentación de verificación/rollback en `windows/README-windows.md`, más generación reproducible de `windows/SHA256SUMS.txt`.
- **Archivos permitidos:** `windows/blindaje-defender.ps1`, `windows/restaurar-defender.ps1`, `windows/README-windows.md`, `windows/SHA256SUMS.txt`.
- **Archivos prohibidos:** `src/**`, `scripts/**`, `public/**`, `ROADMAP.md`.
- **Restricciones:** `#Requires -Version 5.1` y `#Requires -RunAsAdministrator`; `CmdletBinding(SupportsShouldProcess)`; comprobar Windows 10/11, antivirus de terceros activo, políticas GPO/MDM y estado de Tamper Protection; guardar respaldo JSON local del estado previo antes de modificar nada; activar `Network Protection`, `Controlled Folder Access` en `AuditMode` inicial y reglas ASR conservadoras únicamente por GUID documentado (sin romper herramientas cotidianas); cero `iex`/`irm` o descargas remotas.
- **Criterios de aceptación:** Sintaxis validada (compatible con PowerShell 5.1), modo `-WhatIf` seguro, restauración revierte exactamente los valores guardados en el respaldo JSON y README advierte sobre posibles avisos de SmartScreen y pruebas previas.

---

## T-04 · Auditoría de seguridad previa a v0.1.0
- **Estado:** `LISTO_PARA_REVISION`
- **Responsable:** Antigravity / Claude Code Desktop (auditoría documentada en `SECURITY_AUDIT_v0.1.0.md` y checklist en `CHECKLIST_PRUEBAS_v0.1.0.md`; disponible para segunda pasada en Claude Code Desktop)
- **Objetivo:** Auditar todo el repositorio antes del primer release público (`v0.1.0`) y reportar hallazgos priorizados.
- **Archivos permitidos:** Solo lectura (no editar código salvo que el usuario lo autorice en un ticket de corrección); añadir informe en el propio cierre del ticket o en `SECURITY_AUDIT_v0.1.0.md`.
- **Checklist:** Posibles XSS / `innerHTML`, eficacia real de la CSP en `index.html` y GitHub Pages, dependencias y permisos de `.github/workflows/*.yml`, ausencia de secretos/telemetría, parseo XML seguro, riesgos de falsos positivos en PowerShell, presencia del aviso "no gubernamental" y ausencia de promesas como "Seguro garantizado".
- **Criterios de aceptación:** Lista ordenada (`Crítico / Alto / Medio / Bajo`) con archivo, línea aproximada y corrección mínima propuesta.