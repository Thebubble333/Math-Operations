<#
.SYNOPSIS
  Makes a class code that works for a set number of minutes, and shows it big.
  (The same as MathFlow menu > Start a class code… in the Sheet.)

.EXAMPLE
  .\Start-ClassCode.ps1 -Class 9A -Minutes 50
#>
param(
    [string]$Class = '',
    [ValidateRange(1, 1440)][int]$Minutes = 60,
    [string]$DataDir
)
. (Join-Path $PSScriptRoot 'common.ps1')
$DataDir = Resolve-DataDir $DataDir
$cfg = Get-ClassConfig $DataDir

$r = Invoke-ClassLink $cfg @{ action = 'startClass'; class = $Class; minutes = $Minutes }
$until = [DateTimeOffset]::FromUnixTimeMilliseconds([int64]$r.classCode.endsAt).LocalDateTime.ToString('h:mm tt')
Write-Host ''
Write-Host ("   Class code:  {0}" -f $r.classCode.code) -ForegroundColor Cyan
Write-Host ("   {0}open until {1}" -f ($(if ($Class) { "$Class, " } else { '' })), $until)
Write-Host ''
