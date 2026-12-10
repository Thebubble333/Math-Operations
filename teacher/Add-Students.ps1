<#
.SYNOPSIS
  Makes a private code for each student, keeps names on this computer only,
  and sends just the codes to the Google Sheet.

.EXAMPLE
  .\Add-Students.ps1 -Class 9A -NamesFile .\9A-names.txt
  (one name per line)

.EXAMPLE
  .\Add-Students.ps1 -Class 9A -Names 'Sam Lee','Ari Chen'

  Writes class-data\roster.csv (Name, Class, Code) and class-data\codes-9A.html,
  a page of code slips to print and cut up. Running it again only adds new names.
#>
param(
    [Parameter(Mandatory)][string]$Class,
    [string]$NamesFile,
    [string[]]$Names,
    [string]$DataDir
)
. (Join-Path $PSScriptRoot 'common.ps1')
$DataDir = Resolve-DataDir $DataDir
$cfg = Get-ClassConfig $DataDir

if ($NamesFile) { $Names = @(Get-Content -Path $NamesFile -Encoding UTF8) + @($Names) }
$Names = @($Names | ForEach-Object { "$_".Trim() } | Where-Object { $_ } | Select-Object -Unique)
if (-not $Names.Count) { throw 'No names given. Use -NamesFile or -Names.' }

$roster = Get-Roster $DataDir
$used = @{}; foreach ($r in $roster) { $used[$r.Code] = $true }
$new = @()
foreach ($name in $Names) {
    if ($roster | Where-Object { $_.Name -eq $name -and $_.Class -eq $Class }) { Write-Host "Already has a code: $name"; continue }
    do { $code = New-Code 6 } while ($used[$code])
    $used[$code] = $true
    $new += [pscustomobject]@{ Name = $name; Class = $Class; Code = $code }
}
if (-not $new.Count) { Write-Host 'Nothing new to add.'; return }

# Only codes and the class name leave this computer.
$r = Invoke-ClassLink $cfg @{ action = 'addStudents'; codes = @($new | ForEach-Object { @{ code = $_.Code; class = $_.Class } }) }
$new | Export-Csv -Path (Join-Path $DataDir 'roster.csv') -NoTypeInformation -Encoding UTF8 -Append
Write-Host "Added $($r.added) student code(s) for $Class."

# Printable slips for the whole class
$all = @(Get-Roster $DataDir | Where-Object { $_.Class -eq $Class } | Sort-Object Name)
$enc = { param($s) [Net.WebUtility]::HtmlEncode($s) }
$slips = ($all | ForEach-Object { "<div class='slip'><div class='n'>$(& $enc $_.Name)</div><div class='c'>$($_.Code)</div><div class='h'>MathFlow: tap <b>Class</b> (top right), type this code, then the class code on the board. Keep it to yourself.</div></div>" }) -join "`n"
$html = @"
<!doctype html><html><head><meta charset="utf-8"><title>MathFlow codes $(& $enc $Class)</title>
<style>body{font-family:Segoe UI,Arial,sans-serif;margin:12mm}.grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:4mm}
.slip{border:1px dashed #999;padding:4mm;break-inside:avoid}.n{font-weight:700}.c{font:700 22pt Consolas,monospace;letter-spacing:3px;margin:2mm 0}.h{font-size:8pt;color:#555}</style>
</head><body><h3>$(& $enc $Class) codes</h3><div class="grid">
$slips
</div></body></html>
"@
$slipFile = Join-Path $DataDir ("codes-{0}.html" -f ($Class -replace '[^\w-]', '_'))
$html | Set-Content -Path $slipFile -Encoding UTF8
Write-Host "Printable slips: $slipFile"
