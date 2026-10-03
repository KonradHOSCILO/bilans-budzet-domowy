$ErrorActionPreference = "Stop"

. (Join-Path $PSScriptRoot "postgres-common.ps1")

$postgresRoot = Join-Path $mappedProjectRoot ".local\postgres"
$dataDirectory = Join-Path $postgresRoot "data"
$logPath = Join-Path $postgresRoot "postgres.log"
$pgCtl = Get-ChildItem -Path $postgresRoot -Filter "pg_ctl.exe" -Recurse -File -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -match "\\bin\\pg_ctl\.exe$" } |
    Select-Object -First 1

if (-not $pgCtl -or -not (Test-Path (Join-Path $dataDirectory "PG_VERSION"))) {
    throw "Brak lokalnej bazy PostgreSQL. Uruchom najpierw scripts/postgres-setup.ps1."
}

& $pgCtl.FullName status -D $dataDirectory *> $null
if ($LASTEXITCODE -eq 0) {
    Write-Host "PostgreSQL już działa na 127.0.0.1:5432."
    exit 0
}

& $pgCtl.FullName start -D $dataDirectory -l $logPath -o "-p 5432 -h 127.0.0.1"
if ($LASTEXITCODE -ne 0) {
    throw "Nie udało się uruchomić PostgreSQL. Sprawdź $logPath."
}

Write-Host "PostgreSQL uruchomiony na 127.0.0.1:5432."
