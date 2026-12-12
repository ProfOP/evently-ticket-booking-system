param(
    [Parameter(Mandatory = $true)][ValidateSet('Start', 'Stop')][string]$Action
)

$ErrorActionPreference = 'Stop'
$script:ProjectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$script:RuntimeDirectory = Join-Path $script:ProjectRoot '.evently'
$script:LogDirectory = Join-Path $script:ProjectRoot 'logs'
$script:ProcessFile = Join-Path $script:RuntimeDirectory 'process.json'
$script:StopFile = Join-Path $script:RuntimeDirectory 'stop.request'
$script:LauncherLog = Join-Path $script:LogDirectory 'launcher.log'
$script:BackendLog = Join-Path $script:LogDirectory 'backend.log'
$script:FrontendLog = Join-Path $script:LogDirectory 'frontend.log'
$script:NodeCommand = (Get-Command node.exe -ErrorAction SilentlyContinue).Source
$script:NpmCommand = (Get-Command npm.cmd -ErrorAction SilentlyContinue).Source
$script:ManagerScript = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'Evently-Services.ps1'))
$script:Mutex = $null
$script:MutexOwned = $false

New-Item -ItemType Directory -Force -Path $script:RuntimeDirectory, $script:LogDirectory | Out-Null

function Write-LauncherLog([string]$Message) {
    try {
        if ((Test-Path -LiteralPath $script:LauncherLog) -and (Get-Item -LiteralPath $script:LauncherLog).Length -gt 4MB) {
            $old = "$($script:LauncherLog).1"
            if (Test-Path -LiteralPath $old) { Remove-Item -LiteralPath $old -Force }
            Move-Item -LiteralPath $script:LauncherLog -Destination $old -Force
        }
        $entry = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $Message`r`n"
        [IO.File]::AppendAllText($script:LauncherLog, $entry, [Text.UTF8Encoding]::new($false))
    } catch { }
}

function Write-Step([string]$Number, [string]$Text) {
    Write-Host "[$Number] $Text"
    Write-LauncherLog "[$Number] $Text"
}

function Acquire-LauncherMutex {
    $bytes = [Text.Encoding]::UTF8.GetBytes($script:ProjectRoot.ToLowerInvariant())
    $algorithm = [Security.Cryptography.SHA256]::Create()
    try { $digest = $algorithm.ComputeHash($bytes) } finally { $algorithm.Dispose() }
    $hash = ([BitConverter]::ToString($digest)).Replace('-', '')
    $script:Mutex = New-Object Threading.Mutex($false, "Local\EventlyLauncher-$hash")
    try { $script:MutexOwned = $script:Mutex.WaitOne([TimeSpan]::FromSeconds(15)) } catch [Threading.AbandonedMutexException] { $script:MutexOwned = $true }
    if (-not $script:MutexOwned) { throw 'Another Evently launcher operation is in progress. Wait a few seconds and try again.' }
}

function Release-LauncherMutex {
    if ($script:Mutex -and $script:MutexOwned) { try { $script:Mutex.ReleaseMutex() } catch { } }
    $script:MutexOwned = $false
    if ($script:Mutex) { try { $script:Mutex.Dispose() } catch { }; $script:Mutex = $null }
}

function Get-PortOwners([int]$Port) {
    $ids = New-Object 'System.Collections.Generic.HashSet[int]'
    try {
        foreach ($owner in @(Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction Stop | Select-Object -ExpandProperty OwningProcess -Unique)) {
            if ($owner -gt 0) { [void]$ids.Add([int]$owner) }
        }
    } catch { }
    if ($ids.Count -eq 0) {
        $previousPreference = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try { $lines = @(& netstat.exe -ano -p tcp) } catch { $lines = @() } finally { $ErrorActionPreference = $previousPreference }
        foreach ($line in $lines) {
            if ($line -match "(?i)TCP\s+\S+:$Port\s+\S+\s+LISTENING\s+(\d+)\s*$") {
                $pidValue = [int]$Matches[1]
                if ($pidValue -gt 0) { [void]$ids.Add($pidValue) }
            }
        }
    }
    return @($ids)
}

function Test-HttpService([ValidateSet('Backend', 'Frontend')][string]$Service) {
    $uri = if ($Service -eq 'Backend') { 'http://localhost:4000/api/health' } else { 'http://localhost:5173/' }
    $response = $null
    $reader = $null
    try {
        $request = [Net.HttpWebRequest]::Create($uri)
        $request.Proxy = $null
        $request.Timeout = 4000
        $request.ReadWriteTimeout = 4000
        $response = $request.GetResponse()
        if ([int]$response.StatusCode -lt 200 -or [int]$response.StatusCode -ge 300) { return $false }
        $reader = [IO.StreamReader]::new($response.GetResponseStream())
        $content = $reader.ReadToEnd()
        if ($Service -eq 'Backend') {
            $body = $content | ConvertFrom-Json
            return [bool]($body.success -eq $true -and $body.data.status -eq 'ok')
        }
        return [bool]($content -match '<title>\s*Evently\b')
    } catch { return $false }
    finally {
        if ($reader) { $reader.Dispose() }
        if ($response) { $response.Dispose() }
    }
}

