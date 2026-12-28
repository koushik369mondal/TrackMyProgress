// TrackMyProgress Native Windows Activity Monitor Helper
// Compiles cleanly with Windows built-in csc.exe (.NET Framework 4.x, x64).
// Uses only documented Win32 & Windows UI Automation APIs:
//   - GetForegroundWindow()
//   - GetWindowTextW() / GetWindowTextLengthW()
//   - GetWindowThreadProcessId()
//   - QueryFullProcessImageNameW()
//   - GetLastInputInfo()
//   - System.Windows.Automation (best-effort address-bar URL lookup for Chrome/Brave)
//
// Privacy guarantees:
//   - Does NOT capture keystrokes, screenshots, clipboard, passwords, or page contents.
//   - Does NOT access undocumented browser memory.
//   - Stops polling immediately when paused; exits automatically on stdin EOF.

using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Automation;

namespace TrackMyProgressMonitor
{
    internal static class NativeMethods
    {
        public const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
        public const uint NOTIFY_FOR_THIS_SESSION = 0;

        public const uint WM_DESTROY = 0x0002;
        public const uint WM_CLOSE = 0x0010;
        public const uint WM_QUERYENDSESSION = 0x0011;
        public const uint WM_ENDSESSION = 0x0016;
        public const uint WM_POWERBROADCAST = 0x0218;
        public const uint WM_WTSSESSION_CHANGE = 0x02B1;

        public const int WTS_SESSION_LOGOFF = 0x6;
        public const int WTS_SESSION_LOCK = 0x7;
        public const int WTS_SESSION_UNLOCK = 0x8;

        public const int PBT_APMSUSPEND = 0x0004;
        public const int PBT_APMRESUMESUSPEND = 0x0007;
        public const int PBT_APMRESUMEAUTOMATIC = 0x0012;

