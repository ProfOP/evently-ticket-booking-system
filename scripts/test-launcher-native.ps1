# Verifies Windows PowerShell 5.1 native-command handling used by the Evently launcher:
# stderr from a successful command must not become a terminating error, and a nonzero exit code must be observed.
$ErrorActionPreference = 'Stop'
$failures = 0

function Invoke-Native([string]$FilePath, [string[]]$ArgumentList) {
    $previousPreference = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        $output = @(& $FilePath @ArgumentList 2>&1)
        $code = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previousPreference
    }
    return [pscustomobject]@{ ExitCode = $code; Output = $output }
}

try {
    $ok = Invoke-Native -FilePath $env:ComSpec -ArgumentList @('/d', '/s', '/c', 'echo stdout-ok & echo stderr-ok 1>&2 & exit 0')
    if ($ok.ExitCode -ne 0) { throw "Expected exit 0, received $($ok.ExitCode)" }
    $text = ($ok.Output | ForEach-Object { [string]$_ }) -join "`n"
    if ($text -notmatch 'stdout-ok' -or $text -notmatch 'stderr-ok') { throw 'Expected stdout and stderr to be captured from a successful native command.' }
    Write-Host 'PASS: native command stderr with exit 0 does not terminate PowerShell under scoped Continue.'
} catch {
    $failures++
    Write-Host "FAIL: successful native command handling. $($_.Exception.Message)" -ForegroundColor Red
}

try {
    $failed = Invoke-Native -FilePath $env:ComSpec -ArgumentList @('/d', '/s', '/c', 'echo failed-output 1>&2 & exit 7')
    if ($failed.ExitCode -ne 7) { throw "Expected exit 7, received $($failed.ExitCode)" }
    Write-Host 'PASS: native command nonzero exit code is preserved.'
} catch {
    $failures++
    Write-Host "FAIL: nonzero native command handling. $($_.Exception.Message)" -ForegroundColor Red
}

if ($failures -gt 0) { exit 1 }
exit 0
