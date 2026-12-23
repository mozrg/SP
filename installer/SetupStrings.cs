using System;
using System.Collections.Generic;
using System.Globalization;

sealed class SetupStrings {
    public string Code, NativeName, ShortCode;
    public string WindowTitle, AppName, Tagline, ChooseLang, Next, Back, Install, Finish, Close;
    public string FolderLabel, Browse, OptDesktop, OptStartMenu, OptLaunch, PreserveHint;
    public string StageClose, StageExtract, StageConfig, StageShortcuts, StageDone;
    public string DoneTitle, DoneBody, ErrorTitle, MissingPayload, ShortcutDesc;

    public static readonly SetupStrings[] All = {
        new SetupStrings {
            Code = "ru", NativeName = "Русский", ShortCode = "RU",
            WindowTitle = "Установка Атласа",
            AppName = "Атлас",
            Tagline = "Интерактивная карта и оверлей для Silver Palace · 1 492 метки · 12 районов",
            ChooseLang = "Выберите язык установки и интерфейса приложения:",
            Next = "Далее  →",
            Back = "←  Назад",
            Install = "Установить",
            Finish = "Готово",
            Close = "Закрыть",
            FolderLabel = "Папка установки:",
            Browse = "Обзор…",
            OptDesktop = "Создать ярлык на Рабочем столе",
            OptStartMenu = "Добавить ярлык в меню «Пуск»",
            OptLaunch = "Запустить Атлас после установки",
            PreserveHint = "Ваш текущий прогресс находок, избранное и горячие клавиши сохранятся автоматически.",
            StageClose = "Закрытие запущенной копии Атласа…",
            StageExtract = "Распаковка файлов приложения…",
            StageConfig = "Сохранение настроек языка и очистка старого кэша…",
            StageShortcuts = "Создание ярлыков и регистрация в Windows…",
            StageDone = "Установка завершена!",
            DoneTitle = "Атлас успешно установлен",
            DoneBody = "Язык интерфейса сохранён — его всегда можно сменить в окне «Настройки». Дальнейшие обновления приходят автоматически.",
            ErrorTitle = "Ошибка установки",
            MissingPayload = "В установщике отсутствует архив приложения.",
            ShortcutDesc = "Атлас — карта и оверлей для Silver Palace",
        },
        new SetupStrings {
            Code = "en", NativeName = "English", ShortCode = "EN",
            WindowTitle = "Atlas Setup",
            AppName = "Atlas",
            Tagline = "Interactive map & live game overlay for Silver Palace · 1,492 markers · 12 districts",
            ChooseLang = "Choose installer and app interface language:",
            Next = "Next  →",
            Back = "←  Back",
            Install = "Install",
            Finish = "Finish",
            Close = "Close",
            FolderLabel = "Installation folder:",
            Browse = "Browse…",
            OptDesktop = "Create a Desktop shortcut",
            OptStartMenu = "Add a Start Menu shortcut",
            OptLaunch = "Launch Atlas after installation",
            PreserveHint = "Your existing found markers, favorites, and custom hotkeys are preserved automatically.",
            StageClose = "Closing running Atlas instance…",
            StageExtract = "Extracting application files…",
            StageConfig = "Saving language preferences…",
            StageShortcuts = "Creating shortcuts and registering uninstaller…",
            StageDone = "Installation complete!",
            DoneTitle = "Atlas has been installed",
            DoneBody = "Your language choice has been applied — you can switch languages anytime in Settings. Future updates arrive automatically.",
            ErrorTitle = "Installation Error",
            MissingPayload = "Embedded application payload is missing.",
            ShortcutDesc = "Atlas — Interactive Map & Overlay for Silver Palace",
        },
        new SetupStrings {
            Code = "zh", NativeName = "简体中文", ShortCode = "中文",
            WindowTitle = "阿特拉斯安装程序",
            AppName = "阿特拉斯",
            Tagline = "Silver Palace 银城交互地图与游戏覆盖层 · 1,492 个标点 · 12 个街区",
            ChooseLang = "选择安装程序与应用界面语言：",
            Next = "下一步  →",
            Back = "←  上一步",
            Install = "立即安装",
            Finish = "完成",
            Close = "关闭",
            FolderLabel = "安装目录：",
            Browse = "浏览…",
            OptDesktop = "创建桌面快捷方式",
            OptStartMenu = "添加到「开始」菜单",
            OptLaunch = "安装完成后启动阿特拉斯",
            PreserveHint = "您原有的探索进度、收藏夹和自定义快捷键将自动保留。",
            StageClose = "正在关闭运行中的实例…",
            StageExtract = "正在解压应用文件…",
            StageConfig = "正在保存语言配置…",
            StageShortcuts = "正在创建快捷方式与卸载项…",
            StageDone = "安装完成！",
            DoneTitle = "阿特拉斯安装成功",
            DoneBody = "语言设置已生效，您随时可在应用「设置」中切换语言。后续版本将自动推送更新。",
            ErrorTitle = "安装出错",
            MissingPayload = "安装程序缺少内置应用压缩包。",
            ShortcutDesc = "阿特拉斯 — Silver Palace 交互地图与游戏覆盖层",
        },
        new SetupStrings {
            Code = "ja", NativeName = "日本語", ShortCode = "日本語",
            WindowTitle = "アトラス セットアップ",
            AppName = "アトラス",
            Tagline = "Silver Palace 対話型マップ＆ゲームオーバーレイ · 1,492件 · 12地区",
            ChooseLang = "インストーラーとアプリの表示言語を選択してください：",
            Next = "次へ  →",
            Back = "←  戻る",
            Install = "インストール",
            Finish = "完了",
            Close = "閉じる",
            FolderLabel = "インストール先フォルダ：",
            Browse = "参照…",
            OptDesktop = "デスクトップにショートカットを作成",
            OptStartMenu = "スタートメニューに追加",
            OptLaunch = "インストール完了後にアトラスを起動",
            PreserveHint = "既存の発見記録・お気に入り・ホットキー設定は自動的に保持されます。",
            StageClose = "起動中のアトラスを終了しています…",
            StageExtract = "アプリケーションを展開しています…",
            StageConfig = "言語設定を保存しています…",
            StageShortcuts = "ショートカットとアンインストーラーを登録中…",
            StageDone = "インストールが完了しました！",
            DoneTitle = "アトラスのインストールが完了しました",
            DoneBody = "選択した言語が設定されました。設定画面からいつでも変更できます。今後の更新は自動で届きます。",
            ErrorTitle = "インストールエラー",
            MissingPayload = "内蔵アプリケーションデータが見つかりません。",
            ShortcutDesc = "アトラス — Silver Palace 対話型マップ＆オーバーレイ",
        },
        new SetupStrings {
            Code = "ko", NativeName = "한국어", ShortCode = "한국어",
            WindowTitle = "아틀라스 설치",
            AppName = "아틀라스",
            Tagline = "Silver Palace 인터랙티브 지도 & 오버레이 · 1,492개 마커 · 12개 구역",
            ChooseLang = "설치 프로그램 및 앱 표시 언어를 선택하세요:",
            Next = "다음  →",
            Back = "←  이전",
            Install = "설치",
            Finish = "완료",
            Close = "닫기",
            FolderLabel = "설치 폴더:",
            Browse = "찾아보기…",
            OptDesktop = "바탕 화면에 바로가기 만들기",
            OptStartMenu = "시작 메뉴에 추가",
            OptLaunch = "설치 후 아틀라스 실행",
            PreserveHint = "기존 발견 기록, 즐겨찾기, 단축키 설정은 자동으로 유지됩니다.",
            StageClose = "실행 중인 아틀라스를 종료하는 중…",
            StageExtract = "애플리케이션 파일 압축 해제 중…",
            StageConfig = "언어 설정을 저장하는 중…",
            StageShortcuts = "바로가기 및 제거 항목 등록 중…",
            StageDone = "설치가 완료되었습니다!",
            DoneTitle = "아틀라스 설치가 완료되었습니다",
            DoneBody = "선택한 언어가 적용되었습니다. 앱 설정에서 언제든 변경할 수 있으며, 이후 업데이트는 자동으로 제공됩니다.",
            ErrorTitle = "설치 오류",
            MissingPayload = "내장된 앱 패키지가 없습니다.",
            ShortcutDesc = "아틀라스 — Silver Palace 지도 및 오버레이",
        },
    };

    public static SetupStrings DetectDefault() {
        var iso = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName.ToLowerInvariant();
        if(iso == "ru" || iso == "be" || iso == "kk") return ByCode("ru");
        if(iso == "zh") return ByCode("zh");
        if(iso == "ja") return ByCode("ja");
        if(iso == "ko") return ByCode("ko");
        return ByCode("en");
    }

    public static SetupStrings ByCode(string code) {
        foreach(var s in All) if(s.Code == code) return s;
        return All[0];
    }
}
