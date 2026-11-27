# Grava o data.js copiado pelo botão do scraper.js. Mantém backup do anterior em data.prev.js.
$root = Split-Path -Parent $PSScriptRoot
$target = Join-Path $root 'data.js'
$t = Get-Clipboard -Raw
if (-not ($t -and $t.StartsWith('// Gerado automaticamente') -and $t.Contains('window.HSR_DATA') -and $t.Length -gt 30000)) {
  Write-Output "ERRO: a area de transferencia nao contem um data.js valido ($($t.Length) caracteres). Nada foi alterado."
  exit 1
}
if (Test-Path $target) { Copy-Item $target (Join-Path $root 'data.prev.js') -Force }
[IO.File]::WriteAllText($target, $t, (New-Object System.Text.UTF8Encoding($false)))
Write-Output "OK: data.js gravado ($($t.Length) caracteres)"