function Stop-ProcessTree([int]$RootId) {
    $all = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue)
    $depths = @{$RootId = 0}
    $changed = $true
    while ($changed) {
        $changed = $false
        foreach ($item in $all) {
            $parent = [int]$item.ParentProcessId
            if ($depths.ContainsKey($parent) -and -not $depths.ContainsKey([int]$item.ProcessId)) {
                $depths[[int]$item.ProcessId] = $depths[$parent] + 1
                $changed = $true
            }
        }
    }
    foreach ($entry in @($depths.GetEnumerator() | Where-Object { $_.Key -ne $RootId } | Sort-Object Value -Descending)) {
        try { Stop-Process -Id ([int]$entry.Key) -Force -ErrorAction Stop } catch { }
    }
    try { Stop-Process -Id $RootId -Force -ErrorAction Stop } catch { }
}

function Get-ProcessRecord([int]$Id) {
    try { return Get-CimInstance Win32_Process -Filter "ProcessId = $Id" -ErrorAction Stop } catch { return $null }
}

function Test-RecordedProcess([int]$Id, [long]$StartTicks, [string]$CommandMarker) {
    if ($Id -le 0 -or $StartTicks -le 0) { return $false }
    $record = Get-ProcessRecord $Id
    if (-not $record -or -not $record.CommandLine -or $record.CommandLine.IndexOf($CommandMarker, [StringComparison]::OrdinalIgnoreCase) -lt 0) { return $false }
    try {
        $actualTicks = (Get-Process -Id $Id -ErrorAction Stop).StartTime.ToUniversalTime().Ticks
        return ($actualTicks -eq $StartTicks)
    } catch { return $false }
}

function Read-ProcessMetadata {
    if (-not (Test-Path -LiteralPath $script:ProcessFile)) { return $null }
    try { return Get-Content -Raw -LiteralPath $script:ProcessFile | ConvertFrom-Json } catch { return $null }
}

function Test-ManagerRecord($Metadata) {
    if (-not $Metadata -or -not $Metadata.ManagerPid -or -not $Metadata.ManagerStartUtcTicks) { return $false }
    if ([IO.Path]::GetFullPath([string]$Metadata.ManagerScript) -ne $script:ManagerScript) { return $false }
    if ([IO.Path]::GetFullPath([string]$Metadata.ProjectRoot) -ne $script:ProjectRoot) { return $false }
    return Test-RecordedProcess ([int]$Metadata.ManagerPid) ([long]$Metadata.ManagerStartUtcTicks) $script:ManagerScript
}

function Test-RootRecord($Metadata) {
    if (-not $Metadata -or -not $Metadata.RootPid -or -not $Metadata.RootStartUtcTicks) { return $false }
    return Test-RecordedProcess ([int]$Metadata.RootPid) ([long]$Metadata.RootStartUtcTicks) 'npm run dev'
}

function Get-ProcessTreeIds([int]$RootId) {
    $all = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue)
    $ids = New-Object 'System.Collections.Generic.HashSet[int]'
    [void]$ids.Add($RootId)
    $changed = $true
    while ($changed) {
        $changed = $false
        foreach ($item in $all) {
            if ($ids.Contains([int]$item.ParentProcessId) -and $ids.Add([int]$item.ProcessId)) { $changed = $true }
        }
    }
    return ,$ids
}

function Test-ListenerBelongsToWorkspace([int]$ProcessId) {
    if ($ProcessId -le 0) { return $false }
    $record = Get-ProcessRecord $ProcessId
    if (-not $record -or [string]::IsNullOrWhiteSpace($record.CommandLine)) { return $false }
    return $record.CommandLine.IndexOf($script:ProjectRoot, [StringComparison]::OrdinalIgnoreCase) -ge 0
}

function Test-PortsBelongToManager($Metadata) {
    $ownersByPort = @{}
    foreach ($port in @(4000, 5173)) {
        $owners = @(Get-PortOwners $port)
        if ($owners.Count -eq 0) { return $false }
        $ownersByPort[$port] = $owners
    }
    $tree = $null
    if (Test-ManagerRecord $Metadata) { $tree = Get-ProcessTreeIds ([int]$Metadata.ManagerPid) }
    elseif (Test-RootRecord $Metadata) { $tree = Get-ProcessTreeIds ([int]$Metadata.RootPid) }
    foreach ($port in @(4000, 5173)) {
        foreach ($owner in $ownersByPort[$port]) {
            $inTree = [bool]($tree -and $tree.Contains([int]$owner))
            if (-not $inTree -and -not (Test-ListenerBelongsToWorkspace ([int]$owner))) { return $false }
        }
    }
    return $true
}

