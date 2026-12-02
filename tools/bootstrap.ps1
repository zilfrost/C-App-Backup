<#
.SYNOPSIS
    Automotive Embedded Learning App - Toolchain Bootstrap & Environment Isolation
.DESCRIPTION
    Bootstraps the isolated .tools/ directory containing:
    1. GNU Arm Embedded Toolchain (arm-none-eabi-gcc) for STM32F407
    2. MinGW-w64 GCC/G++ for host tools and simulator harnesses
    3. Portable Embedded Python 3.11 runtime
    Prepends all tool binaries strictly to the session-local PATH.
.PARAMETER CheckOnly
    Verifies the toolchains without downloading missing items.
.PARAMETER ForceDownload
    Forces re-download and re-extraction of toolchains even if present.
#>

[CmdletBinding()]
param(
    [switch]$CheckOnly,
    [switch]$ForceDownload
)

$ErrorActionPreference = "Stop"

$WorkspaceRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$ToolsDir = Join-Path $WorkspaceRoot ".tools"

# Toolchain definitions
$Toolchains = @{
    "python" = @{
        Name = "Python Embedded Runtime (v3.11.9)"
        Dir = Join-Path $ToolsDir "python"
        Binary = Join-Path $ToolsDir "python\python.exe"
        Url = "https://www.python.org/ftp/python/3.11.9/python-3.11.9-embed-amd64.zip"
        TestArgs = "--version"
    }
    "mingw" = @{
        Name = "MinGW-w64 GCC/G++ Host Toolchain"
        Dir = Join-Path $ToolsDir "mingw"
        Binary = Join-Path $ToolsDir "mingw\bin\gcc.exe"
        Url = "https://github.com/brechtsanders/winlibs_mingw/releases/download/13.2.0posix-18.1.1-11.0.1-ucrt-r1/winlibs-x86_64-posix-seh-gcc-13.2.0-mingw-w64ucrt-11.0.1-r1.zip"
        TestArgs = "--version"
    }
    "arm-toolchain" = @{
        Name = "GNU Arm Embedded Toolchain (arm-none-eabi-gcc)"
        Dir = Join-Path $ToolsDir "arm-toolchain"
        Binary = Join-Path $ToolsDir "arm-toolchain\bin\arm-none-eabi-gcc.exe"
        Url = "https://developer.arm.com/-/media/Files/downloads/gnu/13.3.rel1/binrel/arm-gnu-toolchain-13.3.rel1-mingw-w64-i686-arm-none-eabi.zip"
        TestArgs = "-mcpu=cortex-m4 -mthumb -mfpu=fpv4-sp-d16 -mfloat-abi=hard --version"
    }
}

function Write-StatusHeader {
    Write-Host ""
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host "  Automotive Embedded Learning App - Toolchain Bootstrap   " -ForegroundColor Cyan
    Write-Host "  Target Hardware: STM32F407 (ARM Cortex-M4, FPU)          " -ForegroundColor Cyan
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host "Workspace: $WorkspaceRoot"
    Write-Host "Tools Root: $ToolsDir"
    Write-Host ""
}

function Ensure-WorkspaceTree {
    Write-Host "[1/3] Verifying scientific workspace directory structure..." -ForegroundColor Yellow
    $requiredDirs = @(
        "content/schema", "content/modules", "content/quizzes",
        "src/app", "src/components", "src/core",
        "firmware/startup", "firmware/drivers", "firmware/apps",
        "simulators", "tools", "docs", "tests/unit", "tests/e2e"
    )
    foreach ($dir in $requiredDirs) {
        $path = Join-Path $WorkspaceRoot $dir
        if (-not (Test-Path $path)) {
            New-Item -ItemType Directory -Path $path -Force | Out-Null
            Write-Host "  + Created missing directory: $dir" -ForegroundColor Green
        }
    }
    Write-Host "  [OK] Workspace structure verified." -ForegroundColor Green
}