        public delegate IntPtr WndProcDelegate(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        public struct WNDCLASSEX
        {
            public uint cbSize;
            public uint style;
            public WndProcDelegate lpfnWndProc;
            public int cbClsExtra;
            public int cbWndExtra;
            public IntPtr hInstance;
            public IntPtr hIcon;
            public IntPtr hCursor;
            public IntPtr hbrBackground;
            public string lpszMenuName;
            public string lpszClassName;
            public IntPtr hIconSm;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct MSG
        {
            public IntPtr hwnd;
            public uint message;
            public IntPtr wParam;
            public IntPtr lParam;
            public uint time;
            public int pt_x;
            public int pt_y;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct LASTINPUTINFO
        {
            public uint cbSize;
            public uint dwTime;
        }

        [DllImport("user32.dll")]
        public static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        public static extern int GetWindowTextLengthW(IntPtr hWnd);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        public static extern int GetWindowTextW(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

        [DllImport("user32.dll")]
        public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

        [DllImport("user32.dll")]
        public static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);

        [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        public static extern ushort RegisterClassExW(ref WNDCLASSEX lpwcx);

        [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        public static extern IntPtr CreateWindowExW(
            uint dwExStyle,
            string lpClassName,
            string lpWindowName,
            uint dwStyle,
            int x,
            int y,
            int nWidth,
            int nHeight,
            IntPtr hWndParent,
            IntPtr hMenu,
            IntPtr hInstance,
            IntPtr lpParam
        );

        [DllImport("user32.dll", SetLastError = true)]
        public static extern bool DestroyWindow(IntPtr hWnd);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        public static extern IntPtr DefWindowProcW(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        public static extern int GetMessageW(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);

        [DllImport("user32.dll")]
        public static extern bool TranslateMessage(ref MSG lpMsg);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        public static extern IntPtr DispatchMessageW(ref MSG lpMsg);

        [DllImport("user32.dll")]
        public static extern bool PostMessageW(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

        [DllImport("user32.dll")]
        public static extern void PostQuitMessage(int nExitCode);

        [DllImport("wtsapi32.dll", SetLastError = true)]
        public static extern bool WTSRegisterSessionNotification(IntPtr hWnd, uint dwFlags);

        [DllImport("wtsapi32.dll", SetLastError = true)]
        public static extern bool WTSUnRegisterSessionNotification(IntPtr hWnd);

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
        public static extern IntPtr GetModuleHandleW(string lpModuleName);

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);

        [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        public static extern bool QueryFullProcessImageNameW(
            IntPtr hProcess,
            uint dwFlags,
            StringBuilder lpExeName,
            ref uint lpdwSize
        );

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern bool CloseHandle(IntPtr hObject);
    }

    internal static class Program
    {
        private static readonly object OutputLock = new object();
        private static volatile bool _running = true;
        private static volatile bool _paused = false;
        private static volatile int _pollIntervalMs = 1500;
        private static volatile bool _excludePrivate = true;

        // Keep delegate alive for native session watcher window
        private static NativeMethods.WndProcDelegate _sessionWndProc;
        private static IntPtr _sessionHwnd = IntPtr.Zero;
        private static bool _wtsRegistered = false;

        // Simple cache for browser address bar lookup keyed by (hwnd, title)
        private static IntPtr _cachedHwnd = IntPtr.Zero;
        private static string _cachedTitle = string.Empty;
        private static string _cachedUrl = string.Empty;
        private static string _cachedUrlStatus = "unavailable";
        private static DateTime _cachedAt = DateTime.MinValue;

        [STAThread]
        private static int Main(string[] args)
        {
            Console.OutputEncoding = new UTF8Encoding(false);
            Console.InputEncoding = new UTF8Encoding(false);

            // Handle --once and --watch-session modes
            bool onceMode = false;
            bool watchSessionMode = false;
            for (int i = 0; i < args.Length; i++)
            {
                if (string.Equals(args[i], "--once", StringComparison.OrdinalIgnoreCase))
                {
                    onceMode = true;
                }
                else if (string.Equals(args[i], "--watch-session", StringComparison.OrdinalIgnoreCase))
                {
                    watchSessionMode = true;
                }
            }

            if (watchSessionMode)
            {
                return RunSessionWatcher();
            }

            if (onceMode)
            {
                EmitSnapshot();
                return 0;
            }

            // Start stdin command reader thread; exits cleanly if parent closes pipe
            Thread commandThread = new Thread(ReadCommandsLoop);
            commandThread.IsBackground = true;
            commandThread.Start();

            WriteJson("{\"type\":\"ready\",\"platform\":\"win32\",\"permissions\":\"granted\",\"uia\":true}");

            while (_running)
            {
                if (!_paused)
                {
                    try
                    {
                        EmitSnapshot();
                    }
                    catch (Exception ex)
                    {
                        WriteJson("{\"type\":\"error\",\"message\":\"" + EscapeJson(ex.Message) + "\"}");
                    }
                }

                int sleepMs = _paused ? 250 : Math.Max(500, Math.Min(10000, _pollIntervalMs));
                int elapsed = 0;
                while (_running && elapsed < sleepMs)
                {
                    Thread.Sleep(100);
                    elapsed += 100;
                }
            }

            WriteJson("{\"type\":\"stopped\"}");
            return 0;
        }

        private static int RunSessionWatcher()
        {
            IntPtr hInstance = NativeMethods.GetModuleHandleW(null);
            string className = "TrackMyProgressSessionWatcher_" + Process.GetCurrentProcess().Id;
            _sessionWndProc = SessionWatcherWndProc;

            NativeMethods.WNDCLASSEX wc = new NativeMethods.WNDCLASSEX
            {
                cbSize = (uint)Marshal.SizeOf(typeof(NativeMethods.WNDCLASSEX)),
                lpfnWndProc = _sessionWndProc,
                hInstance = hInstance,
                lpszClassName = className
            };

            if (NativeMethods.RegisterClassExW(ref wc) == 0)
            {
                int err = Marshal.GetLastWin32Error();
                WriteJson("{\"type\":\"error\",\"mode\":\"watch-session\",\"message\":\"RegisterClassExW failed: " + err + "\"}");
                return 1;
            }

            // Hidden top-level window (never shown) receives WM_WTSSESSION_CHANGE,
            // WM_POWERBROADCAST, and WM_QUERYENDSESSION / WM_ENDSESSION with 0% CPU.
            _sessionHwnd = NativeMethods.CreateWindowExW(
                0,
                className,
                "TrackMyProgressSessionWatcher",
                0,
                0, 0, 0, 0,
                IntPtr.Zero,
                IntPtr.Zero,
                hInstance,
                IntPtr.Zero
            );

            if (_sessionHwnd == IntPtr.Zero)
            {
                int err = Marshal.GetLastWin32Error();
                WriteJson("{\"type\":\"error\",\"mode\":\"watch-session\",\"message\":\"CreateWindowExW failed: " + err + "\"}");
                return 1;
            }

            _wtsRegistered = NativeMethods.WTSRegisterSessionNotification(
                _sessionHwnd,
                NativeMethods.NOTIFY_FOR_THIS_SESSION
            );

            if (!_wtsRegistered)
            {
                int err = Marshal.GetLastWin32Error();
                WriteJson("{\"type\":\"error\",\"mode\":\"watch-session\",\"message\":\"WTSRegisterSessionNotification failed: " + err + "\"}");
            }

            // Exit cleanly when parent closes stdin or sends "stop"
            Thread stdinThread = new Thread(() =>
            {
                try
                {
                    string line;
                    while ((line = Console.ReadLine()) != null)
                    {
                        if (line.IndexOf("\"stop\"", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            break;
                        }
                    }
                }
                catch
                {
                    // Ignore read errors during shutdown
                }
                finally
                {
                    IntPtr hwnd = _sessionHwnd;
                    if (hwnd != IntPtr.Zero)
                    {
                        NativeMethods.PostMessageW(hwnd, NativeMethods.WM_CLOSE, IntPtr.Zero, IntPtr.Zero);
                    }
                }
            });
            stdinThread.IsBackground = true;
            stdinThread.Start();

            WriteJson("{\"type\":\"ready\",\"mode\":\"watch-session\",\"wts\":" + (_wtsRegistered ? "true" : "false") + "}");

            NativeMethods.MSG msg;
            while (NativeMethods.GetMessageW(out msg, IntPtr.Zero, 0, 0) > 0)
            {
                NativeMethods.TranslateMessage(ref msg);
                NativeMethods.DispatchMessageW(ref msg);
            }

            WriteJson("{\"type\":\"stopped\",\"mode\":\"watch-session\"}");
            return 0;
        }

        private static IntPtr SessionWatcherWndProc(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam)
        {
            switch (msg)
            {
                case NativeMethods.WM_WTSSESSION_CHANGE:
                {
                    int reason = wParam.ToInt32();
                    if (reason == NativeMethods.WTS_SESSION_LOCK)
                    {
                        WriteJson("{\"type\":\"session_event\",\"event\":\"lock-screen\"}");
                    }
                    else if (reason == NativeMethods.WTS_SESSION_UNLOCK)
                    {
                        WriteJson("{\"type\":\"session_event\",\"event\":\"unlock-screen\"}");
                    }
                    else if (reason == NativeMethods.WTS_SESSION_LOGOFF)
                    {
                        WriteJson("{\"type\":\"session_event\",\"event\":\"shutdown\"}");
                    }
                    return IntPtr.Zero;
                }

                case NativeMethods.WM_POWERBROADCAST:
                {
                    int powerEvent = wParam.ToInt32();
                    if (powerEvent == NativeMethods.PBT_APMSUSPEND)
                    {
                        WriteJson("{\"type\":\"session_event\",\"event\":\"suspend\"}");
                    }
                    else if (powerEvent == NativeMethods.PBT_APMRESUMEAUTOMATIC ||
                             powerEvent == NativeMethods.PBT_APMRESUMESUSPEND)
                    {
                        WriteJson("{\"type\":\"session_event\",\"event\":\"resume\"}");
                    }
                    break;
                }

                case NativeMethods.WM_QUERYENDSESSION:
                case NativeMethods.WM_ENDSESSION:
                    WriteJson("{\"type\":\"session_event\",\"event\":\"shutdown\"}");
                    break;

                case NativeMethods.WM_CLOSE:
                    NativeMethods.DestroyWindow(hWnd);
                    return IntPtr.Zero;

                case NativeMethods.WM_DESTROY:
                    if (_wtsRegistered)
                    {
                        NativeMethods.WTSUnRegisterSessionNotification(hWnd);
                        _wtsRegistered = false;
                    }
                    _sessionHwnd = IntPtr.Zero;
                    NativeMethods.PostQuitMessage(0);
                    return IntPtr.Zero;
            }

            return NativeMethods.DefWindowProcW(hWnd, msg, wParam, lParam);
        }

        private static void ReadCommandsLoop()
        {
            try
            {
                string line;
                while ((line = Console.ReadLine()) != null)
                {
                    string trimmed = line.Trim();
                    if (trimmed.Length == 0) continue;

                    if (trimmed.Contains("\"stop\""))
                    {
                        _running = false;
                        break;
                    }
                    if (trimmed.Contains("\"pause\""))
                    {
                        _paused = true;
                        WriteJson("{\"type\":\"status\",\"paused\":true}");
                        continue;
                    }
                    if (trimmed.Contains("\"resume\""))
                    {
                        _paused = false;
                        _cachedHwnd = IntPtr.Zero;
                        WriteJson("{\"type\":\"status\",\"paused\":false}");
                        continue;
                    }
                    if (trimmed.Contains("\"ping\""))
                    {
                        WriteJson("{\"type\":\"pong\",\"paused\":" + (_paused ? "true" : "false") + "}");
                        continue;
                    }
                    if (trimmed.Contains("\"exclude_private\""))
                    {
                        _excludePrivate = trimmed.Contains("true");
                        continue;
                    }
                    if (trimmed.Contains("\"poll_interval\""))
                    {
                        int parsed = ExtractIntValue(trimmed, "ms", _pollIntervalMs);
                        _pollIntervalMs = Math.Max(500, Math.Min(10000, parsed));
                        continue;
                    }
                }
            }
            catch
            {
                // Ignore read exceptions on shutdown
            }
            finally
            {
                // Stdin EOF means parent Electron process closed or crashed — exit to prevent orphan
                _running = false;
            }
        }

        private static void EmitSnapshot()
        {
            IntPtr hwnd = NativeMethods.GetForegroundWindow();
            uint idleMs = GetIdleMilliseconds();
            string timestamp = DateTime.UtcNow.ToString("o");

            if (hwnd == IntPtr.Zero)
            {
                WriteJson(
                    "{\"type\":\"snapshot\",\"timestamp\":\"" + timestamp +
                    "\",\"hwnd\":0,\"pid\":0,\"processName\":\"\",\"appName\":\"\",\"executablePath\":\"\"" +
                    ",\"windowTitle\":\"\",\"url\":\"\",\"urlStatus\":\"no_window\",\"detectionMethod\":\"app_only\"" +
                    ",\"isBrowser\":false,\"isPrivate\":false,\"idleMs\":" + idleMs + "}"
                );
                return;
            }

            uint pid = 0;
            NativeMethods.GetWindowThreadProcessId(hwnd, out pid);
            string windowTitle = GetWindowTitle(hwnd);
            string executablePath = GetProcessExecutablePath(pid);
            string processName = string.Empty;
            string appName = string.Empty;

            if (!string.IsNullOrEmpty(executablePath))
            {
                processName = Path.GetFileName(executablePath).ToLowerInvariant();
                appName = GetFriendlyAppName(executablePath, processName);
            }
            else if (pid > 0)
            {
                try
                {
                    using (Process p = Process.GetProcessById((int)pid))
                    {
                        processName = (p.ProcessName + ".exe").ToLowerInvariant();
                        appName = GetFriendlyAppName(string.Empty, processName);
                    }
                }
                catch
                {
                    processName = "unknown.exe";
                    appName = "Unknown";
                }
            }

            bool isBrowser = IsSupportedBrowser(processName);
            bool isPrivate = isBrowser && IsPrivateWindowTitle(windowTitle);

            string url = string.Empty;
            string urlStatus = "not_browser";
            string detectionMethod = "app_only";

            if (isBrowser)
            {
                if (isPrivate && _excludePrivate)
                {
                    // Privacy: do not inspect address bar or emit sensitive private title/URL
                    windowTitle = "Private Browsing";
                    url = string.Empty;
                    urlStatus = "private_excluded";
                    detectionMethod = "app_only";
                }
                else
                {
                    string uiaStatus;
                    url = TryGetBrowserUrlCached(hwnd, windowTitle, out uiaStatus);
                    urlStatus = uiaStatus;
                    if (!string.IsNullOrEmpty(url))
                    {
                        detectionMethod = "uia_url";
                    }
                    else if (!string.IsNullOrEmpty(windowTitle))
                    {
                        detectionMethod = "window_title";
                    }
                    else
                    {
                        detectionMethod = "app_only";
                    }
                }
            }
            else
            {
                detectionMethod = !string.IsNullOrEmpty(windowTitle) ? "window_title" : "app_only";
            }

            StringBuilder sb = new StringBuilder(512);
            sb.Append("{\"type\":\"snapshot\"");
            sb.Append(",\"timestamp\":\"").Append(EscapeJson(timestamp)).Append('"');
            sb.Append(",\"hwnd\":").Append(hwnd.ToInt64());
            sb.Append(",\"pid\":").Append(pid);
            sb.Append(",\"processName\":\"").Append(EscapeJson(processName)).Append('"');
            sb.Append(",\"appName\":\"").Append(EscapeJson(appName)).Append('"');
            sb.Append(",\"executablePath\":\"").Append(EscapeJson(executablePath)).Append('"');
            sb.Append(",\"windowTitle\":\"").Append(EscapeJson(windowTitle)).Append('"');
            sb.Append(",\"url\":\"").Append(EscapeJson(url)).Append('"');
            sb.Append(",\"urlStatus\":\"").Append(EscapeJson(urlStatus)).Append('"');
            sb.Append(",\"detectionMethod\":\"").Append(EscapeJson(detectionMethod)).Append('"');
            sb.Append(",\"isBrowser\":").Append(isBrowser ? "true" : "false");
            sb.Append(",\"isPrivate\":").Append(isPrivate ? "true" : "false");
            sb.Append(",\"idleMs\":").Append(idleMs);
            sb.Append('}');
            WriteJson(sb.ToString());
        }

        private static string GetWindowTitle(IntPtr hwnd)
        {
            int length = NativeMethods.GetWindowTextLengthW(hwnd);
            if (length <= 0) return string.Empty;
            StringBuilder sb = new StringBuilder(length + 1);
            int read = NativeMethods.GetWindowTextW(hwnd, sb, sb.Capacity);
            return read > 0 ? sb.ToString() : string.Empty;
        }

        private static string GetProcessExecutablePath(uint pid)
        {
            if (pid == 0) return string.Empty;
            IntPtr hProcess = IntPtr.Zero;
            try
            {
                hProcess = NativeMethods.OpenProcess(NativeMethods.PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
                if (hProcess == IntPtr.Zero) return string.Empty;
                StringBuilder sb = new StringBuilder(1024);
                uint capacity = (uint)sb.Capacity;
                if (NativeMethods.QueryFullProcessImageNameW(hProcess, 0, sb, ref capacity))
                {
                    return sb.ToString();
                }
            }
            catch
            {
                // Protected/elevated process — handled gracefully
            }
            finally
            {
                if (hProcess != IntPtr.Zero)
                {
                    NativeMethods.CloseHandle(hProcess);
                }
            }
            return string.Empty;
        }

        private static uint GetIdleMilliseconds()
        {
            NativeMethods.LASTINPUTINFO lii = new NativeMethods.LASTINPUTINFO();
            lii.cbSize = (uint)Marshal.SizeOf(typeof(NativeMethods.LASTINPUTINFO));
            if (!NativeMethods.GetLastInputInfo(ref lii))
            {
                return 0;
            }
            uint tickCount = unchecked((uint)Environment.TickCount);
            return unchecked(tickCount - lii.dwTime);
        }

        private static bool IsSupportedBrowser(string processName)
        {
            return processName == "chrome.exe" || processName == "brave.exe";
        }

        private static bool IsPrivateWindowTitle(string title)
        {
            if (string.IsNullOrEmpty(title)) return false;
            string lower = title.ToLowerInvariant();
            return lower.EndsWith(" - incognito")
                || lower.EndsWith(" - private")
                || lower.EndsWith(" - inprivate")
                || lower.Contains("incognito - google chrome")
                || lower.Contains("private - brave")
                || lower.Contains("tor window - brave");
        }

        private static string GetFriendlyAppName(string executablePath, string processName)
        {
            if (processName == "code.exe") return "VS Code";
            if (processName == "chrome.exe") return "Google Chrome";
            if (processName == "brave.exe") return "Brave Browser";
            if (processName == "msedge.exe") return "Microsoft Edge";
            if (processName == "firefox.exe") return "Firefox";
            if (processName == "windowsterminal.exe") return "Windows Terminal";
            if (processName == "explorer.exe") return "File Explorer";
            if (processName == "powershell.exe" || processName == "pwsh.exe") return "PowerShell";
            if (processName == "cmd.exe") return "Command Prompt";

            if (!string.IsNullOrEmpty(executablePath) && File.Exists(executablePath))
            {
                try
                {
                    FileVersionInfo info = FileVersionInfo.GetVersionInfo(executablePath);
                    if (!string.IsNullOrWhiteSpace(info.FileDescription))
                        return info.FileDescription.Trim();
                    if (!string.IsNullOrWhiteSpace(info.ProductName))
                        return info.ProductName.Trim();
                }
                catch
                {
                    // Fall back to process filename
                }
            }

            string baseName = Path.GetFileNameWithoutExtension(processName);
            if (string.IsNullOrEmpty(baseName)) return "Unknown";
            return char.ToUpperInvariant(baseName[0]) + baseName.Substring(1);
        }

        private static string TryGetBrowserUrlCached(IntPtr hwnd, string windowTitle, out string status)
        {
            // Reuse cached URL for up to 3s if the foreground window handle & title have not changed
            if (hwnd == _cachedHwnd &&
                string.Equals(windowTitle, _cachedTitle, StringComparison.Ordinal) &&
                (DateTime.UtcNow - _cachedAt).TotalSeconds < 3.0)
            {
                status = _cachedUrlStatus;
                return _cachedUrl;
            }

            string extractedUrl = string.Empty;
            string extractedStatus = "unavailable";

            // Run UIA inspection on a bounded worker thread so a hung browser never stalls monitoring
            Thread worker = new Thread(() =>
            {
                try
                {
                    string raw = ExtractAddressBarUrlViaUIA(hwnd);
                    if (!string.IsNullOrEmpty(raw))
                    {
                        extractedUrl = raw;
                        extractedStatus = "ok";
                    }
                    else
                    {
                        extractedStatus = "unavailable";
                    }
                }
                catch
                {
                    extractedStatus = "unavailable";
                }
            });
            worker.SetApartmentState(ApartmentState.STA);
            worker.IsBackground = true;
            worker.Start();

            if (!worker.Join(900))
            {
                extractedStatus = "timeout";
            }

            _cachedHwnd = hwnd;
            _cachedTitle = windowTitle;
            _cachedUrl = extractedUrl;
            _cachedUrlStatus = extractedStatus;
            _cachedAt = DateTime.UtcNow;

            status = extractedStatus;
            return extractedUrl;
        }

        private static string ExtractAddressBarUrlViaUIA(IntPtr hwnd)
        {
            AutomationElement root = AutomationElement.FromHandle(hwnd);
            if (root == null) return string.Empty;

            // Only inspect Edit controls (never read DOM/document text or page contents)
            Condition editCondition = new PropertyCondition(
                AutomationElement.ControlTypeProperty,
                ControlType.Edit
            );

            AutomationElementCollection edits = root.FindAll(TreeScope.Descendants, editCondition);
            if (edits == null || edits.Count == 0) return string.Empty;

            for (int i = 0; i < edits.Count; i++)
            {
                AutomationElement el = edits[i];
                if (el == null) continue;

                try
                {
                    // Strictly skip password fields
                    if (el.Current.IsPassword) continue;

                    string name = (el.Current.Name ?? string.Empty).ToLowerInvariant();
                    string accessKey = (el.Current.AccessKey ?? string.Empty).ToLowerInvariant();

                    bool looksLikeAddressBar =
                        name.Contains("address and search bar") ||
                        name.Contains("address bar") ||
                        name.Contains("omnibox") ||
                        accessKey == "ctrl+l";

                    if (!looksLikeAddressBar) continue;

                    object patternObj;
                    if (!el.TryGetCurrentPattern(ValuePattern.Pattern, out patternObj))
                        continue;

                    ValuePattern valuePattern = patternObj as ValuePattern;
                    if (valuePattern == null) continue;

                    string value = (valuePattern.Current.Value ?? string.Empty).Trim();
                    if (string.IsNullOrEmpty(value)) continue;

                    // Ignore search queries without domain structure (never leak typed search phrases)
                    if (LooksLikeUrlOrHost(value))
                    {
                        return value;
                    }
                }
                catch
                {
                    // Individual UI element vanished during tab switch — continue scanning safely
                }
            }

            return string.Empty;
        }

        private static bool LooksLikeUrlOrHost(string candidate)
        {
            if (string.IsNullOrWhiteSpace(candidate)) return false;
            if (candidate.Contains(" ")) return false;

            string lower = candidate.ToLowerInvariant();
            if (lower.StartsWith("http://") || lower.StartsWith("https://"))
                return true;
            if (lower.StartsWith("chrome://") || lower.StartsWith("brave://") || lower.StartsWith("about:"))
                return false;
            if (lower.StartsWith("localhost") || lower.StartsWith("127.0.0.1"))
                return true;

            // Bare domain like "github.com/user/repo" or "leetcode.com"
            int slashIdx = candidate.IndexOf('/');
            string hostPart = slashIdx >= 0 ? candidate.Substring(0, slashIdx) : candidate;
            int dotIdx = hostPart.IndexOf('.');
            return dotIdx > 0 && dotIdx < hostPart.Length - 1;
        }

        private static int ExtractIntValue(string json, string key, int fallback)
        {
            string pattern = "\"" + key + "\"";
            int idx = json.IndexOf(pattern, StringComparison.OrdinalIgnoreCase);
            if (idx < 0) return fallback;
            int colon = json.IndexOf(':', idx + pattern.Length);
            if (colon < 0) return fallback;
            int start = colon + 1;
            while (start < json.Length && (json[start] == ' ' || json[start] == '\t')) start++;
            int end = start;
            while (end < json.Length && (char.IsDigit(json[end]))) end++;
            if (end == start) return fallback;
            int value;
            return int.TryParse(json.Substring(start, end - start), out value) ? value : fallback;
        }

        private static void WriteJson(string line)
        {
            lock (OutputLock)
            {
                Console.Out.WriteLine(line);
                Console.Out.Flush();
            }
        }

        private static string EscapeJson(string input)
        {
            if (string.IsNullOrEmpty(input)) return string.Empty;
            StringBuilder sb = new StringBuilder(input.Length + 8);
            for (int i = 0; i < input.Length; i++)
            {
                char c = input[i];
                switch (c)
                {
                    case '"': sb.Append("\\\""); break;
                    case '\\': sb.Append("\\\\"); break;
                    case '\b': sb.Append("\\b"); break;
                    case '\f': sb.Append("\\f"); break;
                    case '\n': sb.Append("\\n"); break;
                    case '\r': sb.Append("\\r"); break;
                    case '\t': sb.Append("\\t"); break;
                    default:
                        if (c < 0x20)
                            sb.Append("\\u").Append(((int)c).ToString("x4"));
                        else
                            sb.Append(c);
                        break;
                }
            }
            return sb.ToString();
        }
    }
}
