using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

// Keep the starting installation intact. Only a fully verified, staged
// directory may become visible to the launcher, never a partial download.
static class Updater {
    const string Root = "https://sp-eight-alpha.vercel.app/downloads/";
    const string GitHub = "https://github.com/mozrg/SP/releases/latest/download/";
    const string Archive = "Silvernia-Windows-x64.zip";
    const string Manifest = "version.txt";
    const string Program = "Silvernia.exe";
    static readonly Version Current = typeof(Updater).Assembly.GetName().Version;
    // Dedicated v1.0.0+ release channel folder (isolated from pre-release beta Updates/).
    static readonly string Home = Path.Combine(Environment.GetFolderPath(
        Environment.SpecialFolder.LocalApplicationData),"SilverniaAtlas","Releases");

    static readonly object Sync = new object();
    static PendingRelease pending;
    static string readyDirectory;
    static bool installing;

    sealed class Release {
        public readonly Version Number;
        public readonly string Hash;
        public readonly string Text;
        public Release(string text) {
            Text = text;
            var lines = text.Trim().Replace("\r","").Split('\n');
            if(lines.Length!=3 || lines[1].Length!=64) throw new InvalidDataException("manifest");
            using var key = new RSACryptoServiceProvider();
            using var resource = typeof(Updater).Assembly.GetManifestResourceStream("release-public.xml");
            using var reader = new StreamReader(resource);
            key.FromXmlString(reader.ReadToEnd());
            var payload = Encoding.ASCII.GetBytes("Silvernia-Windows-x64\n"+lines[0]+"\n"+lines[1]+"\n");
            if(!key.VerifyData(payload,"SHA256",Convert.FromBase64String(lines[2])))
                throw new InvalidDataException("signature");
            Number = Version.Parse(lines[0]);
            Hash = lines[1];
        }
    }

    sealed class PendingRelease {
        public readonly Release Release;
        public readonly string[] Sources;
        public PendingRelease(Release release, string[] sources) {
            Release = release;
            Sources = sources;
        }
    }

    public static string ReadyDirectory {
        get { lock(Sync) return readyDirectory; }
    }

    static string FormatState(string state, string version, int percent = 0, long received = 0, long total = 0, string message = "") =>
        string.Join("|", state, version ?? "", percent.ToString(), received.ToString(), total.ToString(),
            (message ?? "").Replace("|", "/").Replace("\r", "").Replace("\n", " "));

    static HttpClient CreateClient(string source) {
        var client = new HttpClient(new HttpClientHandler {
            AllowAutoRedirect = source == GitHub, MaxAutomaticRedirections = 5, UseCookies = false
        }) {
            MaxResponseContentBufferSize = 4096, Timeout = TimeSpan.FromSeconds(20)
        };
        client.DefaultRequestHeaders.UserAgent.ParseAdd("Silvernia/"+Current.ToString(3));
        return client;
    }

