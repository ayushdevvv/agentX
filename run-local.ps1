$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Backend = Join-Path $Root 'backend'
$Frontend = Join-Path $Root 'frontend'

if (-not (Test-Path (Join-Path $Backend '.venv'))) {
  py -3.12 -m venv (Join-Path $Backend '.venv')
}
$Python = Join-Path $Backend '.venv\Scripts\python.exe'
$Pip = Join-Path $Backend '.venv\Scripts\pip.exe'
& $Pip install -r (Join-Path $Backend 'requirements.txt')

if (-not (Test-Path (Join-Path $Frontend 'node_modules'))) {
  Push-Location $Frontend
  npm install
  Pop-Location
}

Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$Backend'; & '$Python' -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"
Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$Frontend'; npm run dev"
Write-Host 'AgentX services started. API: http://127.0.0.1:8000/docs  Frontend: http://localhost:5173' -ForegroundColor Green
