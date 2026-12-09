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
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
[StructLayout(LayoutKind.Sequential)] public struct AqRect { public int l, t, r, b; }
[StructLayout(LayoutKind.Sequential)] public struct AqMonInfo { public int size; public AqRect mon; public AqRect work; public int flags; }
public class AquarisWin {
  public delegate bool AqEnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(AqEnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetWindowLongPtr(IntPtr h, int i);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowTextW(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out AqRect r);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out AqRect r, int size);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int size);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint f);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
  [DllImport("user32.dll")] static extern bool GetMonitorInfoW(IntPtr m, ref AqMonInfo i);
  // Real screen pixels, whatever the display scaling
  static void Aware() { try { SetThreadDpiAwarenessContext((IntPtr)(-4)); } catch { } }
  // A window you can resize: a normal window with a resizable frame and a title bar. Games that
  // keep one fixed size (like sonic.exe) don't have that frame, so they're never touched.
  static bool Resizable(IntPtr h) {
    long st = GetWindowLongPtr(h, -16).ToInt64(), ex = GetWindowLongPtr(h, -20).ToInt64();
    return (st & 0x40000) != 0 && (st & 0xC00000) == 0xC00000 && (ex & 0x80) == 0 && (ex & 0x08000000) == 0;
  }
  // The part you see (Windows 10/11 windows have an invisible border for grabbing)
  static AqRect Seen(IntPtr h) { AqRect r; if (DwmGetWindowAttribute(h, 9, out r, 16) != 0) GetWindowRect(h, out r); return r; }
  // The program windows on the screen Aquaris is on (sx..sh), except Aquaris's own. since > 0: only
  // programs started after that time (milliseconds since 1970).
  public static List<Dictionary<string, object>> List(int exclude, long since, int sx, int sy, int sw, int sh) {
    Aware();
    var all = new List<Dictionary<string, object>>();
    bool mouse = (GetAsyncKeyState(0x01) & 0x8000) != 0;
    // Windows come front to back. Once we reach Aquaris's own big window, everything after it is
    // hidden behind Aquaris: those get no tile, or they'd leave an empty gap on Aquaris's screen.
    bool behind = false;
    EnumWindows((h, l) => {
      try {
        if (behind) return false;
        if (!IsWindowVisible(h) || IsIconic(h)) return true;
        uint pid; GetWindowThreadProcessId(h, out pid);
        if ((int)pid == exclude) {
          var a = Seen(h);
          if (a.r - a.l > sw / 2 && a.b - a.t > sh / 2) behind = true;
          return true;
        }
        if (IsZoomed(h) || GetWindow(h, 4) != IntPtr.Zero || !Resizable(h)) return true;
        int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
        var t = new StringBuilder(256); GetWindowTextW(h, t, 256);
        if (t.Length == 0) return true;
        var r = Seen(h);
        int cx = (r.l + r.r) / 2, cy = (r.t + r.b) / 2;
        if (cx < sx || cy < sy || cx > sx + sw || cy > sy + sh || r.r - r.l < 120 || r.b - r.t < 80) return true;
        string exe = "";
        using (var p = System.Diagnostics.Process.GetProcessById((int)pid)) {
          exe = p.ProcessName;
          if (since > 0) { try { if (new DateTimeOffset(p.StartTime.ToUniversalTime()).ToUnixTimeMilliseconds() < since) return true; } catch { return true; } }
        }
        all.Add(new Dictionary<string, object> { { "id", h.ToInt64().ToString() }, { "pid", (int)pid }, { "title", t.ToString() }, { "exe", exe },
          { "x", r.l }, { "y", r.t }, { "w", r.r - r.l }, { "h", r.b - r.t }, { "mouse", mouse } });
      } catch { }
      return true;
    }, IntPtr.Zero);
    return all;
  }
  // Moves and sizes one window so the part you see fills x,y,w,h. Gives back where it really ended up
  // (a program can refuse to get smaller than it likes), or null if it can't be tiled any more.
  public static Dictionary<string, object> Place(long id, int x, int y, int w, int hh) {
    Aware();
    var h = new IntPtr(id);
    if (!IsWindow(h) || IsIconic(h) || IsZoomed(h) || !Resizable(h)) return null;
    AqRect o; GetWindowRect(h, out o); var s = Seen(h);
    int ml = s.l - o.l, mt = s.t - o.t, mr = o.r - s.r, mb = o.b - s.b;
    SetWindowPos(h, IntPtr.Zero, x - ml, y - mt, w + ml + mr, hh + mt + mb, 0x4 | 0x10 | 0x200);
    var n = Seen(h);
    // Some programs won't get as small as the tile (Spotify has a smallest width). Then the window
    // would hang off the screen with its close button out of reach: slide it back onto the screen.
    var mi = new AqMonInfo(); mi.size = 40;
    if (GetMonitorInfoW(MonitorFromWindow(h, 2), ref mi)) {
      int dx = 0, dy = 0;
      if (n.r > mi.work.r) dx = mi.work.r - n.r;
      if (n.l + dx < mi.work.l) dx = mi.work.l - n.l;
      if (n.b > mi.work.b) dy = mi.work.b - n.b;
      if (n.t + dy < mi.work.t) dy = mi.work.t - n.t;
      if (dx != 0 || dy != 0) { SetWindowPos(h, IntPtr.Zero, n.l + dx - ml, n.t + dy - mt, 0, 0, 0x1 | 0x4 | 0x10 | 0x200); n = Seen(h); }
    }
    return new Dictionary<string, object> { { "x", n.l }, { "y", n.t }, { "w", n.r - n.l }, { "h", n.b - n.t } };
  }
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

