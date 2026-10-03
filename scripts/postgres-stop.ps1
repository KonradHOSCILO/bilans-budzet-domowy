$ErrorActionPreference = "Stop"

. (Join-Path $PSScriptRoot "postgres-common.ps1")

$postgresRoot = Join-Path $mappedProjectRoot ".local\postgres"
$dataDirectory = Join-Path $postgresRoot "data"
$pgCtl = Get-ChildItem -Path $postgresRoot -Filter "pg_ctl.exe" -Recurse -File -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -match "\\bin\\pg_ctl\.exe$" } |
    Select-Object -First 1

if (-not $pgCtl -or -not (Test-Path (Join-Path $dataDirectory "PG_VERSION"))) {
    Write-Host "Lokalna baza PostgreSQL nie jest skonfigurowana."
    exit 0
}

& $pgCtl.FullName status -D $dataDirectory *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "PostgreSQL jest już zatrzymany."
    exit 0
}

& $pgCtl.FullName stop -D $dataDirectory -m fast
if ($LASTEXITCODE -ne 0) {
    throw "Nie udało się zatrzymać PostgreSQL."
}

Write-Host "PostgreSQL zatrzymany."