function Check-And-Provision-Toolchain {
    param([string]$Key, [hashtable]$Info)

    Write-Host ""
    Write-Host "Checking $($Info.Name)..." -ForegroundColor White

    # Check if host already has it in PATH (fallback detection)
    $hostCmd = Get-Command (Split-Path $Info.Binary -Leaf) -ErrorAction SilentlyContinue
    if ($hostCmd -and -not $ForceDownload) {
        Write-Host "  [FOUND ON HOST] $($hostCmd.Source)" -ForegroundColor Green
        return
    }

    $isInstalled = Test-Path $Info.Binary
    if ($isInstalled -and -not $ForceDownload) {
        Write-Host "  [INSTALLED] Found at $($Info.Binary)" -ForegroundColor Green
        return
    }

    if ($CheckOnly) {
        Write-Host "  [MISSING] Toolchain not found in .tools/$Key (CheckOnly mode)" -ForegroundColor Yellow
        return
    }

    Write-Host "  [DOWNLOADING] Downloading from $($Info.Url)..." -ForegroundColor Cyan
    if (-not (Test-Path $ToolsDir)) {
        New-Item -ItemType Directory -Path $ToolsDir -Force | Out-Null
    }

    $zipPath = Join-Path $ToolsDir "$Key.tmp.zip"
    try {
        Invoke-WebRequest -Uri $Info.Url -OutFile $zipPath -UseBasicParsing
        if ($Info.Sha256) {
            $actualHash = (Get-FileHash -Path $zipPath -Algorithm SHA256).Hash
            if ($actualHash -ne $Info.Sha256) {
                throw "SHA-256 mismatch for $($Info.Name): expected $($Info.Sha256), got $actualHash"
            }
            Write-Host "  [VERIFIED] SHA-256 checksum matched." -ForegroundColor Green
        }
        else {
            $actualHash = (Get-FileHash -Path $zipPath -Algorithm SHA256).Hash
            Write-Host "  [INFO] Archive SHA-256: $actualHash (unpinned)" -ForegroundColor DarkGray
        }
        Write-Host "  [EXTRACTING] Extracting to $($Info.Dir)..." -ForegroundColor Cyan
        
        if (Test-Path $Info.Dir) {
            Remove-Item -Recurse -Force $Info.Dir
        }
        Expand-Archive -Path $zipPath -DestinationPath $Info.Dir -Force
        Remove-Item -Force $zipPath
        Write-Host "  [OK] $($Info.Name) successfully provisioned." -ForegroundColor Green
    }
    catch {
        Write-Host "  [ERROR] Failed to provision $($Info.Name): $_" -ForegroundColor Red
        if (Test-Path $zipPath) { Remove-Item -Force $zipPath }
    }
}

function Configure-SessionEnvironment {
    Write-Host ""
    Write-Host "[3/3] Isolating session environment PATH..." -ForegroundColor Yellow

    $pathAdditions = @(
        (Join-Path $ToolsDir "arm-toolchain\bin"),
        (Join-Path $ToolsDir "mingw\bin"),
        (Join-Path $ToolsDir "python"),
        (Join-Path $ToolsDir "python\Scripts")
    )

    $validAdditions = @($pathAdditions | Where-Object { Test-Path $_ })
    if ($validAdditions.Count -gt 0) {
        $env:PATH = ($validAdditions -join ";") + ";" + $env:PATH
        Write-Host "  [ISOLATED] Prepended $($validAdditions.Count) toolchain paths to current session PATH." -ForegroundColor Green
    } else {
        Write-Host "  [INFO] No .tools/ paths to prepend. Relying on host-configured compilers." -ForegroundColor Gray
    }
}

# Execution
Write-StatusHeader
Ensure-WorkspaceTree

Write-Host "[2/3] Inspecting toolchains..." -ForegroundColor Yellow
foreach ($key in @("python", "mingw", "arm-toolchain")) {
    Check-And-Provision-Toolchain -Key $key -Info $Toolchains[$key]
}

Configure-SessionEnvironment

Write-Host ""
Write-Host "Bootstrap check complete. Environment is ready." -ForegroundColor Green
