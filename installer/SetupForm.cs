using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;

sealed class SetupForm : Form {
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

    static readonly Color BgDark = Color.FromArgb(14, 20, 32);
    static readonly Color BgCard = Color.FromArgb(22, 31, 48);
    static readonly Color BgCardHover = Color.FromArgb(30, 42, 64);
    static readonly Color BgCardActive = Color.FromArgb(46, 44, 34);
    static readonly Color Brass = Color.FromArgb(212, 177, 116);
    static readonly Color BrassDim = Color.FromArgb(120, 212, 177, 116);
    static readonly Color Ivory = Color.FromArgb(245, 236, 220);
    static readonly Color Muted = Color.FromArgb(152, 166, 192);
    static readonly Color Ether = Color.FromArgb(127, 220, 209);

    SetupStrings lang = SetupStrings.DetectDefault();
    readonly Image logoImage;
    int page; // 0 = language, 1 = options, 2 = progress/done
    bool installing, finished;
    int progressPct;
    string progressStage = "";
    string installedExe = "";

    readonly Panel headerPanel = new Panel();
    readonly Label titleLbl = new Label();
    readonly Button closeBtn = new Button();

    // Page 0
    readonly Panel page0 = new Panel();
    readonly Label heroTitle = new Label();
    readonly Label heroSub = new Label();
    readonly Label chooseLangLbl = new Label();
    readonly Button[] langButtons;
    readonly Button nextBtn = new Button();

    // Page 1
    readonly Panel page1 = new Panel();
    readonly Label folderLbl = new Label();
    readonly TextBox folderBox = new TextBox();
    readonly Button browseBtn = new Button();
    readonly CheckBox chkDesktop = new CheckBox();
    readonly CheckBox chkStart = new CheckBox();
    readonly CheckBox chkLaunch = new CheckBox();
    readonly Label preserveLbl = new Label();
    readonly Button backBtn = new Button();
    readonly Button installBtn = new Button();

    // Page 2
    readonly Panel page2 = new Panel();
    readonly Label stageTitle = new Label();
    readonly Label stageSub = new Label();
    readonly ProgressBarPanel barPanel = new ProgressBarPanel();
    readonly Label pctLbl = new Label();
    readonly Button finishBtn = new Button();

    public SetupForm() {
        Size = new Size(560, 444);
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.None;
        BackColor = BgDark;
        ForeColor = Ivory;
        Font = new Font("Segoe UI", 9.5f);
        try { Icon = Icon.ExtractAssociatedIcon(typeof(SetupForm).Assembly.Location); } catch { }
        try {
            using var s = typeof(SetupForm).Assembly.GetManifestResourceStream("atlas-logo.png");
            if(s != null) logoImage = Image.FromStream(s);
        } catch { }
        SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.UserPaint | ControlStyles.OptimizedDoubleBuffer, true);

        // Header bar (draggable)
        headerPanel.Bounds = new Rectangle(1, 1, ClientSize.Width - 2, 46);
        headerPanel.BackColor = Color.FromArgb(18, 26, 41);
        headerPanel.Paint += (s, e) => {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            DrawLogo(e.Graphics, 26, 23, 28);
            using var pen = new Pen(Color.FromArgb(64, 212, 177, 116));
            e.Graphics.DrawLine(pen, 0, headerPanel.Height - 1, headerPanel.Width, headerPanel.Height - 1);
        };
        headerPanel.MouseDown += DragWindow;

        titleLbl.Bounds = new Rectangle(48, 0, 380, 46);
        titleLbl.Font = new Font("Segoe UI Semibold", 10.5f);
        titleLbl.ForeColor = Ivory;
        titleLbl.TextAlign = ContentAlignment.MiddleLeft;
        titleLbl.MouseDown += DragWindow;
        headerPanel.Controls.Add(titleLbl);

        closeBtn.Bounds = new Rectangle(headerPanel.Width - 42, 7, 32, 32);
        closeBtn.Text = "✕";
        closeBtn.FlatStyle = FlatStyle.Flat;
        closeBtn.FlatAppearance.BorderSize = 0;
        closeBtn.FlatAppearance.MouseOverBackColor = Color.FromArgb(148, 56, 54);
        closeBtn.BackColor = Color.Transparent;
        closeBtn.ForeColor = Muted;
        closeBtn.Cursor = Cursors.Hand;
        closeBtn.Click += (_, __) => { if(!installing) Close(); };
        headerPanel.Controls.Add(closeBtn);
        Controls.Add(headerPanel);