function Write-ProcessMetadata([int]$ManagerPid, [long]$ManagerTicks, [int]$RootPid, [long]$RootTicks) {
    $metadata = [ordered]@{
        ManagerPid = $ManagerPid
        ManagerStartUtcTicks = $ManagerTicks
        RootPid = $RootPid
        RootStartUtcTicks = $RootTicks
        ManagerScript = $script:ManagerScript
        ProjectRoot = $script:ProjectRoot
    }
    $metadata | ConvertTo-Json | Set-Content -LiteralPath $script:ProcessFile -Encoding UTF8
}

function Stop-TrackedServices($Metadata, [switch]$WaitForPorts) {
    if (-not $Metadata) { return $false }
    $didStop = $false
    $managerMatches = Test-ManagerRecord $Metadata
    $rootMatches = Test-RootRecord $Metadata
    if (-not $managerMatches -and -not $rootMatches) {
        Remove-Item -LiteralPath $script:ProcessFile -Force -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath $script:StopFile -Force -ErrorAction SilentlyContinue
        return $false
    }

    if ($managerMatches) {
        Set-Content -LiteralPath $script:StopFile -Value 'stop' -Encoding ASCII
        $managerId = [int]$Metadata.ManagerPid
        $deadline = (Get-Date).AddSeconds(12)
        while ((Get-ProcessRecord $managerId) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 250 }
        if (Get-ProcessRecord $managerId) {
            Write-LauncherLog "Supervisor PID $managerId did not stop after the request; terminating only its verified process tree."
            $oldPreference = $ErrorActionPreference
            $ErrorActionPreference = 'Continue'
            try { & taskkill.exe /T /PID $managerId *> $null } catch { } finally { $ErrorActionPreference = $oldPreference }
            Start-Sleep -Seconds 2
            if (Get-ProcessRecord $managerId) { Stop-ProcessTree $managerId }
        }
        $didStop = $true
    } elseif ($rootMatches) {
        $rootId = [int]$Metadata.RootPid
        Write-LauncherLog "Supervisor is gone; stopping verified Evently npm process tree rooted at PID $rootId."
        $oldPreference = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try { & taskkill.exe /T /PID $rootId *> $null } catch { } finally { $ErrorActionPreference = $oldPreference }
        Start-Sleep -Seconds 3
        Stop-ProcessTree $rootId
        $didStop = $true
    }

    if ($WaitForPorts) {
        $deadline = (Get-Date).AddSeconds(12)
        while ((Get-PortOwners 4000).Count -gt 0 -or (Get-PortOwners 5173).Count -gt 0) {
            if ((Get-Date) -ge $deadline) { throw 'Evently process tree stopped, but a listener remains on port 4000 or 5173. It may belong to another application; no unrelated process was stopped.' }
            Start-Sleep -Milliseconds 300
        }
    }
    Remove-Item -LiteralPath $script:ProcessFile -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $script:StopFile -Force -ErrorAction SilentlyContinue
    return $didStop
}

