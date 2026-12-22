using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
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
    static readonly string Home = Path.Combine(Environment.GetFolderPath(
        Environment.SpecialFolder.LocalApplicationData),"SilverniaAtlas","Updates");

    sealed class Release {
        public readonly Version Number;
        public readonly string Hash;
        public Release(string text) {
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

    static string Install(string home, string manifest, Stream data) {
        var release = new Release(manifest);
        using var sha = SHA256.Create();
        if(BitConverter.ToString(sha.ComputeHash(data)).Replace("-","") != release.Hash)
            throw new InvalidDataException("checksum");
        data.Position = 0;
        var destination = Path.Combine(home,release.Number.ToString());
        var stage = Path.Combine(home,"stage-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(stage);
        try {
            using var zip = new ZipArchive(data,ZipArchiveMode.Read,true);
            if(zip.Entries.Count > 2500 || zip.Entries.Sum(x=>x.Length)>300L*1024*1024)
                throw new InvalidDataException("size");
            // Framework extraction rejects paths outside the destination.
            zip.ExtractToDirectory(stage);
            foreach(var file in new[]{Program,"atlas/index.html","silvernia.webp","WebView2Loader.dll","OpenCvSharpExtern.dll"})
                if(!File.Exists(Path.Combine(stage,file))) throw new InvalidDataException(file);
            if(AssemblyName.GetAssemblyName(Path.Combine(stage,Program)).Version != release.Number)
                throw new InvalidDataException("version");
            File.WriteAllText(Path.Combine(stage,Manifest),manifest);
            // A scanner can briefly hold files after extraction on Windows.
            for(int attempt=0;;attempt++) {
                try { Directory.Move(stage,destination); break; }
                catch(Exception e) when((e is IOException || e is UnauthorizedAccessException)
                    && attempt < 5 && !Directory.Exists(destination)) {
                    System.Threading.Thread.Sleep(200 << attempt);
                }
            }
            return destination;
        } finally {
            if(Directory.Exists(stage)) Directory.Delete(stage,true);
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
                    var release = new Release(File.ReadAllText(Path.Combine(dir,Manifest)));
                    if(release.Number.ToString()!=Path.GetFileName(dir)) continue;
                    string path = Path.Combine(dir,Program);
                    if(AssemblyName.GetAssemblyName(path).Version != release.Number) continue;
                    var check = Path.Combine(dir,"starting");
                    if(File.Exists(check)) continue;
                    File.WriteAllText(check,"");
                    using var child = Process.Start(new ProcessStartInfo(path,"--installed") {
                        WorkingDirectory = dir, UseShellExecute = false
                    });
                    if(child != null) return true;
                } catch(Exception e) { Debug.WriteLine(e.Message); }
            }
        } catch(Exception e) { Debug.WriteLine(e.Message); }
        return false;
    }

    public static void Ready() {
        var directory = Path.Combine(Home,Current.ToString());
        if(!string.Equals(Path.GetDirectoryName(typeof(Updater).Assembly.Location),directory,StringComparison.OrdinalIgnoreCase)) return;
        try { File.Delete(Path.Combine(directory,"starting")); } catch(IOException) {}
    }

    public static async Task Check(Action<string> notify) {
        ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
        bool failed = true, invalid = false;
        foreach(var source in new[]{GitHub,Root}) {
            try {
                var result = await FromSource(source,Home,Current);
                failed = false;
                if(result == null) continue;
                notify(result);
                return;
            } catch(Exception e) {
                Debug.WriteLine(e.Message);
                invalid |= e is InvalidDataException || e is CryptographicException;
            }
        }
        if(invalid) notify("Обновление не прошло проверку. Сохранена текущая версия");
        else if(failed) notify("Не удалось проверить обновления. Повтор при следующем запуске");
        else notify("Установлена актуальная версия "+Current.ToString(3));
    }

    static async Task<string> FromSource(string source,string home,Version current) {
        using var client = new HttpClient(new HttpClientHandler {
            AllowAutoRedirect=source == GitHub, MaxAutomaticRedirections=5, UseCookies=false
        }) {
            MaxResponseContentBufferSize=4096, Timeout=TimeSpan.FromSeconds(20)
        };
        client.DefaultRequestHeaders.UserAgent.ParseAdd("Silvernia/"+Current.ToString(3));
        var text = await client.GetStringAsync(source+Manifest);
        var release = new Release(text);
        if(release.Number<=current) return null;
        string destination = Path.Combine(home,release.Number.ToString());
        string ready = "Версия "+release.Number.ToString(3)+" готова к следующему запуску";
        if(Directory.Exists(destination))
            return File.Exists(Path.Combine(destination,"starting")) || !File.Exists(Path.Combine(destination,Program))
                ? "Новая версия не запустилась. Скачайте архив со страницы релизов" : ready;
        Directory.CreateDirectory(home);
        var temp = Path.Combine(home,Guid.NewGuid().ToString("N")+".download");
        using var file = new FileStream(temp,FileMode.CreateNew,FileAccess.ReadWrite,FileShare.None,
            81920, FileOptions.Asynchronous | FileOptions.DeleteOnClose);
        using var response = await client.GetAsync(source+Archive,HttpCompletionOption.ResponseHeadersRead);
        response.EnsureSuccessStatusCode();
        const long limit = 100L*1024*1024;
        if(response.Content.Headers.ContentLength>limit) throw new InvalidDataException("size");
        using var stream = await response.Content.ReadAsStreamAsync();
        var buffer = new byte[81920];
        using var timeout = new System.Threading.CancellationTokenSource(TimeSpan.FromMinutes(8));
        using var abort = timeout.Token.Register(stream.Dispose);
        int read;
        while((read=await stream.ReadAsync(buffer,0,buffer.Length,timeout.Token))>0) {
            if(file.Position+read>limit) throw new InvalidDataException("size");
            await file.WriteAsync(buffer,0,read);
        }
        file.Position=0;
        await Task.Run(()=>Install(home,text,file));
        return ready;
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
            var path = Install(home,text,data);
            if(!File.Exists(Path.Combine(path,Manifest))) throw new Exception("install");
        } finally { if(Directory.Exists(home)) Directory.Delete(home,true); }
    }
}
