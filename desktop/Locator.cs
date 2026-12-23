using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using OpenCvSharp;
using OpenCvSharp.Features2D;
using OpenCvSharp.Flann;
using Point = OpenCvSharp.Point;
using Size = OpenCvSharp.Size;

// Coordinates are pixels on the full 6144 × 4096 map, before Leaflet zoom.
static class Locator {
    static readonly object initLock = new object();
    static readonly object cacheLock = new object();
    static readonly object siftLock = new object();

    static readonly Mat descriptors = new Mat();
    static KeyPoint[] landmarks;
    static FlannBasedMatcher globalFlann;
    static BFMatcher localMatcher;
    static SIFT sharedSift;
    static Mat queryMask;
    static Mat map;

    static Mat localDescriptors;
    static KeyPoint[] localLandmarks;
    static Point origin, offset;
    static volatile bool cachePrefetching;

    static Point2d? lastOutdoor;
    static double? lastOutdoorDeg;
    static int fastTrackStreak;
    static Point? lastSavedOutdoor;
    static long lastPosSavedAt;

    static FloorPlan currentFloor;
    static Point? lastFloorPos;
    static int? lastFloorDeg;
    static int indoorMissStreak;
    static FloorPlan[] floors;
    static volatile string hintFloorId;

    const double MiniScale = 1.37;
    const double IndoorWorldPerMini = 0.364;
    const double TightStayMinScore = 0.60;
    const double MediumStayMinScore = 0.72;
    const double WideStayMinScore = 0.74;
    const double EnterBuildingMinScore = 0.72;
    const double EnterLargeMinScore = 0.72;
    const double GlobalBuildingMinScore = 0.78;
    const double GlobalLargeMinScore = 0.78;
    const double SwitchLocationMinScore = 0.82;
    const int SwitchLocationMissStreak = 5;

    const int LocalRegionSize = 760;
    const int LocalPrefetchDist = 155;
    const uint SiftCacheMagic = 0x53504632; // "SPF2" (content-hashed, survives reinstall/updates)

    static Mat indoorInnerMask, indoorSanitizeMask, indoorWhiteIconZone, indoorBezelMask, indoorRimMask, indoorOuterMask, iconDilateKernel, iconDilateBig;
    static double indoorInnerArea, indoorSanitizeArea, indoorBezelArea;

    // Fast outdoor frame-to-frame tracker ring mask (half mini-res: 80x80 mini -> 69x69 ring).
    static Mat fastRingU8, fastRingF32;
    static double fastRingArea;
    const int FastRingSize = 69;
    const int FastRingPad = 34;

    static string CacheDir => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SilverniaAtlas");

    static string SiftCachePath => Path.Combine(CacheDir, "map-sift-v2.bin");
    static string LastPosPath => Path.Combine(CacheDir, "last-pos.txt");

    public static void SetHintFloor(string floorId) {
        hintFloorId = string.IsNullOrWhiteSpace(floorId) ? null : floorId.Trim();
    }

    static void EnsureGateMasks() {
        if(indoorInnerMask != null) return;
        indoorInnerMask = new Mat(160, 160, MatType.CV_8UC1, Scalar.Black);
        Cv2.Circle(indoorInnerMask, new Point(80, 80), 72, Scalar.White, -1);
        Cv2.Circle(indoorInnerMask, new Point(80, 80), 16, Scalar.Black, -1);
        indoorInnerArea = Math.Max(1.0, Cv2.CountNonZero(indoorInnerMask));

        indoorSanitizeMask = new Mat(160, 160, MatType.CV_8UC1, Scalar.Black);
        Cv2.Circle(indoorSanitizeMask, new Point(80, 80), 75, Scalar.White, -1);
        Cv2.Circle(indoorSanitizeMask, new Point(80, 80), 16, Scalar.Black, -1);
        indoorSanitizeArea = Math.Max(1.0, Cv2.CountNonZero(indoorSanitizeMask));

        indoorWhiteIconZone = new Mat(160, 160, MatType.CV_8UC1, Scalar.Black);
        Cv2.Circle(indoorWhiteIconZone, new Point(80, 80), 68, Scalar.White, -1);
        Cv2.Circle(indoorWhiteIconZone, new Point(80, 80), 16, Scalar.Black, -1);

        iconDilateKernel = Cv2.GetStructuringElement(MorphShapes.Ellipse, new Size(5, 5));
        iconDilateBig = Cv2.GetStructuringElement(MorphShapes.Ellipse, new Size(7, 7));

        indoorBezelMask = new Mat(160, 160, MatType.CV_8UC1, Scalar.Black);
        indoorRimMask = new Mat(160, 160, MatType.CV_8UC1, Scalar.Black);
        indoorOuterMask = new Mat(160, 160, MatType.CV_8UC1, Scalar.Black);
        for(int y = 0; y < 160; y++) {
            double dy = y - 80.0;
            for(int x = 0; x < 160; x++) {
                double dx = x - 80.0;
                double r = Math.Sqrt(dx * dx + dy * dy);
                if(r >= 80.2 && r <= 82.5) indoorBezelMask.Set(y, x, (byte)255);
                else if(r >= 76.0 && r <= 79.0) indoorRimMask.Set(y, x, (byte)255);
                else if(r >= 83.0 && r <= 86.0) indoorOuterMask.Set(y, x, (byte)255);
            }
        }
        indoorBezelArea = Math.Max(1.0, Cv2.CountNonZero(indoorBezelMask));

        fastRingU8 = new Mat(FastRingSize, FastRingSize, MatType.CV_8UC1, Scalar.Black);
        Cv2.Circle(fastRingU8, new Point(FastRingPad, FastRingPad), FastRingPad - 1, Scalar.White, -1);
        Cv2.Circle(fastRingU8, new Point(FastRingPad, FastRingPad), 9, Scalar.Black, -1);
        fastRingF32 = new Mat();
        fastRingU8.ConvertTo(fastRingF32, MatType.CV_32FC1, 1.0 / 255.0);
        fastRingArea = Math.Max(1.0, Cv2.CountNonZero(fastRingU8));
    }

    static bool HasMiniBezel(Mat miniGray) {
        EnsureGateMasks();
        using var brightBezel = new Mat();
        Cv2.Compare(miniGray, 110.0, brightBezel, CmpTypes.GT);
        Cv2.BitwiseAnd(brightBezel, indoorBezelMask, brightBezel);
        double bezelBright = Cv2.CountNonZero(brightBezel) / indoorBezelArea;
        if(bezelBright < 0.42) return false;

        double bezelMean = Cv2.Mean(miniGray, indoorBezelMask).Val0;
        double rimMean = Cv2.Mean(miniGray, indoorRimMask).Val0;
        double outerMean = Cv2.Mean(miniGray, indoorOuterMask).Val0;
        return bezelMean - rimMean >= 10.0 || bezelMean - outerMean >= 12.0;
    }

    // Detects the dimmed full-screen document/letter reader overlay right after pressing F:
    // the circular minimap bezel disappears and the top-left corner becomes uniformly dark.
    public static bool LooksDarkReadingScreen(Bitmap image) {
        if(image == null || image.Width < 32 || image.Height < 32) return false;
        using var bgr = BitmapToBgr(image);
        using var resized = bgr.Width == 160 && bgr.Height == 160 ? null : new Mat();
        Mat src = bgr;
        if(resized != null) {
            Cv2.Resize(bgr, resized, new Size(160, 160), 0, 0, InterpolationFlags.Area);
            src = resized;
        }
        using var gray = new Mat();
        Cv2.CvtColor(src, gray, ColorConversionCodes.BGR2GRAY);
        if(HasMiniBezel(gray)) return false;
        return Cv2.Mean(gray).Val0 < 55.0;
    }

    // Exclude bright white quest rings/trails, cyan/blue HUD badges and pure-black diamond borders
    // from outdoor SIFT and NCC so 4-5 overlapping map pins never blind the outdoor tracker.
    static Mat BuildOutdoorCleanMask(Mat miniBgr, Mat miniGray) {
        EnsureGateMasks();
        var ch = Cv2.Split(miniBgr);
        try {
            using var bMinusR = new Mat();
            using var blueHud = new Mat();
            using var brightHud = new Mat();
            using var darkHud = new Mat();
            using var bad = new Mat();
            using var dilated = new Mat();
            // Unsigned saturate subtraction: (B - R) > 18 isolates cool blue/cyan UI icons and glowing trails.
            Cv2.Subtract(ch[0], ch[2], bMinusR);
            Cv2.Compare(bMinusR, 18.0, blueHud, CmpTypes.GT);
            Cv2.Compare(miniGray, 215.0, brightHud, CmpTypes.GT);
            Cv2.Compare(miniGray, 24.0, darkHud, CmpTypes.LT);
            Cv2.BitwiseOr(blueHud, brightHud, bad);
            Cv2.BitwiseOr(bad, darkHud, bad);
            Cv2.Dilate(bad, dilated, iconDilateKernel);
            var clean = new Mat();
            Cv2.BitwiseNot(dilated, clean);
            Cv2.BitwiseAnd(clean, queryMask, clean);
            int totalQ = Math.Max(1, Cv2.CountNonZero(queryMask));
            if(Cv2.CountNonZero(clean) < totalQ * 0.45) {
                clean.Dispose();
                return queryMask.Clone();
            }
            return clean;
        } finally {
            foreach(var c in ch) c.Dispose();
        }
    }