function Quote-DotEnv([string]$Value) {
    return '"' + $Value.Replace('\', '\\').Replace('"', '\"').Replace("`r", '\r').Replace("`n", '\n') + '"'
}

function Decode-QuotedDotEnv([string]$Value) {
    $builder = New-Object Text.StringBuilder
    for ($i = 0; $i -lt $Value.Length; $i++) {
        if ($Value[$i] -eq '\' -and $i + 1 -lt $Value.Length) {
            $i++
            switch ($Value[$i]) {
                '\' { [void]$builder.Append('\') }
                '"' { [void]$builder.Append('"') }
                'n' { [void]$builder.Append("`n") }
                'r' { [void]$builder.Append("`r") }
                default { [void]$builder.Append('\'); [void]$builder.Append($Value[$i]) }
            }
        } else { [void]$builder.Append($Value[$i]) }
    }
    return $builder.ToString()
}

function ConvertFrom-DotEnvFile([string]$Path) {
    $values = @{}
    foreach ($line in Get-Content -LiteralPath $Path) {
        if ($line -match '^\s*(?:#|$)') { continue }
        if ($line -notmatch '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$') { continue }
        $key = $Matches[1]
        $value = $Matches[2]
        if ($value.Length -ge 2 -and $value[0] -eq '"' -and $value[$value.Length - 1] -eq '"') {
            $value = $value.Substring(1, $value.Length - 2)
            $value = Decode-QuotedDotEnv $value
        } elseif ($value.Length -ge 2 -and $value[0] -eq "'" -and $value[$value.Length - 1] -eq "'") {
            $value = $value.Substring(1, $value.Length - 2)
        } else {
            $value = ($value -replace '\s+#.*$', '').Trim()
        }
        $values[$key] = $value
    }
    return $values
}

function Read-SecureText([string]$Prompt) {
    $secure = Read-Host -Prompt $Prompt -AsSecureString
    if (-not $secure) { return '' }
    $pointer = [IntPtr]::Zero
    try {
        $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
        return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    } finally {
        if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
        $secure.Dispose()
    }
}

function New-LocalEnvironment([string]$Path) {
    $example = Join-Path $script:ProjectRoot 'backend/.env.example'
    if (-not (Test-Path -LiteralPath $example)) { throw 'backend/.env.example is missing; restore the tracked example before launching.' }
    $template = ConvertFrom-DotEnvFile $example
    $random = New-Object byte[] 48
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($random) } finally { $rng.Dispose() }
    $jwt = [Convert]::ToBase64String($random).TrimEnd('=').Replace('+', '-').Replace('/', '_')
    $content = @(
        "DATABASE_URL=$(Quote-DotEnv $template.DATABASE_URL)",
        "JWT_SECRET=$(Quote-DotEnv $jwt)",
        "JWT_EXPIRES_IN=$(Quote-DotEnv $template.JWT_EXPIRES_IN)",
        'PORT="4000"',
        'CLIENT_ORIGIN="http://localhost:5173"'
    ) -join "`r`n"
    $temporary = "$Path.$PID.tmp"
    [IO.File]::WriteAllText($temporary, $content + "`r`n", [Text.UTF8Encoding]::new($false))
    Move-Item -LiteralPath $temporary -Destination $Path
    Write-LauncherLog 'Created local backend environment from the tracked example with a cryptographically random JWT secret.'
}

function Get-ValidatedEnvironment {
    $path = Join-Path $script:ProjectRoot 'backend/.env'
    if (-not (Test-Path -LiteralPath $path)) { New-LocalEnvironment $path }
    $values = ConvertFrom-DotEnvFile $path
    $problems = New-Object 'System.Collections.Generic.List[string]'
    if (-not $values.JWT_SECRET -or $values.JWT_SECRET.Length -lt 32 -or $values.JWT_SECRET -match 'replace-with|change-me|example') { $problems.Add('JWT_SECRET must be a private random string of at least 32 characters.') }
    if ($values.DATABASE_URL -notmatch '^file:(?!:memory:)') { $problems.Add('DATABASE_URL must point to a file-backed SQLite database, for example file:./dev.db.') }
    if ([string]$values.PORT -ne '4000') { $problems.Add('PORT must be 4000 so the frontend can reach the backend.') }
    if ([string]$values.CLIENT_ORIGIN -ne 'http://localhost:5173') { $problems.Add('CLIENT_ORIGIN must be http://localhost:5173 for the local frontend.') }
    $adminFields = @('ADMIN_NAME', 'ADMIN_EMAIL', 'ADMIN_PASSWORD') | Where-Object { $values.ContainsKey($_) -and -not [string]::IsNullOrWhiteSpace([string]$values[$_]) }
    if ($adminFields.Count -gt 0 -and $adminFields.Count -lt 3) { $problems.Add('ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must either all be configured or all be omitted. They are needed only when creating the first administrator.') }
    if ($adminFields.Count -eq 3) {
        if ($values.ADMIN_EMAIL -notmatch '^[^\s@]+@[^\s@]+\.[^\s@]+$') { $problems.Add('ADMIN_EMAIL must be a valid email address.') }
        if ([string]::IsNullOrWhiteSpace($values.ADMIN_NAME)) { $problems.Add('ADMIN_NAME is required when administrator credentials are configured.') }
        if ($values.ADMIN_PASSWORD.Length -lt 12 -or $values.ADMIN_PASSWORD -match 'replace-with|change-me|example') { $problems.Add('ADMIN_PASSWORD must be a private password of at least 12 characters; do not use the tracked example placeholder.') }
    }
    if ($problems.Count -gt 0) { throw "backend/.env is invalid:`n - $($problems -join "`n - ")`nEdit backend/.env and try again. The launcher did not overwrite it." }
    return $values
}

function Add-AdministratorCredentials($Values) {
    Write-Host ''
    Write-Host 'The database has no administrator. Enter credentials for the initial local organizer account.'
    $nameInput = Read-Host 'Administrator display name'
    $emailInput = Read-Host 'Administrator email address'
    $name = if ($null -eq $nameInput) { '' } else { ([string]$nameInput).Trim() }
    $email = if ($null -eq $emailInput) { '' } else { ([string]$emailInput).Trim().ToLowerInvariant() }
    $password = Read-SecureText 'Administrator password (at least 12 characters)'
    if ([string]::IsNullOrWhiteSpace($name)) { throw 'Administrator display name cannot be empty. Run Start-Evently.bat in a console window so the first-run prompts can read input, or add ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD to backend/.env.' }
    if ($email -notmatch '^[^\s@]+@[^\s@]+\.[^\s@]+$') { throw 'Enter a valid administrator email address.' }
    if ($password.Length -lt 12) { throw 'Administrator password must contain at least 12 characters.' }
    if ($password.Contains("`r") -or $password.Contains("`n")) { throw 'Administrator password cannot contain a line break.' }
    $path = Join-Path $script:ProjectRoot 'backend/.env'
    $existing = [IO.File]::ReadAllText($path)
    $prefix = if ($existing.EndsWith("`n") -or $existing.EndsWith("`r")) { '' } else { "`r`n" }
    $addition = @(
        'ADMIN_NAME=' + (Quote-DotEnv $name),
        'ADMIN_EMAIL=' + (Quote-DotEnv $email),
        'ADMIN_PASSWORD=' + (Quote-DotEnv $password)
    ) -join "`r`n"
    [IO.File]::AppendAllText($path, $prefix + $addition + "`r`n", [Text.UTF8Encoding]::new($false))
    $password = $null
    Write-LauncherLog 'Added user-provided local administrator credentials because the initialized database had no administrator.'
    return Get-ValidatedEnvironment
}

function Invoke-RootNpm([string[]]$Arguments, [string]$SecretToRedact = '') {
    $previousPreference = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    Push-Location $script:ProjectRoot
    try { $output = @(& $script:NpmCommand @Arguments 2>&1); $code = $LASTEXITCODE } finally { Pop-Location; $ErrorActionPreference = $previousPreference }
    $safe = @($output | ForEach-Object {
        $line = [string]$_
        if ($SecretToRedact) { $line = $line.Replace($SecretToRedact, '[redacted]') }
        $line
    })
    foreach ($line in $safe) { Write-LauncherLog $line }
    return [pscustomobject]@{ ExitCode = $code; Output = $safe }
}

function Show-CommandFailure($Result, [string]$What) {
    Write-Host "FAILED: $What" -ForegroundColor Red
    Write-Host 'Last command output:'
    @($Result.Output | Select-Object -Last 14) | ForEach-Object { Write-Host "  $_" }
    Write-Host "Log: $($script:LauncherLog)"
    Write-LauncherLog "FAILED: $What (exit $($Result.ExitCode))."
}

function Test-Prerequisites {
    Write-Step '1/6' 'Checking system requirements...'
    if (-not $script:NodeCommand) { throw 'Node.js 22 or later is required. Install the current Node.js LTS from https://nodejs.org, then open a new terminal.' }
    if (-not $script:NpmCommand) { throw 'npm was not found. Reinstall Node.js 22 or later with npm included, then open a new terminal.' }
    $previousPreference = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { $nodeVersion = (& $script:NodeCommand --version | Select-Object -First 1).ToString().Trim() } finally { $ErrorActionPreference = $previousPreference }
    $nodeMajor = 0
    if ($nodeVersion -notmatch '^v?(\d+)\.') { throw 'Could not read the installed Node.js version.' }
    $nodeMajor = [int]$Matches[1]
    if ($nodeMajor -lt 22) { throw "Node.js 22 or later is required; found $nodeVersion. Install the current Node.js LTS and retry." }
    $previousPreference = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { $npmVersion = (& $script:NpmCommand --version | Select-Object -First 1).ToString().Trim() } finally { $ErrorActionPreference = $previousPreference }
    if ($npmVersion -notmatch '^(\d+)\.' -or [int]$Matches[1] -lt 10) { throw "npm 10 or later is required; found $npmVersion. Update Node.js/npm and retry." }
    Write-Host "  [OK] Node.js $nodeVersion and npm $npmVersion detected. Python is not required."
    Write-LauncherLog "Prerequisites passed: Node.js $nodeVersion, npm $npmVersion."
}

function Test-Dependencies {
    Write-Step '2/6' 'Checking project dependencies...'
    $hiddenLock = Join-Path $script:ProjectRoot 'node_modules/.package-lock.json'
    $rootModules = Join-Path $script:ProjectRoot 'node_modules'
    $lockFile = Join-Path $script:ProjectRoot 'package-lock.json'
    $installNeeded = -not (Test-Path -LiteralPath $hiddenLock)
    if (-not $installNeeded -and (Get-Item -LiteralPath $lockFile).LastWriteTimeUtc -gt (Get-Item -LiteralPath $hiddenLock).LastWriteTimeUtc) { $installNeeded = $true }
    if (-not $installNeeded) {
        Push-Location $script:ProjectRoot
        $previousPreference = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try { & $script:NpmCommand ls --workspaces --depth=0 *> $null; if ($LASTEXITCODE -ne 0) { $installNeeded = $true } } finally { Pop-Location; $ErrorActionPreference = $previousPreference }
    }
    if ($installNeeded) {
        Write-Host '  Dependencies are missing or out of date. Running npm ci (this happens only when needed)...'
        Write-LauncherLog 'Installing locked project dependencies with npm ci.'
        $install = Invoke-RootNpm -Arguments @('ci')
        if ($install.ExitCode -ne 0) { Show-CommandFailure $install 'npm ci failed.'; throw "npm ci failed with exit code $($install.ExitCode). Check network access and logs\launcher.log, then retry." }
    }
    if (-not (Test-Path -LiteralPath $rootModules)) { throw 'npm ci completed but node_modules is missing. Check permissions and retry.' }
    Write-Host '  [OK] Project dependencies are ready.'
}

function Test-PortAvailability {
    $ports = @{}
    foreach ($port in @(4000, 5173)) { $ports[$port] = @(Get-PortOwners $port) }
    return $ports
}

function Show-Conflict([hashtable]$Ports, [string]$Detail) {
    $occupied = foreach ($port in @(4000, 5173)) { if ($Ports[$port].Count -gt 0) { "port $port (PID $($Ports[$port] -join ', '))" } }
    throw "Cannot start Evently: $($occupied -join '; ') is already in use. $Detail Stop only the application that owns that port, or change the conflicting service's configuration. The launcher did not terminate any unrelated process."
}

function Wait-ForConsoleClose([bool]$Owned) {
    if ($Owned) {
        Write-Host ''
        Write-Host 'Keep this window open while using Evently. Press Q to close this window; services keep running.'
        Write-Host 'Use Stop-Evently.bat to stop the services safely.'
    } else {
        Write-Host ''
        Write-Host 'Evently is managed by another process. Press Q to close this window; use its original launcher to stop it.'
    }
    $lastHealthCheck = Get-Date
    while ($true) {
        try {
            if ([Console]::KeyAvailable) {
                $key = [Console]::ReadKey($true)
                if ($key.Key -eq [ConsoleKey]::Q) { break }
            }
        } catch { [void](Read-Host 'Press Enter to close this launcher window'); break }
        if (((Get-Date) - $lastHealthCheck).TotalSeconds -ge 10) {
            if (-not (Test-HttpService Backend) -or -not (Test-HttpService Frontend)) {
                Write-Host "A service is no longer responding. See $($script:BackendLog) and $($script:FrontendLog)." -ForegroundColor Yellow
                Write-LauncherLog 'A service stopped responding while the launcher window was open.'
                break
            }
            $lastHealthCheck = Get-Date
        }
        Start-Sleep -Milliseconds 200
    }
}

function Open-Evently([string]$ReadyMessage) {
    Write-Host ''
    Write-Host '========================================================'
    Write-Host '              EVENTLY IS READY TO USE'
    Write-Host '========================================================'
    Write-Host '  Application : http://localhost:5173'
    Write-Host '  Backend API : http://localhost:4000/api'
    Write-Host '  Health      : http://localhost:4000/api/health'
    Write-Host "  $ReadyMessage"
    Write-Host '  Logs        : logs\launcher.log, backend.log, frontend.log'
    Write-Host '========================================================'
    try {
        Start-Process 'http://localhost:5173' -ErrorAction Stop
        Write-Host '  Your default browser has been asked to open Evently.'
        Write-LauncherLog 'Verified backend and frontend ready; requested default browser to open the Evently URL.'
    } catch {
        Write-Host "  Browser could not be opened automatically. Visit http://localhost:5173."
        Write-LauncherLog "Browser launch request failed: $($_.Exception.Message)"
    }
}

function Start-Evently {
    Write-Host '========================================================'
    Write-Host '                       EVENTLY'
    Write-Host '              Event Ticket Booking System'
    Write-Host '========================================================'
    Acquire-LauncherMutex
    Test-Prerequisites

    $ports = Test-PortAvailability
    $backendReady = Test-HttpService Backend
    $frontendReady = Test-HttpService Frontend
    $metadata = Read-ProcessMetadata

    if ($backendReady -and $frontendReady) {
        $ours = (Test-PortsBelongToManager $metadata)
        if (-not $ours) {
            # The HTTP signatures distinguish Evently from unrelated listeners if another launcher owns it.
        }
        Write-Host '  [OK] Both Evently service signatures and health checks passed.'
        Write-LauncherLog 'Existing Evently backend health response and frontend title were verified.'
        Open-Evently 'Evently was already running; no duplicate services were started.'
        Release-LauncherMutex
        Wait-ForConsoleClose ([bool]$ours)
        return
    }

    if ($metadata -and ((Test-ManagerRecord $metadata) -or (Test-RootRecord $metadata))) {
        Write-Host '  An Evently process from this launcher is still starting or is partially available; waiting without starting duplicates.'
        $until = (Get-Date).AddSeconds(60)
        while ((Get-Date) -lt $until) {
            Start-Sleep -Seconds 2
            $backendReady = Test-HttpService Backend
            $frontendReady = Test-HttpService Frontend
            if ($backendReady -and $frontendReady -and (Test-PortsBelongToManager $metadata)) {
                Open-Evently 'The existing Evently services became ready.'
                Release-LauncherMutex
                Wait-ForConsoleClose $true
                return
            }
            if (-not (Test-ManagerRecord $metadata) -and -not (Test-RootRecord $metadata)) { break }
        }
        if ((Test-ManagerRecord $metadata) -or (Test-RootRecord $metadata)) { [void](Stop-TrackedServices $metadata) }
        $ports = Test-PortAvailability
    }

    if ($ports[4000].Count -gt 0 -or $ports[5173].Count -gt 0) {
        if ($backendReady -xor $frontendReady) { Show-Conflict $ports 'A partial Evently-like service was detected. It was left untouched to avoid disrupting another application.' }
        Show-Conflict $ports 'The responding service did not match Evently health checks.'
    }

    # Dependency checks follow the existing-service fast path so a running copy is not duplicated.
    Test-Dependencies
    Write-Step '3/6' 'Validating backend environment configuration...'
    $config = Get-ValidatedEnvironment
    Write-Host '  [OK] Environment is valid; secrets remain in the ignored backend/.env file.'

    Write-Step '4/6' 'Preparing SQLite database...'
    $migration = Invoke-RootNpm -Arguments @('run', 'db:migrate')
    if ($migration.ExitCode -ne 0) { Show-CommandFailure $migration 'Database migration / Prisma Client generation failed.'; throw 'Database setup failed. The existing database was not reset.' }
    $seedCheck = Invoke-RootNpm -Arguments @('run', 'db:check-seed')
    if ($seedCheck.ExitCode -ne 0) { Show-CommandFailure $seedCheck 'Could not check the existing seed data.'; throw 'Database check failed. The existing database was not reset.' }
    $seedState = @($seedCheck.Output | ForEach-Object { ([string]$_).Trim() } | Where-Object { $_ -in @('SEED_ADMIN_REQUIRED', 'SEED_EVENTS_REQUIRED', 'SEED_READY') } | Select-Object -Last 1)
    if ($seedState.Count -eq 0) { Show-CommandFailure $seedCheck 'Database seed status was not returned.'; throw 'Database seed status could not be confirmed.' }
    if ($seedState[0] -ne 'SEED_READY') {
        if ($seedState[0] -eq 'SEED_ADMIN_REQUIRED' -and -not $config.ADMIN_EMAIL) { $config = Add-AdministratorCredentials $config }
        $redactEmail = if ($config.ADMIN_EMAIL) { [string]$config.ADMIN_EMAIL } else { '' }
        $seed = Invoke-RootNpm -Arguments @('run', 'db:seed') -SecretToRedact $redactEmail
        if ($seed.ExitCode -ne 0) { Show-CommandFailure $seed 'Administrator or demonstration data initialization failed.'; throw 'Database seeding failed. Existing records were preserved.' }
        if ($seedState[0] -eq 'SEED_ADMIN_REQUIRED') { Write-Host '  [OK] The initial administrator and missing demonstration events were initialized.' }
        else { Write-Host '  [OK] Missing demonstration events were initialized; existing administrator and records were preserved.' }
    } else {
        Write-Host '  [OK] Migrations are current; administrator and all nine demonstration events already exist.'
    }

    Write-Step '5/6' 'Starting Evently services with npm run dev...'
    foreach ($log in @($script:BackendLog, $script:FrontendLog)) {
        if ((Test-Path -LiteralPath $log) -and (Get-Item -LiteralPath $log).Length -gt 4MB) {
            $previous = "$log.1"
            if (Test-Path -LiteralPath $previous) { Remove-Item -LiteralPath $previous -Force }
            Move-Item -LiteralPath $log -Destination $previous -Force
        }
    }
    Remove-Item -LiteralPath $script:StopFile -Force -ErrorAction SilentlyContinue
    $powershell = Join-Path $PSHOME 'powershell.exe'
    if (-not (Test-Path -LiteralPath $powershell)) { $powershell = (Get-Command powershell.exe).Source }
    $args = "-NoLogo -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$($script:ManagerScript)`" -ProjectRoot `"$($script:ProjectRoot)`" -RuntimeDirectory `"$($script:RuntimeDirectory)`" -LogDirectory `"$($script:LogDirectory)`""
    $manager = Start-Process -FilePath $powershell -ArgumentList $args -WorkingDirectory $script:ProjectRoot -WindowStyle Hidden -PassThru
    $managerTicks = $manager.StartTime.ToUniversalTime().Ticks
    Write-ProcessMetadata $manager.Id $managerTicks 0 0

    Write-Step '6/6' 'Waiting for backend and frontend health checks...'
    $deadline = (Get-Date).AddSeconds(90)
    $ready = $false
    $lastProgress = 0
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Milliseconds 900
        $metadata = Read-ProcessMetadata
        $backendReady = Test-HttpService Backend
        $frontendReady = Test-HttpService Frontend
        if ($backendReady -and $frontendReady -and (Test-PortsBelongToManager $metadata)) { $ready = $true; break }
        $elapsed = [int]((90 - ($deadline - (Get-Date)).TotalSeconds))
        if ($elapsed -ge $lastProgress + 10) {
            $lastProgress = $elapsed
            Write-Host "  Still starting ($elapsed seconds): backend $(if ($backendReady) {'ready'} else {'waiting'}), frontend $(if ($frontendReady) {'ready'} else {'waiting'})."
        }
        if ($manager.HasExited) { break }
    }

    if (-not $ready) {
        $apiNow = Test-HttpService Backend
        $webNow = Test-HttpService Frontend
        [void](Stop-TrackedServices (Read-ProcessMetadata))
        $failed = @()
        if (-not $apiNow) { $failed += 'backend on port 4000' }
        if (-not $webNow) { $failed += 'frontend on port 5173' }
        if ($failed.Count -eq 0) { $failed += 'process ownership/readiness verification' }
        Write-Host "FAILED: $($failed -join ' and ') did not pass Evently readiness checks." -ForegroundColor Red
        Write-Host "Backend log: $($script:BackendLog)"
        Write-Host "Frontend log: $($script:FrontendLog)"
        Write-Host 'Review those logs and logs\launcher.log, resolve the reported issue, then start again.'
        Write-LauncherLog "Readiness failure: $($failed -join ', ')."
        throw 'Evently startup did not complete successfully.'
    }

    Write-Host '  [OK] Backend health endpoint and Evently frontend are responding from the launched process tree.'
    Write-Host '  [OK] SQLite database and nine demonstration events are ready.'
    Open-Evently 'Services were started and verified by bounded health polling.'
    Release-LauncherMutex
    Wait-ForConsoleClose $true
}

function Stop-Evently {
    Write-Host '========================================================'
    Write-Host '                 STOP EVENTLY SERVICES'
    Write-Host '========================================================'
    Acquire-LauncherMutex
    $metadata = Read-ProcessMetadata
    if (-not $metadata) {
        Write-Host 'No launcher process record was found. Checking whether Evently is already stopped...'
        $ports = Test-PortAvailability
        if ($ports[4000].Count -eq 0 -and $ports[5173].Count -eq 0) {
            Write-Host 'Evently is not running. No processes were changed.'
            Write-LauncherLog 'Stop requested while Evently was not running.'
            return
        }
        Show-Conflict $ports 'These listeners are not owned by this launcher, so they were left untouched.'
    }
    if (-not (Test-ManagerRecord $metadata) -and -not (Test-RootRecord $metadata)) {
        Remove-Item -LiteralPath $script:ProcessFile -Force -ErrorAction SilentlyContinue
        Write-Host 'The saved Evently process information was stale. No unrelated process was stopped.'
        $ports = Test-PortAvailability
        $occupied = foreach ($port in @(4000, 5173)) { if ($ports[$port].Count -gt 0) { "port $port (PID $($ports[$port] -join ', '))" } }
        if ($occupied) { Write-Host "Port $($occupied -join ' and ') is still in use by a process this launcher cannot verify. Inspect it before stopping anything manually." }
        Write-LauncherLog 'Removed stale process metadata after PID and process-start checks failed.'
        return
    }
    Write-Host 'Stopping only the verified Evently process tree...'
    $stopped = Stop-TrackedServices $metadata -WaitForPorts
    if ($stopped) {
        Write-Host 'Evently services stopped. Ports 4000 and 5173 are clear.'
        Write-LauncherLog 'Stop completed; Evently service ports are clear.'
    } else {
        Write-Host 'Evently was already stopped. Stale launcher information was cleared.'
    }
}

try {
    if ($Action -eq 'Start') { Start-Evently } else { Stop-Evently }
    exit 0
} catch {
    $message = $_.Exception.Message
    Write-Host "`nERROR: $message" -ForegroundColor Red
    Write-LauncherLog "ERROR: $message"
    exit 1
} finally {
    Release-LauncherMutex
}
