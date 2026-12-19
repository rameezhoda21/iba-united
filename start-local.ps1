$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:DATABASE_URL = 'sqlite:///footballiq.db'
$env:LOCAL_AUTH = '1'
$secret = Read-Host 'Local captain password (at least 8 characters)' -AsSecureString
if ($secret.Length -lt 8) { throw 'Password must contain at least eight characters.' }
$env:LOCAL_PASSWORD = [System.Net.NetworkCredential]::new('', $secret).Password
try {
    & .\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8010
} finally {
    Remove-Item Env:LOCAL_PASSWORD
    Remove-Item Env:LOCAL_AUTH
    Remove-Item Env:DATABASE_URL
}
