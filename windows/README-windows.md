# Blindaje reversible de Windows Defender (Scripts auditables)

> Proyecto independiente y de código abierto (no gubernamental). **Nunca uses comandos remotos tipo `iex (irm ...)`**: descarga los archivos, léelos y comprueba su suma SHA-256 antes de ejecutarlos.

## Avisos previos obligatorios

- **Windows SmartScreen:** al ser scripts `.ps1` sin firma digital comercial en V1, Windows o tu navegador pueden mostrar un aviso de editor desconocido (*SmartScreen*). Revisa el código fuente con el Bloc de notas antes de continuar.
- **Pruebas previas recomendadas:** aunque la configuración es conservadora, se recomienda probar primero con `-WhatIf` o en una máquina virtual / tras crear un Punto de Restauración de Windows.
- **Antivirus de terceros o equipos de empresa:** si usas otro antivirus activo o el equipo está gestionado por GPO/MDM corporativa, Microsoft Defender puede ignorar o revertir estos ajustes.

---

## 1. Verificar la integridad (SHA-256)

Abre PowerShell dentro de la carpeta `windows\` y comprueba que los hashes coinciden exactamente con `SHA256SUMS.txt`:

```powershell
Get-FileHash .\blindaje-defender.ps1, .\restaurar-defender.ps1, .\README-windows.md -Algorithm SHA256
Get-Content .\SHA256SUMS.txt
```

Si algún hash no coincide exactamente, **no ejecutes el script**.

---

## 2. Simular antes de aplicar (`-WhatIf`)

Abre **PowerShell como Administrador** en la carpeta `windows\` y haz una prueba en seco (no modifica nada):

```powershell
.\blindaje-defender.ps1 -WhatIf
```

---

## 3. Aplicar el blindaje conservador

```powershell
.\blindaje-defender.ps1
```

Qué hace exactamente:
1. Comprueba Windows 10/11, antivirus de terceros, políticas GPO/MDM y Tamper Protection.
2. Guarda un respaldo JSON local (`defender-backup-AAAAMMDD-HHMMSS.json`) con el estado previo exacto.
3. Activa **Network Protection** (`Enabled`).
4. Activa **Controlled Folder Access** en modo **AuditMode** (registra eventos sin bloquear tus programas cotidianos).
5. Activa **7 reglas ASR conservadoras** identificadas por GUID estable de Microsoft (Office, correo web, LSASS, WMI y Adobe Reader).

---

## 4. Restaurar el estado original (Rollback)

Si quieres revertir exactamente los cambios aplicados:

```powershell
.\restaurar-defender.ps1 -WhatIf
.\restaurar-defender.ps1
```

También puedes indicar un archivo concreto con `-BackupPath .\defender-backup-...json`.
