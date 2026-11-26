$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot

Push-Location (Join-Path $repoRoot 'backend')
try {
    npm install
    npm test -- --runInBand
    npm run lint
}
finally {
    Pop-Location
}

Push-Location (Join-Path $repoRoot 'frontend')
try {
    npm test -- --run
    npm run build
}
finally {
    Pop-Location
}

Push-Location $repoRoot
try {
    docker compose config --quiet

    if (-not (Test-Path '.env')) {
        throw 'Create the ignored root .env from .env.docker.example before starting Docker.'
    }

    if (-not (Test-Path 'backend/config/ssl/cert.pem') -or
        -not (Test-Path 'backend/config/ssl/key.pem')) {
        throw 'Generate the local certificate with: cd backend; npm run generate-cert'
    }

    docker compose up --build --wait
    docker compose ps
    curl.exe --fail --insecure --silent --show-error https://localhost:8443/api/health
}
finally {
    Pop-Location
}

Write-Host "`nAtlegang Part 3 verification completed successfully." -ForegroundColor Green
