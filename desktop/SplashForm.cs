using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;

// Lightweight borderless splash owned by Overlay so it paints cleanly over WebView2's native HWND
// from millisecond 0 while Chromium and the map initialize underneath.
sealed class SplashForm : Form {
    protected override bool ShowWithoutActivation => true;

    readonly Timer anim = new Timer { Interval = 25 };
    readonly string versionText;
    readonly Image logoImage;
    string stageText;
    float progressPhase;

    public SplashForm(Form owner, string version, string initialStage) {
        Owner = owner;
        versionText = "v" + version;
        stageText = initialStage;
        try {
            using var s = typeof(SplashForm).Assembly.GetManifestResourceStream("atlas-logo.png");
            if(s != null) logoImage = Image.FromStream(s);
        } catch { }
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        ShowInTaskbar = false;
        TopMost = true;
        BackColor = Color.FromArgb(14, 20, 32);
        Bounds = owner.Bounds;
        SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.UserPaint | ControlStyles.OptimizedDoubleBuffer, true);

        anim.Tick += (_, __) => {
            progressPhase = (progressPhase + 0.028f) % 1.0f;
            Invalidate();
        };
        anim.Start();
    }

    public void SetStage(string text) {
        if(IsDisposed || string.IsNullOrEmpty(text)) return;
        stageText = text;
        Invalidate();
    }

    public void SyncBounds(Rectangle bounds) {
        if(IsDisposed || bounds.Width <= 0 || bounds.Height <= 0) return;
        if(Bounds != bounds) Bounds = bounds;
    }

    protected override void OnPaint(PaintEventArgs e) {
        var g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;

        int w = ClientSize.Width, h = ClientSize.Height;
        using(var bg = new LinearGradientBrush(ClientRectangle, Color.FromArgb(18, 26, 42), Color.FromArgb(12, 17, 28), 90f))
            g.FillRectangle(bg, ClientRectangle);

        // Subtle brass outer frame
        using(var border = new Pen(Color.FromArgb(128, 206, 166, 106), 1f))
            g.DrawRectangle(border, 0, 0, w - 1, h - 1);

        // Centered Atlas emblem (Variant B logo)
        float cx = w * 0.5f;
        float cy = h * 0.5f - 44f;
        if(logoImage != null) {
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.DrawImage(logoImage, cx - 32f, cy - 32f, 64f, 64f);
        } else {
            DrawAtlasCrest(g, cx, cy, 56f);
        }

        // Title + version
        using var titleFont = new Font("Georgia", 20f, FontStyle.Regular, GraphicsUnit.Pixel);
        using var titleBrush = new SolidBrush(Color.FromArgb(245, 236, 220));
        using var sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center };
        g.DrawString(AppLang.AppTitle, titleFont, titleBrush, new RectangleF(24, cy + 40, w - 48, 28), sf);

        using var verFont = new Font("Consolas", 11f, FontStyle.Regular, GraphicsUnit.Pixel);
        using var verBrush = new SolidBrush(Color.FromArgb(212, 177, 116));
        g.DrawString(versionText, verFont, verBrush, new RectangleF(24, cy + 66, w - 48, 16), sf);

        // Indeterminate smooth brass progress track
        float barW = Math.Min(210f, w - 96f);
        float barH = 4f;
        float barX = cx - barW * 0.5f;
        float barY = cy + 92f;
        using(var trackBrush = new SolidBrush(Color.FromArgb(34, 46, 68)))
            FillRoundRect(g, trackBrush, barX, barY, barW, barH, 2f);

        float segW = barW * 0.36f;
        float travel = barW + segW;
        float segX = barX - segW + progressPhase * travel;
        float clipL = Math.Max(barX, segX);
        float clipR = Math.Min(barX + barW, segX + segW);
        if(clipR > clipL) {
            using var barBrush = new LinearGradientBrush(
                new RectangleF(clipL, barY, Math.Max(1f, clipR - clipL), barH),
                Color.FromArgb(182, 140, 82), Color.FromArgb(245, 220, 162), 0f);
            FillRoundRect(g, barBrush, clipL, barY, clipR - clipL, barH, 2f);
        }

        // Stage text
        using var stageFont = new Font("Segoe UI", 12f, FontStyle.Regular, GraphicsUnit.Pixel);
        using var stageBrush = new SolidBrush(Color.FromArgb(156, 170, 196));
        g.DrawString(stageText, stageFont, stageBrush, new RectangleF(24, barY + 12, w - 48, 22), sf);
    }

    static void FillRoundRect(Graphics g, Brush brush, float x, float y, float w, float h, float r) {
        using var path = new GraphicsPath();
        float d = r * 2f;
        path.AddArc(x, y, d, d, 180, 90);
        path.AddArc(x + w - d, y, d, d, 270, 90);
        path.AddArc(x + w - d, y + h - d, d, d, 0, 90);
        path.AddArc(x, y + h - d, d, d, 90, 90);
        path.CloseFigure();
        g.FillPath(brush, path);
    }

    public static void DrawAtlasCrest(Graphics g, float cx, float cy, float size) {
        float k = size / 64f;
        float ox = cx - size * 0.5f;
        float oy = cy - size * 0.5f;
        PointF P(float x, float y) => new PointF(ox + x * k, oy + y * k);

        using var ringOuter = new Pen(Color.FromArgb(190, 212, 177, 116), Math.Max(1.2f, 1.6f * k));
        using var ringInner = new Pen(Color.FromArgb(52, 239, 230, 213), Math.Max(0.9f, 1.0f * k));
        g.DrawEllipse(ringOuter, ox + 4 * k, oy + 4 * k, 56 * k, 56 * k);
        g.DrawEllipse(ringInner, ox + 9.5f * k, oy + 9.5f * k, 45 * k, 45 * k);

        using var tickPen = new Pen(Color.FromArgb(220, 212, 177, 116), Math.Max(1.2f, 1.6f * k)) {
            StartCap = LineCap.Round, EndCap = LineCap.Round
        };
        g.DrawLine(tickPen, P(32, 2.5f), P(32, 7.5f));
        g.DrawLine(tickPen, P(32, 56.5f), P(32, 61.5f));
        g.DrawLine(tickPen, P(2.5f, 32), P(7.5f, 32));
        g.DrawLine(tickPen, P(56.5f, 32), P(61.5f, 32));

        using var ivory = new SolidBrush(Color.FromArgb(245, 236, 220));
        using var slate = new SolidBrush(Color.FromArgb(16, 23, 34));
        using var brass = new SolidBrush(Color.FromArgb(216, 180, 116));

        g.FillPolygon(ivory, new[] {
            P(32, 13.5f), P(45.5f, 47.5f), P(40.4f, 47.5f), P(36.9f, 38.2f),
            P(27.1f, 38.2f), P(23.6f, 47.5f), P(18.5f, 47.5f)
        });
        g.FillPolygon(slate, new[] { P(32, 22.8f), P(35.4f, 33.8f), P(28.6f, 33.8f) });
        g.FillPolygon(brass, new[] { P(32, 32.2f), P(35.6f, 35.8f), P(32, 39.4f), P(28.4f, 35.8f) });
        g.FillPolygon(brass, new[] { P(32, 9.2f), P(34.4f, 13.2f), P(32, 15.2f), P(29.6f, 13.2f) });
    }

    protected override void Dispose(bool disposing) {
        if(disposing) {
            anim.Dispose();
            logoImage?.Dispose();
        }
        base.Dispose(disposing);
    }
}
