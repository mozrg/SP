using System;
using System.Drawing;
using System.Windows.Forms;
using System.IO;
using System.Diagnostics;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

class Overlay : Form {
    protected override bool ShowWithoutActivation => true;
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr hwnd,int id,uint mods,Keys key);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hwnd,int id);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr hwnd,out Rectangle rect);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr hwnd,ref Point point);

    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window,out uint process);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
    [StructLayout(LayoutKind.Sequential)] struct CursorInfo {
        public int Size, Flags;
        public IntPtr Handle;
        public Point Position;
    }
    [DllImport("user32.dll")] static extern bool GetCursorInfo(ref CursorInfo info);
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access,bool inherit,int pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    [DllImport("advapi32.dll")] static extern bool OpenProcessToken(IntPtr process,uint access,out IntPtr token);
    [DllImport("advapi32.dll")] static extern bool GetTokenInformation(IntPtr token,int infoClass,out int value,int size,out int returned);

    static readonly bool SelfElevated = IsElevated(Process.GetCurrentProcess().Id);
    static bool IsElevated(int pid) {
        IntPtr process = OpenProcess(0x1000,false,pid);
        if(process == IntPtr.Zero) return false;
        try {
            if(!OpenProcessToken(process,0x0008,out IntPtr token)) return false;
            try {
                return GetTokenInformation(token,20,out int value,sizeof(int),out _) && value != 0;
            } finally { CloseHandle(token); }
        } finally { CloseHandle(process); }
    }

    readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill };
    readonly Timer timer = new Timer { Interval = 20 };
    readonly object trackStateLock = new object();
    SplashForm splash;
    volatile bool trackRunning = true;
    volatile bool trackActive;
    bool warmupStarted;
    Rectangle trackMiniRect;
    IntPtr trackGameWindow;
    int trackGeneration;
    System.Threading.Thread trackThread;

    volatile int interactMods, interactVk = (int)Keys.Menu;
    int toggleMods = 0x06, toggleVk = (int)Keys.M;
    string toggleLabel = "Ctrl + Shift + M";

    sealed class MapKeyBinding {
        public string Action;
        public int Mods, Vk;
        public bool WithoutAlt, PrevDown;
        public long NextRepeatAt;
    }

    MapKeyBinding[] mapKeys = DefaultMapKeys();

    static MapKeyBinding[] DefaultMapKeys() => new[] {
        new MapKeyBinding { Action = "mark", Mods = 0, Vk = 0x77, WithoutAlt = true }, // F8
        new MapKeyBinding { Action = "search", Mods = 0, Vk = 0xBF, WithoutAlt = false },
        new MapKeyBinding { Action = "random", Mods = 0, Vk = 0x52, WithoutAlt = false },
        new MapKeyBinding { Action = "home", Mods = 0, Vk = 0x30, WithoutAlt = false },
        new MapKeyBinding { Action = "zoomIn", Mods = 0, Vk = 0xBB, WithoutAlt = true },
        new MapKeyBinding { Action = "zoomOut", Mods = 0, Vk = 0xBD, WithoutAlt = true },
        new MapKeyBinding { Action = "help", Mods = 4, Vk = 0xBF, WithoutAlt = false },
    };

    void ApplyMapKeys(string spec) {
        try {
            var list = new List<MapKeyBinding>();
            foreach(var item in spec.Split('|')) {
                var p = item.Split(':');
                if(p.Length < 4 || string.IsNullOrEmpty(p[0])) continue;
                list.Add(new MapKeyBinding {
                    Action = p[0],
                    Mods = int.Parse(p[1]),
                    Vk = int.Parse(p[2]),
                    WithoutAlt = p[3] == "1",
                });
            }
            if(list.Count > 0) mapKeys = list.ToArray();
        } catch { }
    }

    bool automatic = true, ready;
    string status = "Ожидание игры";
    string Status {
        get => status;
        set {
            if(value == status) return;
            status = value;
            Send("state",value);
        }
    }

    void Send(string key,string value) {
        if(ready && !IsDisposed) web.CoreWebView2.PostWebMessageAsString("ui:"+key+":"+value);
    }

    string updateState = "";
    public string RestartDirectory { get; private set; }

    void ReportUpdate(string state) {
        updateState = state;
        if(!IsDisposed) Send("update",state);
    }

    void RegisterCustomHotkeys() {
        UnregisterHotKey(Handle, 1);
        UnregisterHotKey(Handle, 2);
        if(toggleVk > 0 && !RegisterHotKey(Handle, 1, 0x4000u | (uint)toggleMods, (Keys)toggleVk))
            Report("Сочетание " + toggleLabel + " занято");
        Text = AppLang.WindowCaption(toggleLabel);
    }

    void ApplyHotkeys(string spec) {
        try {
            var groups = spec.Split('|');
            if(groups.Length < 2) return;
            var p0 = groups[0].Split(':');
            var p1 = groups[1].Split(':');
            if(p0.Length >= 2) {
                interactMods = int.Parse(p0[0]);
                interactVk = int.Parse(p0[1]);
            }
            if(p1.Length >= 2) {
                toggleMods = int.Parse(p1[0]);
                toggleVk = int.Parse(p1[1]);
                toggleLabel = p1.Length >= 3 ? string.Join(":", p1.Skip(2)) : "Ctrl + Shift + M";
            }
            if(!args.Contains("--test") && IsHandleCreated) RegisterCustomHotkeys();
        } catch { }
    }

    static bool IsVkDown(int vk) {
        if(vk == 0x12) return GetAsyncKeyState((int)Keys.Menu) < 0 || GetAsyncKeyState((int)Keys.LMenu) < 0 || GetAsyncKeyState((int)Keys.RMenu) < 0;
        if(vk == 0x11) return GetAsyncKeyState((int)Keys.ControlKey) < 0 || GetAsyncKeyState((int)Keys.LControlKey) < 0 || GetAsyncKeyState((int)Keys.RControlKey) < 0;
        if(vk == 0x10) return GetAsyncKeyState((int)Keys.ShiftKey) < 0 || GetAsyncKeyState((int)Keys.LShiftKey) < 0 || GetAsyncKeyState((int)Keys.RShiftKey) < 0;
        return vk > 0 && GetAsyncKeyState(vk) < 0;
    }

    bool IsInteractDown() {
        int vk = interactVk;
        int mods = interactMods;
        if(!IsVkDown(vk)) return false;
        if((mods & 1) != 0 && !IsVkDown(0x12)) return false;
        if((mods & 2) != 0 && !IsVkDown(0x11)) return false;
        if((mods & 4) != 0 && !IsVkDown(0x10)) return false;
        return true;
    }

    static bool IsMapKeyDown(int vk, int mods) {
        if(IsVkDown(vk)) return true;
        if(mods == 0) {
            if(vk == 0xBB) return IsVkDown(0x6B); // + -> Numpad +
            if(vk == 0xBD) return IsVkDown(0x6D); // - -> Numpad -
            if(vk == 0x30) return IsVkDown(0x60); // 0 -> Numpad 0
            if(vk == 0xBF) return IsVkDown(0x6F); // / -> Numpad /
        }
        return false;
    }

    void PollMapHotkeys(IntPtr foreground, bool game, bool alt) {
        var keys = mapKeys;
        if(keys == null || keys.Length == 0) return;
        bool activeTarget = ready && Visible && WindowState != FormWindowState.Minimized && foreground != Handle;
        if(!activeTarget) {
            for(int i = 0; i < keys.Length; i++) {
                keys[i].PrevDown = false;
                keys[i].NextRepeatAt = 0;
            }
            return;
        }
        bool ctrlDown = IsVkDown(0x11);
        bool shiftDown = IsVkDown(0x10);
        bool altDown = IsVkDown(0x12);
        bool overOverlay = !game && CursorOverOverlay();
        long now = clock.ElapsedMilliseconds;
        bool interactUsesAlt = interactVk == 0x12 || (interactMods & 1) != 0;
        bool interactUsesCtrl = interactVk == 0x11 || (interactMods & 2) != 0;
        bool interactUsesShift = interactVk == 0x10 || (interactMods & 4) != 0;

        for(int i = 0; i < keys.Length; i++) {
            var b = keys[i];
            bool allowed = game ? (b.WithoutAlt || alt) : (alt || (b.WithoutAlt && overOverlay));
            bool keyDown = allowed && IsMapKeyDown(b.Vk, b.Mods);
            if(keyDown) {
                bool needAlt = (b.Mods & 1) != 0;
                bool needCtrl = (b.Mods & 2) != 0;
                bool needShift = (b.Mods & 4) != 0;
                bool ctrlOk = needCtrl ? ctrlDown : (!ctrlDown || (alt && interactUsesCtrl));
                bool shiftOk = needShift
                    ? shiftDown
                    : (!shiftDown || (alt && interactUsesShift) || (b.Vk == 0xBB && b.Mods == 0));
                bool altOk = needAlt ? altDown : (!altDown || (alt && interactUsesAlt));
                keyDown = ctrlOk && shiftOk && altOk;
            }
            if(keyDown) {
                bool fire = !b.PrevDown;
                if(!fire && (b.Action == "zoomIn" || b.Action == "zoomOut") && b.NextRepeatAt > 0 && now >= b.NextRepeatAt) {
                    fire = true;
                    b.NextRepeatAt = now + 140;
                } else if(fire) {
                    b.NextRepeatAt = now + 320;
                }
                if(fire) {
                    if(b.Action == "mark") {
                        SendMarkAction();
                    } else {
                        if(b.Action == "search") Activate();
                        web.CoreWebView2.PostWebMessageAsString("action:" + b.Action);
                    }
                }
            } else {
                b.NextRepeatAt = 0;
            }
            b.PrevDown = keyDown;
        }
    }

    void DismissSplash() {
        if(splash == null) return;
        var s = splash;
        splash = null;
        try {
            if(!s.IsDisposed) {
                s.Close();
                s.Dispose();
            }
        } catch { }
    }

    void StartBackgroundWarmup() {
        if(warmupStarted || args.Contains("--test")) return;
        warmupStarted = true;
        var warmThread = new System.Threading.Thread(() => Locator.Warmup()) {
            IsBackground = true,
            Name = "AtlasWarmup",
            Priority = System.Threading.ThreadPriority.BelowNormal,
        };
        warmThread.Start();
        if(args.Length == 1 || args.Contains("--installed") || args.Contains("--no-elevate")) {
            _ = Task.Delay(1200).ContinueWith(_ => {
                if(IsDisposed) return;
                _ = Updater.Check(
                    message => { if(!IsDisposed) BeginInvoke(new Action(() => Report(message))); },
                    state => { if(!IsDisposed) BeginInvoke(new Action(() => ReportUpdate(state))); });
            });
        }
    }

    void Command(string command) {
        if(command.StartsWith("hotkeys:")) { ApplyHotkeys(command.Substring(8)); return; }
        if(command.StartsWith("mapkeys:")) { ApplyMapKeys(command.Substring(8)); return; }
        if(command.StartsWith("floor:")) { Locator.SetHintFloor(command.Substring(6)); return; }
        if(command.StartsWith("lang:")) {
            AppLang.Save(command.Substring(5));
            Text = AppLang.WindowCaption(toggleLabel);
            return;
        }
        switch(command) {
            case "ready":
                ready = true;
                DismissSplash();
                if(args.Contains("--installed")) Updater.Ready();
                Send("lang", AppLang.Current);
                Send("version",typeof(Overlay).Assembly.GetName().Version.ToString(3));
                Send("state",Status);
                Send("history",string.Join("\n",events.Reverse()));
                if(updateState.Length > 0) Send("update",updateState);
                StartBackgroundWarmup();
                break;
            case "update-check":
                _ = Updater.Check(
                    message => { if(!IsDisposed) Report(message); },
                    state => { if(!IsDisposed) ReportUpdate(state); });
                break;
            case "update-install":
                _ = Updater.InstallPending(
                    message => { if(!IsDisposed) Report(message); },
                    state => { if(!IsDisposed) ReportUpdate(state); });
                break;
            case "update-restart":
                var dir = Updater.ReadyDirectory;
                if(!string.IsNullOrEmpty(dir)) {
                    RestartDirectory = dir;
                    BeginInvoke(new Action(Close));
                }
                break;
            case "auto":
                automatic = !automatic;
                generation++;
                trackActive = false;
                lock(trackStateLock) {
                    lastLocatedAt = 0;
                    lastFloorId = null;
                    trail.Clear();
                    actionSpots.Clear();
                }
                rewards.Reset();
                interaction.Reset();
                fReadAt = 0;
                Status = automatic ? (inGame ? "Игра подключена" : "Ожидание игры") : "Пауза";
                break;
            case "min": WindowState = FormWindowState.Minimized; break;
            case "size":
                WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized;
                break;
            case "close": BeginInvoke(new Action(Close)); break;
        }
    }
    readonly Interaction interaction = new Interaction();
    readonly OverlayMouse mouse = new OverlayMouse();
    readonly RewardTracker rewards = new RewardTracker();
    readonly Stopwatch clock = Stopwatch.StartNew();
    readonly System.Threading.SemaphoreSlim locator = new System.Threading.SemaphoreSlim(1);
    IntPtr lastWindow;
    uint lastPid;
    bool inGame, gameElevated, elevatedNoted, down;
    long nextFrame;
    readonly Queue<string> events = new Queue<string>();
    readonly Dictionary<string,long> notices = new Dictionary<string,long>();
    (int version,long until,byte[] frame) missedParcel;
    LootReader reader;
    bool reading, identifying;
    long nextText, nextReward;
    readonly string[] args = Environment.GetCommandLineArgs();

    void Report(string message) {
        if(events.Count>0 && events.Last().EndsWith("   "+message,StringComparison.Ordinal)) return;
        events.Enqueue(DateTime.Now.ToString("HH:mm:ss") + "   " + message);
        if(events.Count > 20) events.Dequeue();
        Send("history",string.Join("\n",events.Reverse()));
    }
    int generation, pending;
    string target = "";

    static bool TryElevate(string[] args) {
        try {
            var exe = typeof(Overlay).Assembly.Location;
            var quoted = string.Join(" ",args.Select(a => "\""+a.Replace("\"","\\\"")+"\""));
            using var elevated = Process.Start(new ProcessStartInfo(exe,quoted) {
                WorkingDirectory = Path.GetDirectoryName(exe),
                UseShellExecute = true,
                Verb = "runas"
            });
            return elevated != null;
        } catch(System.ComponentModel.Win32Exception e) when(e.NativeErrorCode == 1223) {
            return false;
        } catch(Exception) {
            return false;
        }
    }

    [STAThread] static void Main(string[] args) {
        SetProcessDPIAware();
        Application.SetCompatibleTextRenderingDefault(false);
        bool test = Array.IndexOf(args,"--test") >= 0;
        if(args.Length==2 && args[0]=="--test-update") {
            try { Updater.Test(args[1]); }
            catch(Exception e) { File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"update-test.log"),e.ToString()); Environment.ExitCode=4; }
            return;
        }
        if(test) { Application.Run(new Overlay(true)); return; }
        if(!SelfElevated && !args.Contains("--no-elevate") && TryElevate(args)) return;
        System.Threading.EventWaitHandle show = null;
        System.Threading.Mutex single = null;
        bool acquired = false;
        try {
            show = new System.Threading.EventWaitHandle(false,System.Threading.EventResetMode.AutoReset,"SilverniaAtlas.Show");
            single = new System.Threading.Mutex(false,"SilverniaAtlas");
            try { acquired = single.WaitOne(0); }
            catch(System.Threading.AbandonedMutexException) { acquired = true; }
            if(!acquired) {
                if(!args.Contains("--installed") || !single.WaitOne(4000)) { show.Set(); return; }
                acquired = true;
            }
        } catch(UnauthorizedAccessException) {
            // Another elevated instance already owns the synchronization objects.
            return;
        }
        string restartDir = null;
        try {
            if(args.Length==0 && Updater.Launch()) return;
            using var window = new Overlay(false);
            using var wake = new Timer { Interval=350 };
            wake.Tick += (_,e) => {
                if(!show.WaitOne(0)) return;
                window.Show();
                window.WindowState = FormWindowState.Normal;
                if(!window.IsGame(GetForegroundWindow())) window.Activate();
            };
            wake.Start();
            Application.Run(window);
            restartDir = window.RestartDirectory;
        } finally {
            if(acquired) single?.ReleaseMutex();
            single?.Dispose();
            show?.Dispose();
        }
        if(restartDir != null) Updater.StartInstalled(restartDir);
    }

    Overlay(bool test) {
        Text = AppLang.WindowCaption(toggleLabel);
        try { Icon = Icon.ExtractAssociatedIcon(typeof(Overlay).Assembly.Location); } catch { }
        TopMost = true;
        Size = new Size(550,369);
        StartPosition = FormStartPosition.Manual;
        var screen = Screen.PrimaryScreen.WorkingArea;
        Location = new Point(screen.Right-Width-12,screen.Top+5);
        MinimumSize = new Size(480,330);
        BackColor = Color.FromArgb(14,20,32);
        FormBorderStyle = FormBorderStyle.None;
        MaximizedBounds = screen;
        web.DefaultBackgroundColor = BackColor;
        Controls.Add(web);
        if(!test) {
            splash = new SplashForm(this, typeof(Overlay).Assembly.GetName().Version.ToString(3), AppLang.SplashStarting);
            LocationChanged += (_, __) => splash?.SyncBounds(Bounds);
            SizeChanged += (_, __) => splash?.SyncBounds(Bounds);
            trackThread = new System.Threading.Thread(TrackWorker) {
                IsBackground = true,
                Name = "AtlasRadar",
                Priority = System.Threading.ThreadPriority.AboveNormal,
            };
            trackThread.Start();
        }
        timer.Tick += (s,e) => Scan();
        Shown += async (s,e) => {
            if(!test) {
                if(splash != null) {
                    splash.SyncBounds(Bounds);
                    splash.Show(this);
                    splash.Refresh();
                }
                Scan();
                timer.Start();
            }
            try {
                splash?.SetStage(AppLang.SplashUi);
                var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SilverniaAtlas",test ? "Test" : "Profile"));
                await web.EnsureCoreWebView2Async(env);
                var core = web.CoreWebView2;
                core.Settings.IsNonClientRegionSupportEnabled = true;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.SetVirtualHostNameToFolderMapping("silvernia.invalid",Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"atlas"),CoreWebView2HostResourceAccessKind.Deny);
                core.NavigationStarting += (_,a) => a.Cancel = !a.Uri.StartsWith("https://silvernia.invalid/",StringComparison.Ordinal);
                core.NewWindowRequested += (_,a) => a.Handled = true;
                try { reader = new LootReader(); }
                catch(Exception) { reader = null; }
                Report(reader?.Available == true ? "Распознавание наград включено" : "Распознавание текста недоступно");
                bool testSent = false;
                core.WebMessageReceived += (_,a) => {
                    var msg = a.TryGetWebMessageAsString();
                    if(msg.StartsWith("ui:")) { Command(msg.Substring(3)); return; }
                    if(msg.StartsWith("status:")) {
                        Report(msg.Substring(7));
                        return;
                    }
                    target = msg;
                    if((test || args.Contains("--recover")) && !testSent) {
                        testSent = true;
                        if(test && args.Contains("--mouse")) {
                            try { ReplayTests.CheckMouse(this); }
                            catch(Exception error) {
                                File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"mouse-test.log"),error.ToString());
                                Environment.ExitCode = 5;
                            }
                            Close();
                            return;
                        }
                        if(test) Hide();
                        Replay(test);
                    }
                };
                if(test) {
                    var check = new Timer { Interval = 500 };
                    int attempts = 0;
                    check.Tick += async (_,a) => {
                        string expected = args.Contains("--video") ? "[51000011261502,52000000000001]" :
                            args.Length == 6 ? "[310006,51000011131803]" :
                            args.Length >= 4 ? "[800107044]" : "[40000,102041,50000000105051]";
                        var result = await core.ExecuteScriptAsync(expected+@".every(id=>JSON.parse(localStorage.getItem('silvernia-atlas:v2'))?.found.includes(id))
                            && !document.querySelector('.sp-cluster-icon')
                            && [...document.querySelectorAll('.leaflet-tile-loaded')].some(tile=>{
                                const view=document.querySelector('.atlas-map').getBoundingClientRect();
                                const r=tile.getBoundingClientRect();
                                const x=view.x+view.width/2, y=view.y+view.height/2;
                                return tile.naturalWidth && r.left<=x && r.right>=x && r.top<=y && r.bottom>=y;
                            })"+(args.Length==6 ? " && !!document.querySelector('.map-nearby')?.textContent.includes('посылка')" : ""));
                        if(result == "true" || ++attempts > 70) {
                            check.Stop();
                            await core.ExecuteScriptAsync("localStorage.clear()");
                            Environment.ExitCode = result == "true" ? 0 : 1;
                            Close();
                        }
                    };
                    check.Start();
                } else {
                    RegisterCustomHotkeys();
                }
                splash?.SetStage(AppLang.SplashMap);
                core.Navigate("https://silvernia.invalid/index.html");

            } catch(Exception ex) {
                DismissSplash();
                if(!test) MessageBox.Show(this,ex.Message,"Не удалось загрузить WebView2");
                Environment.ExitCode = 2;
                Close();
            }
        };
        FormClosed += (s,e) => {
            DismissSplash();
            trackRunning = false;
            trackActive = false;
            timer.Dispose();

            for(int i=1;i<=2;i++) UnregisterHotKey(Handle,i);
        };
    }

    void SendMarkAction() {
        if(!ready || IsDisposed) return;
        OpenCvSharp.Point? pos;
        string floorId;
        long at;
        lock(trackStateLock) {
            pos = lastPosition;
            floorId = lastFloorId;
            at = lastLocatedAt;
        }
        long age = at > 0 ? clock.ElapsedMilliseconds - at : long.MaxValue;
        if(pos.HasValue && age <= 20000) {
            web.CoreWebView2.PostWebMessageAsString($"action:mark:{pos.Value.X}:{pos.Value.Y}:{floorId ?? ""}");
        } else if(target.Length > 0) {
            web.CoreWebView2.PostWebMessageAsString(target);
        } else {
            web.CoreWebView2.PostWebMessageAsString("action:mark");
        }
    }

    void Mark() => SendMarkAction();

    static Rectangle GameBounds(IntPtr window) {
        var origin = new Point();
        if(!GetClientRect(window,out var rect) || !ClientToScreen(window,ref origin))
            return Rectangle.Empty;
        return new Rectangle(origin,rect.Size);
    }

    static Rectangle HudRegion(Rectangle bounds, int x,int y,int width,int height) {
        double scale = bounds.Height / 1080.0;
        return new Rectangle(bounds.X+(int)Math.Round(x*scale),bounds.Y+(int)Math.Round(y*scale),
            (int)Math.Round(width*scale),(int)Math.Round(height*scale));
    }

    static Rectangle Mini(Rectangle bounds) => HudRegion(bounds,110,62,160,160);
    static Rectangle Hint(Rectangle bounds) => HudRegion(bounds,924,460,284,210);

    protected override void WndProc(ref Message m) {
        if(m.Msg == 0x0112 && (m.WParam.ToInt32() & 0xFFF0) == 0xF100) return;
        if(m.Msg != 0x312) { base.WndProc(ref m); return; }
        switch(m.WParam.ToInt32()) {
            case 1:
                if(Visible && WindowState != FormWindowState.Minimized) Hide();
                else {
                    Show();
                    WindowState = FormWindowState.Normal;
                    if(!IsGame(GetForegroundWindow())) Activate();
                }
                break;
            case 2: Mark(); break;
        }
    }

    static Bitmap CaptureScreen(Rectangle rect) {
        var image = new Bitmap(rect.Width,rect.Height);
        try {
            using(var g = Graphics.FromImage(image)) g.CopyFromScreen(rect.Location,Point.Empty,rect.Size);
            return image;
        } catch { image.Dispose(); throw; }
    }

    bool IsGame(IntPtr window) {
        GetWindowThreadProcessId(window,out uint pid);
        if(lastWindow != window || lastPid != pid) {
            bool wasInGame = inGame;
            bool nextIsOverlay = window == Handle;
            bool nextInGame = false;
            if(pid != 0 && !nextIsOverlay) {
                try {
                    using var process = Process.GetProcessById((int)pid);
                    nextInGame = process.ProcessName.Equals("SilverPalaceClient-Win64-Shipping",StringComparison.OrdinalIgnoreCase);
                } catch(Exception) {
                    // Never latch a transient Win32/process lookup failure permanently.
                    lastWindow = IntPtr.Zero;
                    lastPid = 0;
                    inGame = false;
                    trackActive = false;
                    return false;
                }
            }
            lastWindow = window;
            lastPid = pid;
            inGame = nextInGame;
            gameElevated = false;
            down = false;
            trackActive = false;
            // Briefly focusing the Atlas overlay (e.g. holding Alt to pan/click) must NOT
            // wipe the movement trail, pending chest prompts, or F-press history!
            if(!nextIsOverlay && !nextInGame) {
                interaction.Reset();
                rewards.Reset();
                fReadAt = 0;
                generation++;
                lock(trackStateLock) {
                    lastLocatedAt = 0;
                    lastFloorId = null;
                    trail.Clear();
                    actionSpots.Clear();
                }
            } else if(nextInGame && !wasInGame) {
                generation++;
            }
            if(inGame) {
                gameElevated = IsElevated((int)pid);
                if(gameElevated && !SelfElevated && !elevatedNoted) {
                    elevatedNoted = true;
                    Report("Игра от администратора · с Alt наведите курсор на карту");
                }
            }
            if(automatic) Status = inGame ? "Игра подключена" :
                nextIsOverlay ? "Управление картой" : "Ожидание игры";
        }
        return inGame;
    }

    bool CursorOverOverlay() {
        if(!Visible || WindowState == FormWindowState.Minimized) return false;
        var info = new CursorInfo { Size = Marshal.SizeOf<CursorInfo>() };
        return GetCursorInfo(ref info) && (info.Flags & 1) != 0 && Bounds.Contains(info.Position);
    }

    Rectangle previousGame;
    void AlignOverlay(Rectangle game) {
        if(game.IsEmpty || previousGame==game || WindowState!=FormWindowState.Normal) return;
        previousGame = game;
        // Keep the entire reward column visible even on smaller displays.
        var feed = Feed(game);
        var area = Screen.FromRectangle(game).WorkingArea;
        int right = Math.Min(game.Right,area.Right)-12;
        int top = Math.Max(game.Top,area.Top)+5;
        var rect = new Rectangle(right-Width,top,Width,Height);
        if(rect.IntersectsWith(feed)) rect.X = feed.Left-Width-10;
        if(rect.IntersectsWith(Mini(game)) || rect.IntersectsWith(Hint(game)))
            rect.Location = new Point(right-Width,Math.Min(game.Bottom,area.Bottom)-Height-6);
        if(area.Contains(rect) && !rect.IntersectsWith(Mini(game)) && !rect.IntersectsWith(Hint(game)))
            Location = rect.Location;
    }

    void Scan() {
        try {
            var window = GetForegroundWindow();
            bool game = IsGame(window);
            // Mouse routing must stay active while recognition is paused or loading.
            bool alt = IsInteractDown();
            // UIPI hides GetAsyncKeyState while an elevated game is foreground, so
            // unlock hit testing once the game shows the cursor over the overlay.
            bool cursor = game && gameElevated && !SelfElevated && CursorOverOverlay();
            var restore = mouse.Update(Handle,window,lastPid,game,alt,cursor);
            if(restore != IntPtr.Zero && window == GetForegroundWindow() && !IsIconic(restore)) {
                ReleaseCapture();
                SetForegroundWindow(restore);
            }
            PollMapHotkeys(window, game, alt);
            if(!game || !automatic || !ready) { trackActive = false; return; }
            long now = clock.ElapsedMilliseconds;
            bool pressed = GetAsyncKeyState((int)Keys.F) < 0;
            bool edge = pressed && !down;
            down = pressed;
            if(now < nextFrame && !edge) return;
            nextFrame = now+40;
            var bounds = GameBounds(window);
            AlignOverlay(bounds);
            var hint = Hint(bounds);
            var map = Mini(bounds);
            if(bounds.IsEmpty || !bounds.Contains(hint) ||
               (Visible && WindowState != FormWindowState.Minimized && (Bounds.IntersectsWith(hint) || Bounds.IntersectsWith(map)))) {
                trackActive = false;
                interaction.Reset();
                rewards.Reset();
                Status = "Перекрыта игра · " + toggleLabel;
                return;
            }
            lock(trackStateLock) {
                trackMiniRect = map;
                trackGameWindow = window;
                trackGeneration = generation;
            }
            trackActive = true;
            if(edge) {
                interaction.Press(now);
                rewards.Press(now);
                notices.Remove("chest");
                notices.Remove("chest-basic");
                notices.Remove("chest-rich");
                notices.Remove("small-reward");
                notices.Remove("loot-reward");
                notices.Remove("loot-rich");
                notices.Remove("record");
                notices.Remove("document");
                notices.Remove("document-read");
                notices.Remove("ounce");
                notices.Remove("observation");
                notices.Remove("gold-mistletoe");
                notices.Remove("can-conch");
                notices.Remove("electrified-core");
                notices.Remove("whitesand");
                notices.Remove("cognito-sand");
                if(ready && !IsDisposed) web.CoreWebView2.PostWebMessageAsString("action:fpress");
            }
            using var frame = CaptureScreen(hint);
            var prompt = Prompt.Read(frame);
            if(prompt != null) { lastPrompt = prompt; lastPromptAt = now; }
            else if(edge && lastPrompt != null && now - lastPromptAt <= 350) prompt = lastPrompt;
            if(edge || prompt == "chest" || prompt == "search" || prompt == "safe" || prompt == "interact")
                RecordActionSpot(now, edge ? (prompt ?? "f-press") : prompt, edge);
            if(prompt == "dialog" || (edge && prompt == "interact"))
                RecordQuestSpot(now);
            if(edge && prompt != "chest" && prompt != "safe" && prompt != "search" && prompt != "dialog") {
                lock(trackStateLock) {
                    if(lastPosition.HasValue && lastLocatedAt > 0 && now - lastLocatedAt <= 450) {
                        fReadAt = now;
                        fReadPos = lastPosition.Value;
                        fReadFloorId = lastFloorId;
                    }
                }
            }
            using var crop = CaptureScreen(map);
            var mini = Encode(crop);
            lastMini = mini;
            // Do NOT reset RewardTracker on brief Alt-Tab focus loss so delayed chest rewards still match on return!
            if(GetForegroundWindow() != window) { trackActive = false; interaction.Reset(); fReadAt = 0; return; }
            if(fReadAt > 0) {
                long elapsedRead = now - fReadAt;
                if(elapsedRead > 1500) {
                    fReadAt = 0;
                } else if(elapsedRead >= 120 && Locator.LooksDarkReadingScreen(crop)) {
                    var readPos = fReadPos;
                    var readFloor = fReadFloorId;
                    fReadAt = 0;
                    if(!(notices.TryGetValue("document-read", out long lastDoc) && now - lastDoc < 1900)) {
                        notices["document-read"] = now;
                        SendPickup("document-read", readPos, readFloor, now);
                    }
                }
            }
            rewards.Observe(prompt,mini,now);
            var completed = interaction.Observe(prompt,mini,now);
            if(completed != null) ProcessAction(completed);
            if(now >= nextReward) {
                nextReward = now+110;
                var flags = DetectReward(bounds,CaptureScreen);
                if(GetForegroundWindow() != window) { trackActive = false; interaction.Reset(); return; }
                var reward = rewards.Read(flags,mini,now);
                if(reward.category != null) Notice(reward.category,reward.mini,now,reward.fallback);
            }
            if(prompt == "interact" && reader?.Available == true && !identifying && now >= nextIdentify) {
                nextIdentify = now+300;
                Identify(frame,window);
            }
            if(prompt != null) Status = prompt == "chest" ? "Сундук рядом" :
                prompt == "dialog" ? "Диалог рядом" : prompt == "search" ? "Тайник рядом" : "Действие рядом";
            else if(Status.EndsWith("рядом")) Status = "Игра подключена";
            if(!reading && reader?.Available == true && now >= nextText) {
                nextText = now+300;
                CheckLoot(window,bounds,mini,now);
            }
        } catch(Exception ex) {
            interaction.Reset();
            rewards.Reset();
            nextFrame = clock.ElapsedMilliseconds + 2000;
            Status = "Ошибка захвата · повтор · "+ex.GetBaseException().Message;
        }
    }

    static Rectangle Feed(Rectangle bounds) => HudRegion(bounds,1606,380,290,300);

    static RewardSignals DetectReward(Rectangle bounds,Func<Rectangle,Bitmap> capture) {
        var feed = Feed(bounds);
        if(!bounds.Contains(feed)) return RewardSignals.None;
        using var items = capture(feed);
        var flags = Prompt.Feed(items);
        using var receipt = capture(HudRegion(bounds,895,575,130,54));
        double banner = Prompt.Banner(receipt);
        if(banner >= .56) flags |= RewardSignals.Banner;
        if(banner >= .58) {
            using var rep = capture(HudRegion(bounds,862,166,184,60));
            if(Prompt.PuzzleReward(rep)) return flags | RewardSignals.Puzzle;
        }
        if(!flags.HasFlag(RewardSignals.Loot)) return flags;
        using var objective = capture(HudRegion(bounds,35,227,235,66));
        var task = Prompt.Objective(objective);
        if(task == RewardSignals.Puzzle && banner < .56) task = RewardSignals.CompletedTask;
        return flags | task;
    }

    void Notice(string category,byte[] mini,long now,byte[] fallback = null) {
        bool repeat = notices.TryGetValue(category,out long last) && now-last < 1900;
        notices[category] = now;
        if(!repeat) Locate(category,mini,fallback:fallback);
    }

    long nextIdentify;
    async void Identify(Bitmap hint, IntPtr window) {
        identifying = true;
        int sequence = interaction.Sequence;
        int version = generation;
        try {
            using var enlarged = new Bitmap(hint,568,420);
            var lines = await reader.Read(enlarged);
            if(IsDisposed || generation != version || GetForegroundWindow()!=window) return;
            var categories = lines.Select(LootReader.Category).Where(x => x!=null).Distinct().ToArray();
            if(categories.Length == 1) interaction.Identify(categories[0],sequence);
        } catch { nextIdentify = clock.ElapsedMilliseconds + 5000; }
        finally { identifying = false; }
    }

    async void CheckLoot(IntPtr window,Rectangle bounds,byte[] mini,long now) {
        reading = true;
        int version = generation;
        try {
            // Different feeds: right-side loot, top-center event/pin banner, left pickups, centre banners.
            var topBanner = HudRegion(bounds,560,68,800,168);
            var regions = new[]{Feed(bounds),topBanner,HudRegion(bounds,12,245,565,536),HudRegion(bounds,620,534,680,284)};
            foreach(var region in regions) {
                if(!bounds.Contains(region) || GetForegroundWindow()!=window ||
                   (Visible && WindowState != FormWindowState.Minimized && Bounds.IntersectsWith(region))) continue;
                using var crop = CaptureScreen(region);
                using var larger = region == Feed(bounds) ? new Bitmap(crop,580,600) : null;
                var lines = await reader.Read(larger ?? crop);
                if(IsDisposed || generation != version || GetForegroundWindow()!=window) return;
                var foundCats = region == topBanner
                    ? LootReader.TopBanner(lines, rewards.HasRecentLootOrBanner(now)).Concat(LootReader.Rewards(lines)).Distinct()
                    : LootReader.Rewards(lines).Distinct();
                foreach(var category in foundCats) {
                    Notice(category,mini,now);
                }
            }
        } catch(Exception ex) {
            if(!IsDisposed) Report("Ошибка чтения награды · "+ex.GetBaseException().Message);
            nextText = clock.ElapsedMilliseconds + 1000;
        } finally { reading = false; }
    }

    void ProcessAction(Interaction.Action action) {
        // These objects require a receipt, even if F was pressed.
        if(action.Key == "search" || action.Key == "chest" || action.Key == "puzzle" ||
           action.Key == "lost-package" || action.Key == "balloon") return;
        if(action.Key == "interact" && !action.Pressed) return;
        Locate(action.Key,action.Before,action.Pressed ? null : action.After);
    }

    // Test and explicit recovery of a previously missed collection both
    // use actual screenshots, without fabricating a key press.
    async void Replay(bool test) {
        try {
            if(test && args.Contains("--video")) {
                foreach(var (time,expected) in new[] {
                    ("75.5","chest"), ("121","chest"), ("123","interact"), ("160.5","dialog"),
                    ("172.5","chest"), ("176.5","dialog"), ("292.5","dialog"), ("313.5","dialog"),
                    ("394","safe"), ("428","search"), ("447.5","chest") }) {
                    using var frame = new Bitmap(Path.Combine(args[3],"v"+time+".png"));
                    using var hint = frame.Clone(Hint(new Rectangle(Point.Empty,frame.Size)),frame.PixelFormat);
                    var actual = Prompt.Read(hint);
                    if(actual != expected) throw new InvalidDataException(time+" expected "+expected+" got "+actual);
                }
                foreach(var time in new[]{"100.5","315","362.5","550","565","428"}) {
                    using var frame = new Bitmap(Path.Combine(args[3],"v"+time+".png"));
                    var bounds = new Rectangle(Point.Empty,frame.Size);
                    var flags = DetectReward(bounds,r => frame.Clone(r,frame.PixelFormat));
                    string reward = new RewardTracker().Read(flags,null,1).category;
                    var expected = time=="315" ? "puzzle-reward" : time=="428" || time=="565" ? null : "lost-package";
                    if(reward != expected) throw new InvalidDataException(time+" reward "+reward);
                    using var crop = frame.Clone(Mini(bounds),frame.PixelFormat);
                    if(time=="315") Locate(reward,Encode(crop));
                    if(time=="428") {
                        using var receipt = new Bitmap(Path.Combine(args[3],"v429.5.png"));
                        using var feed = receipt.Clone(Feed(bounds),receipt.PixelFormat);
                        var cache = new RewardTracker();
                        cache.Observe("search",Encode(crop),1);
                        var found = cache.Read(Prompt.Feed(feed),null,1500);
                        if(found.category != "cache") throw new InvalidDataException("Нет награды за обыск");
                        Locate(found.category,found.mini);
                    }
                }
                return;
            }
            if(args.Length == 6) {
                // In the third and fourth frames only the old journal and an
                // unopened object are visible. Neither is a new reward.
                string[] expected = {"lost-package","puzzle-reward",null,null};
                for(int i=0;i<4;i++) {
                    using var frame = new Bitmap(args[i+2]);
                    var rect = new Rectangle(Point.Empty,frame.Size);
                    var flags = DetectReward(rect,r => frame.Clone(r,frame.PixelFormat));
                    var reward = new RewardTracker().Read(flags,null,1).category;
                    if(test && reward != expected[i]) throw new InvalidDataException($"Кадр {i+1}: {reward}");
                    if(reward == null && !(test && i == 3)) continue;
                    using var crop = frame.Clone(Mini(rect),frame.PixelFormat);
                    Locate(reward,Encode(crop));
                }
                return;
            }
            if(args.Length >= 4) {
                using var first = new Bitmap(args[2]);
                using var last = new Bitmap(args[3]);
                var bounds = new Rectangle(Point.Empty,first.Size);
                if(first.Size != last.Size) throw new InvalidDataException("Разные размеры кадров");
                using var hint = first.Clone(Hint(bounds),first.PixelFormat);
                using var after = last.Clone(Hint(bounds),last.PixelFormat);
                using var crop = first.Clone(Mini(bounds),first.PixelFormat);
                using var end = last.Clone(Mini(bounds),last.PixelFormat);
                var key = Prompt.Read(hint);
                if(key == null || Prompt.Read(after) != null) throw new InvalidDataException("Нет смены подсказки");
                var replay = new Interaction();
                // Each still represents a stable interval.
                for(int i=0;i<10;i++) {
                    var action = replay.Observe(i<3 ? key : null,Encode(i<3 ? crop : end),i*100);
                    // This explicit two-image recovery is requested by the user.
                    // It may predate the reward feed and is never run by Scan.
                    if(action?.Key == "chest") Locate(action.Key,action.Before,action.After);
                    else if(action != null) ProcessAction(action);
                }
                return;
            }
            if(!test) return;
            ReplayTests.CheckRewards();
            if(LootReader.Rewards(new[]{"Найдите сундук", "Улитка в банке"}).Any())
                throw new InvalidDataException("Текст задания принят за награду");
            if(!LootReader.Rewards(new[]{"Белый песок × 1","Потерянная посылка +1","Когнито-пин активирован"})
                .SequenceEqual(new[]{"whitesand","lost-package","teleporter"}))
                throw new InvalidDataException("Ошибка категорий");
            if(!LootReader.Rewards(new[]{"Здоровье всех персонажей на максимуме"})
                .SequenceEqual(new[]{"teleporter"}))
                throw new InvalidDataException("Ошибка Когнито-пина");
            if(!LootReader.Rewards(new[]{"Унции ×500"}).SequenceEqual(new[]{"ounce"}) ||
               LootReader.Rewards(new[]{"Кристалл реактора ×20","Унции ×4000","Репутация ×40"}).Any() ||
               LootReader.Rewards(new[]{"актора К x10","Унции x2000"}).Any())
                throw new InvalidDataException("Ошибка фильтра унций");
            if(!LootReader.Rewards(new[]{"КНИТНЛЯ КИ,ма х 1","кимлт' х 1","Перерабатыва × 1","Наэлектризов × 1"})
                .SequenceEqual(new[]{"record","record","whitesand","electrified-core"}))
                throw new InvalidDataException("Ошибка прокрутки названий наград");
            if(!LootReader.TopBanner(new[]{"Всеобщий кошмар", "Завершено"}).SequenceEqual(new[]{"dungeon"}) ||
               !LootReader.TopBanner(new[]{"Королевский конный турнир", "Обычные поручения"}).SequenceEqual(new[]{"commission"}) ||
               !LootReader.TopBanner(new[]{"Кризис разрешён"}).SequenceEqual(new[]{"crisis"}) ||
               !LootReader.TopBanner(new[]{"Аннотация активирована"}).SequenceEqual(new[]{"teleporter"}))
                throw new InvalidDataException("Ошибка верхнего баннера событий");
            var state = new Interaction();
            var bytes = Locator.TestFrame();
            state.Observe("chest",bytes,1);
            for(int i=1;i<=8;i++)
                if(state.Observe(null,bytes,100*i)!=null) throw new InvalidDataException("Одиночный кадр");
            state.Reset();
            state.Observe("interact",bytes,100);
            state.Press(160);
            for(int i=0;i<8;i++) {
                var action = state.Observe(i==0 ? "interact" : null,bytes,200+i*100);
                if(action != null) ProcessAction(action);
            }
            Locate("chest",Locator.TestFrame(3618,2077));
            using var testPanel = new Bitmap(565,200);
            using(var g = Graphics.FromImage(testPanel)) {
                g.Clear(Color.Black);
                using var font = new Font("Segoe UI",22);
                g.DrawString("Получено",font,Brushes.White,10,20);
                g.DrawString("Золотая омела × 1",font,Brushes.White,10,80);
            }
            var recognized = await reader.Read(testPanel);
            foreach(var category in LootReader.Rewards(recognized))
                Locate(category,Locator.TestFrame(4267,1174));
        } catch(Exception ex) {
            Report(ex.GetBaseException().Message);
            if(test) { File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"replay.log"),ex.Message); Environment.ExitCode = 3; Close(); }
        }
    }

    static byte[] Encode(Bitmap image) {
        using var stream = new MemoryStream();
        image.Save(stream,System.Drawing.Imaging.ImageFormat.Bmp);
        return stream.ToArray();
    }

    OpenCvSharp.Point? lastPosition, candidate;
    string lastFloorId, lastPrompt, fReadFloorId;
    byte[] lastMini;
    long lastLocatedAt, lastPromptAt, fReadAt;
    OpenCvSharp.Point fReadPos;
    readonly List<(long time,OpenCvSharp.Point pos,string floorId)> trail = new List<(long,OpenCvSharp.Point,string)>();
    readonly List<(long time,OpenCvSharp.Point pos,string floorId,string kind,bool isPress)> actionSpots = new List<(long,OpenCvSharp.Point,string,string,bool)>();
    readonly List<(long time,OpenCvSharp.Point pos,string floorId)> questSpots = new List<(long,OpenCvSharp.Point,string)>();
    static double Distance(OpenCvSharp.Point a,OpenCvSharp.Point b) =>
        Math.Sqrt(Math.Pow(a.X-b.X,2)+Math.Pow(a.Y-b.Y,2));

    void RecordQuestSpot(long now) {
        lock(trackStateLock) {
            if(!lastPosition.HasValue || lastLocatedAt <= 0 || now - lastLocatedAt > 3500) return;
            var pos = lastPosition.Value;
            var fl = lastFloorId;
            if(questSpots.Count > 0) {
                var prev = questSpots[questSpots.Count - 1];
                if(now - prev.time < 1500 && prev.floorId == fl && Distance(prev.pos, pos) < 18) return;
            }
            questSpots.Add((now, pos, fl));
            while(questSpots.Count > 0 && now - questSpots[0].time > 90000) questSpots.RemoveAt(0);
            if(questSpots.Count > 24) questSpots.RemoveRange(0, questSpots.Count - 24);
        }
    }

    void RecordActionSpot(long now, string kind, bool isPress) {
        lock(trackStateLock) {
            if(!lastPosition.HasValue || lastLocatedAt <= 0 || now - lastLocatedAt > 3500) return;
            var pos = lastPosition.Value;
            var fl = lastFloorId;
            if(!isPress && actionSpots.Count > 0) {
                var prev = actionSpots[actionSpots.Count - 1];
                if(now - prev.time < 300 && prev.floorId == fl && Distance(prev.pos, pos) < 6 && prev.kind == kind) return;
            }
            actionSpots.Add((now, pos, fl, kind, isPress));
            while(actionSpots.Count > 0 && now - actionSpots[0].time > 30000) actionSpots.RemoveAt(0);
            if(actionSpots.Count > 64) actionSpots.RemoveRange(0, actionSpots.Count - 64);
        }
    }

    (OpenCvSharp.Point pos,string floorId)? RecentActionSpot(long targetTime,long maxAgeMs) {
        lock(trackStateLock) {
            for(int i = actionSpots.Count - 1; i >= 0; i--) {
                long age = targetTime - actionSpots[i].time;
                if(age >= -250 && age <= maxAgeMs)
                    return (actionSpots[i].pos, actionSpots[i].floorId);
            }
            return null;
        }
    }

    (OpenCvSharp.Point pos,string floorId)? TrailNear(long targetTime,long maxDeltaMs) {
        lock(trackStateLock) {
            (OpenCvSharp.Point pos,string floorId)? best = null;
            long bestDelta = maxDeltaMs + 1;
            for(int i = trail.Count - 1; i >= 0; i--) {
                long d = Math.Abs(trail[i].time - targetTime);
                if(d < bestDelta) {
                    bestDelta = d;
                    best = (trail[i].pos, trail[i].floorId);
                }
            }
            return best;
        }
    }

    void SendPickup(string key,OpenCvSharp.Point pt,string floorId,long started) {
        var extra = new List<string>();
        var addedPts = new List<OpenCvSharp.Point> { pt };
        bool TryAdd(OpenCvSharp.Point p, double minGap, double maxFromPt, List<string> bucket) {
            if(Distance(pt, p) > maxFromPt) return false;
            for(int i = 0; i < addedPts.Count; i++)
                if(Distance(addedPts[i], p) < minGap) return false;
            addedPts.Add(p);
            bucket.Add($"{p.X}:{p.Y}");
            return true;
        }

        // 1. Immediate movement trail (0.65s..2.8s) for jogging/flying pickups.
        foreach(var lag in new[] { 650L, 1450L, 2600L }) {
            var sample = TrailNear(started - lag, 600);
            if(sample.HasValue && sample.Value.floorId == floorId)
                TryAdd(sample.Value.pos, 5, 220, extra);
        }

        // 2. Recent F-press spots first, then recent prompt spots (up to 28s ago!):
        //    rescues delayed server rewards even after a long freeze where the player walked far away.
        lock(trackStateLock) {
            int addedActions = 0;
            foreach(bool wantPress in new[] { true, false }) {
                for(int i = actionSpots.Count - 1; i >= 0 && addedActions < 6; i--) {
                    var spot = actionSpots[i];
                    if(spot.isPress != wantPress) continue;
                    long age = started - spot.time;
                    if(age < -250 || age > 28000 || spot.floorId != floorId) continue;
                    if(TryAdd(spot.pos, 8, 600, extra)) addedActions++;
                }
            }
        }

        // 3. Longer passive movement trail (4s..20s ago) for delayed non-F rewards (balloons, events, parcels),
        //    plus 90s dialog/quest start spots for chase commissions like Feline Breakout (Кошачий побег).
        var lagExtra = new List<string>();
        foreach(var lag in new[] { 4000L, 6500L, 9500L, 13000L, 16500L, 20000L }) {
            var sample = TrailNear(started - lag, 1100);
            if(sample.HasValue && sample.Value.floorId == floorId)
                TryAdd(sample.Value.pos, 10, 600, lagExtra);
        }
        if(key == "banner-reward" || key == "task-reward" || key == "commission" || key == "boss" || key == "crisis") {
            lock(trackStateLock) {
                int addedQuest = 0;
                for(int i = questSpots.Count - 1; i >= 0 && addedQuest < 5; i--) {
                    var q = questSpots[i];
                    long age = started - q.time;
                    if(age < 0 || age > 90000 || q.floorId != floorId) continue;
                    if(TryAdd(q.pos, 16, 1100, lagExtra)) addedQuest++;
                }
            }
        }

        var tail = lagExtra.Count > 0 ? "|lag:" + string.Join(":", lagExtra) : "";
        if(extra.Count > 0 || lagExtra.Count > 0) {
            var mainExtra = extra.Count > 0 ? ":" + string.Join(":", extra) : "";
            web.CoreWebView2.PostWebMessageAsString($"pickup:{key}:{pt.X}:{pt.Y}:{floorId ?? ""}{mainExtra}{tail}");
            return;
        }
        var pickupMsg = floorId != null
            ? $"pickup:{key}:{pt.X}:{pt.Y}:{floorId}"
            : $"pickup:{key}:{pt.X}:{pt.Y}";
        web.CoreWebView2.PostWebMessageAsString(pickupMsg);
    }

    // Dedicated 40Hz radar thread: captures only the 160x160 minimap directly into a reused
    // bitmap and runs sub-3ms fast tracking completely independent of OCR / UI thread stalls.
    void TrackWorker() {
        Bitmap reusedBmp = null;
        try {
            while(trackRunning) {
                if(!trackActive) { System.Threading.Thread.Sleep(35); continue; }
                long tickStart = clock.ElapsedMilliseconds;
                Rectangle rect;
                IntPtr gameWin;
                int version;
                lock(trackStateLock) {
                    rect = trackMiniRect;
                    gameWin = trackGameWindow;
                    version = trackGeneration;
                }
                if(rect.Width < 32 || rect.Height < 32) { System.Threading.Thread.Sleep(30); continue; }
                try {
                    if(reusedBmp == null || reusedBmp.Width != rect.Width || reusedBmp.Height != rect.Height) {
                        reusedBmp?.Dispose();
                        reusedBmp = new Bitmap(rect.Width, rect.Height, System.Drawing.Imaging.PixelFormat.Format24bppRgb);
                    }
                    using(var g = Graphics.FromImage(reusedBmp))
                        g.CopyFromScreen(rect.Location, Point.Empty, rect.Size);
                    if(GetForegroundWindow() != gameWin) { System.Threading.Thread.Sleep(25); continue; }
                    using var mat = Locator.BitmapToBgr(reusedBmp);
                    if(!locator.Wait(15)) { System.Threading.Thread.Sleep(10); continue; }
                    Locator.LiveResult located;
                    try {
                        if(!trackRunning || !trackActive || generation != version) continue;
                        located = Locator.LocateMat(mat, tracking: true);
                    } finally {
                        locator.Release();
                    }
                    if(!trackRunning || !trackActive || generation != version) continue;
                    string posMsg = null;
                    string nextStatus = null;
                    if(located.Position.HasValue) {
                        var pos = located.Position.Value;
                        var p = new OpenCvSharp.Point((int)Math.Round(pos.X), (int)Math.Round(pos.Y));
                        var floorId = located.FloorId;
                        bool accept = true;
                        lock(trackStateLock) {
                            bool jump = floorId == null && lastPosition.HasValue && Distance(p, lastPosition.Value) > 150;
                            if(jump && !located.Strong && !(candidate.HasValue && Distance(p, candidate.Value) < 40)) {
                                candidate = p;
                                accept = false;
                            } else {
                                lastPosition = p;
                                lastFloorId = floorId;
                                candidate = null;
                                lastLocatedAt = clock.ElapsedMilliseconds;
                                trail.Add((lastLocatedAt, p, floorId));
                                while(trail.Count > 0 && lastLocatedAt - trail[0].time > 25000) trail.RemoveAt(0);
                            }
                        }
                        if(accept) {
                            var inv = System.Globalization.CultureInfo.InvariantCulture;
                            string xs = pos.X.ToString("F1", inv);
                            string ys = pos.Y.ToString("F1", inv);
                            string degPart = located.HeadingDeg.HasValue
                                ? ":" + located.HeadingDeg.Value.ToString("F0", inv)
                                : "";
                            posMsg = floorId != null
                                ? $"position:floor:{floorId}:{xs}:{ys}{degPart}"
                                : $"position:map:{xs}:{ys}{degPart}";
                            nextStatus = "Позиция определена";
                        }
                    } else {
                        long lastAt;
                        lock(trackStateLock) lastAt = lastLocatedAt;
                        if(lastAt == 0 || clock.ElapsedMilliseconds - lastAt > 1800)
                            nextStatus = "Не видно мини-карту";
                    }
                    if((posMsg != null || nextStatus != null) && !IsDisposed && IsHandleCreated) {
                        try {
                            BeginInvoke(new Action(() => {
                                if(IsDisposed || generation != version) return;
                                if(nextStatus != null && inGame && !Status.EndsWith("рядом")) Status = nextStatus;
                                if(posMsg != null && ready) web.CoreWebView2.PostWebMessageAsString(posMsg);
                            }));
                        } catch { }
                    }
                } catch {
                    System.Threading.Thread.Sleep(80);
                }
                int elapsed = (int)(clock.ElapsedMilliseconds - tickStart);
                int wait = 25 - elapsed;
                if(wait > 0) System.Threading.Thread.Sleep(wait);
            }
        } finally {
            reusedBmp?.Dispose();
        }
    }

    async void Locate(string key,byte[] bytes,byte[] after = null,byte[] fallback = null) {
        long started = clock.ElapsedMilliseconds;
        // Fast path: live reward notification while we already have a fresh (<320ms) tracked pose.
        // Dispatches in <1ms without blocking on a redundant SIFT/NCC pass.
        OpenCvSharp.Point? snapPos;
        string snapFloor;
        long snapAt;
        lock(trackStateLock) {
            snapPos = lastPosition;
            snapFloor = lastFloorId;
            snapAt = lastLocatedAt;
        }
        if(key != null && after == null && ReferenceEquals(bytes, lastMini) &&
           snapPos.HasValue && snapAt > 0 && started - snapAt <= 320 &&
           !(key == "lost-package" && missedParcel.version == generation && started < missedParcel.until)) {
            if(key == "lost-package") missedParcel = default;
            SendPickup(key, snapPos.Value, snapFloor, started);
            return;
        }
        if(pending >= 6) { Report("Очередь распознавания заполнена"); return; }
        pending++;
        int version = generation;
        var original = key == "lost-package" && missedParcel.version == version && started < missedParcel.until
            ? missedParcel.frame : null;
        try {
            await locator.WaitAsync();
            OpenCvSharp.Point? position, end = null;
            string floorId = null;
            try {
                if(IsDisposed || generation != version) return;
                var located = await Task.Run(() => Locator.LocateFloor(bytes, key == null));
                position = located.position;
                floorId = located.floorId;
                if(!position.HasValue && fallback != null && fallback != bytes) {
                    var fb = await Task.Run(() => Locator.LocateFloor(fallback,true));
                    position = fb.position;
                    floorId = fb.floorId;
                }
                // Once we have the district, try the first notification again
                // locally. A running player can have left the parcel by now.
                if(position.HasValue && original != null) {
                    var initial = await Task.Run(() => Locator.LocateFloor(original,true));
                    if(initial.position.HasValue && Distance(initial.position.Value,position.Value) <= 65) {
                        position = initial.position;
                        floorId = initial.floorId;
                    }
                }
                if(after != null) end = await Task.Run(() => Locator.Locate(after));
            } finally { locator.Release(); }
            if(IsDisposed || generation != version) return;
            if(key == null) {
                // Одиночный скачок считаем ошибкой, пока следующий кадр его не подтвердит.
                if(position.HasValue) {
                    var p = position.Value;
                    bool jump = floorId == null && lastPosition.HasValue && Distance(p,lastPosition.Value) > 150;
                    if(jump && !(candidate.HasValue && Distance(p,candidate.Value) < 40)) { candidate = p; return; }
                    lastPosition = p;
                    lastFloorId = floorId;
                    candidate = null;
                    lastLocatedAt = clock.ElapsedMilliseconds;
                    trail.Add((lastLocatedAt, p, floorId));
                    while(trail.Count > 0 && lastLocatedAt - trail[0].time > 25000) trail.RemoveAt(0);
                }
                if(inGame && !Status.EndsWith("рядом")) {
                    if(position.HasValue) Status = "Позиция определена";
                    else if(lastLocatedAt == 0 || clock.ElapsedMilliseconds - lastLocatedAt > 1800) Status = "Не видно мини-карту";
                }
                if(position.HasValue) {
                    var msg = floorId != null
                        ? $"position:floor:{floorId}:{position.Value.X}:{position.Value.Y}"
                        : $"position:map:{position.Value.X}:{position.Value.Y}";
                    web.CoreWebView2.PostWebMessageAsString(msg);
                }
                return;
            }
            // If the minimap was briefly obscured (under a bridge / cutscene / lag) when the pickup
            // arrived, fall back to the freshest recent tracked position or F-press spot instead of dropping it.
            if(!position.HasValue && after == null) {
                var recent = TrailNear(started, 8000) ?? RecentActionSpot(started, 22000);
                if(recent.HasValue) {
                    position = recent.Value.pos;
                    floorId = recent.Value.floorId;
                }
            }
            if(!position.HasValue) {
                // A parcel stays in the feed for about two seconds. Allow the
                // next visible frame to retry if the first radar was obscured.
                if(key == "lost-package") {
                    if(original == null) missedParcel = (version,started+2500,bytes);
                    notices.Remove(key);
                }
                Report("Сбор пропущен · не распознана мини-карта");
                return;
            }
            var pt = position.Value;
            if(key == "lost-package") {
                missedParcel = default;
                if(original != null) key = "parcel-retry";
            }
            if(after != null && (!end.HasValue || Math.Pow(pt.X-end.Value.X,2)+Math.Pow(pt.Y-end.Value.Y,2)>100)) {
                Report("Нет подтверждения · изменилось положение");
                return;
            }
            SendPickup(key, pt, floorId, started);
        } catch(Exception ex) {
            if(!IsDisposed) Report("Ошибка мини-карты · "+ex.GetBaseException().Message);
        } finally { pending--; }
    }
}
