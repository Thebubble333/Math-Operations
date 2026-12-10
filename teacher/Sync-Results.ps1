<#
.SYNOPSIS
  Downloads new rounds and sign-ins from the Google Sheet into class-data,
  adding each student's name from roster.csv (names never leave this computer).

  class-data\results.csv   every round, oldest first, with a Name column
  class-data\joins.csv     every sign-in
  class-data\sync-state.json  how far it has got (delete it to download everything again)

  Safe to run as often as you like: it only adds rows it has not seen.

.EXAMPLE
  .\Sync-Results.ps1
#>
param([string]$DataDir)
. (Join-Path $PSScriptRoot 'common.ps1')
$DataDir = Resolve-DataDir $DataDir
$cfg = Get-ClassConfig $DataDir

$stateFile = Join-Path $DataDir 'sync-state.json'
$state = @{ joins = 0; submissions = 0 }
if (Test-Path $stateFile) {
    $s = Get-Content -Raw $stateFile | ConvertFrom-Json
    $state.joins = [int]$s.joins; $state.submissions = [int]$s.submissions
}

$names = @{}
foreach ($r in (Get-Roster $DataDir)) { $names[$r.Code] = $r.Name }
$timeCols = 'Received', 'Started', 'Finished'
$files = @{ joins = 'joins.csv'; submissions = 'results.csv' }
$total = @{ joins = 0; submissions = 0 }

do {
    $r = Invoke-ClassLink $cfg @{ action = 'export'; after = @{ joins = $state.joins; submissions = $state.submissions } }
    $more = $false
    foreach ($k in 'joins', 'submissions') {
        $part = $r.$k
        $head = @($part.head)
        $rows = @($part.rows)
        if (-not $rows.Count) { continue }
        $out = foreach ($row in $rows) {
            $o = [ordered]@{}
            for ($i = 0; $i -lt $head.Count; $i++) {
                $v = $row[$i]
                if ($timeCols -contains $head[$i]) { $v = Format-LocalTime $v }
                $o[$head[$i]] = $v
                if ($head[$i] -eq 'Student code') { $o['Name'] = $(if ($names.ContainsKey($v)) { $names[$v] } else { '(not on roster)' }) }
            }
            [pscustomobject]$o
        }
        $file = Join-Path $DataDir $files[$k]
        try { $out | Export-Csv -Path $file -NoTypeInformation -Encoding UTF8 -Append }
        catch { throw "Could not write $file. Is it open in Excel? Close it and run this again. ($($_.Exception.Message))" }
        $state[$k] = [int]($rows[-1][0])
        $total[$k] += $rows.Count
        $state | ConvertTo-Json | Set-Content -Path $stateFile -Encoding ASCII
        if ($part.more) { $more = $true }
    }
} while ($more)

Write-Host ("{0:yyyy-MM-dd HH:mm}  {1} new round(s), {2} new sign-in(s). Saved in {3}" -f (Get-Date), $total.submissions, $total.joins, $DataDir)
