# Serve a pasta da app em http://localhost:8765, so para este PC.
param([switch]$SemBrowser)
$raiz = [IO.Path]::GetFullPath($PSScriptRoot)
$url = 'http://localhost:8765/'
$tipos = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'; '.svg' = 'image/svg+xml'; '.webmanifest' = 'application/manifest+json' }
$s = New-Object System.Net.HttpListener
$s.Prefixes.Add($url)
try { $s.Start() } catch {
  Write-Host 'A app ja parece estar aberta noutra janela. Vou so abrir o browser.'
  if (-not $SemBrowser) { Start-Process $url }
  Start-Sleep 3
  exit
}
Write-Host "Guitar Coach aberto em $url"
Write-Host 'Deixa esta janela aberta enquanto treinas. Para fechar a app, fecha-a.'
if (-not $SemBrowser) { Start-Process $url }
while ($s.IsListening) {
  $c = $s.GetContext()
  $r = $c.Response
  try {
    $nome = $c.Request.Url.LocalPath.TrimStart('/')
    if ($nome -eq '') { $nome = 'index.html' }
    $f = [IO.Path]::GetFullPath([IO.Path]::Combine($raiz, $nome))
    $tipo = $tipos[[IO.Path]::GetExtension($f)]
    if ($tipo -and $f.StartsWith($raiz + [IO.Path]::DirectorySeparatorChar) -and [IO.File]::Exists($f)) {
      $b = [IO.File]::ReadAllBytes($f)
      $r.ContentType = $tipo
      $r.Headers.Add('Cache-Control', 'no-cache')
      $r.ContentLength64 = $b.Length
      $r.OutputStream.Write($b, 0, $b.Length)
    } else { $r.StatusCode = 404 }
  } catch { } finally { try { $r.Close() } catch { } }
}
