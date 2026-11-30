# Publica no GitHub (e no site do GitHub Pages) as mudanças em data.js e news.js.
$ErrorActionPreference = 'Stop'
$env:Path = 'C:\Program Files\Git\cmd;C:\Program Files\GitHub CLI;' + $env:Path
Set-Location (Split-Path -Parent $PSScriptRoot)
git add data.js news.js index.html assets tests tools README.md
$changes = git diff --cached --name-only
if (-not $changes) { Write-Output 'Nada mudou; nada a publicar.'; exit 0 }
$msg = 'Atualização diária ' + (Get-Date -Format 'yyyy-MM-dd')
git commit -q -m $msg
git push -q origin main
if ($LASTEXITCODE -ne 0) { Write-Output 'ERRO: falha no git push.'; exit 1 }
Write-Output ("Publicado: " + ($changes -join ', '))
Write-Output 'Site: https://marlonred.github.io/star-rail-meta/ (leva 1-2 minutos para refletir)'
