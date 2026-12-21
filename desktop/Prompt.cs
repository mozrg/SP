using System;
using System.Drawing;
using System.Drawing.Imaging;
using OpenCvSharp;
using Rect = OpenCvSharp.Rect;

// Binary strokes sampled from the 1080p Russian HUD. No user calibration.
static class Prompt {
    static Mat Strokes(int width, int height, string code) {
        var packed = Convert.FromBase64String(code);
        var mat = new Mat(height,width,MatType.CV_8UC1);
        for(int i=0;i<width*height;i++)
            mat.Set(i/width,i%width,(byte)((packed[i/8] >> (7-i%8)) & 1));
        return mat;
    }
    static readonly Mat key = Strokes(22,22,"///+AAAYAAAg/8CD/4IHDggcGCBwYIHCAgcICB/gIH+AgcICBwgIHAAgcACBwAIPgAg/ACAAAIAAAwAAEA==");
    static readonly Mat chest = Strokes(136,23,"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAPgAAAAAAAAAAAAAAAAB4AACHAAAAAAAAAAAAAAAAAHgAAwGAAAAAAAAAAAAAAAAAMAADAcAAAAAAAAAAAAAAAAAAAAYA4AAAAAAAAAAAAAAAAAAABgDv57948OfzwAe87nhDzvcGAPujO4xg7dGACNjGMGGMZwYA86NBjmBh0YAYHIYw8choBwDjg8GGfGGB8BgMhjCwyHgHAMOD4YZmYYGYGA4H8TDgfAOAw4NhhmZhgZgYBwYxGHBsAYGDgzGMZmHBmBwHBjEYcGYA/gOHOfj84cPwD4IOf/wg5wAAAAABgAAAAAAAAgAGBiAAAAAAAAGAAAAAAAAAAAQAAAAAAAAAAYAAAAAAAAQAAABAAAAAAAABgAAAAAAABAAAAEAAAAAAAAOAAAAAAAAMAAAAwAAAAAAAA8AAAAAAADgAAAOAAAAAAAAAAAAAAAAAAAAAAAAAA==");

    static readonly Mat parcel = Strokes(32,31,"d+gAAAfgAAAEwAAABcAAAAeAAAAHhAAAB5+AAA//CAMP/D8nH+Dwbn/h//x/x/z8/7/x+Pr/wfj7/xHw/7wH4H/gD8D/8P+A/9A+AP/QvAD/gIAAvQCAAP8AAADgAQAAEAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAADwAAAA==");
    static readonly Mat banner = Strokes(85,21,"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH/+AAAAH/6AAAADz+AAAA///AAAABwHAAAH/P8AAAAA4DgAB/8AAAAAAAcBwAf/+AAAAAAAOAwf/////w888fHAcf////95veeZzgO///HzMZzmGcdwH///x7GM/zDMO8D//n4djucB/uD/B3hzcGh/MA4zBvA5w7nDwdnAYZw3+c85jh4A7wMM474//554YA8/PPP44HDw48MAMODDBgAAAAAAEAAAAAAAAAAAAAGAAAAAAAAAAAAADAAAAAAAAA=");
    static readonly Mat rep = Strokes(140,26,"B/8AEAAcAD////////wAGAAAf/ABAAGAAD////4wAYAAAAAP/4AgADAAAB////+ADgAFB8e//AIABwAAAAzv//AAOADY/oPxAEAA4AAAAAYD2YADwBzc8B7/CAAcAAAAAGAeGAAHAcGHB+/4AAcAAIAAAgDAwAA4PDgw533AAOAAPAAAIA4MAAHHw4MMf+wAHAAD4AADAGBgAAT8ODGD/sADAAA/AAAQAgAAAC3DgzAf7Ax/3HP4MOOcMLgAAZw4MAB9xOcdw3/NjjnDG4AQMcPDAA94xjDMJm2YY5xzmAEHHDowH3AM4wziFlmGGM+5gBB/+6P8BwDIMMZDYhhhjbW8D+//ujAAcA0DDHQ39YYQ01+g/v//owAHAMAwwwF/mGEOMfsDf/wcMABwDgMMOAbZxhrDOZAX/8HHAA+AfHHBgPX8/8x3OYF//w/gBHADgwwQBnzGPIcxiB/74HwAQAAAAAEAP4AAQACAw///AQAAAAAAABAD+AAEgAwGP//4AAAAAAAAAgAfgAAAAMAn//+DAAAAAAAAYAB4AABABgN///gwAAAAAAAOAAMAAAAAYBf//4IIAAAAAADAAAAAAAACAb//8CA=");

    static double Score(Mat image, Rect rect, Mat pattern, out int y) {
        using var roi = new Mat(image,rect);
        using var scores = new Mat();
        Cv2.MatchTemplate(roi,pattern,scores,TemplateMatchModes.CCoeffNormed);
        Cv2.MinMaxLoc(scores,out _,out double value,out _,out var peak);
        y = peak.Y;
        return value;
    }

    static Mat Gray(Bitmap image,int width,int height) {
        var data = image.LockBits(new Rectangle(0,0,image.Width,image.Height),ImageLockMode.ReadOnly,PixelFormat.Format32bppArgb);
        try {
            using var raw = Mat.FromPixelData(image.Height,image.Width,MatType.CV_8UC4,data.Scan0,data.Stride);
            using var gray = new Mat();
            var view = new Mat();
            Cv2.CvtColor(raw,gray,ColorConversionCodes.BGRA2GRAY);
            Cv2.Resize(gray,view,new OpenCvSharp.Size(width,height));
            return view;
        } finally { image.UnlockBits(data); }
    }

    // The icon is stationary even when the name scrolls out of the reward row.
    public static bool Parcel(Bitmap feed) {
        using var view = Gray(feed,290,300);
        return Score(view,new Rect(16,0,60,300),parcel,out _) > .69;
    }

    public static bool PuzzleReward(Bitmap receipt,Bitmap reputation) {
        using var message = Gray(receipt,130,54);
        if(Score(message,new Rect(0,0,130,54),banner,out _) < .58) return false;
        using var repView = Gray(reputation,184,60);
        return Score(repView,new Rect(0,0,184,60),rep,out _) > .60;
    }

    public static string Read(Bitmap image) {
            using var view = Gray(image,284,210);
            double keyScore = Score(view,new Rect(0,0,52,210),key,out int y);
            // The letter can flash or fade while the chest label stays visible.
            if(keyScore < .56)
                return Score(view,new Rect(120,0,164,210),chest,out _) >= .63 ? "chest" : null;
            int top = Math.Min(174,Math.Max(0,y-5));
            return Score(view,new Rect(126,top,156,36),chest,out _) >= .52 ? "chest" : "interact";
    }
}