    static bool LooksIndoorMini(Mat miniBgr, Mat miniGray, out Mat chromaOut) {
        EnsureGateMasks();
        chromaOut = null;
        Cv2.MeanStdDev(miniGray, out _, out var stdScalar, indoorInnerMask);
        double innerStd = stdScalar.Val0;
        if(innerStd < 2.6) return false;

        using var brightBezel = new Mat();
        Cv2.Compare(miniGray, 110.0, brightBezel, CmpTypes.GT);
        Cv2.BitwiseAnd(brightBezel, indoorBezelMask, brightBezel);
        double bezelBright = Cv2.CountNonZero(brightBezel) / indoorBezelArea;
        if(bezelBright < 0.42) return false;

        double bezelMean = Cv2.Mean(miniGray, indoorBezelMask).Val0;
        double rimMean = Cv2.Mean(miniGray, indoorRimMask).Val0;
        double outerMean = Cv2.Mean(miniGray, indoorOuterMask).Val0;
        double dRim = bezelMean - rimMean;
        double dOut = bezelMean - outerMean;
        if(dRim < 10.0 && dOut < 12.0) return false;

        var ch = Cv2.Split(miniBgr);
        try {
            using var max1 = new Mat();
            using var maxAll = new Mat();
            using var min1 = new Mat();
            using var minAll = new Mat();
            var chroma = new Mat();
            using var lowChroma = new Mat();
            Cv2.Max(ch[0], ch[1], max1);
            Cv2.Max(max1, ch[2], maxAll);
            Cv2.Min(ch[0], ch[1], min1);
            Cv2.Min(min1, ch[2], minAll);
            Cv2.Subtract(maxAll, minAll, chroma);
            Cv2.Compare(chroma, 18.0, lowChroma, CmpTypes.LE);
            Cv2.BitwiseAnd(lowChroma, indoorInnerMask, lowChroma);
            double lowChromaRatio = Cv2.CountNonZero(lowChroma) / indoorInnerArea;
            bool ok = lowChromaRatio >= 0.58 && (innerStd >= 4.2 || (bezelBright >= 0.50 && dRim >= 22.0 && lowChromaRatio >= 0.85));
            if(ok) chromaOut = chroma;
            else chroma.Dispose();
            return ok;
        } finally {
            foreach(var c in ch) c.Dispose();
        }
    }

    // All 24 indoor floorplans are pure monochrome grayscale (walls max ~215, chroma <= 6).
    // Build a binary valid-pixel mask that excludes colored HUD/quest/patrol icons (chroma > 18)
    // and glowing pure-white icon centers (gray > 235) with zero NCC weight instead of painting gray blobs.
    static Mat BuildIndoorCleanMask(Mat miniGray, Mat chroma) {
        EnsureGateMasks();
        using var colorBad = new Mat();
        using var whiteBad = new Mat();
        using var colorDil = new Mat();
        using var whiteDil = new Mat();
        using var bad = new Mat(160, 160, MatType.CV_8UC1, Scalar.Black);
        if(chroma != null && !chroma.Empty()) {
            Cv2.Compare(chroma, 18.0, colorBad, CmpTypes.GT);
            Cv2.BitwiseAnd(colorBad, indoorSanitizeMask, colorBad);
            Cv2.Dilate(colorBad, colorDil, iconDilateBig);
            Cv2.BitwiseOr(bad, colorDil, bad);
        }
        Cv2.Compare(miniGray, 235.0, whiteBad, CmpTypes.GT);
        Cv2.BitwiseAnd(whiteBad, indoorWhiteIconZone, whiteBad);
        Cv2.Dilate(whiteBad, whiteDil, iconDilateKernel);
        Cv2.BitwiseOr(bad, whiteDil, bad);

        var clean = new Mat();
        Cv2.BitwiseNot(bad, clean);
        Cv2.BitwiseAnd(clean, indoorSanitizeMask, clean);
        if(Cv2.CountNonZero(clean) < indoorSanitizeArea * 0.40) {
            clean.Dispose();
            return indoorSanitizeMask.Clone();
        }
        return clean;
    }

    sealed class RingMask {
        public readonly int Size, Pad;
        public readonly double Ppw, Area, MinMiniNorm, MinPatchNorm, MinSmallPatchNorm;
        public readonly Mat U8, F32;

        public RingMask(double ppw, double baseSize = 49.0) {
            Ppw = ppw;
            Size = Math.Max(17, (int)Math.Round(baseSize * ppw) | 1);
            Pad = Size / 2;
            U8 = new Mat(Size, Size, MatType.CV_8UC1, Scalar.Black);
            int rOut = Math.Max(4, Pad - 1);
            int rIn = Math.Max(3, (int)Math.Round(7.0 * ppw));
            Cv2.Circle(U8, new Point(Pad, Pad), rOut, Scalar.White, -1);
            Cv2.Circle(U8, new Point(Pad, Pad), rIn, Scalar.Black, -1);
            F32 = new Mat();
            U8.ConvertTo(F32, MatType.CV_32FC1, 1.0 / 255.0);
            Area = Math.Max(1.0, Cv2.CountNonZero(U8));
            double sqrtArea = Math.Sqrt(Area);
            MinMiniNorm = (baseSize > 50.0 ? 2.8 : 3.8) * sqrtArea;
            MinPatchNorm = 6.0 * sqrtArea;
            MinSmallPatchNorm = (baseSize > 50.0 ? 2.5 : 3.5) * sqrtArea;
        }
    }

    static readonly object maskLock = new object();
    static RingMask mask1x, maskHalf, maskWide;
    static RingMask GetMask(bool half, bool wide = false) {
        if(half) {
            if(maskHalf != null) return maskHalf;
            lock(maskLock) return maskHalf ??= new RingMask(0.5, 49.0);
        }
        if(wide) {
            if(maskWide != null) return maskWide;
            lock(maskLock) return maskWide ??= new RingMask(1.0, 55.0);
        }
        if(mask1x != null) return mask1x;
        lock(maskLock) return mask1x ??= new RingMask(1.0, 49.0);
    }

    sealed class CachedPatch {
        public Mat PatchP, SafeStd, ValidMask;
        public int ValidCount;
    }

    sealed class FloorPlan {
        public string Id, LocationId;
        public double X, Y, W, H;
        public Mat Gray1x, GrayHalf;
        public CachedPatch FullPatch1x, FullPatchHalf;
        readonly object loadLock = new object();
        volatile bool loaded1x, loadedHalf, patched1x, patchedHalf;

        public bool IsLarge => W > 650 || H > 650;
        public bool IsSewer => LocationId != null && LocationId.StartsWith("sewer-", StringComparison.Ordinal);

        public bool Near(Point2d p, double margin) =>
            p.X >= X - margin && p.X <= X + W + margin && p.Y >= Y - margin && p.Y <= Y + H + margin;

        public Mat Ensure(bool half) {
            if(!loaded1x) {
                lock(loadLock) {
                    if(!loaded1x) {
                        var path = Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"atlas","map","floors",Id+".webp");
                        if(File.Exists(path)) {
                            using var raw = Cv2.ImRead(path,ImreadModes.Unchanged);
                            if(!raw.Empty()) {
                                using var gray = ToIndoorGray(raw);
                                int w1 = Math.Max(32,(int)Math.Round(W));
                                int h1 = Math.Max(32,(int)Math.Round(H));
                                using var resized = new Mat();
                                var interp = w1 < gray.Width ? InterpolationFlags.Area : InterpolationFlags.Linear;
                                Cv2.Resize(gray,resized,new Size(w1,h1),0,0,interp);
                                Gray1x = new Mat();
                                resized.ConvertTo(Gray1x,MatType.CV_32FC1);
                            }
                        }
                        loaded1x = true;
                    }
                }
            }
            if(!half) return Gray1x;
            if(!loadedHalf) {
                lock(loadLock) {
                    if(!loadedHalf) {
                        if(Gray1x != null && !Gray1x.Empty()) {
                            int wh = Math.Max(40,(int)Math.Round(W * 0.5));
                            int hh = Math.Max(40,(int)Math.Round(H * 0.5));
                            GrayHalf = new Mat();
                            Cv2.Resize(Gray1x,GrayHalf,new Size(wh,hh),0,0,InterpolationFlags.Area);
                        }
                        loadedHalf = true;
                    }
                }
            }
            return GrayHalf;
        }

        public CachedPatch EnsureFullPatch(bool half, RingMask rm) {
            if(!half) {
                if(patched1x) return FullPatch1x;
                lock(loadLock) {
                    if(!patched1x) {
                        var src = Ensure(false);
                        if(src != null && !src.Empty())
                            FullPatch1x = BuildPatchStats(src, rm, IsLarge ? rm.MinPatchNorm : rm.MinSmallPatchNorm);
                        patched1x = true;
                    }
                    return FullPatch1x;
                }
            }
            if(patchedHalf) return FullPatchHalf;
            lock(loadLock) {
                if(!patchedHalf) {
                    var src = Ensure(true);
                    if(src != null && !src.Empty())
                        FullPatchHalf = BuildPatchStats(src, rm, IsLarge ? rm.MinPatchNorm : rm.MinSmallPatchNorm);
                    patchedHalf = true;
                }
                return FullPatchHalf;
            }
        }

