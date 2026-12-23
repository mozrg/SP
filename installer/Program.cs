using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

static class SetupEngine {
    public static readonly string VersionText = typeof(SetupEngine).Assembly.GetName().Version.ToString(3);

    public static string DefaultInstallDir => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Programs", "Atlas");

    public static string DataDir => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SilverniaAtlas");

    public static void RunInstall(
        string targetDir,
        string langCode,
        bool desktopShortcut,
        bool startMenuShortcut,
        SetupStrings strings,
        Action<int, string> onProgress,
        bool testOnly = false) {

        using var payload = typeof(SetupEngine).Assembly.GetManifestResourceStream("payload.zip");
        if(payload == null) throw new InvalidDataException(strings.MissingPayload);

        if(!testOnly) {
            onProgress(5, strings.StageClose);
            StopRunningApp();
        }

        onProgress(10, strings.StageExtract);
        Directory.CreateDirectory(targetDir);
        string root = Path.GetFullPath(targetDir);
        if(!root.EndsWith(Path.DirectorySeparatorChar.ToString())) root += Path.DirectorySeparatorChar;

        using(var zip = new ZipArchive(payload, ZipArchiveMode.Read, true)) {
            long totalBytes = Math.Max(1L, zip.Entries.Sum(e => e.Length));
            long doneBytes = 0;
            int lastPct = 10;
            foreach(var entry in zip.Entries) {
                var dest = Path.GetFullPath(Path.Combine(root, entry.FullName));
                if(!dest.StartsWith(root, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException("Invalid path in archive");
                if(entry.FullName.EndsWith("/") || entry.FullName.EndsWith("\\")) {
                    Directory.CreateDirectory(dest);
                    continue;
                }
                var parent = Path.GetDirectoryName(dest);
                if(!string.IsNullOrEmpty(parent)) Directory.CreateDirectory(parent);
                ExtractWithRetry(entry, dest);
                doneBytes += entry.Length;
                int pct = 10 + (int)Math.Min(75, doneBytes * 75L / totalBytes);
                if(pct != lastPct) { lastPct = pct; onProgress(pct, strings.StageExtract); }
            }
        }

        string exePath = Path.Combine(targetDir, "Silvernia.exe");
        if(!File.Exists(exePath)) throw new InvalidDataException("Silvernia.exe missing after extract");

        onProgress(88, strings.StageConfig);
        if(!testOnly) {
            Directory.CreateDirectory(DataDir);
            File.WriteAllText(Path.Combine(DataDir, "lang.txt"), langCode);
            // Clear legacy pre-release beta Updates/ folder so old 1.5.x betas never shadow v1.0.0.
            // Keeps Profile/ (user progress, favorites, hotkeys) and map-sift-v2.bin intact!
            string legacyUpdates = Path.Combine(DataDir, "Updates");
            if(Directory.Exists(legacyUpdates)) {
                try { Directory.Delete(legacyUpdates, true); } catch { }
            }
        } else {
            File.WriteAllText(Path.Combine(targetDir, "lang-test.txt"), langCode);
            onProgress(100, strings.StageDone);
            return;
        }

        onProgress(93, strings.StageShortcuts);
        string shortcutName = strings.AppName + ".lnk";
        string startDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Atlas");
        string desktopLnk = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), shortcutName);
        string startLnk = Path.Combine(startDir, shortcutName);

        if(desktopShortcut) CreateShortcut(desktopLnk, exePath, targetDir, strings.ShortcutDesc);
        if(startMenuShortcut) {
            Directory.CreateDirectory(startDir);
            CreateShortcut(startLnk, exePath, targetDir, strings.ShortcutDesc);
        }

        WriteUninstallerAndRegistry(targetDir, exePath, desktopLnk, startDir, strings);
        onProgress(100, strings.StageDone);
    }

