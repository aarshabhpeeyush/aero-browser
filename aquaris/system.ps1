# Aquaris's system helper (Windows). Aquaris starts this hidden while its quick settings are used,
# and talks to it one line at a time: it sends {"id":1,"cmd":"getVolume","args":{...}} and gets back
# {"id":1,"ok":true,"data":...}. Only the commands below exist; values from Aquaris (like a Wi-Fi
# name or password) are only ever used as data, never run as code.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Console]::InputEncoding = [Text.Encoding]::UTF8

# ---------- Sound: the volume, and the speakers/headphones and microphones (the volume mixer) ----------
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
[StructLayout(LayoutKind.Sequential)] public struct AqPropKey { public Guid fmtid; public int pid; }
[StructLayout(LayoutKind.Sequential)] public struct AqPropVariant { public short vt; public short r1, r2, r3; public IntPtr p; public IntPtr p2; }
[Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAqPropertyStore { int GetCount(out int c); int GetAt(int i, out AqPropKey k); int GetValue(ref AqPropKey k, out AqPropVariant v); }
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAqEndpointVolume {
  int f(); int g(); int h(); int i();
  int SetMasterVolumeLevelScalar(float fLevel, Guid ctx); int j();
  int GetMasterVolumeLevelScalar(out float pfLevel); int k(); int l(); int m(); int n();
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, Guid ctx); int GetMute(out bool pbMute);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAqDevice {
  int Activate(ref Guid id, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object o);
  int OpenPropertyStore(int access, out IAqPropertyStore store);
  int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
  int GetState(out int state);
}
[Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAqDeviceCollection { int GetCount(out int n); int Item(int i, out IAqDevice d); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAqEnumerator { int EnumAudioEndpoints(int flow, int mask, out IAqDeviceCollection c); int GetDefaultAudioEndpoint(int flow, int role, out IAqDevice d); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class AqEnumeratorObject { }
// Windows' own (unlisted) way of changing the default device, the one its sound settings use
[Guid("F8679F50-850A-41CF-9C72-430F290290C8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAqPolicyConfig {
  int a(); int b(); int c(); int d(); int e(); int f(); int g(); int h(); int i(); int j();
  int SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string id, int role);
}
[ComImport, Guid("870af99c-171d-4f9e-af0d-e63df40c2bc9")] class AqPolicyConfigObject { }
public class AquarisSound {
  static IAqEnumerator En() { return (IAqEnumerator)(new AqEnumeratorObject()); }
  static string NameOf(IAqDevice d) {
    IAqPropertyStore s; if (d.OpenPropertyStore(0, out s) != 0) return "";
    var key = new AqPropKey { fmtid = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"), pid = 14 };
    AqPropVariant v; if (s.GetValue(ref key, out v) != 0 || v.vt != 31) return "";
    return Marshal.PtrToStringUni(v.p);
  }
  static string DefaultId(int flow) { IAqDevice d; if (En().GetDefaultAudioEndpoint(flow, 1, out d) != 0) return ""; string id; d.GetId(out id); return id; }
  // flow 0 = output (speakers, headphones), 1 = input (microphones); only devices that are plugged in and on
  public static List<Dictionary<string, object>> List(int flow) {
    var all = new List<Dictionary<string, object>>();
    IAqDeviceCollection c; Marshal.ThrowExceptionForHR(En().EnumAudioEndpoints(flow, 1, out c));
    int n; c.GetCount(out n);
    string def = DefaultId(flow);
    for (int i = 0; i < n; i++) {
      IAqDevice d; if (c.Item(i, out d) != 0) continue;
      string id; d.GetId(out id);
      all.Add(new Dictionary<string, object> { { "id", id }, { "name", NameOf(d) }, { "on", id == def } });
    }
    return all;
  }
  public static void Use(string id) {
    var p = (IAqPolicyConfig)(new AqPolicyConfigObject());
    for (int role = 0; role < 3; role++) Marshal.ThrowExceptionForHR(p.SetDefaultEndpoint(id, role));
  }
  static IAqEndpointVolume Vol(int flow) {
    IAqDevice d; Marshal.ThrowExceptionForHR(En().GetDefaultAudioEndpoint(flow, 1, out d));
    var iid = typeof(IAqEndpointVolume).GUID; object o;
    Marshal.ThrowExceptionForHR(d.Activate(ref iid, 23, IntPtr.Zero, out o));
    return (IAqEndpointVolume)o;
  }
  public static float Level(int flow) { float v; Marshal.ThrowExceptionForHR(Vol(flow).GetMasterVolumeLevelScalar(out v)); return v; }
  public static void SetLevel(int flow, float v) { Marshal.ThrowExceptionForHR(Vol(flow).SetMasterVolumeLevelScalar(v, Guid.Empty)); }
  public static bool Muted(int flow) { bool m; Marshal.ThrowExceptionForHR(Vol(flow).GetMute(out m)); return m; }
  public static void Mute(int flow, bool m) { Marshal.ThrowExceptionForHR(Vol(flow).SetMute(m, Guid.Empty)); }
}
'@

# ---------- Bringing a program's window to the front (PC Games in Aquaris) ----------
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class AquarisWin {
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  static IntPtr WinOf(int pid) { try { return System.Diagnostics.Process.GetProcessById(pid).MainWindowHandle; } catch { return IntPtr.Zero; } }
  // "none" (no window yet), "min", "front" or "back"
  public static string State(int pid) {
    var h = WinOf(pid);
    if (h == IntPtr.Zero) return "none";
    if (IsIconic(h)) return "min";
    uint fp; GetWindowThreadProcessId(GetForegroundWindow(), out fp);
    return fp == (uint)pid ? "front" : "back";
  }
  public static bool Minimize(int pid) { var h = WinOf(pid); return h != IntPtr.Zero && ShowWindow(h, 6); }
  public static bool Restore(int pid) { var h = WinOf(pid); return h != IntPtr.Zero && ShowWindow(h, 9); }
  public static bool Focus(int pid) {
    var h = WinOf(pid);
    if (h == IntPtr.Zero) return false;
    if (IsIconic(h)) ShowWindow(h, 9);
    // Windows only lets the program you last used take the front; a tap of Alt allows it
    keybd_event(0x12, 0, 0, UIntPtr.Zero); keybd_event(0x12, 0, 2, UIntPtr.Zero);
    return SetForegroundWindow(h);
  }
}
'@

# ---------- Windows' newer parts (radios, Bluetooth), used from PowerShell ----------
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$script:asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]
function Await($op, [type]$type) {
  $task = $script:asTask.MakeGenericMethod($type).Invoke($null, @($op))
  $null = $task.Wait(30000)
  $task.Result
}
$null = [Windows.Devices.Radios.Radio, Windows.System.Devices, ContentType = WindowsRuntime]
$null = [Windows.Devices.Enumeration.DeviceInformation, Windows.Devices.Enumeration, ContentType = WindowsRuntime]
$null = [Windows.Devices.Bluetooth.BluetoothDevice, Windows.Devices.Bluetooth, ContentType = WindowsRuntime]
$null = [Windows.Devices.Bluetooth.BluetoothLEDevice, Windows.Devices.Bluetooth, ContentType = WindowsRuntime]

function Get-Radios {
  $null = Await ([Windows.Devices.Radios.Radio]::RequestAccessAsync()) ([Windows.Devices.Radios.RadioAccessStatus])
  Await ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
}
function Set-Radio([string]$kind, [bool]$on) {
  $radio = Get-Radios | Where-Object { $_.Kind.ToString() -eq $kind } | Select-Object -First 1
  if (-not $radio) { throw "No $kind on this computer" }
  $state = if ($on) { [Windows.Devices.Radios.RadioState]::On } else { [Windows.Devices.Radios.RadioState]::Off }
  (Await ($radio.SetStateAsync($state)) ([Windows.Devices.Radios.RadioAccessStatus])).ToString()
}

function Find-Bluetooth([bool]$paired) {
  $list = @()
  foreach ($sel in @([Windows.Devices.Bluetooth.BluetoothDevice]::GetDeviceSelectorFromPairingState($paired),
                     [Windows.Devices.Bluetooth.BluetoothLEDevice]::GetDeviceSelectorFromPairingState($paired))) {
    $found = Await ([Windows.Devices.Enumeration.DeviceInformation]::FindAllAsync($sel)) ([Windows.Devices.Enumeration.DeviceInformationCollection])
    foreach ($d in $found) { if ($d.Name) { $list += @{ id = $d.Id; name = $d.Name; paired = $paired; canPair = $d.Pairing.CanPair } } }
  }
  $list
}

# ---------- Wi-Fi: Windows' netsh tool ----------
function Get-WifiNetworks {
  $text = (netsh wlan show networks mode=bssid) -join "`n"
  if ($text -match 'location') { throw 'LOCATION' }
  $nets = @()
  foreach ($block in ($text -split "(?m)^SSID \d+ : ")) {
    if ($block -notmatch 'Authentication') { continue }
    $name = ($block -split "`n")[0].Trim()
    $auth = if ($block -match 'Authentication\s*:\s*(.+)') { $Matches[1].Trim() } else { '' }
    $signal = if ($block -match 'Signal\s*:\s*(\d+)%') { [int]$Matches[1] } else { 0 }
    if ($name) { $nets += @{ ssid = $name; auth = $auth; signal = $signal; open = ($auth -eq 'Open') } }
  }
  $known = (netsh wlan show profiles) | Select-String 'All User Profile\s*:\s*(.+)$' | ForEach-Object { $_.Matches[0].Groups[1].Value.Trim() }
  foreach ($n in $nets) { $n.known = $known -contains $n.ssid }
  $nets | Sort-Object { -$_.signal }
}
function Get-WifiNow {
  $text = (netsh wlan show interfaces) -join "`n"
  $state = if ($text -match '(?m)^\s*State\s*:\s*(.+)$') { $Matches[1].Trim() } else { 'none' }
  $ssid = if ($text -match '(?m)^\s*SSID\s*:\s*(.+)$') { $Matches[1].Trim() } else { '' }
  $signal = if ($text -match 'Signal\s*:\s*(\d+)%') { [int]$Matches[1] } else { 0 }
  @{ state = $state; ssid = $ssid; signal = $signal }
}
function Connect-Wifi([string]$ssid, [string]$password) {
  $known = (netsh wlan show profiles) | Select-String 'All User Profile\s*:\s*(.+)$' | ForEach-Object { $_.Matches[0].Groups[1].Value.Trim() }
  if (-not ($known -contains $ssid)) {
    # A new network: make a Windows Wi-Fi profile for it (then delete the temporary file)
    $name = [Security.SecurityElement]::Escape($ssid)
    if ($password) {
      $key = [Security.SecurityElement]::Escape($password)
      $security = "<authEncryption><authentication>WPA2PSK</authentication><encryption>AES</encryption><useOneX>false</useOneX></authEncryption><sharedKey><keyType>passPhrase</keyType><protected>false</protected><keyMaterial>$key</keyMaterial></sharedKey>"
    } else {
      $security = "<authEncryption><authentication>open</authentication><encryption>none</encryption><useOneX>false</useOneX></authEncryption>"
    }
    $xml = "<?xml version=`"1.0`"?><WLANProfile xmlns=`"http://www.microsoft.com/networking/WLAN/profile/v1`"><name>$name</name><SSIDConfig><SSID><name>$name</name></SSID></SSIDConfig><connectionType>ESS</connectionType><connectionMode>auto</connectionMode><MSM><security>$security</security></MSM></WLANProfile>"
    $file = Join-Path $env:TEMP ("aquaris-wifi-" + [guid]::NewGuid() + ".xml")
    try {
      [IO.File]::WriteAllText($file, $xml)
      $out = netsh wlan add profile filename="$file" user=current
    } finally { Remove-Item $file -ErrorAction SilentlyContinue }
  }
  $out = (netsh wlan connect name="$ssid") -join ' '
  Start-Sleep -Seconds 4
  @{ result = $out; now = (Get-WifiNow) }
}

# ---------- Brightness: built-in screens (laptops) only ----------
function Get-Brightness {
  try { [int](Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction Stop | Select-Object -First 1).CurrentBrightness } catch { $null }
}
function Set-Brightness([int]$level) {
  $m = Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods | Select-Object -First 1
  if (-not $m) { throw 'This screen does not let Windows change its brightness' }
  $null = Invoke-CimMethod -InputObject $m -MethodName WmiSetBrightness -Arguments @{ Timeout = 1; Brightness = [byte][Math]::Max(0, [Math]::Min(100, $level)) }
}

# ---------- The command loop ----------
Write-Output (@{ id = 0; ok = $true; data = 'ready' } | ConvertTo-Json -Compress)
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $id = 0
  try {
    $req = $line | ConvertFrom-Json
    $id = $req.id
    $a = $req.args
    $data = switch ($req.cmd) {
      'getVolume'     { @{ level = [Math]::Round([AquarisSound]::Level(0) * 100); muted = [AquarisSound]::Muted(0) } }
      'setVolume'     { [AquarisSound]::SetLevel(0, [float]([Math]::Max(0, [Math]::Min(100, [int]$a.level)) / 100)); $true }
      'setMute'       { [AquarisSound]::Mute(0, [bool]$a.muted); $true }
      'getBrightness' { Get-Brightness }
      'setBrightness' { Set-Brightness ([int]$a.level); $true }
      'radios'        { @(Get-Radios | ForEach-Object { @{ kind = $_.Kind.ToString(); state = $_.State.ToString() } }) }
      'setRadio'      { Set-Radio ([string]$a.kind) ([bool]$a.on) }
      'wifiNow'       { Get-WifiNow }
      'wifiList'      { @(Get-WifiNetworks) }
      'wifiConnect'   { Connect-Wifi ([string]$a.ssid) ([string]$a.password) }
      'wifiDisconnect'{ (netsh wlan disconnect) -join ' ' }
      'btPaired'      { @(Find-Bluetooth $true) }
      'btScan'        { @(Find-Bluetooth $false) }
      'btPair'        {
        $d = Await ([Windows.Devices.Enumeration.DeviceInformation]::CreateFromIdAsync([string]$a.id)) ([Windows.Devices.Enumeration.DeviceInformation])
        (Await ($d.Pairing.PairAsync()) ([Windows.Devices.Enumeration.DevicePairingResult])).Status.ToString()
      }
      'btUnpair'      {
        $d = Await ([Windows.Devices.Enumeration.DeviceInformation]::CreateFromIdAsync([string]$a.id)) ([Windows.Devices.Enumeration.DeviceInformation])
        (Await ($d.Pairing.UnpairAsync()) ([Windows.Devices.Enumeration.DeviceUnpairingResult])).Status.ToString()
      }
      'battery'       {
        $b = Get-CimInstance -ClassName Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($b) { @{ level = [int]$b.EstimatedChargeRemaining; charging = ($b.BatteryStatus -in 2, 6, 7, 8, 9) } } else { $null }
      }
      'recycle'       {
        # Move a file or folder to the Recycle Bin (it can be got back)
        Add-Type -AssemblyName Microsoft.VisualBasic
        $path = [string]$a.path
        if (Test-Path -LiteralPath $path -PathType Container) {
          [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($path, 'OnlyErrorDialogs', 'SendToRecycleBin')
        } elseif (Test-Path -LiteralPath $path) {
          [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($path, 'OnlyErrorDialogs', 'SendToRecycleBin')
        } else { throw 'It is not there any more' }
        $true
      }
      'soundDevices'  { @{ out = @([AquarisSound]::List(0)); in = @([AquarisSound]::List(1)) } }
      'useSound'      { [AquarisSound]::Use([string]$a.id); $true }
      'getMic'        { @{ level = [Math]::Round([AquarisSound]::Level(1) * 100); muted = [AquarisSound]::Muted(1) } }
      'setMic'        { if ($null -ne $a.level) { [AquarisSound]::SetLevel(1, [float]([Math]::Max(0, [Math]::Min(100, [int]$a.level)) / 100)) }; if ($null -ne $a.muted) { [AquarisSound]::Mute(1, [bool]$a.muted) }; $true }
      'binSize'       {
        # How much is in the Recycle Bin (Tidy in the task manager)
        $items = @((New-Object -ComObject Shell.Application).NameSpace(10).Items())
        $sum = 0; foreach ($i in $items) { try { $sum += [double]$i.ExtendedProperty('Size') } catch {} }
        @{ count = $items.Count; bytes = $sum }
      }
      'emptyBin'      { Clear-RecycleBin -Force -ErrorAction SilentlyContinue; $true }
      'focusPid'      { [AquarisWin]::Focus([int]$a.pid) }
      'winState'      { [AquarisWin]::State([int]$a.pid) }
      'minimizePid'   { [AquarisWin]::Minimize([int]$a.pid) }
      'restorePid'    { [AquarisWin]::Restore([int]$a.pid) }
      default         { throw "Unknown command" }
    }
    Write-Output (@{ id = $id; ok = $true; data = $data } | ConvertTo-Json -Compress -Depth 5)
  } catch {
    Write-Output (@{ id = $id; ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress)
  }
}
