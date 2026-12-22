using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Linq;
using System.Runtime.InteropServices.WindowsRuntime;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Windows.Globalization;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;

sealed class LootReader {
    readonly OcrEngine engine = OcrEngine.TryCreateFromLanguage(new Language("ru-RU"))
        ?? OcrEngine.TryCreateFromUserProfileLanguages();
    public bool Available => engine != null;
    // Движок OCR не должен получать два запроса одновременно.
    readonly System.Threading.SemaphoreSlim gate = new System.Threading.SemaphoreSlim(1);

    // Match the item name only in a reward line, never a quest instruction.
    static readonly (string pattern,string key)[] names = {
        ("золот[а-я]* омел|gold mistletoe", "gold-mistletoe"),
        ("улитк[а-я]* в банк|can conch", "can-conch"),
        ("электро[ -]?ядр|electrified core", "electrified-core"),
        ("бел[а-я]* пес[оак]|whitesand", "whitesand"),
        ("пес[оак][а-я]* когнито|когнито[ -]?пес|cognito sand", "cognito-sand"),
        ("потерянн[а-я]* посылк|ерянн[а-я]* пос[ыь]|lost package", "lost-package"),
        ("аудиозапис|магнитн[а-я]* киматик|magnetic cymatics", "record"),
        ("документ|записка|document", "document"),
        ("унци|оунс|ounce", "ounce"),
        ("воздушн[а-я]* шар|air balloon", "balloon"),
        ("почтов[а-я]* ящик|mailbox", "mailbox"),
        ("точк[а-я]* обзор|observation point", "observation"),
        ("когнито[ -]?пин|cognito pin|здоровь[а-я]* всех персонаж[а-я]* на максимум|all characters.*hp.*max", "teleporter"),
        ("головоломк|puzzle", "puzzle"),
        ("сундук|chest", "chest")
    };
    public static string Category(string line) {
        string normal = line.ToLowerInvariant().Replace('ё','е');
        foreach(var pair in names)
            if(Regex.IsMatch(normal,pair.pattern)) return pair.key;
        return null;
    }

    public static IEnumerable<string> Rewards(IEnumerable<string> lines) {
        var list = lines.ToArray();
        // Normal chests, safes, and combat rewards also list Ounces alongside Reputation/Reactor Crystals.
        // Only treat standalone Ounces pickups as an "ounce" collectible.
        bool hasMajorLoot = list.Any(raw => Regex.IsMatch(raw.ToLowerInvariant().Replace('ё','е'),
            @"репутац|кристалл|reputation|crystal"));
        int header = 0;
        foreach(var raw in list) {
            var line = raw.ToLowerInvariant().Replace('ё','е').Trim();
            if(Regex.IsMatch(line,@"^(получено|получен[аы]?|вы получили|награды|полученные предметы|obtained|received)\b"))
                header = 4;
            bool isHealBanner = Regex.IsMatch(line,@"здоровь[а-я]* всех персонаж[а-я]* на максимум|all characters.*hp.*max");
            if(header > 0 || isHealBanner || Regex.IsMatch(line,@"([xх×+]\s*\d+|\+\s*\d+\s+|активирован[ао]?\b|разблокирован[ао]?\b|завершен[ао]?\b)")) {
                var key = Category(line);
                if(key == "ounce" && hasMajorLoot) key = null;
                if(key != null) yield return key;
            }
            if(header > 0) header--;
        }
    }

    public async Task<string[]> Read(Bitmap image) {
        if(!Available) return Array.Empty<string>();
        var area = new Rectangle(Point.Empty,image.Size);
        var data = image.LockBits(area,ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
        byte[] bytes = new byte[image.Width*image.Height*4];
        try { System.Runtime.InteropServices.Marshal.Copy(data.Scan0,bytes,0,bytes.Length); }
        finally { image.UnlockBits(data); }
        using var bitmap = SoftwareBitmap.CreateCopyFromBuffer(bytes.AsBuffer(),BitmapPixelFormat.Bgra8,
            image.Width,image.Height,BitmapAlphaMode.Ignore);
        await gate.WaitAsync();
        try {
            // Windows OCR изредка прерывает операцию: повторяем тот же кадр, чтобы не потерять награду.
            for(int attempt=1;;attempt++) {
                try {
                    var result = await engine.RecognizeAsync(bitmap);
                    return result.Lines.Select(line => line.Text).ToArray();
                } catch(Exception) when(attempt < 3) { }
                await Task.Delay(60);
            }
        } finally { gate.Release(); }
    }
}