# ---------- The Windows taskbar, and the CRT screen over program windows ----------
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading;
// While Aquaris fills the screen, the Windows taskbar on that screen is hidden: otherwise it pops up
// over Aquaris's dock whenever a real program (Spotify) is in front. It always comes back when
// Aquaris leaves full screen or closes (even if Aquaris crashes: this helper puts it back as it ends).
public static class AquarisBar {
  [StructLayout(LayoutKind.Sequential)] struct R { public int l, t, r, b; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowExW(IntPtr parent, IntPtr after, string cls, string title);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  static readonly List<IntPtr> hidden = new List<IntPtr>();
  static IEnumerable<IntPtr> Bars() {
    var main = FindWindowExW(IntPtr.Zero, IntPtr.Zero, "Shell_TrayWnd", null);
    if (main != IntPtr.Zero) yield return main;
    for (var h = FindWindowExW(IntPtr.Zero, IntPtr.Zero, "Shell_SecondaryTrayWnd", null); h != IntPtr.Zero; h = FindWindowExW(IntPtr.Zero, h, "Shell_SecondaryTrayWnd", null)) yield return h;
  }
  public static int Hide(int x, int y, int w, int hh) {
    try { SetThreadDpiAwarenessContext((IntPtr)(-4)); } catch { }
    int n = 0;
    foreach (var b in Bars()) {
      R r; if (!GetWindowRect(b, out r)) continue;
      int cx = (r.l + r.r) / 2, cy = (r.t + r.b) / 2;
      if (cx < x || cy < y || cx > x + w || cy > y + hh) continue;     // a taskbar on another screen stays
      if (IsWindowVisible(b)) ShowWindow(b, 0);
      if (!hidden.Contains(b)) hidden.Add(b);
      n++;
    }
    return n;
  }
  public static bool Show() {
    foreach (var b in hidden) ShowWindow(b, 5);
    hidden.Clear();
    return true;
  }
}
'@

# ---------- Keeping ShaderGlass on top ----------
# ShaderGlass only puts itself on top now and then, so clicking Aquaris (or a program) would put that
# in front of it and hide the CRT. A small watcher checks 10 times a second whether any visible window
# is above ShaderGlass's screen window and, if so, lifts ShaderGlass back over it (without taking focus).
Add-Type -TypeDefinition @'
using System;
using System.Threading;
using System.Runtime.InteropServices;
public static class AquarisSgTop {
  [StructLayout(LayoutKind.Sequential)] struct RC { public int L, T, R, B; }
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RC r);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint f);
  static Thread thread;
  static volatile int pid;
  static IntPtr Find(int id) {
    IntPtr best = IntPtr.Zero; long area = 0;
    EnumWindows((h, l) => {
      uint o; GetWindowThreadProcessId(h, out o);
      if (o == id && IsWindowVisible(h)) {
        RC r; GetWindowRect(h, out r);
        long a = (long)(r.R - r.L) * (r.B - r.T);
        if (a > area) { area = a; best = h; }
      }
      return true;
    }, IntPtr.Zero);
    return best;
  }
  public static bool Start(int id) {
    pid = id;
    if (thread != null && thread.IsAlive) return true;
    thread = new Thread(() => {
      IntPtr h = IntPtr.Zero;
      while (pid != 0) {
        try {
          if (h == IntPtr.Zero || !IsWindow(h)) h = Find(pid);
          if (h != IntPtr.Zero) {
            bool covered = false;
            for (IntPtr p = GetWindow(h, 3); p != IntPtr.Zero; p = GetWindow(p, 3)) {
              if (IsWindowVisible(p)) { covered = true; break; }
            }
            // HWND_TOPMOST; no move, no resize, no focus, no owner reshuffle
            if (covered) SetWindowPos(h, (IntPtr)(-1), 0, 0, 0, 0, 0x1 | 0x2 | 0x10 | 0x200);
          }
        } catch { }
        Thread.Sleep(100);
      }
    });
    thread.IsBackground = true;
    thread.Start();
    return true;
  }
  public static void Stop() { pid = 0; }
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