        // ── Page 0: Welcome & Language ──
        page0.Bounds = new Rectangle(1, 47, ClientSize.Width - 2, ClientSize.Height - 48);
        page0.BackColor = BgDark;
        page0.Paint += (_, e) => {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            DrawLogo(e.Graphics, page0.Width / 2f, 52, 68);
        };

        heroTitle.Bounds = new Rectangle(24, 90, page0.Width - 48, 30);
        heroTitle.Font = new Font("Georgia", 17f);
        heroTitle.ForeColor = Ivory;
        heroTitle.TextAlign = ContentAlignment.MiddleCenter;
        page0.Controls.Add(heroTitle);

        heroSub.Bounds = new Rectangle(32, 122, page0.Width - 64, 34);
        heroSub.Font = new Font("Segoe UI", 9f);
        heroSub.ForeColor = Muted;
        heroSub.TextAlign = ContentAlignment.TopCenter;
        heroSub.UseMnemonic = false;
        page0.Controls.Add(heroSub);

        chooseLangLbl.Bounds = new Rectangle(36, 166, page0.Width - 72, 22);
        chooseLangLbl.Font = new Font("Segoe UI Semibold", 9.5f);
        chooseLangLbl.ForeColor = Ivory;
        page0.Controls.Add(chooseLangLbl);

        langButtons = new Button[SetupStrings.All.Length];
        int colW = (page0.Width - 72 - 12) / 2;
        for(int i = 0; i < SetupStrings.All.Length; i++) {
            var item = SetupStrings.All[i];
            int col = i % 2;
            int row = i / 2;
            var btn = new Button {
                Bounds = new Rectangle(36 + col * (colW + 12), 194 + row * 44, colW, 36),
                FlatStyle = FlatStyle.Flat,
                TextAlign = ContentAlignment.MiddleLeft,
                Padding = new Padding(12, 0, 10, 0),
                Font = new Font("Segoe UI Semibold", 9.5f),
                Cursor = Cursors.Hand,
                Tag = item.Code,
                Text = $"{item.ShortCode}   {item.NativeName}",
            };
            btn.FlatAppearance.BorderSize = 1;
            btn.Click += (_, __) => {
                lang = item;
                ApplyStrings();
            };
            langButtons[i] = btn;
            page0.Controls.Add(btn);
        }

        StylePrimaryButton(nextBtn);
        nextBtn.Bounds = new Rectangle(page0.Width - 176, page0.Height - 54, 140, 36);
        nextBtn.Click += (_, __) => ShowPage(1);
        page0.Controls.Add(nextBtn);
        Controls.Add(page0);

        // ── Page 1: Folder & Options ──
        page1.Bounds = page0.Bounds;
        page1.BackColor = BgDark;
        page1.Visible = false;

        folderLbl.Bounds = new Rectangle(36, 28, page1.Width - 72, 22);
        folderLbl.Font = new Font("Segoe UI Semibold", 9.5f);
        folderLbl.ForeColor = Ivory;
        page1.Controls.Add(folderLbl);

        folderBox.Bounds = new Rectangle(36, 56, page1.Width - 178, 28);
        folderBox.BackColor = BgCard;
        folderBox.ForeColor = Ivory;
        folderBox.BorderStyle = BorderStyle.FixedSingle;
        folderBox.Font = new Font("Consolas", 9.5f);
        folderBox.Text = SetupEngine.DefaultInstallDir;
        page1.Controls.Add(folderBox);

        StyleSecondaryButton(browseBtn);
        browseBtn.Bounds = new Rectangle(page1.Width - 134, 55, 98, 29);
        browseBtn.Click += (_, __) => {
            using var dlg = new FolderBrowserDialog {
                SelectedPath = Directory.Exists(folderBox.Text) ? folderBox.Text : SetupEngine.DefaultInstallDir,
            };
            if(dlg.ShowDialog(this) == DialogResult.OK && !string.IsNullOrWhiteSpace(dlg.SelectedPath)) {
                string chosen = dlg.SelectedPath;
                if(!chosen.EndsWith("Atlas", StringComparison.OrdinalIgnoreCase))
                    chosen = Path.Combine(chosen, "Atlas");
                folderBox.Text = chosen;
            }
        };
        page1.Controls.Add(browseBtn);

