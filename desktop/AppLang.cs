using System;
using System.Globalization;
using System.IO;

static class AppLang {
    static readonly string LangPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SilverniaAtlas", "lang.txt");

    public static string Current { get; private set; } = LoadInitial();

    public static string Normalize(string code) {
        if(string.IsNullOrWhiteSpace(code)) return "ru";
        var c = code.Trim().ToLowerInvariant();
        if(c.StartsWith("ru") || c.StartsWith("be") || c.StartsWith("kk")) return "ru";
        if(c.StartsWith("zh")) return "zh";
        if(c.StartsWith("ja")) return "ja";
        if(c.StartsWith("ko")) return "ko";
        if(c.StartsWith("en")) return "en";
        return "en";
    }

    static string LoadInitial() {
        try {
            if(File.Exists(LangPath)) {
                var saved = File.ReadAllText(LangPath).Trim();
                if(saved.Length >= 2) return Normalize(saved);
            }
        } catch { }
        return Normalize(CultureInfo.CurrentUICulture.TwoLetterISOLanguageName);
    }

    public static void Save(string code) {
        var norm = Normalize(code);
        Current = norm;
        try {
            var dir = Path.GetDirectoryName(LangPath);
            if(!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
            File.WriteAllText(LangPath, norm);
        } catch { }
    }

    public static string AppTitle => Current switch {
        "ru" => "Атлас",
        "zh" => "阿特拉斯",
        "ja" => "アトラス",
        "ko" => "아틀라스",
        _ => "Atlas",
    };

    public static string SplashStarting => Current switch {
        "ru" => "Запуск Атласа…",
        "zh" => "正在启动地图覆盖层…",
        "ja" => "アトラスを起動しています…",
        "ko" => "아틀라스를 시작하는 중…",
        _ => "Starting Atlas…",
    };

    public static string SplashUi => Current switch {
        "ru" => "Подготовка интерфейса…",
        "zh" => "正在初始化界面…",
        "ja" => "インターフェースを準備しています…",
        "ko" => "인터페이스를 준비하는 중…",
        _ => "Preparing interface…",
    };

    public static string SplashMap => Current switch {
        "ru" => "Загрузка карты Сильвернии…",
        "zh" => "正在加载银城地图…",
        "ja" => "シルバーニア地図を読み込んでいます…",
        "ko" => "실버니아 지도를 불러오는 중…",
        _ => "Loading Silvernia map…",
    };

    public static string WindowCaption(string toggleLabel) => Current switch {
        "ru" => $"Атлас · {toggleLabel} — скрыть или показать",
        "zh" => $"阿特拉斯 · {toggleLabel} — 显示或隐藏",
        "ja" => $"アトラス · {toggleLabel} — 表示切替",
        "ko" => $"아틀라스 · {toggleLabel} — 숨기기/표시",
        _ => $"Atlas · {toggleLabel} — toggle window",
    };
}