# ---------- PC Apps: every app in the Start menu (normal programs and Store apps) ----------
# Each one has an "app id" the Start menu itself uses to open it (Aquaris opens it the same way:
# explorer shell:AppsFolder\<id>). The icon comes from the program file, its Start menu shortcut,
# or (Store apps) the logo in its package.
$script:knownFolders = @{
  '{6D809377-6AF0-444B-8957-A3773F02200E}' = $env:ProgramW6432; '{7C5A40EF-A0FB-4BFC-874A-C0F2E0B9FA8E}' = ${env:ProgramFiles(x86)}
  '{905e63b6-c1bf-494e-b29c-65b732d3d21a}' = $env:ProgramFiles; '{F38BF404-1D43-42F2-9305-67DE0B28FC23}' = $env:windir
  '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}' = [Environment]::GetFolderPath('System'); '{D65231B0-B2F1-4857-A4CE-A8E7C6EA7D27}' = [Environment]::GetFolderPath('SystemX86')
  '{F1B32785-6FBA-4FCF-9D55-7B8E7F157091}' = $env:LOCALAPPDATA; '{3EB685DB-65F9-4CF6-A03A-E3EF65729F3D}' = $env:APPDATA
}
function Get-StoreLogo($pkgDir, $appId) {
  try {
    [xml]$m = Get-Content -LiteralPath (Join-Path $pkgDir 'AppxManifest.xml') -Raw
    $app = @($m.Package.Applications.Application) | Where-Object { $_.Id -eq $appId } | Select-Object -First 1
    if (-not $app) { return '' }
    $ve = $app.ChildNodes | Where-Object { $_.LocalName -eq 'VisualElements' } | Select-Object -First 1
    $logo = $ve.Square44x44Logo; if (-not $logo) { $logo = $ve.Square150x150Logo }
    if (-not $logo) { return '' }
    $full = Join-Path $pkgDir $logo
    if (Test-Path -LiteralPath $full) { return $full }
    $dir = Split-Path $full; $base = [IO.Path]::GetFileNameWithoutExtension($full)
    $all = @(Get-ChildItem -LiteralPath $dir -Filter "$base*.png" -ErrorAction SilentlyContinue)
    # The full-colour ("unplated") icon first: the plain one is often a white shape meant for a coloured tile
    $pick = $null
    foreach ($want in @('targetsize-48_altform-unplated\.png$', 'targetsize-(32|64)_altform-unplated\.png$', 'altform-unplated', 'targetsize-48\.png$', 'scale-(100|200)\.png$')) {
      if (-not $pick) { $pick = ($all | Where-Object Name -match $want | Select-Object -First 1) }
    }
    if (-not $pick) { $pick = $all | Select-Object -First 1 }
    if ($pick) { return $pick.FullName } else { return '' }
  } catch { return '' }
}
function Get-PcApps {
  $links = @{}
  foreach ($root in @("$env:ProgramData\Microsoft\Windows\Start Menu\Programs", "$env:APPDATA\Microsoft\Windows\Start Menu\Programs")) {
    Get-ChildItem -LiteralPath $root -Recurse -Filter *.lnk -ErrorAction SilentlyContinue | ForEach-Object { $links[$_.BaseName] = $_.FullName }
  }
  # Where each Store app lives, read straight from the registry (much quicker than Get-AppxPackage).
  # A package's full name is Name_Version_Arch_Resource_Publisher; the app id uses Name_Publisher.
  $packages = @{}
  $repo = 'HKCU:\Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages'
  Get-ChildItem -LiteralPath $repo -ErrorAction SilentlyContinue | ForEach-Object {
    $parts = $_.PSChildName.Split('_')
    if ($parts.Count -ge 5) {
      $root = (Get-ItemProperty -LiteralPath $_.PSPath -Name PackageRootFolder -ErrorAction SilentlyContinue).PackageRootFolder
      if ($root) { $packages[$parts[0] + '_' + $parts[-1]] = $root }
    }
  }
  $skip = '^(Uninstall|Readme|Read me|Help|Website|Release notes|License)|\b(Uninstall|Uninstaller|Documentation|Manual)\b'
  @(Get-StartApps | Where-Object { $_.Name -notmatch $skip -and $_.AppID -notmatch '^https?:' } | ForEach-Object {
    $id = $_.AppID; $iconPath = ''; $store = $false
    if ($id -match '^([^!\\]+_[a-z0-9]{13})!(.+)$') {
      $store = $true
      if ($packages[$Matches[1]]) { $iconPath = Get-StoreLogo $packages[$Matches[1]] $Matches[2] }
    } else {
      $p = $id
      if ($p -match '^(\{[0-9A-Fa-f-]+\})\\(.+)$' -and $script:knownFolders[$Matches[1]]) { $p = Join-Path $script:knownFolders[$Matches[1]] $Matches[2] }
      # A document in the Start menu (a readme, a help file) isn't an app
      if ($p -match '\.(rtf|txt|pdf|chm|html?|url|ini|log)$') { return }
      if ($p -match '^[A-Za-z]:\\' -and (Test-Path -LiteralPath $p)) { $iconPath = $p }
      elseif ($links[$_.Name]) { $iconPath = $links[$_.Name] }
    }
    @{ name = $_.Name; id = $id; icon = $iconPath; store = $store }
  })
}

