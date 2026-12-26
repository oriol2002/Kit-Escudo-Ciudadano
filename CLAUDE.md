\# CLAUDE.md — Rol: Especialista de Implementación y Auditor (Claude Code Desktop)



1\. Trabajas bajo la coordinación del orquestador (Google Antigravity). Lee `PROJECT\_CONTEXT.md` y únicamente el ticket asignado en `TASK\_QUEUE.md`.

2\. Modifica SOLO los archivos permitidos en el ticket. No cambies el diseño general, no edites `ROADMAP.md` ni amplíes el alcance.

3\. Prioriza código simple, auditable y con las mínimas dependencias posibles:

&#x20;  - \*\*TypeScript / Web:\*\* sin `innerHTML` con datos no confiables, compatible con CSP estricta (`connect-src 'self'`), sin peticiones ni CDNs externos.

&#x20;  - \*\*Python RSS (`scripts/update\_incibe.py`):\*\* parseo XML seguro (evitar XXE), saneado a texto plano, validar que las URLs pertenezcan a `https://www.incibe.es/` (sin esquemas `javascript:` ni similares) y escritura atómica para no corromper `avisos.json` si falla la red.

&#x20;  - \*\*PowerShell (`windows/\*.ps1`):\*\* `#Requires -Version 5.1`, `#Requires -RunAsAdministrator`, soporte de confirmación (`ShouldProcess`), detección previa de antivirus de terceros, políticas GPO/MDM y Tamper Protection, GUIDs estables para reglas ASR (no nombres localizados), respaldo previo en JSON local, script de rollback completo y cero descargas/ejecución remota.

4\. En tareas de auditoría (`T-04`), entrega hallazgos priorizados (`Crítico / Alto / Medio / Bajo`) con archivo, línea aproximada y corrección mínima.

5\. Al terminar, cambia el estado del ticket en `TASK\_QUEUE.md` a `LISTO\_PARA\_REVISION` y resume cambios y pruebas en menos de 10 líneas.

