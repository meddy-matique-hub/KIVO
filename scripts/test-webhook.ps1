# KIVO MATIQUE — Test local du webhook SasPay (sans payer)
#
# Prouve que le signing_secret enregistre dans SasPay est le meme que celui
# configure dans Vercel (SASPAY_WEBHOOK_SECRET), sans passer par l'interface.
#
# Utilisation (PowerShell, a la racine du projet) :
#   .\scripts\test-webhook.ps1
#   .\scripts\test-webhook.ps1 -Url "https://kivo-68rg.vercel.app/api/webhooks/saspay"
#
# Le secret est demande en saisie masquee et n'est ni affiche ni envoye
# ailleurs qu'a ton propre endpoint. Rien n'est ecrit sur disque.

param(
  [string]$Url = "https://kivo-68rg.vercel.app/api/webhooks/saspay",
  [string]$ResolveIp = "216.198.79.3"
)

$secret = $env:SASPAY_WEBHOOK_SECRET
if (-not $secret) {
  $secure = Read-Host "Colle le signing_secret SasPay (saisie masquee)" -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { $secret = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}
$secret = ($secret | Out-String).Trim()
if (-not $secret) { Write-Host "Secret vide : abandon." -ForegroundColor Red; exit 1 }

# Evenement inconnu de KIVO : le handler repond 200 sans rien modifier.
$body = '{"event":"webhook.self_test","data":{"source":"kivo-local-test"}}'
$timestamp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds().ToString()

$hmac = [System.Security.Cryptography.HMACSHA256]::new([Text.Encoding]::UTF8.GetBytes($secret))
$hash = $hmac.ComputeHash([Text.Encoding]::UTF8.GetBytes("$timestamp.$body"))
$signature = ($hash | ForEach-Object { $_.ToString('x2') }) -join ''

$tmp = Join-Path $env:TEMP ("kivo-wh-" + [guid]::NewGuid().ToString('N') + ".json")
[IO.File]::WriteAllBytes($tmp, [Text.Encoding]::UTF8.GetBytes($body))

Write-Host "POST $Url" -ForegroundColor Cyan
$response = curl.exe -s -w "`nHTTP %{http_code}" -X POST `
  -H "Content-Type: application/json" `
  -H "X-Webhook-Timestamp: $timestamp" `
  -H "X-Webhook-Signature: $signature" `
  --data-binary "@$tmp" `
  --resolve "kivo-68rg.vercel.app:443:$ResolveIp" `
  $Url
Remove-Item $tmp -ErrorAction SilentlyContinue

Write-Host $response
if ($response -match 'HTTP 200') {
  Write-Host "`nOK : le secret Vercel correspond a celui de SasPay. Les webhooks seront acceptes." -ForegroundColor Green
} elseif ($response -match 'HTTP 401') {
  Write-Host "`nECHEC : secret different (ou SASPAY_WEBHOOK_SECRET absent / redeploy oublie)." -ForegroundColor Red
} else {
  Write-Host "`nReponse inattendue : verifie l'URL et les variables Vercel." -ForegroundColor Yellow
}
