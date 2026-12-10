<#
.SYNOPSIS
  Makes a class code that works for a set number of minutes, and shows it big.
  (The same as MathFlow menu > Start a class code in the Sheet.)

  With -Activity, the class code is locked to one activity: students who join
  go straight to it, and only that activity's rounds are recorded.

.EXAMPLE
  .\Start-ClassCode.cmd -Class 9A -Minutes 50

.EXAMPLE
  .\Start-ClassCode.cmd -Class 9A -Activity polygon -Level 2 -RoundType Time
  Locks the code to Polygon Angles, starting at Level 2, timed rounds.

.EXAMPLE
  .\Start-ClassCode.cmd -List
  Shows every activity a class code can be locked to.
#>
param(
    [string]$Class = '',
    [ValidateRange(1, 1440)][int]$Minutes = 60,
    [string]$Activity = '',
    [ValidateRange(1, 3)][int]$Level = 1,
    [ValidateSet('Fixed', 'Time')][string]$RoundType = 'Fixed',
    [switch]$List,
    [string]$DataDir
)
. (Join-Path $PSScriptRoot 'common.ps1')
$DataDir = Resolve-DataDir $DataDir
$cfg = Get-ClassConfig $DataDir

if ($List -or $Activity) {
    $all = Get-ClassActivities $cfg
    if ($List) {
        $all | Group-Object group | ForEach-Object {
            Write-Host ''
            Write-Host $_.Name -ForegroundColor Cyan
            $_.Group | ForEach-Object { Write-Host ("   {0,-34} {1}{2}" -f $_.title, $_.id, $(if ($_.levels) { '   (levels 1-3)' } else { '' })) }
        }
        Write-Host ''
        Write-Host 'Use the name (or part of it) or the id with -Activity.'
        return
    }
    # an exact id or name first, then any name or id containing the text
    $hits = @($all | Where-Object { $_.id -eq $Activity -or $_.title -eq $Activity })
    if (-not $hits.Count) { $hits = @($all | Where-Object { $_.title -like "*$Activity*" -or $_.id -like "*$Activity*" }) }
    if ($hits.Count -eq 0) { throw "No activity matches '$Activity'. Run with -List to see them all." }
    if ($hits.Count -gt 1) {
        Write-Host "More than one activity matches '$Activity':" -ForegroundColor Yellow
        $hits | ForEach-Object { Write-Host ("   {0,-34} {1}" -f $_.title, $_.id) }
        throw 'Run again with the full name or the id.'
    }
    $act = $hits[0]
}

$body = @{ action = 'startClass'; class = $Class; minutes = $Minutes }
if ($act) {
    $body.activity = @{
        page      = $act.id
        title     = $act.title
        level     = $(if ($act.levels) { $Level } else { $null })
        roundType = $(if ($RoundType -eq 'Time') { 'TIME_ATTACK' } else { 'FIXED_PROBLEMS' })
    }
}
$r = Invoke-ClassLink $cfg $body
$until = [DateTimeOffset]::FromUnixTimeMilliseconds([int64]$r.classCode.endsAt).LocalDateTime.ToString('h:mm tt')
Write-Host ''
Write-Host ("   Class code:  {0}" -f $r.classCode.code) -ForegroundColor Cyan
Write-Host ("   {0}open until {1}" -f ($(if ($Class) { "$Class, " } else { '' })), $until)
if ($act) {
    Write-Host ("   Activity: {0}{1}, {2} rounds" -f $act.title, $(if ($act.levels) { ", starting at Level $Level" } else { '' }), $RoundType)
}
Write-Host ''
