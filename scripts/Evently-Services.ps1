param(
    [Parameter(Mandatory = $true)][string]$ProjectRoot,
    [Parameter(Mandatory = $true)][string]$RuntimeDirectory,
    [Parameter(Mandatory = $true)][string]$LogDirectory
)

$ErrorActionPreference = 'Stop'
$ProjectRoot = [IO.Path]::GetFullPath($ProjectRoot)
$RuntimeDirectory = [IO.Path]::GetFullPath($RuntimeDirectory)
$LogDirectory = [IO.Path]::GetFullPath($LogDirectory)
$processFile = Join-Path $RuntimeDirectory 'process.json'
$stopFile = Join-Path $RuntimeDirectory 'stop.request'
$process = $null
$job = $null

function Write-ServiceLog([string]$line) {
    if ([string]::IsNullOrWhiteSpace($line)) { return }
    $file = Join-Path $LogDirectory 'launcher.log'
    if ($line -match '^\[api\]') { $file = Join-Path $LogDirectory 'backend.log' }
    elseif ($line -match '^\[web\]') { $file = Join-Path $LogDirectory 'frontend.log' }

    try {
        if ((Test-Path -LiteralPath $file) -and (Get-Item -LiteralPath $file).Length -gt 4MB) {
            $oldFile = "$file.1"
            if (Test-Path -LiteralPath $oldFile) { Remove-Item -LiteralPath $oldFile -Force }
            Move-Item -LiteralPath $file -Destination $oldFile -Force
        }
        $entry = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $line`r`n"
        [IO.File]::AppendAllText($file, $entry, [Text.UTF8Encoding]::new($false))
    } catch { }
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

function New-KillOnCloseJob {
    $definition = @'
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;

public sealed class EventlyJob : IDisposable {
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern IntPtr CreateJobObject(IntPtr lpJobAttributes, string lpName);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool SetInformationJobObject(IntPtr hJob, int JobObjectInfoClass, IntPtr lpJobObjectInfo, uint cbJobObjectInfoLength);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool CloseHandle(IntPtr hObject);

    const int JobObjectExtendedLimitInformation = 9;
    const uint JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE = 0x2000;

    [StructLayout(LayoutKind.Sequential)]
    struct JOBOBJECT_BASIC_LIMIT_INFORMATION {
        public long PerProcessUserTimeLimit;
        public long PerJobUserTimeLimit;
        public uint LimitFlags;
        public UIntPtr MinimumWorkingSetSize;
        public UIntPtr MaximumWorkingSetSize;
        public uint ActiveProcessLimit;
        public IntPtr Affinity;
        public uint PriorityClass;
        public uint SchedulingClass;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct IO_COUNTERS {
        public ulong ReadOperationCount;
        public ulong WriteOperationCount;
        public ulong OtherOperationCount;
        public ulong ReadTransferCount;
        public ulong WriteTransferCount;
        public ulong OtherTransferCount;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION {
        public JOBOBJECT_BASIC_LIMIT_INFORMATION BasicLimitInformation;
        public IO_COUNTERS IoInfo;
        public UIntPtr ProcessMemoryLimit;
        public UIntPtr JobMemoryLimit;
        public UIntPtr PeakProcessMemoryUsed;
        public UIntPtr PeakJobMemoryUsed;
    }

    IntPtr handle;

    public EventlyJob() {
        handle = CreateJobObject(IntPtr.Zero, null);
        if (handle == IntPtr.Zero) throw new InvalidOperationException("CreateJobObject failed.");
        var info = new JOBOBJECT_EXTENDED_LIMIT_INFORMATION();
        info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        int length = Marshal.SizeOf(typeof(JOBOBJECT_EXTENDED_LIMIT_INFORMATION));
        IntPtr pointer = Marshal.AllocHGlobal(length);
        try {
            Marshal.StructureToPtr(info, pointer, false);
            if (!SetInformationJobObject(handle, JobObjectExtendedLimitInformation, pointer, (uint)length)) {
                throw new InvalidOperationException("SetInformationJobObject failed.");
            }
        } finally {
            Marshal.FreeHGlobal(pointer);
        }
    }

    public void Assign(Process process) {
        if (!AssignProcessToJobObject(handle, process.Handle)) {
            throw new InvalidOperationException("AssignProcessToJobObject failed.");
        }
    }

    public void Dispose() {
        if (handle != IntPtr.Zero) {
            CloseHandle(handle);
            handle = IntPtr.Zero;
        }
    }
}
'@
    if (-not ('EventlyJob' -as [type])) { Add-Type -TypeDefinition $definition -Language CSharp }
    return New-Object EventlyJob
}

try {
    New-Item -ItemType Directory -Force -Path $RuntimeDirectory, $LogDirectory | Out-Null
    $info = New-Object Diagnostics.ProcessStartInfo
    $info.FileName = $env:ComSpec
    $info.Arguments = '/d /s /c "npm run dev"'
    $info.WorkingDirectory = $ProjectRoot
    $info.UseShellExecute = $false
    $info.CreateNoWindow = $true
    $info.RedirectStandardOutput = $true
    $info.RedirectStandardError = $true

    $process = New-Object Diagnostics.Process
    $process.StartInfo = $info
    if (-not $process.Start()) { throw 'Could not start npm run dev.' }
    try {
        $job = New-KillOnCloseJob
        $job.Assign($process)
        Write-ServiceLog 'Assigned npm run dev to a Windows job that stops children if this supervisor exits.'
    } catch {
        Write-ServiceLog "Job object unavailable; falling back to tracked process-tree shutdown. $($_.Exception.Message)"
        if ($job) { try { $job.Dispose() } catch { }; $job = $null }
    }
    $stdoutRead = $process.StandardOutput.ReadLineAsync()
    $stderrRead = $process.StandardError.ReadLineAsync()
    $processStartTicks = (Get-Process -Id $process.Id).StartTime.ToUniversalTime().Ticks
    $managerStartTicks = (Get-Process -Id $PID).StartTime.ToUniversalTime().Ticks
    $metadata = [ordered]@{
        ManagerPid = $PID
        ManagerStartUtcTicks = $managerStartTicks
        RootPid = $process.Id
        RootStartUtcTicks = $processStartTicks
        ManagerScript = [IO.Path]::GetFullPath($PSCommandPath)
        ProjectRoot = $ProjectRoot
    }
    $metadata | ConvertTo-Json | Set-Content -LiteralPath $processFile -Encoding UTF8
    Write-ServiceLog "Started npm run dev process tree (PID $($process.Id))."

    $stopRequested = $false
    while (-not $process.HasExited) {
        if ($stdoutRead.IsCompleted) {
            try { $line = $stdoutRead.GetAwaiter().GetResult(); if ($null -ne $line) { Write-ServiceLog $line }; $stdoutRead = $process.StandardOutput.ReadLineAsync() } catch { $stdoutRead = [Threading.Tasks.Task]::FromResult($null) }
        }
        if ($stderrRead.IsCompleted) {
            try { $line = $stderrRead.GetAwaiter().GetResult(); if ($null -ne $line) { Write-ServiceLog $line }; $stderrRead = $process.StandardError.ReadLineAsync() } catch { $stderrRead = [Threading.Tasks.Task]::FromResult($null) }
        }
        if (Test-Path -LiteralPath $stopFile) {
            Remove-Item -LiteralPath $stopFile -Force -ErrorAction SilentlyContinue
            $stopRequested = $true
            break
        }
        Start-Sleep -Milliseconds 300
    }
    try { $process.WaitForExit(1000) | Out-Null } catch { }
    foreach ($readTask in @($stdoutRead, $stderrRead)) {
        if ($readTask.IsCompleted) { try { $line = $readTask.GetAwaiter().GetResult(); if ($null -ne $line) { Write-ServiceLog $line } } catch { } }
    }

    if ($stopRequested -and -not $process.HasExited) {
        Write-ServiceLog 'Received a scoped shutdown request.'
        $oldPreference = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try { & taskkill.exe /T /PID $process.Id *> $null } catch { } finally { $ErrorActionPreference = $oldPreference }
        $until = (Get-Date).AddSeconds(5)
        while (-not $process.HasExited -and (Get-Date) -lt $until) { Start-Sleep -Milliseconds 200 }
        if (-not $process.HasExited) { Write-ServiceLog 'Graceful tree shutdown did not finish; stopping only descendants of the tracked npm process.' }
        Stop-ProcessTree $process.Id
    }
    try { $process.WaitForExit(5000) | Out-Null } catch { }
    Write-ServiceLog "npm run dev process exited with code $($process.ExitCode)."
} catch {
    Write-ServiceLog "Service supervisor error: $($_.Exception.Message)"
} finally {
    if ($process -and -not $process.HasExited) {
        $oldPreference = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try { & taskkill.exe /T /PID $process.Id *> $null } catch { } finally { $ErrorActionPreference = $oldPreference }
        Stop-ProcessTree $process.Id
    }
    if ($job) { try { $job.Dispose() } catch { } }
    if ($process) { $process.Dispose() }
}
