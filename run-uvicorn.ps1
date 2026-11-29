$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Backend = Join-Path $Root 'backend'
$Frontend = Join-Path $Root 'frontend'

function Require-Command([string]$Name) {
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "$Name is required but was not found on PATH. Install it and reopen PowerShell."
    }
}

Require-Command 'npm'
if (Get-Command 'py' -ErrorAction SilentlyContinue) {
    if (-not (Test-Path (Join-Path $Backend '.venv\Scripts\python.exe'))) {
        py -3.12 --version 2>$null
        if ($LASTEXITCODE -eq 0) { py -3.12 -m venv (Join-Path $Backend '.venv') }
        else { py -3 -m venv (Join-Path $Backend '.venv') }
    }
} else {
    Require-Command 'python'
    if (-not (Test-Path (Join-Path $Backend '.venv\Scripts\python.exe'))) { python -m venv (Join-Path $Backend '.venv') }
}

$Python = Join-Path $Backend '.venv\Scripts\python.exe'
if (-not (Test-Path (Join-Path $Backend '.env'))) {
    Copy-Item (Join-Path $Backend '.env.example') (Join-Path $Backend '.env')
    Write-Host 'Created backend/.env. Add your GROQ_API_KEY to enable GPT-OSS 120B.' -ForegroundColor Yellow
}

& $Python -m pip install --upgrade pip
if ($LASTEXITCODE -ne 0) { throw 'pip upgrade failed.' }
& $Python -m pip install -r (Join-Path $Backend 'requirements.txt')
if ($LASTEXITCODE -ne 0) { throw 'Backend dependency installation failed.' }

if (-not (Test-Path (Join-Path $Frontend 'node_modules'))) {
    Push-Location $Frontend
    npm install
    if ($LASTEXITCODE -ne 0) { Pop-Location; throw 'Frontend dependency installation failed.' }
    Pop-Location
}

Push-Location $Frontend
$env:VITE_API_URL = '/api'
npm run build
$BuildExit = $LASTEXITCODE
Remove-Item Env:VITE_API_URL -ErrorAction SilentlyContinue
Pop-Location
if ($BuildExit -ne 0) { throw 'Frontend production build failed.' }

Push-Location $Backend
$env:AUTO_CREATE_SCHEMA = 'false'
& $Python -m alembic upgrade head
if ($LASTEXITCODE -ne 0) { Pop-Location; throw 'Database migration failed.' }
Write-Host ''
Write-Host 'AgentX Commerce is starting with Uvicorn.' -ForegroundColor Green
Write-Host 'Workspace: http://127.0.0.1:8000' -ForegroundColor Cyan
Write-Host 'Health:    http://127.0.0.1:8000/health' -ForegroundColor Cyan
Write-Host 'Create an account or sign in from inside the workspace.' -ForegroundColor DarkGray
Write-Host 'Press Ctrl+C to stop.' -ForegroundColor DarkGray
& $Python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
Pop-Location
