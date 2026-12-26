#Requires -Version 5.1
#Requires -RunAsAdministrator
<#
.SYNOPSIS
    Restaura la configuracion previa de Microsoft Defender desde un respaldo JSON local.
.DESCRIPTION
    Lee el archivo JSON generado por blindaje-defender.ps1 y revierte exactamente
    EnableNetworkProtection, EnableControlledFolderAccess y las reglas ASR anteriores.
.PARAMETER BackupPath
    Ruta al archivo JSON de respaldo. Si se omite, intenta usar el mas reciente en la carpeta del script.
.EXAMPLE
    .\restaurar-defender.ps1 -WhatIf
.EXAMPLE
    .\restaurar-defender.ps1 -BackupPath .\defender-backup-20261226-120000.json
#>
[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'Medium')]
param(
    [Parameter()]
    [string]$BackupPath
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if (-not $BackupPath) {
    $latest = Get-ChildItem -Path $PSScriptRoot -Filter 'defender-backup-*.json' |
        Sort-Object -Property LastWriteTime -Descending |
        Select-Object -First 1
    if (-not $latest) {
        throw 'No se especifico -BackupPath y no se encontro ningun archivo defender-backup-*.json en la carpeta.'
    }
    $BackupPath = $latest.FullName
}

if (-not (Test-Path -Path $BackupPath)) {
    throw "No existe el archivo de respaldo: $BackupPath"
}

$rawJson = Get-Content -Path $BackupPath -Raw -Encoding UTF8
$backup = $rawJson | ConvertFrom-Json

if ($null -eq $backup.schemaVersion -or $backup.schemaVersion -ne 1) {
    throw 'Formato de respaldo JSON no reconocido (schemaVersion distinto de 1).'
}

Write-Host "=== Restaurando configuracion desde: $BackupPath ===" -ForegroundColor Cyan

$netProt = [int]$backup.enableNetworkProtection
if ($PSCmdlet.ShouldProcess('Microsoft Defender', ("Restaurar EnableNetworkProtection = {0}" -f $netProt))) {
    Set-MpPreference -EnableNetworkProtection $netProt
    Write-Host "[OK] EnableNetworkProtection restaurado a: $netProt" -ForegroundColor Green
}

$cfa = [int]$backup.enableControlledFolderAccess
if ($PSCmdlet.ShouldProcess('Microsoft Defender', ("Restaurar EnableControlledFolderAccess = {0}" -f $cfa))) {
    Set-MpPreference -EnableControlledFolderAccess $cfa
    Write-Host "[OK] EnableControlledFolderAccess restaurado a: $cfa" -ForegroundColor Green
}

$prevIds = @($backup.attackSurfaceReductionRulesIds | Where-Object { $_ })
$prevActions = @($backup.attackSurfaceReductionRulesActions | Where-Object { $null -ne $_ })

$currentPref = Get-MpPreference
$currentIds = @($currentPref.AttackSurfaceReductionRules_Ids | Where-Object { $_ })

if ($prevIds.Count -gt 0) {
    $idsToRestore = @($prevIds | ForEach-Object { [string]$_ })
    $actionsToRestore = @($prevActions | ForEach-Object { [string]$_ })

    $extraIds = @($currentIds | Where-Object { $idsToRestore -notcontains $_ })
    if ($extraIds.Count -gt 0) {
        if ($PSCmdlet.ShouldProcess('Microsoft Defender ASR', ("Eliminar {0} reglas ASR agregadas tras el respaldo" -f $extraIds.Count))) {
            Remove-MpPreference -AttackSurfaceReductionRules_Ids $extraIds
        }
    }

    if ($PSCmdlet.ShouldProcess('Microsoft Defender ASR', ("Restaurar {0} reglas ASR previas" -f $idsToRestore.Count))) {
        Set-MpPreference -AttackSurfaceReductionRules_Ids $idsToRestore -AttackSurfaceReductionRules_Actions $actionsToRestore
        Write-Host ("[OK] Reglas ASR restauradas ({0})." -f $idsToRestore.Count) -ForegroundColor Green
    }
} elseif ($currentIds.Count -gt 0) {
    if ($PSCmdlet.ShouldProcess('Microsoft Defender ASR', 'Eliminar todas las reglas ASR para dejar el estado limpio original')) {
        Remove-MpPreference -AttackSurfaceReductionRules_Ids $currentIds
        Write-Host '[OK] Reglas ASR limpiadas segun estado previo.' -ForegroundColor Green
    }
} else {
    Write-Host '[OK] No habia reglas ASR previas que restaurar.' -ForegroundColor Green
}

Write-Host 'Restauracion completada.' -ForegroundColor Cyan
