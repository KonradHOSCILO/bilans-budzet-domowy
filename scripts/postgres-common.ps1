$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$mappedProjectRoot = $null

$existingMappings = & subst.exe
foreach ($mapping in $existingMappings) {
    if ($mapping -match "^([A-Z]):\\: => (.+)$") {
        $mappedTarget = $Matches[2].TrimEnd("\")
        if ($mappedTarget -ieq $projectRoot.TrimEnd("\")) {
            $mappedProjectRoot = "$($Matches[1]):\"
            break
        }
    }
}

if (-not $mappedProjectRoot) {
    foreach ($letter in @("Z", "Y", "X", "W", "V", "U")) {
        if (-not (Get-PSDrive -Name $letter -ErrorAction SilentlyContinue)) {
            & subst.exe "$letter`:" $projectRoot
            if ($LASTEXITCODE -ne 0) {
                throw "Nie udało się utworzyć lokalnego skrótu ścieżki dla PostgreSQL."
            }
            $mappedProjectRoot = "$letter`:\"
            break
        }
    }
}

if (-not $mappedProjectRoot) {
    throw "Brak wolnej litery dysku dla lokalnego PostgreSQL."
}