    static string Install(string home, string manifest, Stream data, Action<int> onExtract = null) {
        var release = new Release(manifest);
        using var sha = SHA256.Create();
        if(BitConverter.ToString(sha.ComputeHash(data)).Replace("-","") != release.Hash)
            throw new InvalidDataException("checksum");
        data.Position = 0;
        var destination = Path.Combine(home,release.Number.ToString());
        var stage = Path.Combine(home,"stage-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(stage);
        try {
            string stageRoot = Path.GetFullPath(stage);
            if(!stageRoot.EndsWith(Path.DirectorySeparatorChar.ToString()))
                stageRoot += Path.DirectorySeparatorChar;
            using var zip = new ZipArchive(data,ZipArchiveMode.Read,true);
            long totalBytes = zip.Entries.Sum(x=>x.Length);
            if(zip.Entries.Count > 2500 || totalBytes > 300L*1024*1024)
                throw new InvalidDataException("size");
            long doneBytes = 0;
            int lastPercent = -1;
            foreach(var entry in zip.Entries) {
                var target = Path.GetFullPath(Path.Combine(stageRoot, entry.FullName));
                if(!target.StartsWith(stageRoot, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException("path");
                if(entry.FullName.EndsWith("/") || entry.FullName.EndsWith("\\")) {
                    Directory.CreateDirectory(target);
                    continue;
                }
                var parent = Path.GetDirectoryName(target);
                if(!string.IsNullOrEmpty(parent)) Directory.CreateDirectory(parent);
                entry.ExtractToFile(target, true);
                doneBytes += entry.Length;
                if(onExtract != null && totalBytes > 0) {
                    int pct = (int)Math.Min(100, doneBytes * 100L / totalBytes);
                    if(pct != lastPercent) { lastPercent = pct; onExtract(pct); }
                }
            }
            foreach(var file in new[]{Program,"atlas/index.html","silvernia.webp","WebView2Loader.dll","OpenCvSharpExtern.dll"})
                if(!File.Exists(Path.Combine(stage,file))) throw new InvalidDataException(file);
            if(AssemblyName.GetAssemblyName(Path.Combine(stage,Program)).Version != release.Number)
                throw new InvalidDataException("version");
            File.WriteAllText(Path.Combine(stage,Manifest),manifest);
            // If a previous launch failed and left a broken directory, replace it cleanly.
            if(Directory.Exists(destination) && (File.Exists(Path.Combine(destination,"starting")) || !File.Exists(Path.Combine(destination,Program)))) {
                try { Directory.Delete(destination,true); } catch(Exception e) { Debug.WriteLine(e.Message); }
            }
            // A scanner can briefly hold files after extraction on Windows.
            for(int attempt=0;;attempt++) {
                try { Directory.Move(stage,destination); break; }
                catch(Exception e) when((e is IOException || e is UnauthorizedAccessException)
                    && attempt < 5 && !Directory.Exists(destination)) {
                    Thread.Sleep(200 << attempt);
                }
            }
            return destination;
        } finally {
            if(Directory.Exists(stage)) {
                try { Directory.Delete(stage,true); } catch(Exception e) { Debug.WriteLine(e.Message); }
            }
        }
    }

    public static bool StartInstalled(string dir) {
        try {
            if(string.IsNullOrEmpty(dir) || !Directory.Exists(dir)) return false;
            var release = new Release(File.ReadAllText(Path.Combine(dir,Manifest)));
            if(release.Number.ToString()!=Path.GetFileName(dir)) return false;
            string path = Path.Combine(dir,Program);
            if(AssemblyName.GetAssemblyName(path).Version != release.Number) return false;
            File.WriteAllText(Path.Combine(dir,"starting"),"");
            using var child = Process.Start(new ProcessStartInfo(path,"--installed") {
                WorkingDirectory = dir, UseShellExecute = false
            });
            return child != null;
        } catch(Exception e) {
            Debug.WriteLine(e.Message);
            return false;
        }
    }

    // Only the original shortcut selects an installed version. If WebView
    // fails to initialize, the next launch skips this release.
    public static bool Launch() {
        if(!Directory.Exists(Home)) return false;
        try {
            foreach(var dir in Directory.GetDirectories(Home)
                .Where(d=>Version.TryParse(Path.GetFileName(d),out var v) && v>Current)
                .OrderByDescending(d=>Version.Parse(Path.GetFileName(d)))) {
                try {
                    if(File.Exists(Path.Combine(dir,"starting"))) continue;
                    if(StartInstalled(dir)) return true;
                } catch(Exception e) { Debug.WriteLine(e.Message); }
            }
        } catch(Exception e) { Debug.WriteLine(e.Message); }
        return false;
    }

    public static void Ready() {
        var directory = Path.Combine(Home,Current.ToString());
        if(string.Equals(Path.GetDirectoryName(typeof(Updater).Assembly.Location),directory,StringComparison.OrdinalIgnoreCase)) {
            try { File.Delete(Path.Combine(directory,"starting")); } catch(IOException) {}
        }
        // Keep only the current release and one previous release for rollback to keep disk clean.
        try {
            if(!Directory.Exists(Home)) return;
            var dirs = Directory.GetDirectories(Home)
                .Where(d => Version.TryParse(Path.GetFileName(d), out _))
                .OrderByDescending(d => Version.Parse(Path.GetFileName(d)))
                .Skip(2);
            foreach(var old in dirs) {
                if(string.Equals(old, directory, StringComparison.OrdinalIgnoreCase)) continue;
                try { Directory.Delete(old, true); } catch { }
            }
            foreach(var stage in Directory.GetDirectories(Home, "stage-*")) {
                try { Directory.Delete(stage, true); } catch { }
            }
        } catch { }
    }

    public static async Task Check(Action<string> notify, Action<string> onState = null) {
        lock(Sync) { if(installing) return; }
        ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
        onState?.Invoke(FormatState("checking", Current.ToString(3)));
        bool failed = true, invalid = false;
        Release best = null;
        var matchingSources = new List<string>();
        foreach(var source in new[]{GitHub,Root}) {
            try {
                using var client = CreateClient(source);
                var text = await client.GetStringAsync(source+Manifest);
                var release = new Release(text);
                failed = false;
                if(release.Number <= Current) continue;
                if(best == null || release.Number > best.Number) {
                    best = release;
                    matchingSources.Clear();
                    matchingSources.Add(source);
                } else if(release.Number == best.Number && release.Hash == best.Hash) {
                    matchingSources.Add(source);
                }
            } catch(Exception e) {
                Debug.WriteLine(e.Message);
                invalid |= e is InvalidDataException || e is CryptographicException;
            }
        }
        if(best != null) {
            string ver = best.Number.ToString(3);
            string destination = Path.Combine(Home, best.Number.ToString());
            if(Directory.Exists(destination)
                && !File.Exists(Path.Combine(destination,"starting"))
                && File.Exists(Path.Combine(destination,Program))) {
                lock(Sync) {
                    pending = new PendingRelease(best, matchingSources.ToArray());
                    readyDirectory = destination;
                }
                onState?.Invoke(FormatState("ready", ver, 100));
                notify("Версия "+ver+" готова к перезапуску");
                return;
            }
            lock(Sync) {
                pending = new PendingRelease(best, matchingSources.ToArray());
                readyDirectory = null;
            }
            onState?.Invoke(FormatState("available", ver));
            notify("Доступна версия "+ver);
            return;
        }
        if(invalid) {
            onState?.Invoke(FormatState("error", Current.ToString(3), 0, 0, 0, "Обновление не прошло проверку подписи"));
            notify("Обновление не прошло проверку. Сохранена текущая версия");
        } else if(failed) {
            onState?.Invoke(FormatState("error", Current.ToString(3), 0, 0, 0, "Не удалось проверить обновления"));
            notify("Не удалось проверить обновления. Повтор при следующем запуске");
        } else {
            onState?.Invoke(FormatState("uptodate", Current.ToString(3)));
            notify("Установлена актуальная версия "+Current.ToString(3));
        }
    }

    public static async Task<string> InstallPending(Action<string> notify, Action<string> onState) {
        PendingRelease target;
        lock(Sync) {
            if(installing) return null;
            if(readyDirectory != null && Directory.Exists(readyDirectory)) {
                var ver = Path.GetFileName(readyDirectory);
                if(Version.TryParse(ver, out var parsed)) {
                    onState?.Invoke(FormatState("installed", parsed.ToString(3), 100));
                    return readyDirectory;
                }
            }
            target = pending;
            if(target == null) return null;
            installing = true;
        }
        string version = target.Release.Number.ToString(3);
        try {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            Exception lastError = null;
            foreach(var source in target.Sources) {
                try {
                    var destination = await DownloadAndInstall(source, Home, target.Release, onState);
                    lock(Sync) { readyDirectory = destination; }
                    onState?.Invoke(FormatState("installed", version, 100));
                    notify("Версия "+version+" установлена · перезапуск");
                    return destination;
                } catch(Exception e) {
                    Debug.WriteLine(e.Message);
                    lastError = e;
                }
            }
            bool bad = lastError is InvalidDataException || lastError is CryptographicException;
            string reason = bad ? "Обновление не прошло проверку подписи или целостности"
                : "Не удалось загрузить обновление. Попробуйте ещё раз";
            onState?.Invoke(FormatState("error", version, 0, 0, 0, reason));
            notify(reason);
            return null;
        } finally {
            lock(Sync) { installing = false; }
        }
    }

    static async Task<string> DownloadAndInstall(string source, string home, Release release, Action<string> onState) {
        string version = release.Number.ToString(3);
        Directory.CreateDirectory(home);
        var temp = Path.Combine(home,Guid.NewGuid().ToString("N")+".download");
        using var file = new FileStream(temp,FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None,
            81920, FileOptions.Asynchronous | FileOptions.DeleteOnClose);
        using var client = CreateClient(source);
        onState?.Invoke(FormatState("downloading", version, 0, 0, 0));
        using var response = await client.GetAsync(source+Archive,HttpCompletionOption.ResponseHeadersRead);
        response.EnsureSuccessStatusCode();
        const long limit = 100L*1024*1024;
        long total = response.Content.Headers.ContentLength ?? 0;
        if(total > limit) throw new InvalidDataException("size");
        using var stream = await response.Content.ReadAsStreamAsync();
        var buffer = new byte[81920];
        using var timeout = new CancellationTokenSource(TimeSpan.FromMinutes(8));
        using var abort = timeout.Token.Register(stream.Dispose);
        var sw = Stopwatch.StartNew();
        long lastTick = -1000;
        int lastPct = -1;
        int read;
        while((read=await stream.ReadAsync(buffer,0,buffer.Length,timeout.Token))>0) {
            if(file.Position+read>limit) throw new InvalidDataException("size");
            await file.WriteAsync(buffer,0,read);
            int pct = total > 0 ? (int)Math.Min(100, file.Position * 100L / total) : 0;
            if(pct != lastPct && sw.ElapsedMilliseconds - lastTick >= 80 || file.Position == total) {
                lastPct = pct;
                lastTick = sw.ElapsedMilliseconds;
                onState?.Invoke(FormatState("downloading", version, pct, file.Position, total));
            }
        }
        onState?.Invoke(FormatState("verifying", version, 100, file.Position, total > 0 ? total : file.Position));
        file.Position=0;
        var ctx = SynchronizationContext.Current;
        void EmitExtract(int pct) {
            var payload = FormatState("extracting", version, pct);
            if(ctx != null) ctx.Post(_ => onState?.Invoke(payload), null);
            else onState?.Invoke(payload);
        }
        EmitExtract(0);
        return await Task.Run(()=>Install(home,release.Text,file,EmitExtract));
    }

    public static void Test(string folder) {
        string home = Path.Combine(Path.GetTempPath(),"Silvernia-test-"+Guid.NewGuid().ToString("N"));
        var text = File.ReadAllText(Path.Combine(folder,Manifest));
        using var data = File.OpenRead(Path.Combine(folder,Archive));
        try {
            try { new Release("9"+text); throw new Exception("unsigned"); }
            catch(InvalidDataException e) when(e.Message=="signature") {}
            using var bad = new MemoryStream(new byte[]{1,2,3});
            try { Install(home,text,bad); throw new Exception("checksum skipped"); }
            catch(InvalidDataException e) when(e.Message=="checksum") {}
            int maxPct = 0;
            var path = Install(home,text,data, p => { if(p > maxPct) maxPct = p; });
            if(!File.Exists(Path.Combine(path,Manifest)) || maxPct != 100) throw new Exception("install");
        } finally { if(Directory.Exists(home)) Directory.Delete(home,true); }
    }
}
