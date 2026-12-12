$ErrorActionPreference = "Stop"

. (Join-Path $PSScriptRoot "postgres-common.ps1")

$postgresRoot = Join-Path $mappedProjectRoot ".local\postgres"
$postgresVersion = "17.6.0"
$binaryDirectory = Join-Path $postgresRoot $postgresVersion
$dataDirectory = Join-Path $postgresRoot "data"
$artifactDirectory = Join-Path $postgresRoot "artifact"
$archivePath = Join-Path $postgresRoot "embedded-postgres-windows-amd64-$postgresVersion.jar"
$downloadUrl = "https://repo1.maven.org/maven2/io/zonky/test/postgres/embedded-postgres-binaries-windows-amd64/$postgresVersion/embedded-postgres-binaries-windows-amd64-$postgresVersion.jar"
$expectedHash = "C91D39B6DB91CF8811E3B20D941E74A0396E277360873821DAAB47CDB4C1282C"
$adminPasswordPath = Join-Path $postgresRoot "admin-password.txt"
$envPath = Join-Path $mappedProjectRoot ".env"
$appPassword = $null

New-Item -ItemType Directory -Force $postgresRoot | Out-Null

if (-not (Test-Path (Join-Path $binaryDirectory "bin\postgres.exe"))) {
    if (-not (Test-Path $archivePath)) {
        Write-Host "Pobieranie lokalnych binariów PostgreSQL $postgresVersion..."
        Invoke-WebRequest -UseBasicParsing -Uri $downloadUrl -OutFile $archivePath
    }

    $actualHash = (Get-FileHash -Algorithm SHA256 $archivePath).Hash
    if ($actualHash -ne $expectedHash) {
        throw "Suma kontrolna archiwum PostgreSQL jest nieprawidłowa."
    }

    New-Item -ItemType Directory -Force $artifactDirectory, $binaryDirectory | Out-Null
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [System.IO.Compression.ZipFile]::OpenRead($archivePath)
    $txzPath = Join-Path $artifactDirectory "postgres-windows-x86_64.txz"
    try {
        $entry = $archive.GetEntry("postgres-windows-x86_64.txz")
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $txzPath, $true)
    } finally {
        $archive.Dispose()
    }
    & tar.exe -xf $txzPath -C $binaryDirectory
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path (Join-Path $binaryDirectory "bin\postgres.exe"))) {
        throw "Nie udało się rozpakować PostgreSQL."
    }
}

$binDirectory = Join-Path $binaryDirectory "bin"
$initdb = Join-Path $binDirectory "initdb.exe"

if (-not (Test-Path (Join-Path $dataDirectory "PG_VERSION"))) {
    if ((Test-Path -LiteralPath $dataDirectory) -or (Test-Path -LiteralPath $envPath)) {
        throw "Istnieje katalog danych lub plik .env. Sprawdz konfiguracje przed utworzeniem nowej bazy."
    }
    $adminPassword = [guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")
    $appPassword = [guid]::NewGuid().ToString("N")
    $passwordFile = Join-Path $postgresRoot "initdb-password.txt"
    Set-Content -LiteralPath $passwordFile -Value $adminPassword -NoNewline -Encoding ascii

    try {
        & $initdb -D $dataDirectory -U postgres --encoding=UTF8 --locale=C --auth-host=scram-sha-256 --auth-local=scram-sha-256 --pwfile=$passwordFile
        if ($LASTEXITCODE -ne 0) {
            throw "Nie udało się zainicjalizować PostgreSQL."
        }
    } finally {
        Remove-Item -LiteralPath $passwordFile -Force -ErrorAction SilentlyContinue
    }

    Set-Content -LiteralPath $adminPasswordPath -Value $adminPassword -NoNewline -Encoding ascii
    @(
        "DATABASE_URL=postgresql://budget_user:$appPassword@127.0.0.1:5432/budget_db?schema=public"
        "SHADOW_DATABASE_URL=postgresql://budget_user:$appPassword@127.0.0.1:5432/budget_shadow?schema=public"
    ) | Set-Content -LiteralPath $envPath -Encoding ascii
} else {
    $databaseUrlLine = Get-Content -LiteralPath $envPath -ErrorAction Stop |
        Where-Object { $_ -like "DATABASE_URL=*" } |
        Select-Object -First 1
    if (-not $databaseUrlLine -or $databaseUrlLine -notmatch "^DATABASE_URL=postgresql://budget_user:([^@]+)@") {
        throw "Brak poprawnego DATABASE_URL w pliku .env."
    }
    $appPassword = $Matches[1]
    if (-not (Select-String -LiteralPath $envPath -Pattern "^SHADOW_DATABASE_URL=" -Quiet)) {
        Add-Content -LiteralPath $envPath -Value "SHADOW_DATABASE_URL=postgresql://budget_user:$appPassword@127.0.0.1:5432/budget_shadow?schema=public" -Encoding ascii
    }
}

& (Join-Path $PSScriptRoot "postgres-start.ps1")

$adminPassword = Get-Content -LiteralPath $adminPasswordPath -Raw
$env:POSTGRES_ADMIN_PASSWORD = $adminPassword
$env:POSTGRES_APP_PASSWORD = $appPassword
try {
    & node (Join-Path $PSScriptRoot "postgres-bootstrap.cjs")
    if ($LASTEXITCODE -ne 0) {
        throw "Nie udało się utworzyć roli i bazy aplikacji."
    }
} finally {
    Remove-Item Env:POSTGRES_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:POSTGRES_APP_PASSWORD -ErrorAction SilentlyContinue
}

Write-Host "Lokalny PostgreSQL jest gotowy. Konfiguracja połączenia znajduje się w ignorowanym pliku .env."
