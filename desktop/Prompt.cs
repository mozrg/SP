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

    static readonly Mat talk = Strokes(27,26,"AAAAAAAAAAAAAAAAAAB//+AP//wDAAHB4AA8OAABhwAAMMAABhwiIMOM5hhxjMMOAABhgAAMOAABh4AA8HgAHAf//wB//8ADgAAAYAAADAAAAAAAAAAAAA==");
    static readonly Mat search = Strokes(94,23,"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwA4AAAAAAAAAAAAAwMAAAAAAAAAAAAEBgAAAAAAAAAAAAAgDAAAAAAAAAAAAAGAMgAAAAAAAAAAAAYASMGDAYxBh6MAABgBsIQEIyETBIgAAGAEwxARAIBMECAAAYATDGBEAwAwQMAAAwDMMRkQCwDBAjAADAIwxGRgJhEECMAAGBBCEZGAjMwQIwAAOAGAdOPHGbBgyAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==");
    static readonly Mat safe = Strokes(48,23,"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAABgAAAEAAAwAAAEABAAAJgEACAAAAAEAGAAAAAEAGAAMYAEwGAAEQxEYGADEQyEYGACAQyEICACAQyEIDADAQzEIBgJAQzEAAQx4QxmQAAAAAAEAAAAAAAEAAAAAAAEAAAAAAAEA");
    static readonly Mat street = Strokes(146,23,"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYQAAAAAAAAAAAAAAAAAAAAOAGMAAAAAAAAAAA+AAAAgAAABgBjgAAAAAAAAAAH4AAAAAAAAYAYYAAAAAAAAAAD8AAAAAAAAAAGGAAAAAAAAAAB+AAAAAAAAAABjAAAAAIAAAAB+IAAAAAAAAAA4wAwAwDgMDZDfGHDDDAMAYIAOcCHCGYQhxHZg8wwwwwjAGCABjhgxhGEYcBncqMMMMc44BwgA4cZMZBkGLA5vqDDPDfOMfsQAGDGTGY5ji4OCZgyxzwzgGLAwDgxk5guGYuB0nfdsM8M4ACYAAZMYMYNnmDgNR3zfDPjOAAmAAOPHDH8cBxx7EMc+wwwxwAYwQDhkwk/D8Ocd37nMMcMeOQGMMAYAAAHAeBAURgMhACAAAgAgDAAAAAAAAHAAAQDAAAAAAAAIAAAAMAAAPn8GAASQADAAAAADgAD+n//QH4//+EHg//7/w//A4fAAf8AMAfHA+PA4Pxw///+AAHwAAwAAAHz4OBg/n//////ggR8");
    static readonly Mat check = Strokes(27,29,"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAHAYADgBgA4AHAOAAeHgAB58AAH/AAA/wAAB4AAAHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
    static readonly Mat coins = Strokes(32,32,"AAAAAAAAAAAAB/wAAD//AAB//4AA/97AAf//wAP/+4AD//ewB//v4B/j/xQfr/6YH/v/eg///jgV/3z4A/44+h/EYfIXyEfwAqiN8AcBH7AMAH9gAAQ9pAAAc8gAQNIAAAAAIAAAgAAABAAAAEMDAAARMgAABAAAAAAAAAAAAAA=");
    static readonly Mat repIcon = Strokes(34,32,"AAAAAAAAAAAAAAAAAAAAAAAAYAAAAH/wRwD//B/gf/4HfDDgAc8IOBBxxA4MnHEDg+ccQOB5xxA/jHHEH+MccQ+55xgm7PnOCz9ycwGPmB2AH4QHAADhAYAAOADgAA4AOAAj8AwMAP/HAwE//APAQAPj8AwA//AAgEAAAAaAAAAAAAAAAAAAAA==");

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

    static readonly Mat ten = Strokes(37,25,"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgDgAAAwMYAAA4GMAAAMGHAAAGDBgAADBgwAABgwYASAwYMAIAYMGADAMGDABgGDhAAYDAxgAEBgcgADBwHwAAAAAAAAAAAAAAAAAAAAAAAAAA=");

    // Item names scroll, the icons and quantities stay in their columns.
    public static RewardSignals Feed(Bitmap feed) {
        using var view = Gray(feed,290,300);
        var column = new Rect(16,0,60,300);
        var flags = Score(view,column,parcel,out _) > .69 ? RewardSignals.Parcel : RewardSignals.None;
        double money = Score(view,column,coins,out int coinY);
        if(money < .70) return flags;
        if(coinY <= 33 && money > .76) flags |= RewardSignals.Search;
        if(Score(view,column,repIcon,out int repY) < .74 || Math.Abs(repY-coinY) < 28) return flags;
        flags |= RewardSignals.Loot;
        if(repY >= 0 && repY + 32 <= view.Height && Score(view,new Rect(160,repY,70,32),ten,out _) > .77)
            flags |= RewardSignals.TenReputation;
        return flags;
    }

    public static double Banner(Bitmap receipt) {
        using var message = Gray(receipt,130,54);
        return Score(message,new Rect(0,0,130,54),banner,out _);
    }

    public static RewardSignals Objective(Bitmap objective) {
        using var task = Gray(objective,235,66);
        if(Score(task,new Rect(0,0,62,66),check,out _) <= .55) return RewardSignals.None;
        return Score(task,new Rect(39,0,196,66),street,out _) > .50
            ? RewardSignals.Puzzle : RewardSignals.CompletedTask;
    }

    public static bool PuzzleReward(Bitmap reputation) {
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
            if(Score(view,new Rect(65,top,65,36),talk,out _) > .68) return "dialog";
            var title = new Rect(126,top,156,36);
            if(Score(view,title,chest,out _) >= .52) return "chest";
            if(Score(view,title,search,out _) > .65) return "search";
            if(Score(view,title,safe,out _) > .68) return "safe";
            return "interact";
    }
}
