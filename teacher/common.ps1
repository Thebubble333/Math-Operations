# Shared helpers for the MathFlow class scripts. Dot-sourced, not run on its own.
# Works in Windows PowerShell 5.1 and PowerShell 7.

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Script:Alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'   # no I, L, O, 0 or 1 (matches Code.gs)

function Resolve-DataDir([string]$DataDir) {
    if (-not $DataDir) { $DataDir = Join-Path $PSScriptRoot '..\..\class-data' }
    if (-not (Test-Path $DataDir)) { New-Item -ItemType Directory -Path $DataDir | Out-Null }
    return (Resolve-Path $DataDir).Path
}

function Get-ClassConfig([string]$DataDir) {
    $file = Join-Path $DataDir 'config.json'
    if (-not (Test-Path $file)) {
        '{ "url": "PASTE THE WEB APP URL HERE", "key": "PASTE THE DOWNLOAD KEY HERE" }' | Set-Content -Path $file -Encoding ASCII
        throw "Made $file. Open it, paste in your web app URL and download key, then run this again."
    }
    $cfg = Get-Content -Raw -Path $file | ConvertFrom-Json
    if ($cfg.url -notmatch '^(https://|http://localhost)') { throw "Put your web app URL into $file first." }
    if ($cfg.key -notmatch '^[0-9a-f]{32,}$') { throw "Put your download key into $file first (MathFlow menu > Set up in the Sheet)." }
    return $cfg
}

# The MathFlow site, which publishes the list of activities a class code can be locked to.
# config.json can name another address with "site" (for testing).
$DefaultSiteUrl = 'https://thebubble333.github.io/Math-Operations/'

function Get-ClassActivities($Config) {
    $site = $DefaultSiteUrl
    if ($Config.PSObject.Properties['site'] -and $Config.site) { $site = [string]$Config.site }
    if ($site -notmatch '/$') { $site += '/' }
    try { $r = Invoke-RestMethod -Uri ($site + 'class-activities.json') -Method Get }
    catch { throw "Could not load the activity list from $site. Check the internet, or start an open class code without -Activity." }
    if ($r -is [string]) { $r = $r | ConvertFrom-Json }
    return @($r.activities)
}

function Invoke-ClassLink($Config, [hashtable]$Body) {
    $Body.key = $Config.key
    $bytes = [Text.Encoding]::UTF8.GetBytes(($Body | ConvertTo-Json -Depth 6 -Compress))
    $r = Invoke-RestMethod -Uri $Config.url -Method Post -Body $bytes -ContentType 'text/plain; charset=utf-8'
    if ($r -is [string]) { $r = $r | ConvertFrom-Json }
    if (-not $r.ok) {
        if ($r.error -eq 'key') { throw 'The Sheet refused the download key. Check config.json against MathFlow menu > Set up.' }
        throw "The Sheet said: $($r.error)"
    }
    return $r
}

function New-Code([int]$Length) {
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $bytes = New-Object byte[] $Length
    $out = ''
    $limit = 256 - (256 % $Script:Alphabet.Length)   # no bias
    while ($out.Length -lt $Length) {
        $rng.GetBytes($bytes)
        foreach ($b in $bytes) {
            if ($b -lt $limit -and $out.Length -lt $Length) { $out += $Script:Alphabet[$b % $Script:Alphabet.Length] }
        }
    }
    return $out
}

function Get-Roster([string]$DataDir) {
    $file = Join-Path $DataDir 'roster.csv'
    if (Test-Path $file) { return @(Import-Csv -Path $file) }
    return @()
}

# ISO time from the Sheet -> local "yyyy-MM-dd HH:mm:ss"
function Format-LocalTime($v) {
    if ($null -eq $v -or $v -eq '') { return '' }
    if ($v -is [datetime]) { return $v.ToLocalTime().ToString('yyyy-MM-dd HH:mm:ss') }
    $d = [datetime]::MinValue
    if ([datetime]::TryParse([string]$v, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::RoundtripKind, [ref]$d)) {
        return $d.ToLocalTime().ToString('yyyy-MM-dd HH:mm:ss')
    }
    return [string]$v
}
