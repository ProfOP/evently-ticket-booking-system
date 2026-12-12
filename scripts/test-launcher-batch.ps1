# Regression checks for the double-click Windows batch entry points.
# Verifies that a failed launch returns a nonzero exit code to CMD and that a
# port conflict is reported without terminating the unrelated listener.
$ErrorActionPreference = 'Stop'
$script:Root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$script:Failures = 0

function Assert-True([bool]$Condition, [string]$Message) {
    if ($Condition) { Write-Host "PASS: $Message" } else { $script:Failures++; Write-Host "FAIL: $Message" -ForegroundColor Red }
}

function Get-PortOwner([int]$Port) {
    try {
        return @(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction Stop | Select-Object -ExpandProperty OwningProcess -Unique)
    } catch { return @() }
}

function Invoke-Batch([string]$Name) {
    $stdout = Join-Path $env:TEMP "evently-$Name-$PID.out.txt"
    $stderr = Join-Path $env:TEMP "evently-$Name-$PID.err.txt"
    $process = Start-Process -FilePath $env:ComSpec -ArgumentList @('/d', '/c', "`"$Name`" < nul") -WorkingDirectory $script:Root -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    $text = @()
    if (Test-Path -LiteralPath $stdout) { $text += Get-Content -LiteralPath $stdout; Remove-Item -LiteralPath $stdout -Force }
    if (Test-Path -LiteralPath $stderr) { $text += Get-Content -LiteralPath $stderr; Remove-Item -LiteralPath $stderr -Force }
    return [pscustomobject]@{ ExitCode = $process.ExitCode; Output = ($text -join "`n") }
}

if ((Get-PortOwner 4000).Count -gt 0 -or (Get-PortOwner 5173).Count -gt 0) {
    Write-Host 'SKIP: ports 4000/5173 are in use. Run Stop-Evently.bat first, then rerun this check.' -ForegroundColor Yellow
    exit 0
}

$listenerScript = Join-Path $env:TEMP "evently-conflict-$PID.js"
$listenerPid = $null
try {
    Set-Content -LiteralPath $listenerScript -Encoding ASCII -Value "require('http').createServer((q,s)=>s.end('not evently')).listen(5173,'127.0.0.1');"
    $listener = Start-Process -FilePath 'node.exe' -ArgumentList @($listenerScript) -PassThru -WindowStyle Hidden
    $listenerPid = $listener.Id
    $deadline = (Get-Date).AddSeconds(10)
    while ((Get-PortOwner 5173).Count -eq 0 -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 200 }
    Assert-True ((Get-PortOwner 5173).Count -gt 0) 'conflict listener is listening on port 5173'

    $result = Invoke-Batch 'Start-Evently.bat'
    Assert-True ($result.ExitCode -ne 0) "Start-Evently.bat returns a nonzero exit code on failure (received $($result.ExitCode))"
    Assert-True ($result.Output -match 'already in use') 'Start-Evently.bat reports the occupied port'
    Assert-True ([bool](Get-Process -Id $listenerPid -ErrorAction SilentlyContinue)) 'the unrelated listener was not terminated'
} finally {
    if ($listenerPid) {
        $record = Get-CimInstance Win32_Process -Filter "ProcessId=$listenerPid" -ErrorAction SilentlyContinue
        if ($record -and $record.CommandLine -like "*$listenerScript*") { Stop-Process -Id $listenerPid -Force -ErrorAction SilentlyContinue }
    }
    Remove-Item -LiteralPath $listenerScript -Force -ErrorAction SilentlyContinue
    $deadline = (Get-Date).AddSeconds(10)
    while ((Get-PortOwner 5173).Count -gt 0 -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 200 }
}

$stop = Invoke-Batch 'Stop-Evently.bat'
Assert-True ($stop.ExitCode -eq 0) "Stop-Evently.bat exits cleanly when Evently is not running (received $($stop.ExitCode))"
Assert-True ($stop.Output -match 'not running') 'Stop-Evently.bat reports that Evently is not running'

if ($script:Failures -gt 0) { Write-Host "$($script:Failures) batch check(s) failed." -ForegroundColor Red; exit 1 }
Write-Host 'All Windows batch launcher checks passed.'
exit 0