    static void ExtractWithRetry(ZipArchiveEntry entry, string dest) {
        for(int attempt = 0;; attempt++) {
            try { entry.ExtractToFile(dest, true); return; }
            catch(IOException) when(attempt < 5) { Thread.Sleep(150 << attempt); }
            catch(UnauthorizedAccessException) when(attempt < 5) { Thread.Sleep(150 << attempt); }
        }
    }

    static void StopRunningApp() {
        try {
            var procs = Process.GetProcessesByName("Silvernia");
            foreach(var p in procs) {
                try {
                    if(!p.HasExited) {
                        p.CloseMainWindow();
                        if(!p.WaitForExit(2000)) p.Kill();
                    }
                } catch { }
                finally { p.Dispose(); }
            }
            if(procs.Length > 0) Thread.Sleep(350);
        } catch { }
    }

    static void CreateShortcut(string lnkPath, string targetPath, string workDir, string description) {
        try {
            var shellType = Type.GetTypeFromProgID("WScript.Shell");
            if(shellType == null) return;
            dynamic shell = Activator.CreateInstance(shellType);
            try {
                dynamic sc = shell.CreateShortcut(lnkPath);
                sc.TargetPath = targetPath;
                sc.WorkingDirectory = workDir;
                sc.IconLocation = targetPath + ",0";
                sc.Description = description;
                sc.Save();
                Marshal.FinalReleaseComObject(sc);
            } finally {
                Marshal.FinalReleaseComObject(shell);
            }
        } catch { }
    }

    static void WriteUninstallerAndRegistry(
        string targetDir, string exePath, string desktopLnk, string startDir, SetupStrings strings) {
        try {
            string scriptPath = Path.Combine(targetDir, "uninstall.ps1");
            string escDir = targetDir.Replace("'", "''");
            string escDesk = desktopLnk.Replace("'", "''");
            string escStart = startDir.Replace("'", "''");
            string ps =
                "$ErrorActionPreference = 'SilentlyContinue'\r\n" +
                "Get-Process -Name 'Silvernia' | Stop-Process -Force\r\n" +
                "Start-Sleep -Milliseconds 300\r\n" +
                $"Remove-Item -LiteralPath '{escDesk}' -Force\r\n" +
                $"Remove-Item -LiteralPath '{escStart}' -Recurse -Force\r\n" +
                "Remove-Item -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\SilverniaAtlas' -Force\r\n" +
                $"Start-Process cmd.exe -WindowStyle Hidden -ArgumentList '/c timeout /t 1 /nobreak >nul & rmdir /s /q \"{targetDir}\"'\r\n";
            File.WriteAllText(scriptPath, ps);

            long kb = 0;
            try {
                kb = Directory.EnumerateFiles(targetDir, "*", SearchOption.AllDirectories)
                    .Sum(f => new FileInfo(f).Length) / 1024;
            } catch { }

            using var key = Registry.CurrentUser.CreateSubKey(
                @"Software\Microsoft\Windows\CurrentVersion\Uninstall\SilverniaAtlas");
            if(key != null) {
                key.SetValue("DisplayName", $"{strings.AppName} (Silver Palace)");
                key.SetValue("DisplayVersion", VersionText);
                key.SetValue("Publisher", "Atlas Community");
                key.SetValue("DisplayIcon", exePath);
                key.SetValue("InstallLocation", targetDir);
                key.SetValue("UninstallString", $"powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File \"{scriptPath}\"");
                key.SetValue("EstimatedSize", (int)Math.Max(1, kb), RegistryValueKind.DWord);
                key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
            }
        } catch { }
    }
}

static class Program {
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

    [STAThread]
    static int Main(string[] args) {
        SetProcessDPIAware();
        if(args.Length >= 2 && args[0] == "--test-install") {
            try {
                string dir = args[1];
                string lang = args.Length >= 3 ? args[2] : "en";
                SetupEngine.RunInstall(dir, lang, false, false, SetupStrings.ByCode(lang), (_, __) => { }, testOnly: true);
                return 0;
            } catch(Exception ex) {
                Console.Error.WriteLine(ex);
                return 2;
            }
        }
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new SetupForm());
        return 0;
    }
}
