$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
try {
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator {}
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IMMDeviceEnumerator {
 [PreserveSig] int EnumAudioEndpoints(int flow,int mask,out IntPtr devices);
 [PreserveSig] int GetDefaultAudioEndpoint(int flow,int role,out IMMDevice device);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IMMDevice {
 [PreserveSig] int Activate(ref Guid iid,int clsctx,IntPtr activation,[MarshalAs(UnmanagedType.IUnknown)] out object result);
}
[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAudioEndpointVolume {
 [PreserveSig] int RegisterControlChangeNotify(IntPtr p);
 [PreserveSig] int UnregisterControlChangeNotify(IntPtr p);
 [PreserveSig] int GetChannelCount(out uint c);
 [PreserveSig] int SetMasterVolumeLevel(float f,ref Guid g);
 [PreserveSig] int SetMasterVolumeLevelScalar(float f,ref Guid g);
 [PreserveSig] int GetMasterVolumeLevel(out float f);
 [PreserveSig] int GetMasterVolumeLevelScalar(out float f);
 [PreserveSig] int SetChannelVolumeLevel(uint c,float f,ref Guid g);
 [PreserveSig] int SetChannelVolumeLevelScalar(uint c,float f,ref Guid g);
 [PreserveSig] int GetChannelVolumeLevel(uint c,out float f);
 [PreserveSig] int GetChannelVolumeLevelScalar(uint c,out float f);
 [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool m,ref Guid g);
 [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool m);
}
public static class NucleusVolume {
 public static int[] Run(string action,int value){
 object en=null, ep=null; IMMDevice dev=null;
 try {en=new MMDeviceEnumerator(); Marshal.ThrowExceptionForHR(((IMMDeviceEnumerator)en).GetDefaultAudioEndpoint(0,1,out dev));Guid iid=typeof(IAudioEndpointVolume).GUID;Marshal.ThrowExceptionForHR(dev.Activate(ref iid,23,IntPtr.Zero,out ep));var v=(IAudioEndpointVolume)ep;Guid g=Guid.Empty;bool muted;float level;
 Marshal.ThrowExceptionForHR(v.GetMute(out muted));if(action=="set"){Marshal.ThrowExceptionForHR(v.SetMasterVolumeLevelScalar(value/100f,ref g));Marshal.ThrowExceptionForHR(v.SetMute(false,ref g));}else if(action=="mute")Marshal.ThrowExceptionForHR(v.SetMute(!muted,ref g));
 Marshal.ThrowExceptionForHR(v.GetMute(out muted));Marshal.ThrowExceptionForHR(v.GetMasterVolumeLevelScalar(out level));return new int[]{(int)Math.Round(level*100),muted?1:0};
 }finally{if(ep!=null)Marshal.ReleaseComObject(ep);if(dev!=null)Marshal.ReleaseComObject(dev);if(en!=null)Marshal.ReleaseComObject(en);}}
}
'@
$r=$env:NUCLEUS_VOLUME|ConvertFrom-Json
$v=[NucleusVolume]::Run([string]$r.action,[int]$r.value)
@{ok=$true;volume=$v[0];muted=($v[1] -eq 1)}|ConvertTo-Json -Compress
}catch{@{ok=$false;error=('Core Audio: '+$_.Exception.Message)}|ConvertTo-Json -Compress}