        static Mat ToIndoorGray(Mat raw) {
            if(raw.Channels() == 4) {
                var channels = Cv2.Split(raw);
                try {
                    using var bgr = new Mat();
                    Cv2.Merge(new[]{channels[0],channels[1],channels[2]},bgr);
                    using var graySrc = new Mat();
                    Cv2.CvtColor(bgr,graySrc,ColorConversionCodes.BGR2GRAY);
                    using var srcF = new Mat();
                    using var alphaF = new Mat();
                    graySrc.ConvertTo(srcF,MatType.CV_32F);
                    channels[3].ConvertTo(alphaF,MatType.CV_32F,1.0/255.0);
                    using var blended = new Mat();
                    Cv2.Multiply(srcF,alphaF,blended);
                    using var inv = new Mat();
                    Cv2.Subtract(new Scalar(1.0),alphaF,inv);
                    using var bg = new Mat();
                    Cv2.Multiply(inv,new Scalar(34.0),bg);
                    using var sum = new Mat();
                    Cv2.Add(blended,bg,sum);
                    var result = new Mat();
                    sum.ConvertTo(result,MatType.CV_8U);
                    return result;
                } finally {
                    foreach(var c in channels) c.Dispose();
                }
            }
            var outGray = new Mat();
            if(raw.Channels() == 3) Cv2.CvtColor(raw,outGray,ColorConversionCodes.BGR2GRAY);
            else raw.CopyTo(outGray);
            return outGray;
        }
    }

    static CachedPatch BuildPatchStats(Mat roi, RingMask rm, double minPatchNorm) {
        var patchP = new Mat();
        Cv2.CopyMakeBorder(roi, patchP, rm.Pad, rm.Pad, rm.Pad, rm.Pad, BorderTypes.Constant, new Scalar(34.0));
        using var sumP = new Mat();
        using var patchSq = new Mat();
        using var sumP2 = new Mat();
        using var meanSq = new Mat();
        using var varP = new Mat();
        using var stdP = new Mat();
        Cv2.MatchTemplate(patchP, rm.F32, sumP, TemplateMatchModes.CCorr);
        Cv2.Multiply(patchP, patchP, patchSq);
        Cv2.MatchTemplate(patchSq, rm.F32, sumP2, TemplateMatchModes.CCorr);
        Cv2.Multiply(sumP, sumP, meanSq, 1.0 / rm.Area);
        Cv2.Subtract(sumP2, meanSq, varP);
        Cv2.Max(varP, 0.0, varP);
        Cv2.Sqrt(varP, stdP);
        var validMask = new Mat();
        Cv2.Compare(stdP, minPatchNorm, validMask, CmpTypes.GE);
        int validCount = Cv2.CountNonZero(validMask);
        var safeStd = new Mat();
        Cv2.Max(stdP, 1e-5, safeStd);
        return new CachedPatch {
            PatchP = patchP,
            SafeStd = safeStd,
            ValidMask = validMask,
            ValidCount = validCount,
        };
    }

    static FloorPlan[] LoadFloors() {
        if(floors != null) return floors;
        lock(initLock) {
            if(floors != null) return floors;
            var list = new List<FloorPlan>();
            using var resource = typeof(Locator).Assembly.GetManifestResourceStream("floors.txt");
            if(resource != null) {
                using var reader = new StreamReader(resource);
                string line;
                while((line = reader.ReadLine()) != null) {
                    var parts = line.Trim().Split('|');
                    if(parts.Length != 6) continue;
                    list.Add(new FloorPlan {
                        Id = parts[0],
                        LocationId = parts[1],
                        X = double.Parse(parts[2],CultureInfo.InvariantCulture),
                        Y = double.Parse(parts[3],CultureInfo.InvariantCulture),
                        W = double.Parse(parts[4],CultureInfo.InvariantCulture),
                        H = double.Parse(parts[5],CultureInfo.InvariantCulture),
                    });
                }
            }
            floors = list.ToArray();
            return floors;
        }
    }

    static byte[] HashFileSha256(string path) {
        using var sha = System.Security.Cryptography.SHA256.Create();
        using var fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 16);
        return sha.ComputeHash(fs);
    }

    static bool TryLoadSiftCache(string mapPath, long mapLen, byte[] mapHash, out KeyPoint[] kps, Mat outDesc) {
        kps = null;
        try {
            var cachePath = SiftCachePath;
            if(!File.Exists(cachePath) || mapHash == null || mapHash.Length != 32) return false;
            using var fs = new FileStream(cachePath, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 16);
            using var br = new BinaryReader(fs);
            if(br.ReadUInt32() != SiftCacheMagic) return false;
            if(br.ReadInt64() != mapLen) return false;
            var savedHash = br.ReadBytes(32);
            if(savedHash.Length != 32 || !savedHash.SequenceEqual(mapHash)) return false;
            int count = br.ReadInt32();
            if(count <= 0 || count > 200000) return false;
            var arr = new KeyPoint[count];
            for(int i = 0; i < count; i++) {
                float x = br.ReadSingle();
                float y = br.ReadSingle();
                float size = br.ReadSingle();
                float angle = br.ReadSingle();
                float response = br.ReadSingle();
                int octave = br.ReadInt32();
                int classId = br.ReadInt32();
                arr[i] = new KeyPoint(x, y, size, angle, response, octave, classId);
            }
            int rows = br.ReadInt32();
            int cols = br.ReadInt32();
            int type = br.ReadInt32();
            if(rows != count || cols != 128 || type != (int)MatType.CV_32FC1) return false;
            int byteCount = rows * cols * 4;
            var raw = br.ReadBytes(byteCount);
            if(raw.Length != byteCount) return false;
            outDesc.Create(rows, cols, MatType.CV_32FC1);
            Marshal.Copy(raw, 0, outDesc.Data, byteCount);
            kps = arr;
            return true;
        } catch {
            return false;
        }
    }

    static void SaveSiftCache(long mapLen, byte[] mapHash, KeyPoint[] kps, Mat desc) {
        try {
            if(kps == null || desc == null || desc.Empty() || !desc.IsContinuous() || mapHash == null || mapHash.Length != 32) return;
            Directory.CreateDirectory(CacheDir);
            var target = SiftCachePath;
            var tmp = target + ".tmp";
            using(var fs = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 16))
            using(var bw = new BinaryWriter(fs)) {
                bw.Write(SiftCacheMagic);
                bw.Write(mapLen);
                bw.Write(mapHash);
                bw.Write(kps.Length);
                for(int i = 0; i < kps.Length; i++) {
                    var kp = kps[i];
                    bw.Write(kp.Pt.X);
                    bw.Write(kp.Pt.Y);
                    bw.Write(kp.Size);
                    bw.Write(kp.Angle);
                    bw.Write(kp.Response);
                    bw.Write(kp.Octave);
                    bw.Write(kp.ClassId);
                }
                bw.Write(desc.Rows);
                bw.Write(desc.Cols);
                bw.Write((int)desc.Type());
                int byteCount = desc.Rows * desc.Cols * 4;
                var raw = new byte[byteCount];
                Marshal.Copy(desc.Data, raw, 0, byteCount);
                bw.Write(raw);
            }
            if(File.Exists(target)) File.Delete(target);
            File.Move(tmp, target);
        } catch { }
    }

    static Point? LoadLastPos() {
        try {
            var p = LastPosPath;
            if(!File.Exists(p)) return null;
            var parts = File.ReadAllText(p).Trim().Split(',');
            if(parts.Length != 2) return null;
            int x = int.Parse(parts[0], CultureInfo.InvariantCulture);
            int y = int.Parse(parts[1], CultureInfo.InvariantCulture);
            if(x > 0 && x < 6144 && y > 0 && y < 4096) return new Point(x, y);
        } catch { }
        return null;
    }

    static void PersistLastPos(Point p) {
        long now = clock.ElapsedMilliseconds;
        if(lastSavedOutdoor.HasValue && now - lastPosSavedAt < 3000 &&
           Math.Abs(p.X - lastSavedOutdoor.Value.X) < 90 &&
           Math.Abs(p.Y - lastSavedOutdoor.Value.Y) < 90) return;
        lastSavedOutdoor = p;
        lastPosSavedAt = now;
        _ = Task.Run(() => {
            try {
                Directory.CreateDirectory(CacheDir);
                File.WriteAllText(LastPosPath, $"{p.X},{p.Y}");
            } catch { }
        });
    }

    static void EnsureGlobal() {
        if(landmarks != null && globalFlann != null) return;
        lock(initLock) {
            if(landmarks != null && globalFlann != null) return;
            Cv2.SetNumThreads(Math.Min(4, Math.Max(2, Environment.ProcessorCount / 2)));
            EnsureGateMasks();
            LoadFloors();
            if(sharedSift == null) sharedSift = SIFT.Create(0, 3, .02);
            if(localMatcher == null) localMatcher = new BFMatcher(NormTypes.L2);
            if(queryMask == null) {
                queryMask = new Mat(160, 160, MatType.CV_8UC1, Scalar.Black);
                Cv2.Circle(queryMask, new Point(80, 80), 72, Scalar.White, -1);
                Cv2.Circle(queryMask, new Point(80, 80), 16, Scalar.Black, -1);
            }
            var mapPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "silvernia.webp");
            if(map == null) map = Cv2.ImRead(mapPath, ImreadModes.Grayscale);
            if(landmarks == null) {
                var fi = new FileInfo(mapPath);
                var mapHash = HashFileSha256(mapPath);
                if(!TryLoadSiftCache(mapPath, fi.Length, mapHash, out var cachedKps, descriptors)) {
                    using var half = new Mat();
                    Cv2.Resize(map, half, new Size(3072, 2048), 0, 0, InterpolationFlags.Area);
                    lock(siftLock) sharedSift.DetectAndCompute(half, null, out cachedKps, descriptors);
                    var kpsToSave = cachedKps;
                    var descToSave = descriptors.Clone();
                    var lenToSave = fi.Length;
                    _ = Task.Run(() => {
                        using(descToSave) SaveSiftCache(lenToSave, mapHash, kpsToSave, descToSave);
                    });
                }
                landmarks = cachedKps;
            }
            if(globalFlann == null && !descriptors.Empty()) {
                var flann = new FlannBasedMatcher(new KDTreeIndexParams(4), new SearchParams(64));
                flann.Add(new[] { descriptors });
                flann.Train();
                globalFlann = flann;
            }
        }
    }

    public static void Warmup() {
        try {
            EnsureGlobal();
            var saved = LoadLastPos();
            if(saved.HasValue) {
                var features = new Mat();
                using var warmSift = SIFT.Create(0, 3, .02);
                var topLeft = BuildRegion(saved.Value, LocalRegionSize, features, out var local, warmSift);
                lock(cacheLock) {
                    if(localDescriptors == null) {
                        localDescriptors = features;
                        localLandmarks = local;
                        offset = topLeft;
                        origin = saved.Value;
                    } else {
                        features.Dispose();
                    }
                }
            }
            if(floors != null) {
                var rmWide = GetMask(false, wide: true);
                var rmHalf = GetMask(true);
                Parallel.ForEach(floors, f => {
                    if(f.IsLarge) f.EnsureFullPatch(true, rmHalf);
                    else f.EnsureFullPatch(false, rmWide);
                });
            }
        } catch { }
    }

    static Point BuildRegion(Point center, int size, Mat features, out KeyPoint[] local, SIFT customSift = null) {
        var topLeft = new Point(Math.Max(0, Math.Min(map.Width - size, center.X - size / 2)),
            Math.Max(0, Math.Min(map.Height - size, center.Y - size / 2)));
        using var region = new Mat(map, new Rect(topLeft.X, topLeft.Y, size, size));
        using var view = new Mat();
        Cv2.Resize(region, view, new Size(), 1 / MiniScale, 1 / MiniScale, InterpolationFlags.Area);
        if(customSift != null) {
            customSift.DetectAndCompute(view, null, out local, features);
        } else {
            lock(siftLock) sharedSift.DetectAndCompute(view, null, out local, features);
        }
        return topLeft;
    }

    static void UpdateLocalCache(Point center) {
        if(cachePrefetching) return;
        bool needBuild;
        lock(cacheLock) {
            needBuild = localDescriptors == null
                || Math.Abs(origin.X - center.X) >= LocalPrefetchDist
                || Math.Abs(origin.Y - center.Y) >= LocalPrefetchDist;
        }
        if(!needBuild) return;
        cachePrefetching = true;
        _ = Task.Run(() => {
            try {
                using var bgSift = SIFT.Create(0, 3, .02);
                var features = new Mat();
                var topLeft = BuildRegion(center, LocalRegionSize, features, out var local, bgSift);
                lock(cacheLock) {
                    localDescriptors?.Dispose();
                    localDescriptors = features;
                    localLandmarks = local;
                    offset = topLeft;
                    origin = center;
                }
            } catch {
            } finally {
                cachePrefetching = false;
            }
        });
    }

    // Ultra-fast (~2.5-4ms) sub-pixel outdoor frame-to-frame tracker using HUD-icon-masked half-scale NCC
    // around the last SIFT-anchored pose. Eliminates 25ms SIFT stutter and survives overlapping HUD icons.
    static (Point2d pos, double deg, double score)? TrackOutdoorFast(
        Mat miniGray, Mat outdoorMask, Point2d anchor, double anchorDeg) {
        const double worldPerPix = MiniScale * 2.0; // 2.74 world px per half-mini px
        const int searchRad = 14; // +-38 world px per 25ms tick
        int patchPix = FastRingSize + searchRad * 2; // 97x97
        int worldSpan = (int)Math.Ceiling(patchPix * worldPerPix);
        int wx0 = (int)Math.Floor(anchor.X - worldSpan * 0.5);
        int wy0 = (int)Math.Floor(anchor.Y - worldSpan * 0.5);
        if(wx0 < 0 || wy0 < 0 || wx0 + worldSpan >= map.Width || wy0 + worldSpan >= map.Height) return null;

        using var worldRoi = new Mat(map, new Rect(wx0, wy0, worldSpan, worldSpan));
        using var patchU8 = new Mat();
        Cv2.Resize(worldRoi, patchU8, new Size(patchPix, patchPix), 0, 0, InterpolationFlags.Area);
        using var patchF = new Mat();
        patchU8.ConvertTo(patchF, MatType.CV_32FC1);
        using var patchSq = new Mat();
        Cv2.Multiply(patchF, patchF, patchSq);

        using var sumP = new Mat();
        using var sumP2 = new Mat();
        using var meanSq = new Mat();
        using var varP = new Mat();
        using var stdP = new Mat();
        using var safeStd = new Mat();
        Cv2.MatchTemplate(patchF, fastRingF32, sumP, TemplateMatchModes.CCorr);
        Cv2.MatchTemplate(patchSq, fastRingF32, sumP2, TemplateMatchModes.CCorr);
        Cv2.Multiply(sumP, sumP, meanSq, 1.0 / fastRingArea);
        Cv2.Subtract(sumP2, meanSq, varP);
        Cv2.Max(varP, 0.0, varP);
        Cv2.Sqrt(varP, stdP);
        Cv2.Max(stdP, 1e-5, safeStd);

        using var rot8 = new Mat();
        using var rotMask = new Mat();
        using var rotMaskF = new Mat();
        using var rotF = new Mat();
        using var tZm = new Mat();
        using var cc = new Mat();
        using var ncc = new Mat();

        double bestScore = -1;
        double bestDeg = anchorDeg;
        Point bestLoc = default;
        Mat bestNcc = null;

        try {
            void Eval(double deg) {
                using var m = Cv2.GetRotationMatrix2D(new Point2f(80, 80), -deg, 0.5);
                m.Set(0, 2, m.At<double>(0, 2) + FastRingPad - 80);
                m.Set(1, 2, m.At<double>(1, 2) + FastRingPad - 80);
                Cv2.WarpAffine(miniGray, rot8, m, new Size(FastRingSize, FastRingSize), InterpolationFlags.Area);
                Cv2.WarpAffine(outdoorMask, rotMask, m, new Size(FastRingSize, FastRingSize), InterpolationFlags.Nearest);
                Cv2.BitwiseAnd(rotMask, fastRingU8, rotMask);
                double area = Cv2.CountNonZero(rotMask);
                if(area < fastRingArea * 0.40) return;
                rotMask.ConvertTo(rotMaskF, MatType.CV_32FC1, 1.0 / 255.0);
                double mu = Cv2.Mean(rot8, rotMask).Val0;
                rot8.ConvertTo(rotF, MatType.CV_32FC1);
                Cv2.Subtract(rotF, new Scalar(mu), rotF);
                Cv2.Multiply(rotF, rotMaskF, tZm);
                double normT = Cv2.Norm(tZm, NormTypes.L2);
                if(normT < 6.0 * Math.Sqrt(area)) return;

                double areaGain = Math.Min(1.12, Math.Sqrt(fastRingArea / area));
                Cv2.MatchTemplate(patchF, tZm, cc, TemplateMatchModes.CCorr);
                Cv2.Divide(cc, safeStd, ncc, areaGain / normT);
                Cv2.MinMaxLoc(ncc, out _, out double maxV, out _, out Point maxLoc);
                if(maxV > bestScore) {
                    bestScore = maxV;
                    bestDeg = deg;
                    bestLoc = maxLoc;
                    bestNcc?.Dispose();
                    bestNcc = ncc.Clone();
                }
            }

            for(int d = -8; d <= 8; d += 4) Eval(anchorDeg + d);
            if(bestScore < 0.62) return null;
            double mid = bestDeg;
            Eval(mid - 2);
            Eval(mid + 2);
            mid = bestDeg;
            Eval(mid - 1);
            Eval(mid + 1);
            if(bestScore < 0.72 || bestNcc == null) return null;

            // Parabolic sub-pixel interpolation around peak for silky-smooth sub-pixel accuracy.
            double sx = bestLoc.X, sy = bestLoc.Y;
            if(bestLoc.X > 0 && bestLoc.X < bestNcc.Cols - 1) {
                double l = bestNcc.At<float>(bestLoc.Y, bestLoc.X - 1);
                double c = bestNcc.At<float>(bestLoc.Y, bestLoc.X);
                double r = bestNcc.At<float>(bestLoc.Y, bestLoc.X + 1);
                double den = l - 2 * c + r;
                if(Math.Abs(den) > 1e-6) sx += Math.Max(-0.5, Math.Min(0.5, 0.5 * (l - r) / den));
            }
            if(bestLoc.Y > 0 && bestLoc.Y < bestNcc.Rows - 1) {
                double u = bestNcc.At<float>(bestLoc.Y - 1, bestLoc.X);
                double c = bestNcc.At<float>(bestLoc.Y, bestLoc.X);
                double d = bestNcc.At<float>(bestLoc.Y + 1, bestLoc.X);
                double den = u - 2 * c + d;
                if(Math.Abs(den) > 1e-6) sy += Math.Max(-0.5, Math.Min(0.5, 0.5 * (u - d) / den));
            }

            double wx = wx0 + ((sx + FastRingPad + 0.5) / patchPix) * worldSpan;
            double wy = wy0 + ((sy + FastRingPad + 0.5) / patchPix) * worldSpan;
            return (new Point2d(wx, wy), NormalizeDeg(bestDeg), bestScore);
        } finally {
            bestNcc?.Dispose();
        }
    }

    // Wide local outdoor NCC fallback (~12-25ms) when SIFT fails because of dense HUD icons,
    // glowing quest rings, or motion blur. Strictly gated by HasMiniBezel so menus/combat never match.
    static (Point2d pos, double deg, double score)? TrackOutdoorLocalNcc(
        Mat miniGray, Mat outdoorMask, Point2d anchor, double? anchorDeg) {
        const double worldPerPix = MiniScale * 2.0; // 2.74 world px per half-mini px
        const int radiusW = 220;
        int wx0 = Math.Max(0, (int)Math.Floor(anchor.X - radiusW - FastRingPad * worldPerPix));
        int wy0 = Math.Max(0, (int)Math.Floor(anchor.Y - radiusW - FastRingPad * worldPerPix));
        int wx1 = Math.Min(map.Width, (int)Math.Ceiling(anchor.X + radiusW + FastRingPad * worldPerPix));
        int wy1 = Math.Min(map.Height, (int)Math.Ceiling(anchor.Y + radiusW + FastRingPad * worldPerPix));
        int worldW = wx1 - wx0, worldH = wy1 - wy0;
        int patchW = (int)Math.Round(worldW / worldPerPix);
        int patchH = (int)Math.Round(worldH / worldPerPix);
        if(patchW <= FastRingSize + 4 || patchH <= FastRingSize + 4) return null;

        using var worldRoi = new Mat(map, new Rect(wx0, wy0, worldW, worldH));
        using var patchU8 = new Mat();
        Cv2.Resize(worldRoi, patchU8, new Size(patchW, patchH), 0, 0, InterpolationFlags.Area);
        using var patchF = new Mat();
        patchU8.ConvertTo(patchF, MatType.CV_32FC1);
        using var patchSq = new Mat();
        Cv2.Multiply(patchF, patchF, patchSq);

        using var sumP = new Mat();
        using var sumP2 = new Mat();
        using var meanSq = new Mat();
        using var varP = new Mat();
        using var stdP = new Mat();
        using var safeStd = new Mat();
        Cv2.MatchTemplate(patchF, fastRingF32, sumP, TemplateMatchModes.CCorr);
        Cv2.MatchTemplate(patchSq, fastRingF32, sumP2, TemplateMatchModes.CCorr);
        Cv2.Multiply(sumP, sumP, meanSq, 1.0 / fastRingArea);
        Cv2.Subtract(sumP2, meanSq, varP);
        Cv2.Max(varP, 0.0, varP);
        Cv2.Sqrt(varP, stdP);
        Cv2.Max(stdP, 1e-5, safeStd);

        using var rot8 = new Mat();
        using var rotMask = new Mat();
        using var rotMaskF = new Mat();
        using var rotF = new Mat();
        using var tZm = new Mat();
        using var cc = new Mat();
        using var ncc = new Mat();

        double bestScore = -1;
        double bestDeg = 0;
        Point bestLoc = default;

        void Eval(double deg) {
            using var m = Cv2.GetRotationMatrix2D(new Point2f(80, 80), -deg, 0.5);
            m.Set(0, 2, m.At<double>(0, 2) + FastRingPad - 80);
            m.Set(1, 2, m.At<double>(1, 2) + FastRingPad - 80);
            Cv2.WarpAffine(miniGray, rot8, m, new Size(FastRingSize, FastRingSize), InterpolationFlags.Area);
            Cv2.WarpAffine(outdoorMask, rotMask, m, new Size(FastRingSize, FastRingSize), InterpolationFlags.Nearest);
            Cv2.BitwiseAnd(rotMask, fastRingU8, rotMask);
            double area = Cv2.CountNonZero(rotMask);
            if(area < fastRingArea * 0.40) return;
            rotMask.ConvertTo(rotMaskF, MatType.CV_32FC1, 1.0 / 255.0);
            double mu = Cv2.Mean(rot8, rotMask).Val0;
            rot8.ConvertTo(rotF, MatType.CV_32FC1);
            Cv2.Subtract(rotF, new Scalar(mu), rotF);
            Cv2.Multiply(rotF, rotMaskF, tZm);
            double normT = Cv2.Norm(tZm, NormTypes.L2);
            if(normT < 6.0 * Math.Sqrt(area)) return;

            double areaGain = Math.Min(1.12, Math.Sqrt(fastRingArea / area));
            Cv2.MatchTemplate(patchF, tZm, cc, TemplateMatchModes.CCorr);
            Cv2.Divide(cc, safeStd, ncc, areaGain / normT);
            Cv2.MinMaxLoc(ncc, out _, out double maxV, out _, out Point maxLoc);
            if(maxV > bestScore) {
                bestScore = maxV;
                bestDeg = deg;
                bestLoc = maxLoc;
            }
        }

        if(anchorDeg.HasValue) {
            for(int d = -60; d <= 60; d += 6) Eval(anchorDeg.Value + d);
        }
        if(bestScore < 0.74) {
            for(int d = 0; d < 360; d += 6) Eval(d);
        }
        if(bestScore < 0.60) return null;
        double mid = bestDeg;
        for(int d = -4; d <= 4; d += 2) if(d != 0) Eval(mid + d);
        if(bestScore < 0.66) return null;

        double wx = wx0 + ((bestLoc.X + FastRingPad + 0.5) / patchW) * worldW;
        double wy = wy0 + ((bestLoc.Y + FastRingPad + 0.5) / patchH) * worldH;
        return (new Point2d(wx, wy), NormalizeDeg(bestDeg), bestScore);
    }

    public static byte[] TestFrame(int x = 4008,int y = 1148) {
        using var mapImg = Cv2.ImRead(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"silvernia.webp"),ImreadModes.Grayscale);
        using var transform = Cv2.GetRotationMatrix2D(new Point2f(x,y),63,1/1.37);
        transform.Set(0,2,transform.At<double>(0,2)-x+80);
        transform.Set(1,2,transform.At<double>(1,2)-y+80);
        using var frame = new Mat();
        Cv2.WarpAffine(mapImg,frame,transform,new Size(160,160));
        Cv2.Circle(frame,new Point(80,80),12,Scalar.White,-1);
        Cv2.ImEncode(".png",frame,out var bytes);
        return bytes;
    }

    static (double score, Point pos, int deg) MatchFloorNcc(
        Mat mini, Mat cleanMask, FloorPlan floor, bool half, Point? center, double radiusW, int? hintDeg,
        bool singleAngle = false, int maxAngleSpan = 48, bool allowFull360Fallback = true, double minMiniStd = -1) {
        var src = floor.Ensure(half);
        if(src == null || src.Empty()) return (-1, default, 0);
        // Always use full-rim 55px ring at 1x so walls/pillars at the minimap edge (r=64..74) stay visible!
        bool wide = !half;
        var rm = GetMask(half, wide);

        int ix0 = 0, iy0 = 0, ix1 = src.Width, iy1 = src.Height;
        bool useFullCache = !(center.HasValue && radiusW > 0);
        if(!useFullCache) {
            double rx0 = Math.Max(floor.X, center.Value.X - radiusW);
            double ry0 = Math.Max(floor.Y, center.Value.Y - radiusW);
            double rx1 = Math.Min(floor.X + floor.W, center.Value.X + radiusW);
            double ry1 = Math.Min(floor.Y + floor.H, center.Value.Y + radiusW);
            if(rx1 <= rx0 || ry1 <= ry0) return (-1, default, 0);
            ix0 = Math.Max(0, (int)Math.Floor((rx0 - floor.X) / floor.W * src.Width));
            iy0 = Math.Max(0, (int)Math.Floor((ry0 - floor.Y) / floor.H * src.Height));
            ix1 = Math.Min(src.Width, (int)Math.Ceiling((rx1 - floor.X) / floor.W * src.Width));
            iy1 = Math.Min(src.Height, (int)Math.Ceiling((ry1 - floor.Y) / floor.H * src.Height));
            if(ix1 - ix0 < 4 || iy1 - iy0 < 4) return (-1, default, 0);
            if(ix0 == 0 && iy0 == 0 && ix1 == src.Width && iy1 == src.Height) useFullCache = true;
        }

        CachedPatch stats;
        bool ownsStats = false;
        if(useFullCache) {
            stats = floor.EnsureFullPatch(half, rm);
            if(stats == null || stats.ValidCount == 0) return (-1, default, 0);
        } else {
            using var roi = new Mat(src, new Rect(ix0, iy0, ix1 - ix0, iy1 - iy0));
            stats = BuildPatchStats(roi, rm, minMiniStd > 0 ? minMiniStd * Math.Sqrt(rm.Area) : (floor.IsLarge ? rm.MinPatchNorm : rm.MinSmallPatchNorm));
            ownsStats = true;
        }

        try {
            if(stats.ValidCount == 0) return (-1, default, 0);
            double scale = IndoorWorldPerMini * rm.Ppw;
            double reqStd = minMiniStd > 0 ? minMiniStd : (wide ? 2.8 : 3.8);
            using var rot8 = new Mat();
            using var rotMask = new Mat();
            using var rotMaskF = new Mat();
            using var rotF = new Mat();
            using var tZm = new Mat();
            using var cc = new Mat();
            using var ncc = new Mat();
            bool lowContrast = false;

            (double score, Point loc) Eval(int deg) {
                if(lowContrast) return (-1, default);
                using var m = Cv2.GetRotationMatrix2D(new Point2f(80, 80), deg, scale);
                m.Set(0, 2, m.At<double>(0, 2) + rm.Pad - 80);
                m.Set(1, 2, m.At<double>(1, 2) + rm.Pad - 80);
                Cv2.WarpAffine(mini, rot8, m, new Size(rm.Size, rm.Size), InterpolationFlags.Area);
                Mat effMask = rm.U8;
                Mat effMaskF = rm.F32;
                double area = rm.Area;
                if(cleanMask != null) {
                    Cv2.WarpAffine(cleanMask, rotMask, m, new Size(rm.Size, rm.Size), InterpolationFlags.Nearest);
                    Cv2.BitwiseAnd(rotMask, rm.U8, rotMask);
                    double maskedArea = Cv2.CountNonZero(rotMask);
                    if(maskedArea >= rm.Area * 0.42 && maskedArea < rm.Area - 2) {
                        effMask = rotMask;
                        rotMask.ConvertTo(rotMaskF, MatType.CV_32FC1, 1.0 / 255.0);
                        effMaskF = rotMaskF;
                        area = maskedArea;
                    }
                }
                double mu = Cv2.Mean(rot8, effMask).Val0;
                rot8.ConvertTo(rotF, MatType.CV_32FC1);
                Cv2.Subtract(rotF, new Scalar(mu), rotF);
                Cv2.Multiply(rotF, effMaskF, tZm);
                double normT = Cv2.Norm(tZm, NormTypes.L2);
                if(normT < reqStd * Math.Sqrt(area)) { lowContrast = true; return (-1, default); }
                double areaGain = Math.Min(1.12, Math.Sqrt(rm.Area / area));
                Cv2.MatchTemplate(stats.PatchP, tZm, cc, TemplateMatchModes.CCorr);
                Cv2.Divide(cc, stats.SafeStd, ncc, areaGain / normT);
                Cv2.MinMaxLoc(ncc, out _, out double maxV, out _, out Point maxLoc, stats.ValidMask);
                return (maxV, maxLoc);
            }

            double bestScore = -1;
            int bestDeg = 0;
            Point bestLoc = default;
            void TryAngle(int deg) {
                var r = Eval(deg);
                if(r.score > bestScore) { bestScore = r.score; bestDeg = deg; bestLoc = r.loc; }
            }

            int coarseStep = half ? 12 : (floor.IsLarge || floor.IsSewer ? 6 : 4);
            int fineSpan = half ? 6 : (coarseStep - 1);
            int fineStep = half ? 2 : 1;

            if(singleAngle && hintDeg.HasValue) {
                TryAngle(hintDeg.Value);
            } else if(hintDeg.HasValue) {
                for(int d = hintDeg.Value - maxAngleSpan; d <= hintDeg.Value + maxAngleSpan && !lowContrast; d += coarseStep) TryAngle(d);
                int mid = bestDeg;
                for(int d = mid - fineSpan; d <= mid + fineSpan && !lowContrast; d += fineStep) if(d != mid) TryAngle(d);
                if(allowFull360Fallback && !lowContrast && bestScore < 0.78) {
                    for(int d = 0; d < 360 && !lowContrast; d += coarseStep) TryAngle(d);
                    mid = bestDeg;
                    for(int d = mid - fineSpan; d <= mid + fineSpan && !lowContrast; d += fineStep) if(d != mid) TryAngle(d);
                }
            } else if(half) {
                for(int d = 0; d < 360 && !lowContrast; d += 12) TryAngle(d);
            } else {
                for(int d = 0; d < 360 && !lowContrast; d += coarseStep) TryAngle(d);
                int mid = bestDeg;
                for(int d = mid - fineSpan; d <= mid + fineSpan && !lowContrast; d += fineStep) if(d != mid) TryAngle(d);
            }

            if(bestScore <= 0) return (-1, default, 0);
            int wx = (int)Math.Round(floor.X + ((ix0 + bestLoc.X) / (double)src.Width) * floor.W);
            int wy = (int)Math.Round(floor.Y + ((iy0 + bestLoc.Y) / (double)src.Height) * floor.H);
            int normDeg = ((bestDeg % 360) + 360) % 360;
            return (bestScore, new Point(wx, wy), normDeg);
        } finally {
            if(ownsStats) {
                stats.PatchP.Dispose();
                stats.SafeStd.Dispose();
                stats.ValidMask.Dispose();
            }
        }
    }

    static readonly System.Diagnostics.Stopwatch clock = System.Diagnostics.Stopwatch.StartNew();
    static long nextGlobal, nextGlobalIndoor;

    public readonly struct LiveResult {
        public readonly Point2d? Position;
        public readonly string FloorId;
        public readonly double? HeadingDeg;
        public readonly bool Strong;

        public LiveResult(Point2d? position, string floorId, double? headingDeg, bool strong) {
            Position = position;
            FloorId = floorId;
            HeadingDeg = headingDeg;
            Strong = strong;
        }
    }

    public static Mat BitmapToBgr(Bitmap bmp) {
        var rect = new Rectangle(0, 0, bmp.Width, bmp.Height);
        var data = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
        try {
            var mat = new Mat(bmp.Height, bmp.Width, MatType.CV_8UC3);
            int rowBytes = bmp.Width * 3;
            int stride = Math.Abs(data.Stride);
            if(stride == rowBytes && data.Stride > 0 && mat.IsContinuous()) {
                var buf = new byte[rowBytes * bmp.Height];
                Marshal.Copy(data.Scan0, buf, 0, buf.Length);
                Marshal.Copy(buf, 0, mat.Data, buf.Length);
            } else {
                var row = new byte[rowBytes];
                int step = (int)mat.Step();
                for(int y = 0; y < bmp.Height; y++) {
                    Marshal.Copy(IntPtr.Add(data.Scan0, y * data.Stride), row, 0, rowBytes);
                    Marshal.Copy(row, 0, IntPtr.Add(mat.Data, y * step), rowBytes);
                }
            }
            return mat;
        } finally {
            bmp.UnlockBits(data);
        }
    }

    public static Point? Locate(byte[] imageBytes, bool tracking = false) => LocateFloor(imageBytes, tracking).position;

    public static (Point? position, string floorId) LocateFloor(byte[] imageBytes, bool tracking = false) {
        using var frameBgr = Cv2.ImDecode(imageBytes, ImreadModes.Color);
        if(frameBgr.Empty()) return (null, null);
        var res = LocateMat(frameBgr, tracking);
        if(!res.Position.HasValue) return (null, res.FloorId);
        return (new Point((int)Math.Round(res.Position.Value.X), (int)Math.Round(res.Position.Value.Y)), res.FloorId);
    }

    static (FloorPlan floor, double score, Point pos, int deg) MatchLocationGroup(
        Mat mini, Mat cleanMask, FloorPlan[] locFloors, Point? nearPt, double minBuilding, double minLarge) {
        if(locFloors[0].IsLarge) {
            var coarse = MatchFloorNcc(mini, cleanMask, locFloors[0], true, nearPt, nearPt.HasValue ? 240 : 0, null);
            double coarseMin = nearPt.HasValue ? 0.58 : 0.62;
            if(coarse.score >= coarseMin) {
                var fine = MatchFloorNcc(mini, cleanMask, locFloors[0], false, coarse.pos, nearPt.HasValue ? 55 : 85, coarse.deg);
                if(fine.score >= minLarge) {
                    var winner = locFloors[0];
                    var winHit = fine;
                    for(int i = 1; i < locFloors.Length; i++) {
                        var sib = MatchFloorNcc(mini, cleanMask, locFloors[i], false, fine.pos, 16, fine.deg, singleAngle: true);
                        if(sib.score > winHit.score + 0.03) { winner = locFloors[i]; winHit = sib; }
                    }
                    return (winner, winHit.score, winHit.pos, winHit.deg);
                }
            }
            return (null, -1, default, 0);
        }
        FloorPlan best = null;
        (double score, Point pos, int deg) bestHit = (-1, default, 0);
        foreach(var floor in locFloors) {
            var hit = MatchFloorNcc(mini, cleanMask, floor, false, nearPt.HasValue && floor.IsSewer ? nearPt : (Point?)null, nearPt.HasValue && floor.IsSewer ? 260 : 0, null);
            if(hit.score < minBuilding && nearPt.HasValue && floor.IsSewer) {
                hit = MatchFloorNcc(mini, cleanMask, floor, false, null, 0, null);
            }
            if(hit.score >= minBuilding && hit.score > bestHit.score) {
                best = floor;
                bestHit = hit;
            }
        }
        return (best, bestHit.score, bestHit.pos, bestHit.deg);
    }

    public static LiveResult LocateMat(Mat frameBgr, bool tracking = false) {
        if(frameBgr == null || frameBgr.Empty()) return default;
        EnsureGlobal();
        using var miniBgr = frameBgr.Width == 160 && frameBgr.Height == 160
            ? frameBgr.Clone()
            : new Mat();
        if(miniBgr.Empty()) Cv2.Resize(frameBgr, miniBgr, new Size(160, 160), 0, 0, InterpolationFlags.Area);
        using var mini = new Mat();
        Cv2.CvtColor(miniBgr, mini, ColorConversionCodes.BGR2GRAY);
        bool indoorMini = LooksIndoorMini(miniBgr, mini, out var chromaMat);
        using var indoorMask = indoorMini ? BuildIndoorCleanMask(mini, chromaMat) : null;
        chromaMat?.Dispose();
        // Always build outdoorMask when outdoors (even over grey rooftops that look low-chroma)
        // so TrackOutdoorFast / SIFT / TrackOutdoorLocalNcc never turn off on stone plazas or Quadric Emporium!
        using var outdoorMask = currentFloor == null || !indoorMini ? BuildOutdoorCleanMask(miniBgr, mini) : null;
        var allFloors = LoadFloors();

        // 0. Ultra-fast (~3ms) outdoor frame-to-frame tracker when actively moving outdoors.
        // Runs even over low-chroma grey rooftops; fails cleanly (<0.72) the moment player enters a real floorplan.
        if(tracking && currentFloor == null && lastOutdoor.HasValue && lastOutdoorDeg.HasValue && fastTrackStreak < 18) {
            var fast = TrackOutdoorFast(mini, outdoorMask, lastOutdoor.Value, lastOutdoorDeg.Value);
            if(fast.HasValue) {
                fastTrackStreak++;
                lastOutdoor = fast.Value.pos;
                lastOutdoorDeg = fast.Value.deg;
                var rounded = new Point((int)Math.Round(fast.Value.pos.X), (int)Math.Round(fast.Value.pos.Y));
                UpdateLocalCache(rounded);
                PersistLastPos(rounded);
                return new LiveResult(fast.Value.pos, null, fast.Value.deg, true);
            }
        }
        fastTrackStreak = 0;

        // 1. If already indoors and the minimap is a real indoor map, track current/sibling floors first
        //    using tight physical continuity (prevents 80px symmetric room jumps and clinic hijacks!).
        double currentBestScore = -1;
        if(currentFloor != null && indoorMini) {
            (double score, Point pos, int deg) stay = (-1, default, 0);
            bool stayOk = false;

            if(lastFloorPos.HasValue) {
                // Stage 1A: Tight physical radius (36px) & tight heading (+-42deg) first -> zero room jumps!
                var tight = MatchFloorNcc(mini, indoorMask, currentFloor, false, lastFloorPos, 36, lastFloorDeg,
                    maxAngleSpan: 42, allowFull360Fallback: false, minMiniStd: 2.0);
                currentBestScore = Math.Max(currentBestScore, tight.score);
                if(tight.score >= TightStayMinScore) {
                    stay = tight;
                    stayOk = true;
                }
                // If camera spun rapidly (>42deg in one step), still check full 360deg inside the tight 36px box.
                if(!stayOk) {
                    var tightSpin = MatchFloorNcc(mini, indoorMask, currentFloor, false, lastFloorPos, 36, null,
                        minMiniStd: 2.2);
                    currentBestScore = Math.Max(currentBestScore, tightSpin.score);
                    if(tightSpin.score >= TightStayMinScore + 0.04) {
                        stay = tightSpin;
                        stayOk = true;
                    }
                }
                // Stage 1B: Medium recovery radius (95px) after running during a brief drop, requiring high confidence.
                if(!stayOk) {
                    var med = MatchFloorNcc(mini, indoorMask, currentFloor, false, lastFloorPos, 95, lastFloorDeg,
                        maxAngleSpan: 60, allowFull360Fallback: true, minMiniStd: 2.4);
                    currentBestScore = Math.Max(currentBestScore, med.score);
                    if(med.score >= MediumStayMinScore) {
                        stay = med;
                        stayOk = true;
                    }
                }
            }
            // Stage 1C: Full current-floor recovery if we missed >=2 frames (e.g. after combat/map screen) or have no lastFloorPos.
            if(!stayOk && (!lastFloorPos.HasValue || indoorMissStreak >= 1)) {
                var full = currentFloor.IsLarge
                    ? MatchFloorNcc(mini, indoorMask, currentFloor, false, lastFloorPos, 260, null)
                    : MatchFloorNcc(mini, indoorMask, currentFloor, false, null, 0, null);
                currentBestScore = Math.Max(currentBestScore, full.score);
                if(full.score >= WideStayMinScore) {
                    stay = full;
                    stayOk = true;
                }
            }

            if(stayOk) {
                var winner = currentFloor;
                var winHit = stay;
                if(stay.score < 0.96) {
                    foreach(var sibling in allFloors.Where(f => f != currentFloor && f.LocationId == currentFloor.LocationId)) {
                        var sib = !currentFloor.IsLarge && !currentFloor.IsSewer && stay.score < 0.90
                            ? MatchFloorNcc(mini, indoorMask, sibling, false, null, 0, lastFloorDeg)
                            : MatchFloorNcc(mini, indoorMask, sibling, false, stay.pos, 16, stay.deg, singleAngle: true);
                        if(sib.score >= 0.68 && sib.score > winHit.score + 0.03) {
                            winner = sibling;
                            winHit = sib;
                        }
                    }
                }
                currentFloor = winner;
                lastFloorPos = winHit.pos;
                lastFloorDeg = winHit.deg;
                indoorMissStreak = 0;
                return new LiveResult(new Point2d(winHit.pos.X, winHit.pos.Y), winner.Id, NormalizeDeg(-winHit.deg), true);
            }
            FloorPlan bestSib = null;
            (double score, Point pos, int deg) bestSibHit = (-1, default, 0);
            foreach(var sibling in allFloors.Where(f => f != currentFloor && f.LocationId == currentFloor.LocationId)) {
                var moved = MatchFloorNcc(mini, indoorMask, sibling, false, sibling.IsLarge ? lastFloorPos : (Point?)null, sibling.IsLarge ? 130 : 0, lastFloorDeg);
                double need = sibling.IsLarge ? EnterLargeMinScore : EnterBuildingMinScore;
                if(moved.score >= need && moved.score > bestSibHit.score) {
                    bestSib = sibling;
                    bestSibHit = moved;
                }
            }
            if(bestSib != null) {
                currentFloor = bestSib;
                lastFloorPos = bestSibHit.pos;
                lastFloorDeg = bestSibHit.deg;
                indoorMissStreak = 0;
                return new LiveResult(new Point2d(bestSibHit.pos.X, bestSibHit.pos.Y), bestSib.Id, NormalizeDeg(-bestSibHit.deg), true);
            }
            indoorMissStreak++;
        }

        // 1b. If user manually selected a floor on the map, check that location immediately (~15-30ms).
        var manualId = hintFloorId;
        if(indoorMini && manualId != null) {
            var manualFloor = allFloors.FirstOrDefault(f => f.Id == manualId);
            if(manualFloor != null && manualFloor != currentFloor) {
                var grp = allFloors.Where(f => f.LocationId == manualFloor.LocationId).ToArray();
                var hit = MatchLocationGroup(mini, indoorMask, grp, null, EnterBuildingMinScore, EnterLargeMinScore);
                if(hit.floor != null) {
                    currentFloor = hit.floor;
                    lastFloorPos = hit.pos;
                    lastFloorDeg = hit.deg;
                    indoorMissStreak = 0;
                    return new LiveResult(new Point2d(hit.pos.X, hit.pos.Y), hit.floor.Id, NormalizeDeg(-hit.deg), true);
                }
            }
        }

        using var query = new Mat();
        KeyPoint[] points;
        lock(siftLock) sharedSift.DetectAndCompute(mini, outdoorMask ?? queryMask, out points, query);

        // 2. Try fast outdoor local SIFT cache (~6-12ms).
        Point2d? answer = null;
        double? heading = null;
        bool strong = false;
        if(points.Length >= 8) {
            Mat locDesc;
            KeyPoint[] locKps;
            Point locOffset;
            lock(cacheLock) {
                locDesc = localDescriptors?.Clone();
                locKps = localLandmarks;
                locOffset = offset;
            }
            if(locDesc != null) {
                using(locDesc) {
                    if(locKps != null && locKps.Length >= 10) {
                        answer = Match(query, points, locDesc, locKps, MiniScale, locOffset, useFlann: false, isLocal: true,
                            out _, out heading, out strong);
                    }
                }
            }
        }
        if(answer.HasValue) {
            currentFloor = null;
            lastFloorPos = null;
            lastFloorDeg = null;
            indoorMissStreak = 0;
            lastOutdoor = answer;
            lastOutdoorDeg = heading;
            var rounded = new Point((int)Math.Round(answer.Value.X), (int)Math.Round(answer.Value.Y));
            UpdateLocalCache(rounded);
            PersistLastPos(rounded);
            return new LiveResult(answer, null, heading, strong);
        }

        // Hysteresis: while locked inside an indoor location, refuse to jump to a DIFFERENT building/sewer
        // until currentFloor has failed for >= SwitchLocationMissStreak consecutive frames!
        bool allowOtherLocation = currentFloor == null || indoorMissStreak >= SwitchLocationMissStreak;
        double otherMinBuild = currentFloor == null ? EnterBuildingMinScore : SwitchLocationMinScore;
        double otherMinLarge = currentFloor == null ? EnterLargeMinScore : SwitchLocationMinScore;

        // 3. Just entered a building/sewer near the last outdoor position: check nearby floors on equal footing.
        if(indoorMini && allowOtherLocation && lastOutdoor.HasValue) {
            var lastPt = new Point((int)Math.Round(lastOutdoor.Value.X), (int)Math.Round(lastOutdoor.Value.Y));
            var nearGroups = allFloors
                .Where(f => f != currentFloor && (currentFloor == null || f.LocationId != currentFloor.LocationId) && f.Near(lastOutdoor.Value, 240))
                .GroupBy(f => f.LocationId)
                .Select(g => g.ToArray())
                .ToArray();
            if(nearGroups.Length > 0) {
                object bestLock = new object();
                FloorPlan bestEnter = null;
                (double score, Point pos, int deg) bestEnterHit = (-1, default, 0);
                Parallel.ForEach(nearGroups, grp => {
                    var hit = MatchLocationGroup(mini, indoorMask, grp, lastPt, otherMinBuild, otherMinLarge);
                    if(hit.floor != null) {
                        lock(bestLock) {
                            if(hit.score > bestEnterHit.score) {
                                bestEnter = hit.floor;
                                bestEnterHit = (hit.score, hit.pos, hit.deg);
                            }
                        }
                    }
                });
                if(bestEnter != null && (currentFloor == null || bestEnterHit.score >= currentBestScore + 0.08)) {
                    currentFloor = bestEnter;
                    lastFloorPos = bestEnterHit.pos;
                    lastFloorDeg = bestEnterHit.deg;
                    indoorMissStreak = 0;
                    return new LiveResult(new Point2d(bestEnterHit.pos.X, bestEnterHit.pos.Y), bestEnter.Id, NormalizeDeg(-bestEnterHit.deg), true);
                }
            }
        }

        // 4. Rate-limited global search (FLANN outdoor first, then parallel global indoor scan).
        if(!tracking || clock.ElapsedMilliseconds >= nextGlobal) {
            if(points.Length >= 10) {
                answer = Match(query, points, descriptors, landmarks, 2, default, useFlann: true, isLocal: false,
                    out var candidate, out heading, out strong);
                if(!answer.HasValue && candidate.HasValue) {
                    using var details = new Mat();
                    var candPt = new Point((int)Math.Round(candidate.Value.X), (int)Math.Round(candidate.Value.Y));
                    var start = BuildRegion(candPt, 320, details, out var local);
                    if(local.Length >= 10) {
                        var verified = Match(query, points, details, local, MiniScale, start, useFlann: false, isLocal: false,
                            out _, out var vHead, out var vStrong);
                        if(verified.HasValue && Math.Abs(verified.Value.X - candidate.Value.X) <= 6 &&
                           Math.Abs(verified.Value.Y - candidate.Value.Y) <= 6) {
                            answer = verified;
                            heading = vHead;
                            strong = vStrong;
                        }
                    }
                }
            }
            if(answer.HasValue) {
                nextGlobal = 0;
                currentFloor = null;
                lastFloorPos = null;
                lastFloorDeg = null;
                indoorMissStreak = 0;
                lastOutdoor = answer;
                lastOutdoorDeg = heading;
                var rounded = new Point((int)Math.Round(answer.Value.X), (int)Math.Round(answer.Value.Y));
                UpdateLocalCache(rounded);
                PersistLastPos(rounded);
                return new LiveResult(answer, null, heading, strong);
            }
            if(indoorMini && allowOtherLocation && (!tracking || clock.ElapsedMilliseconds >= nextGlobalIndoor)) {
                var groups = allFloors
                    .GroupBy(f => f.LocationId)
                    .Select(g => g.ToArray())
                    .ToArray();
                object bestLock = new object();
                FloorPlan bestGlobal = null;
                (double score, Point pos, int deg) bestGlobalHit = (-1, default, 0);
                double gBuild = currentFloor == null ? GlobalBuildingMinScore : SwitchLocationMinScore;
                double gLarge = currentFloor == null ? GlobalLargeMinScore : SwitchLocationMinScore;
                Parallel.ForEach(groups, grp => {
                    var filtered = grp[0].IsLarge
                        ? grp
                        : grp.Where(f => f != currentFloor && !(lastOutdoor.HasValue && f.Near(lastOutdoor.Value, 240))).ToArray();
                    if(filtered.Length == 0) return;
                    var hit = MatchLocationGroup(mini, indoorMask, filtered, null, gBuild, gLarge);
                    if(hit.floor != null) {
                        lock(bestLock) {
                            if(hit.score > bestGlobalHit.score) {
                                bestGlobal = hit.floor;
                                bestGlobalHit = (hit.score, hit.pos, hit.deg);
                            }
                        }
                    }
                });
                if(bestGlobal != null && (currentFloor == null || bestGlobal.LocationId == currentFloor.LocationId || bestGlobalHit.score >= currentBestScore + 0.08)) {
                    nextGlobal = 0;
                    nextGlobalIndoor = 0;
                    currentFloor = bestGlobal;
                    lastFloorPos = bestGlobalHit.pos;
                    lastFloorDeg = bestGlobalHit.deg;
                    indoorMissStreak = 0;
                    return new LiveResult(new Point2d(bestGlobalHit.pos.X, bestGlobalHit.pos.Y), bestGlobal.Id, NormalizeDeg(-bestGlobalHit.deg), true);
                }
                nextGlobalIndoor = clock.ElapsedMilliseconds + 550;
            }
            nextGlobal = clock.ElapsedMilliseconds + 200;
        }

        // 5. Outdoor HUD-icon-masked local NCC fallback when SIFT misses due to dense map icons / quest rings
        //    (runs even over grey rooftops so Quadric Emporium & stone plazas never drop outdoor lock).
        if(currentFloor == null && lastOutdoor.HasValue && HasMiniBezel(mini)) {
            var localNcc = TrackOutdoorLocalNcc(mini, outdoorMask, lastOutdoor.Value, lastOutdoorDeg);
            if(localNcc.HasValue) {
                lastOutdoor = localNcc.Value.pos;
                lastOutdoorDeg = localNcc.Value.deg;
                var rounded = new Point((int)Math.Round(localNcc.Value.pos.X), (int)Math.Round(localNcc.Value.pos.Y));
                UpdateLocalCache(rounded);
                PersistLastPos(rounded);
                return new LiveResult(localNcc.Value.pos, null, localNcc.Value.deg, localNcc.Value.score >= 0.78);
            }
        }
        return default;
    }

    static double NormalizeDeg(double deg) {
        double d = deg % 360.0;
        return d < 0 ? d + 360.0 : d;
    }

    static Point2d? Match(
        Mat query, KeyPoint[] points, Mat desc, KeyPoint[] targetLandmarks, double ratio, Point topLeft,
        bool useFlann, bool isLocal, out Point2d? candidate, out double? headingDeg, out bool strong) {
        candidate = null;
        headingDeg = null;
        strong = false;
        if(query.Empty() || query.Rows < 4 || desc == null || desc.Empty() || targetLandmarks.Length < 4) return null;

        DMatch[][] rawMatches = useFlann && globalFlann != null
            ? globalFlann.KnnMatch(query, 2)
            : localMatcher.KnnMatch(query, desc, 2);

        var pairs = rawMatches
            .Where(p => p.Length == 2 && p[0].Distance < .82 * p[1].Distance)
            .Select(p => p[0])
            .GroupBy(p => p.TrainIdx)
            .Select(g => g.OrderBy(m => m.Distance).First())
            .ToArray();
        if(pairs.Length < 4) return null;

        using var src = InputArray.Create(pairs.Select(p => points[p.QueryIdx].Pt - new Point2f(80, 80)).ToArray());
        using var dst = InputArray.Create(pairs.Select(p => targetLandmarks[p.TrainIdx].Pt).ToArray());
        using var inliers = new Mat();
        using var transform = Cv2.EstimateAffinePartial2D(src, dst, inliers, RobustEstimationAlgorithms.RANSAC, 4 / ratio);
        if(transform.Empty()) return null;

        double a = transform.At<double>(0, 0), b = transform.At<double>(1, 0);
        double scale = ratio * Math.Sqrt(a * a + b * b);
        if(scale < .9 || scale > 2.1) return null;

        var center = new Point2d(
            topLeft.X + ratio * transform.At<double>(0, 2),
            topLeft.Y + ratio * transform.At<double>(1, 2));
        if(center.X < 0 || center.X >= 6144 || center.Y < 0 || center.Y >= 4096) return null;

        int count = Cv2.CountNonZero(inliers);
        double inlierRatio = count / (double)pairs.Length;
        double deg = NormalizeDeg(Math.Atan2(b, a) * (180.0 / Math.PI));

        if(count >= Math.Max(9, pairs.Length * .55)) {
            headingDeg = deg;
            strong = count >= 16 && inlierRatio >= 0.65 && Math.Abs(scale - MiniScale) < 0.06;
            return center;
        }
        if(isLocal && count >= 7 && inlierRatio >= 0.58 && Math.Abs(scale - MiniScale) < 0.05 && lastOutdoor.HasValue) {
            double dx = center.X - lastOutdoor.Value.X;
            double dy = center.Y - lastOutdoor.Value.Y;
            if(dx * dx + dy * dy <= 125.0 * 125.0) {
                headingDeg = deg;
                return center;
            }
        }
        if(count >= 4 && Math.Abs(scale - MiniScale) < .06) candidate = center;
        return null;
    }
}
