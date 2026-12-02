<#
.SYNOPSIS
    Builds automotive-learning-launcher.exe using Go or PyInstaller.
.DESCRIPTION
    Prefers Go (`tools/launcher/main.go`) for a zero-dependency static Windows binary.
    Falls back to PyInstaller (`tools/launcher.py`) if Go is unavailable.
    Outputs build artifacts to `dist/`.
#>

[CmdletBinding()]
param(
    [ValidateSet("auto", "go", "pyinstaller")]
    [string]$Target = "auto"
)

$ErrorActionPreference = "Stop"

$WorkspaceRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$DistDir = Join-Path $WorkspaceRoot "dist"
$ExePath = Join-Path $DistDir "automotive-learning-launcher.exe"

if (-not (Test-Path $DistDir)) {
    New-Item -ItemType Directory -Path $DistDir -Force | Out-Null
}

$goCmd = Get-Command "go" -ErrorAction SilentlyContinue
$pyinstallerCmd = Get-Command "pyinstaller" -ErrorAction SilentlyContinue

if ($Target -eq "go" -or ($Target -eq "auto" -and $goCmd)) {
    if (-not $goCmd) {
        throw "Go compiler not found on PATH. Install Go 1.22+ or use -Target pyinstaller."
    }
    Write-Host "[BUILD] Compiling Go launcher -> $ExePath" -ForegroundColor Cyan
    Push-Location (Join-Path $WorkspaceRoot "tools\launcher")
    try {
        $env:GOOS = "windows"
        $env:GOARCH = "amd64"
        $env:CGO_ENABLED = "0"
        & go build -trimpath -ldflags "-s -w" -o $ExePath .
        if ($LASTEXITCODE -ne 0) { throw "go build failed with exit code $LASTEXITCODE" }
    }
    finally {
        Pop-Location
    }
    Write-Host "[OK] Built $ExePath" -ForegroundColor Green
    exit 0
}

if ($Target -eq "pyinstaller" -or ($Target -eq "auto" -and $pyinstallerCmd)) {
    if (-not $pyinstallerCmd) {
        throw "PyInstaller not found on PATH. Install via 'pip install pyinstaller'."
    }
    Write-Host "[BUILD] Bundling Python launcher with PyInstaller -> $ExePath" -ForegroundColor Cyan
    & pyinstaller --onefile --name "automotive-learning-launcher" --distpath $DistDir (Join-Path $WorkspaceRoot "tools\launcher.py")
    if ($LASTEXITCODE -ne 0) { throw "pyinstaller failed with exit code $LASTEXITCODE" }
    Write-Host "[OK] Built $ExePath" -ForegroundColor Green
    exit 0
}

Write-Warning "Neither 'go' nor 'pyinstaller' is installed on this host."
Write-Host "Install Go 1.22+ (recommended) or PyInstaller, then run:"
Write-Host "  .\tools\build-launcher.ps1"
exit 1