# ---------- Real CRT: ShaderGlass ----------
# ShaderGlass (free, open source, github.com/mausimus/ShaderGlass) runs real CRT shaders on the
# graphics chip over the whole screen, programs included, with glow. Aquaris writes it a profile
# and starts it in its click-through "desktop glass" mode; only the copy Aquaris started is ever closed.
$script:sgExe = Join-Path $env:LOCALAPPDATA 'Programs\ShaderGlass\ShaderGlass.exe'
$script:sgProc = $null
$script:sgKey = ''
function Find-ShaderGlass { if (Test-Path -LiteralPath $script:sgExe) { $script:sgExe } else { $null } }
# Closed politely first, so ShaderGlass puts back anything it changed; then the normal Windows
# pointers are reloaded anyway, in case it ever swapped them for blank ones
function Stop-ShaderGlass {
  $was = $false
  if ($script:sgProc) {
    try {
      if (-not $script:sgProc.HasExited) {
        $was = $true
        [void]$script:sgProc.CloseMainWindow()
        if (-not $script:sgProc.WaitForExit(2000)) { $script:sgProc.Kill() }
      }
    } catch { }
  }
  [AquarisSgTop]::Stop()
  $script:sgProc = $null; $script:sgKey = ''
  if ($was) {
    try {
      if (-not ('AquarisPointer' -as [type])) { Add-Type -Name AquarisPointer -Namespace '' -MemberDefinition '[DllImport("user32.dll")] public static extern bool SystemParametersInfoW(uint a, uint b, IntPtr c, uint d);' }
      [void][AquarisPointer]::SystemParametersInfoW(0x57, 0, [IntPtr]::Zero, 0)
    } catch { }
  }
  $true
}
function Start-ShaderGlass([string]$shader, [string]$pixel, [int]$x, [int]$y, $params) {
  $exe = Find-ShaderGlass
  if (-not $exe) { return $false }
  if ($shader -notmatch '^[a-z0-9_-]+$' -or $pixel -notmatch '^[0-9.]+$') { throw 'Bad shader' }
  Add-Type -AssemblyName System.Windows.Forms
  $screens = @([System.Windows.Forms.Screen]::AllScreens | Sort-Object { $_.Bounds.Left }, { $_.Bounds.Top })
  $scr = [System.Windows.Forms.Screen]::FromPoint((New-Object System.Drawing.Point($x, $y)))
  $n = 1; for ($i = 0; $i -lt $screens.Count; $i++) { if ($screens[$i].DeviceName -eq $scr.DeviceName) { $n = $i + 1 } }
  # Shader settings, like "6-bloomAmount" = 0.5 (pass number, then the setting's name)
  $extra = @()
  if ($params) {
    foreach ($pr in $params.PSObject.Properties) {
      if ($pr.Name -notmatch '^[0-9]+-[A-Za-z_]+$') { throw 'Bad shader setting' }
      $v = [double]$pr.Value
      $extra += "Param-$($pr.Name) `"$($v.ToString([Globalization.CultureInfo]::InvariantCulture))`""
    }
  }
  $key = "$shader|$pixel|$($scr.DeviceName)|$($extra -join ',')"
  if ($script:sgProc -and -not $script:sgProc.HasExited -and $script:sgKey -eq $key) { return $true }
  Stop-ShaderGlass | Out-Null
  $dir = Join-Path $env:LOCALAPPDATA 'Aquaris'
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $sgp = Join-Path $dir 'crt.sgp'
  $dev = $scr.DeviceName.Replace('\', '\')
  $text = @(
    'ProfileVersion "1.1"', "PixelSize `"$pixel`"", 'DPIScaling "0"', 'AspectRatio "1"',
    'ShaderCategory "crt"', "ShaderName `"$shader`"", 'FrameSkip "1"', 'OutputScale "Free"',
    'FlipH "0"', 'FlipV "0"', 'Vertical "0"', 'Clone "0"', 'CaptureCursor "0"', 'Transparent "1"',
    'ScaleLocked "0"', "CaptureDesktop `"$dev`""
  ) + $extra -join "`r`n"
  [System.IO.File]::WriteAllText($sgp, $text, (New-Object System.Text.UTF8Encoding $false))
  $script:sgProc = Start-Process -FilePath $exe -ArgumentList @('-display', "$n", '-fullscreen', "`"$sgp`"") -PassThru
  [AquarisSgTop]::Start($script:sgProc.Id) | Out-Null
  $script:sgKey = $key
  $true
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
      'pcWindows'     { ,@([AquarisWin]::List([int]$a.exclude, [long]$a.since, [int]$a.x, [int]$a.y, [int]$a.w, [int]$a.h)) }
      'placeWin'      { [AquarisWin]::Place([long]$a.id, [int]$a.x, [int]$a.y, [int]$a.w, [int]$a.h) }
      'pcApps'        { ,@(Get-PcApps) }
      'barHide'       { [AquarisBar]::Hide([int]$a.x, [int]$a.y, [int]$a.w, [int]$a.h) }
      'barShow'       { [AquarisBar]::Show() }
      'sgFind'        { Find-ShaderGlass }
      'sgStart'       { Start-ShaderGlass ([string]$a.shader) ([string]$a.pixel) ([int]$a.x) ([int]$a.y) $a.params }
      'sgStop'        { Stop-ShaderGlass }
      default         { throw "Unknown command" }
    }
    Write-Output (@{ id = $id; ok = $true; data = $data } | ConvertTo-Json -Compress -Depth 5)
  } catch {
    Write-Output (@{ id = $id; ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress)
  }
}
# Aquaris has closed (or stopped): the taskbar always comes back
try { [AquarisBar]::Show() | Out-Null } catch { }
try { Stop-ShaderGlass | Out-Null } catch { }
