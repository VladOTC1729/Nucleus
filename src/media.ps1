$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
try {
 Add-Type -AssemblyName System.Runtime.WindowsRuntime
 $managerType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]
 $propertiesType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties,Windows.Media.Control,ContentType=WindowsRuntime]
 $streamType = [Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime]
 $null = [Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime]
 $asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
 function Await-WinRT($operation, [Type]$type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null,@($operation))
  if (!$task.Wait(4500)) { throw 'Windows media operation timed out.' }
  return $task.Result
 }
 function Get-Art($props) {
  if (!$props.Thumbnail) { return '' }
  $stream=$null; $reader=$null
  try {
   $stream = Await-WinRT ($props.Thumbnail.OpenReadAsync()) $streamType
   if ($stream.Size -le 0 -or $stream.Size -gt 2097152 -or $stream.ContentType -notin @('image/png','image/jpeg','image/webp','image/gif','image/jpg')) { return '' }
   $reader = [Windows.Storage.Streams.DataReader]::new($stream.GetInputStreamAt(0))
   $loaded = Await-WinRT ($reader.LoadAsync([uint32]$stream.Size)) ([uint32])
   if ($loaded -ne $stream.Size) { return '' }
   $bytes = New-Object byte[] ([int]$loaded); $reader.ReadBytes($bytes)
   return ('data:' + ($stream.ContentType -replace 'image/jpg','image/jpeg') + ';base64,' + [Convert]::ToBase64String($bytes))
  } catch { return '' } finally { if($reader){try{$reader.Dispose()}catch{}}; if($stream){try{$stream.Dispose()}catch{}} }
 }
 $request = $env:NUCLEUS_MEDIA_REQUEST | ConvertFrom-Json
 $manager = Await-WinRT ($managerType::RequestAsync()) $managerType
 $current = $manager.GetCurrentSession()
 $entries = @(); $i=0
 foreach($session in $manager.GetSessions()) {
  try {
   $props = Await-WinRT ($session.TryGetMediaPropertiesAsync()) $propertiesType
   $info = $session.GetPlaybackInfo(); $controls = $info.Controls; $timeline = $session.GetTimelineProperties()
   $source = [string]$session.SourceAppUserModelId; $title=[string]$props.Title
   $entries += @{ session=$session; props=$props; data=@{ id=([string]$i); source=$source; title=$title; artist=[string]$props.Artist; album=[string]$props.AlbumTitle; playing=([string]$info.PlaybackStatus -eq 'Playing'); current=($null -ne $current -and $source -eq $current.SourceAppUserModelId); seek=[bool]$controls.IsPlaybackPositionEnabled; previous=[bool]$controls.IsPreviousEnabled; next=[bool]$controls.IsNextEnabled; toggle=([bool]$controls.IsPlayPauseToggleEnabled -or [bool]$controls.IsPlayEnabled -or [bool]$controls.IsPauseEnabled); position=[Math]::Max(0,($timeline.Position-$timeline.StartTime).TotalSeconds); duration=[Math]::Max(0,($timeline.EndTime-$timeline.StartTime).TotalSeconds); art='' } }
   $i++
  } catch { }
 }
 if ($request.action -ne 'list') {
  $matches = @($entries | Where-Object {$_.data.source -eq $request.source -and $_.data.title -eq $request.title})
  if ($matches.Count -ne 1 -and $request.source) { $matches = @($entries | Where-Object {$_.data.source -eq $request.source}) }
  if ($matches.Count -ne 1) { throw 'La sesion seleccionada cambio o es ambigua. Actualiza y selecciona el reproductor.' }
  $s=$matches[0].session; $c=$matches[0].data
  switch ($request.action) {
   'toggle' { if(!$c.toggle){throw 'Control no disponible.'}; if($s.GetPlaybackInfo().Controls.IsPlayPauseToggleEnabled){$op=$s.TryTogglePlayPauseAsync()}elseif($c.playing){$op=$s.TryPauseAsync()}else{$op=$s.TryPlayAsync()} }
   'seek' { if(!$c.seek){throw 'Posicion no disponible.'}; $tl=$s.GetTimelineProperties(); $ticks=$tl.StartTime.Ticks+[long]([Math]::Min([double]$request.value,[double]$c.duration)*10000000); $op=$s.TryChangePlaybackPositionAsync($ticks) }
   'next' { if(!$c.next){throw 'Control no disponible.'}; $op=$s.TrySkipNextAsync() }
   'previous' { if(!$c.previous){throw 'Control no disponible.'}; $op=$s.TrySkipPreviousAsync() }
   default { throw 'Accion no admitida.' }
  }
  if (!(Await-WinRT $op ([bool]))) { throw 'El reproductor rechazo el comando.' }
  @{ok=$true} | ConvertTo-Json -Compress
 } else {
  $out = @(); foreach($entry in $entries){if($entry.data.source -eq $request.preferred -or (!$request.preferred -and ($entry.data.current -or $entry.data.playing))){$entry.data.art=Get-Art $entry.props};$out += $entry.data}
  @{ok=$true;sessions=$out} | ConvertTo-Json -Depth 5 -Compress
 }
} catch { @{ok=$false;error=$_.Exception.Message} | ConvertTo-Json -Compress }
