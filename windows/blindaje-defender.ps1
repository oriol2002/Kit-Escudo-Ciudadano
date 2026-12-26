#Requires -Version 5.1
#Requires -RunAsAdministrator
<#
.SYNOPSIS
    Aplica una linea base conservadora y reversible de Microsoft Defender en Windows 10/11.
.DESCRIPTION
    Comprueba requisitos previos (SO, antivirus de terceros, politicas GPO/MDM y Tamper Protection),
    guarda un respaldo JSON local con el estado anterior y activa Network Protection,
    Controlled Folder Access en modo auditoria (AuditMode) y reglas ASR conservadoras por GUID.
    No descarga codigo remoto ni ejecuta nada externo.
.PARAMETER BackupPath
    Ruta del archivo JSON donde se guardara el estado previo antes de realizar cambios.
.EXAMPLE
    .\blindaje-defender.ps1 -WhatIf
.EXAMPLE
    .\blindaje-defender.ps1
#>
[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
param(
    [Parameter()]
    [string]$BackupPath = (Join-Path -Path $PSScriptRoot -ChildPath ("defender-backup-{0}.json" -f (Get-Date -Format 'yyyyMMdd-HHmmss')))
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# Reglas ASR conservadoras identificadas por GUID estable oficial de Microsoft Defender
$ConservativeAsrRules = @(
    @{ Id = 'D4F940AB-401B-4EFC-AADC-AD5F3C50688A'; Name = 'Bloquear procesos secundarios en aplicaciones Office' },
    @{ Id = '3B576869-A4EC-4529-8536-B80A7769E899'; Name = 'Bloquear creacion de contenido ejecutable desde Office' },
    @{ Id = '75668C1F-73B5-4CF0-BB93-3ECF5CB7CC84'; Name = 'Bloquear inyeccion de codigo desde Office' },
    @{ Id = 'BE9BA2D9-53EA-4CDC-84E5-9B1EEEE46550'; Name = 'Bloquear contenido ejecutable desde correo electronico y webmail' },
    @{ Id = '9E6C4E1F-7D60-472F-BA1A-A39EF669E4B2'; Name = 'Bloquear robo de credenciales del subsistema LSASS' },
    @{ Id = 'E6DB77E5-3DF2-4CF1-B95A-636979351E5B'; Name = 'Bloquear persistencia mediante suscripciones de eventos WMI' },
    @{ Id = '7674BA52-37EB-4A4F-A9A1-F0F9A1619A2C'; Name = 'Bloquear creacion de procesos secundarios desde Adobe Reader' }
)

Write-Host '=== Kit Escudo Ciudadano - Blindaje reversible de Windows Defender ===' -ForegroundColor Cyan

# 1. Comprobar version de Windows (10 u 11)
$osVersion = [System.Environment]::OSVersion.Version
if ($osVersion.Major -lt 10) {
    throw "Este script requiere Windows 10 o Windows 11. Version detectada: $($osVersion.ToString())."
}

# 2. Comprobar cmdlets de Defender disponibles
if (-not (Get-Command -Name Get-MpPreference -ErrorAction SilentlyContinue) -or
    -not (Get-Command -Name Set-MpPreference -ErrorAction SilentlyContinue)) {
    throw 'No se encontraron los cmdlets de Microsoft Defender (Get-MpPreference / Set-MpPreference).'
}

# 3. Comprobar antivirus de terceros registrado en SecurityCenter2
$thirdPartyAv = @()
try {
    $avProducts = Get-CimInstance -Namespace 'root\SecurityCenter2' -ClassName 'AntiVirusProduct' -ErrorAction Stop
    foreach ($av in $avProducts) {
        if ($av.displayName -and ($av.displayName -notlike '*Windows Defender*') -and ($av.displayName -notlike '*Microsoft Defender*')) {
            $thirdPartyAv += $av.displayName
        }
    }
} catch {
    Write-Warning 'No se pudo consultar SecurityCenter2 para verificar antivirus de terceros.'
}

if ($thirdPartyAv.Count -gt 0) {
    Write-Warning ("Se detectaron otros antivirus instalados: {0}. Si estan activos, pueden desactivar o ignorar ajustes de Microsoft Defender." -f ($thirdPartyAv -join ', '))
}

# 4. Comprobar politicas GPO / MDM de Defender
$policyPaths = @(
    'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender',
    'HKLM:\SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\ASR'
)
$hasPolicies = $false
foreach ($regPath in $policyPaths) {
    if (Test-Path -Path $regPath) {
        $hasPolicies = $true
    }
}
if ($hasPolicies) {
    Write-Warning 'Existen politicas de grupo (GPO/MDM) de Windows Defender en el equipo. Un entorno gestionado puede sobrescribir estos cambios.'
}

# 5. Comprobar Tamper Protection y estado actual
$mpStatus = Get-MpComputerStatus
if ($mpStatus.PSObject.Properties['IsTamperProtected'] -and $mpStatus.IsTamperProtected) {
    Write-Host 'Aviso: Tamper Protection esta activo. Es normal en Windows 10/11 y ayuda a proteger Defender; los ajustes permitidos por PowerShell seguiran aplicandose salvo bloqueo de politica.' -ForegroundColor Yellow
}

# 6. Guardar respaldo JSON del estado previo
$currentPref = Get-MpPreference
$backupData = [ordered]@{
    schemaVersion = 1
    createdAtUtc = (Get-Date).ToUniversalTime().ToString('o')
    computerName = $env:COMPUTERNAME
    osVersion = $osVersion.ToString()
    enableNetworkProtection = $currentPref.EnableNetworkProtection
    enableControlledFolderAccess = $currentPref.EnableControlledFolderAccess
    attackSurfaceReductionRulesIds = @($currentPref.AttackSurfaceReductionRules_Ids)
    attackSurfaceReductionRulesActions = @($currentPref.AttackSurfaceReductionRules_Actions)
}

$backupJson = $backupData | ConvertTo-Json -Depth 4
if ($PSCmdlet.ShouldProcess($BackupPath, 'Guardar respaldo JSON del estado previo de Microsoft Defender')) {
    $backupDir = Split-Path -Path $BackupPath -Parent
    if ($backupDir -and (-not (Test-Path -Path $backupDir))) {
        New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    }
    Set-Content -Path $BackupPath -Value $backupJson -Encoding UTF8
    Write-Host "Respaldo previo guardado en: $BackupPath" -ForegroundColor Green
}

# 7. Activar Network Protection (1 = Enabled)
if ($PSCmdlet.ShouldProcess('Microsoft Defender', 'Activar Network Protection (EnableNetworkProtection = 1)')) {
    Set-MpPreference -EnableNetworkProtection Enabled
    Write-Host '[OK] Network Protection activado.' -ForegroundColor Green
}

# 8. Activar Controlled Folder Access en modo auditoria inicial (AuditMode = 2)
if ($PSCmdlet.ShouldProcess('Microsoft Defender', 'Activar Controlled Folder Access en modo auditoria (AuditMode)')) {
    Set-MpPreference -EnableControlledFolderAccess AuditMode
    Write-Host '[OK] Controlled Folder Access en modo auditoria (AuditMode, sin bloquear apps cotidianas).' -ForegroundColor Green
}

# 9. Aplicar reglas ASR conservadoras preservando reglas previas que no entren en conflicto
$mergedRules = [ordered]@{}
$existingIds = @($currentPref.AttackSurfaceReductionRules_Ids)
$existingActions = @($currentPref.AttackSurfaceReductionRules_Actions)
for ($i = 0; $i -lt $existingIds.Count; $i++) {
    $idUpper = [string]$existingIds[$i]
    if ($idUpper) {
        $act = if ($i -lt $existingActions.Count) { [string]$existingActions[$i] } else { '1' }
        $mergedRules[$idUpper.ToUpperInvariant()] = $act
    }
}

foreach ($rule in $ConservativeAsrRules) {
    $mergedRules[$rule.Id.ToUpperInvariant()] = '1'
}

$finalIds = @($mergedRules.Keys)
$finalActions = @($mergedRules.Values)

if ($PSCmdlet.ShouldProcess('Microsoft Defender ASR', ("Configurar {0} reglas ASR conservadoras por GUID" -f $ConservativeAsrRules.Count))) {
    Set-MpPreference -AttackSurfaceReductionRules_Ids $finalIds -AttackSurfaceReductionRules_Actions $finalActions
    Write-Host ("[OK] Aplicadas {0} reglas ASR conservadoras." -f $ConservativeAsrRules.Count) -ForegroundColor Green
}

Write-Host ''
Write-Host 'Proceso completado. Si notas cualquier incompatibilidad, ejecuta:' -ForegroundColor Cyan
Write-Host ("  .\restaurar-defender.ps1 -BackupPath `"{0}`"" -f $BackupPath) -ForegroundColor White