        chkDesktop.Bounds = new Rectangle(36, 112, page1.Width - 72, 26);
        chkDesktop.ForeColor = Ivory;
        chkDesktop.Checked = true;
        page1.Controls.Add(chkDesktop);

        chkStart.Bounds = new Rectangle(36, 146, page1.Width - 72, 26);
        chkStart.ForeColor = Ivory;
        chkStart.Checked = true;
        page1.Controls.Add(chkStart);

        chkLaunch.Bounds = new Rectangle(36, 180, page1.Width - 72, 26);
        chkLaunch.ForeColor = Ivory;
        chkLaunch.Checked = true;
        page1.Controls.Add(chkLaunch);

        preserveLbl.Bounds = new Rectangle(36, 228, page1.Width - 72, 54);
        preserveLbl.BackColor = Color.FromArgb(20, 32, 46);
        preserveLbl.ForeColor = Ether;
        preserveLbl.Padding = new Padding(12, 8, 12, 8);
        preserveLbl.Font = new Font("Segoe UI", 8.8f);
        page1.Controls.Add(preserveLbl);

        StyleSecondaryButton(backBtn);
        backBtn.Bounds = new Rectangle(36, page1.Height - 54, 120, 36);
        backBtn.Click += (_, __) => ShowPage(0);
        page1.Controls.Add(backBtn);

        StylePrimaryButton(installBtn);
        installBtn.Bounds = new Rectangle(page1.Width - 186, page1.Height - 54, 150, 36);
        installBtn.Click += (_, __) => StartInstall();
        page1.Controls.Add(installBtn);
        Controls.Add(page1);

        // ── Page 2: Installing & Complete ──
        page2.Bounds = page0.Bounds;
        page2.BackColor = BgDark;
        page2.Visible = false;
        page2.Paint += (_, e) => {
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            DrawLogo(e.Graphics, page2.Width / 2f, 64, 70);
        };

        stageTitle.Bounds = new Rectangle(32, 114, page2.Width - 64, 30);
        stageTitle.Font = new Font("Georgia", 15f);
        stageTitle.ForeColor = Ivory;
        stageTitle.TextAlign = ContentAlignment.MiddleCenter;
        page2.Controls.Add(stageTitle);

        stageSub.Bounds = new Rectangle(40, 150, page2.Width - 80, 56);
        stageSub.Font = new Font("Segoe UI", 9.2f);
        stageSub.ForeColor = Muted;
        stageSub.TextAlign = ContentAlignment.TopCenter;
        page2.Controls.Add(stageSub);

        barPanel.Bounds = new Rectangle(56, 224, page2.Width - 112, 10);
        page2.Controls.Add(barPanel);

        pctLbl.Bounds = new Rectangle(56, 240, page2.Width - 112, 22);
        pctLbl.Font = new Font("Consolas", 9.5f);
        pctLbl.ForeColor = Brass;
        pctLbl.TextAlign = ContentAlignment.MiddleCenter;
        page2.Controls.Add(pctLbl);

        StylePrimaryButton(finishBtn);
        finishBtn.Bounds = new Rectangle(page2.Width - 186, page2.Height - 54, 150, 36);
        finishBtn.Visible = false;
        finishBtn.Click += (_, __) => {
            if(finished && chkLaunch.Checked && File.Exists(installedExe)) {
                try {
                    Process.Start(new ProcessStartInfo(installedExe) {
                        WorkingDirectory = Path.GetDirectoryName(installedExe),
                        UseShellExecute = true,
                    });
                } catch { }
            }
            Close();
        };
        page2.Controls.Add(finishBtn);
        Controls.Add(page2);

