# WAV to a small mono MP3, with the encoder that comes with Windows. Used by make-voices.mjs.
param([string]$in,[string]$out,[int]$kbps=48)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[void][Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
[void][Windows.Media.Transcoding.MediaTranscoder,Windows.Media.Transcoding,ContentType=WindowsRuntime]
[void][Windows.Media.MediaProperties.MediaEncodingProfile,Windows.Media.MediaProperties,ContentType=WindowsRuntime]
$ext=[System.WindowsRuntimeSystemExtensions].GetMethods()
$op=($ext|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'})[0]
$pr=($ext|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1'})[0]
function Wait-Op($o,$t){$k=$op.MakeGenericMethod($t).Invoke($null,@($o));$k.Wait();$k.Result}
$f=Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($in)) ([Windows.Storage.StorageFile])
$d=Wait-Op ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync((Split-Path $out))) ([Windows.Storage.StorageFolder])
$o=Wait-Op ($d.CreateFileAsync((Split-Path $out -Leaf),'ReplaceExisting')) ([Windows.Storage.StorageFile])
$p=[Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp3('Low')
$p.Audio=[Windows.Media.MediaProperties.AudioEncodingProperties]::CreateMp3(24000,1,$kbps*1000)
$t=New-Object Windows.Media.Transcoding.MediaTranscoder
$r=Wait-Op ($t.PrepareFileTranscodeAsync($f,$o,$p)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
if(-not $r.CanTranscode){throw "cannot: $($r.FailureReason)"}
$pr.MakeGenericMethod([double]).Invoke($null,@($r.TranscodeAsync())).Wait()
