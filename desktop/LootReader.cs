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
    // Right-side loot rows scroll long Russian names in a ~12-char marquee box,
    // so patterns must also match mid-scroll fragments and serif OCR variants.
    static readonly (string pattern,string key)[] names = {
        ("золот[а-я]* омел|отая омел|омел[аы]?\\b|gold mistletoe", "gold-mistletoe"),
        ("улитк[а-я]* в|итк[а-я]* в бан|can conch", "can-conch"),
        ("электр[а-я]*[ -]?ядр|наэлектр|ованн[а-я]* ядр|electrified core", "electrified-core"),
        ("бел[а-я]* пес[оак]|лый пес[оак]|перерабатыв|батываем[а-я]* б|whitesand", "whitesand"),
        ("пес[оак][а-я]* когнито|ок когнито|когнито[ -]?пес|cognito sand", "cognito-sand"),
        ("потерянн[а-я]* посылк|ерянн[а-я]* пос[ыь]|нная посыл|lost package", "lost-package"),
        ("аудиозапис|магнитн|[мгк]нитн[аоял]{1,3}\\s+ки|\\bки[,.]?м[аал]|киматик|пластинк|magnetic cymatics", "record"),
        ("документ|записк|дневник|письм[оа]|объявлен|document", "document"),
        ("унци|оунс|ounce", "ounce"),
        ("воздушн[а-я]* шар|air balloon", "balloon"),
        ("почтов[а-я]* ящик|mailbox", "mailbox"),
        ("точк[а-я]* обзор|уличн[а-я]* слух|observation point|streetside gossip", "observation"),
        ("всеобщ[а-я]* кошмар|collective nightmare", "dungeon"),
        ("когнито[ -]?пин|cognito pin|здоровь[а-я]* всех персонаж[а-я]* на максимум|all characters.*hp.*max", "teleporter"),
        ("головоломк|puzzle", "puzzle"),
        ("сундук|chest", "chest")
    };

    static readonly (string pattern,string key)[] bannerEvents = {
        ("зачистк[а-я]* зараж|зачистк[а-я]* квартал|спасени[а-я]* заложник|волн[а-я]* скверн|очистк[а-я]* от скверн|contamination clearance|rescue hostages|corrupting tide|borough blitz", "boss"),
        ("сильн[а-я]* противник|опасн[а-я]* личност|powerful adversary|perilous personage", "adversary"),
        ("случайн[а-я]* поручен|обычн[а-я]* поручен|кошач[а-я]* побег|побег кошек|энергояче|энергоклетк|сдерживани[а-я]*|конн[а-я]* турнир|casual commission|feline breakout|voltacell|royal equestrian", "commission"),
        ("устранен[а-я]* угроз|кризис разрешен|совместн[а-я]* патрул|особ[а-я]* реагирован|crisis resolved|joint patrol|special response", "crisis"),
        ("всеобщ[а-я]* кошмар|collective nightmare", "dungeon"),
        ("мини-загадк|настенн[а-я]* лабиринт|отключени[а-я]* сети|спинотрод|калибровк[а-я]* свет|уличн[а-я]* сцен|реставрац[а-я]* руин|испытани[а-я]* с замк|mini enigma|wallborne|grid shutdown|spinotrode|lighting recalibration|streetscape|ruins restoration|lockbox", "puzzle"),
    };

    // Dedicated parser for the top-center completion banner (never run on left quest log).
    public static IEnumerable<string> TopBanner(IEnumerable<string> lines, bool hasRecentLoot = false) {
        var norm = lines.Select(r => r.ToLowerInvariant().Replace('ё','е').Trim()).Where(s => s.Length > 0).ToArray();
        if(norm.Length == 0) yield break;
        foreach(var line in norm) {
            if(Regex.IsMatch(line, @"здоровь[а-я]* всех персонаж[а-я]* на максимум|all characters.*hp.*max|(когнито[ -]?пин|аннотаци[а-я]*).*активирован|cognito pin.*activated")) {
                yield return "teleporter";
                yield break;
            }
        }
        bool confirmed = hasRecentLoot || norm.Any(line => Regex.IsMatch(line,
            @"зачистк[а-я]* квартал|мини-загадк|случайн[а-я]* поручен|обычн[а-я]* поручен|устранен[а-я]* угроз|кризис разрешен|опасн[а-я]* личност|всеобщ[а-я]* кошмар|повышен[а-я]* репутац|репутац[а-я]*\s*\+|завершен[ао]?\b|borough blitz|mini enigma|casual commission|crisis resolved|perilous personage|collective nightmare|reputation"));
        if(!confirmed) yield break;
        var joined = string.Join(" ", norm);
        foreach(var pair in bannerEvents) {
            if(Regex.IsMatch(joined, pair.pattern)) {
                yield return pair.key;
                yield break;
            }
        }
    }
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
            @"репутац|кристалл|реактор|актора|reputation|crystal"));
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