        ApplyStrings();
    }

    void DragWindow(object sender, MouseEventArgs e) {
        if(e.Button != MouseButtons.Left) return;
        ReleaseCapture();
        SendMessage(Handle, 0xA1, (IntPtr)0x2, IntPtr.Zero);
    }

    protected override void OnPaint(PaintEventArgs e) {
        base.OnPaint(e);
        using var pen = new Pen(BrassDim, 1f);
        e.Graphics.DrawRectangle(pen, 0, 0, ClientSize.Width - 1, ClientSize.Height - 1);
    }

    void ShowPage(int p) {
        page = p;
        page0.Visible = p == 0;
        page1.Visible = p == 1;
        page2.Visible = p == 2;
    }

    void ApplyStrings() {
        Text = $"{lang.WindowTitle} · v{SetupEngine.VersionText}";
        titleLbl.Text = $"{lang.WindowTitle}   v{SetupEngine.VersionText}";
        heroTitle.Text = $"{lang.AppName}  v{SetupEngine.VersionText}";
        heroSub.Text = lang.Tagline;
        chooseLangLbl.Text = lang.ChooseLang;
        nextBtn.Text = lang.Next;

        folderLbl.Text = lang.FolderLabel;
        browseBtn.Text = lang.Browse;
        chkDesktop.Text = lang.OptDesktop;
        chkStart.Text = lang.OptStartMenu;
        chkLaunch.Text = lang.OptLaunch;
        preserveLbl.Text = lang.PreserveHint;
        backBtn.Text = lang.Back;
        installBtn.Text = lang.Install;
        finishBtn.Text = finished ? lang.Finish : lang.Close;

        foreach(var btn in langButtons) {
            bool active = (string)btn.Tag == lang.Code;
            btn.BackColor = active ? BgCardActive : BgCard;
            btn.ForeColor = active ? Color.FromArgb(255, 245, 224) : Ivory;
            btn.FlatAppearance.BorderColor = active ? Brass : Color.FromArgb(52, 66, 92);
            btn.FlatAppearance.MouseOverBackColor = active ? BgCardActive : BgCardHover;
        }
    }

    async void StartInstall() {
        string dir = folderBox.Text.Trim();
        if(string.IsNullOrEmpty(dir)) dir = SetupEngine.DefaultInstallDir;
        installing = true;
        finished = false;
        closeBtn.Enabled = false;
        ShowPage(2);
        stageTitle.Text = $"{lang.AppName}  v{SetupEngine.VersionText}";
        stageSub.Text = lang.StageExtract;
        barPanel.Percent = 0;
        pctLbl.Text = "0%";
        finishBtn.Visible = false;

        try {
            var chosenLang = lang;
            bool desk = chkDesktop.Checked;
            bool start = chkStart.Checked;
            await Task.Run(() => SetupEngine.RunInstall(
                dir, chosenLang.Code, desk, start, chosenLang,
                (pct, text) => {
                    if(IsDisposed) return;
                    BeginInvoke(new Action(() => {
                        progressPct = pct;
                        progressStage = text;
                        barPanel.Percent = pct;
                        stageSub.Text = text;
                        pctLbl.Text = pct + "%";
                    }));
                }));
            installedExe = Path.Combine(dir, "Silvernia.exe");
            finished = true;
            stageTitle.Text = lang.DoneTitle;
            stageSub.Text = lang.DoneBody;
            barPanel.Percent = 100;
            pctLbl.Text = "100%";
            finishBtn.Text = lang.Finish;
            finishBtn.Visible = true;
        } catch(Exception ex) {
            stageTitle.Text = lang.ErrorTitle;
            stageSub.Text = ex.GetBaseException().Message;
            pctLbl.Text = "";
            finishBtn.Text = lang.Close;
            finishBtn.Visible = true;
        } finally {
            installing = false;
            closeBtn.Enabled = true;
        }
    }

    static void StylePrimaryButton(Button btn) {
        btn.FlatStyle = FlatStyle.Flat;
        btn.FlatAppearance.BorderSize = 1;
        btn.FlatAppearance.BorderColor = Color.FromArgb(245, 222, 174);
        btn.BackColor = Color.FromArgb(216, 176, 108);
        btn.FlatAppearance.MouseOverBackColor = Color.FromArgb(232, 194, 128);
        btn.ForeColor = Color.FromArgb(18, 22, 32);
        btn.Font = new Font("Segoe UI Semibold", 9.5f);
        btn.Cursor = Cursors.Hand;
    }

    static void StyleSecondaryButton(Button btn) {
        btn.FlatStyle = FlatStyle.Flat;
        btn.FlatAppearance.BorderSize = 1;
        btn.FlatAppearance.BorderColor = Color.FromArgb(72, 86, 114);
        btn.BackColor = BgCard;
        btn.FlatAppearance.MouseOverBackColor = BgCardHover;
        btn.ForeColor = Ivory;
        btn.Font = new Font("Segoe UI", 9.2f);
        btn.Cursor = Cursors.Hand;
    }

    void DrawLogo(Graphics g, float cx, float cy, float size) {
        if(logoImage != null) {
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.DrawImage(logoImage, cx - size * 0.5f, cy - size * 0.5f, size, size);
        } else {
            DrawCrest(g, cx, cy, size);
        }
    }

    protected override void Dispose(bool disposing) {
        if(disposing) logoImage?.Dispose();
        base.Dispose(disposing);
    }

    static void DrawCrest(Graphics g, float cx, float cy, float size) {
        float k = size / 64f;
        float ox = cx - size * 0.5f;
        float oy = cy - size * 0.5f;
        PointF P(float x, float y) => new PointF(ox + x * k, oy + y * k);

        using var ringOuter = new Pen(Color.FromArgb(195, 212, 177, 116), Math.Max(1.1f, 1.6f * k));
        using var ringInner = new Pen(Color.FromArgb(54, 239, 230, 213), Math.Max(0.8f, 1.0f * k));
        g.DrawEllipse(ringOuter, ox + 4 * k, oy + 4 * k, 56 * k, 56 * k);
        g.DrawEllipse(ringInner, ox + 9.5f * k, oy + 9.5f * k, 45 * k, 45 * k);

        using var tickPen = new Pen(Color.FromArgb(225, 212, 177, 116), Math.Max(1.1f, 1.6f * k)) {
            StartCap = LineCap.Round, EndCap = LineCap.Round
        };
        g.DrawLine(tickPen, P(32, 2.5f), P(32, 7.5f));
        g.DrawLine(tickPen, P(32, 56.5f), P(32, 61.5f));
        g.DrawLine(tickPen, P(2.5f, 32), P(7.5f, 32));
        g.DrawLine(tickPen, P(56.5f, 32), P(61.5f, 32));

        using var ivory = new SolidBrush(Ivory);
        using var slate = new SolidBrush(BgDark);
        using var brass = new SolidBrush(Brass);

        g.FillPolygon(ivory, new[] {
            P(32, 13.5f), P(45.5f, 47.5f), P(40.4f, 47.5f), P(36.9f, 38.2f),
            P(27.1f, 38.2f), P(23.6f, 47.5f), P(18.5f, 47.5f)
        });
        g.FillPolygon(slate, new[] { P(32, 22.8f), P(35.4f, 33.8f), P(28.6f, 33.8f) });
        g.FillPolygon(brass, new[] { P(32, 32.2f), P(35.6f, 35.8f), P(32, 39.4f), P(28.4f, 35.8f) });
        g.FillPolygon(brass, new[] { P(32, 9.2f), P(34.4f, 13.2f), P(32, 15.2f), P(29.6f, 13.2f) });
    }

    sealed class ProgressBarPanel : Panel {
        int pct;
        public int Percent {
            get => pct;
            set { pct = Math.Max(0, Math.Min(100, value)); Invalidate(); }
        }
        public ProgressBarPanel() {
            DoubleBuffered = true;
            BackColor = BgDark;
        }
        protected override void OnPaint(PaintEventArgs e) {
            var g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            using var track = new SolidBrush(Color.FromArgb(30, 42, 62));
            g.FillRectangle(track, 0, 0, Width, Height);
            int w = (int)Math.Round(Width * (pct / 100.0));
            if(w > 0) {
                using var fill = new LinearGradientBrush(
                    new Rectangle(0, 0, Math.Max(2, w), Height),
                    Color.FromArgb(188, 146, 84), Color.FromArgb(245, 218, 158), 0f);
                g.FillRectangle(fill, 0, 0, w, Height);
            }
        }
    }
}
