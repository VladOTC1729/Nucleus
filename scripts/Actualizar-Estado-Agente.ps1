param([Parameter(Mandatory=$true)][ValidateSet('Claude Code','Codex')][string]$Nombre,[Parameter(Mandatory=$true)][string]$Estado,[switch]$Activo,[int]$Uso=-1,[string]$Detalle='', [string]$Perfil=(Join-Path $env:APPDATA 'nucleus-desktop'))
$ErrorActionPreference='Stop'
if($Uso -lt -1 -or $Uso -gt 100){throw 'Uso debe ser -1 (desconocido) o 0 a 100.'}
if(!(Test-Path $Perfil)){throw 'Selecciona la carpeta de datos indicada en el modulo Agentes IA con -Perfil.'}
$file=Join-Path $Perfil 'agent-status.json'
$agents=@()
if(Test-Path $file){$existing=Get-Content -Raw $file|ConvertFrom-Json; $agents=@($existing.agents|Where-Object {$_.name -ne $Nombre})}
$entry=@{name=$Nombre;active=[bool]$Activo;status=$Estado;detail=$Detalle;updatedAt=[DateTime]::UtcNow.ToString('o');usage=$null}
if($Uso -ge 0){$entry.usage=$Uso}
$agents+= $entry
$tmp="$file.$PID.tmp"
[IO.File]::WriteAllText($tmp,(@{agents=$agents}|ConvertTo-Json -Depth 5),[Text.UTF8Encoding]::new($false))
Move-Item -Force $tmp $file
