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
    static Point? lastSavedOutdoor;
    static long lastPosSavedAt;

    static FloorPlan currentFloor;
    static Point? lastFloorPos;
    static int? lastFloorDeg;
    static FloorPlan[] floors;

    const double MiniScale = 1.37;
    const double IndoorWorldPerMini = 0.364;
    const double StayMinScore = 0.68;
    const double WideStayMinScore = 0.70;
    const double EnterBuildingMinScore = 0.69;
    const double EnterLargeMinScore = 0.75;
    const double GlobalBuildingMinScore = 0.74;
    const double GlobalLargeMinScore = 0.80;

    const int LocalRegionSize = 760;
    const int LocalPrefetchDist = 155;
    const uint SiftCacheMagic = 0x53504631; // "SPF1"

    static Mat indoorInnerMask, indoorBezelMask, indoorRimMask, indoorOuterMask;
    static double indoorInnerArea, indoorBezelArea;

    static string CacheDir => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "SilverniaAtlas");

    static string SiftCachePath => Path.Combine(CacheDir, "map-sift-v1.bin");
    static string LastPosPath => Path.Combine(CacheDir, "last-pos.txt");

    static void EnsureGateMasks() {
        if(indoorInnerMask != null) return;
        indoorInnerMask = new Mat(160, 160, MatType.CV_8UC1, Scalar.Black);
        Cv2.Circle(indoorInnerMask, new Point(80, 80), 68, Scalar.White, -1);
        Cv2.Circle(indoorInnerMask, new Point(80, 80), 16, Scalar.Black, -1);
        indoorInnerArea = Math.Max(1.0, Cv2.CountNonZero(indoorInnerMask));

        // The game's golden compass bezel runs along r = 80.2..82.5 in the four diagonal arcs
        // of the 160x160 minimap crop. Just inside (r = 76..79) is the dark interior rim and
        // just outside (r = 83..86) is the scene backdrop. Checking the exact bezel contrast
        // works even in tiny rooms where walls do not reach the outer edge of the minimap.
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
    }

    static bool LooksIndoorMini(Mat miniBgr, Mat miniGray) {
        EnsureGateMasks();
        // Indoor & sewer minimaps have a bright golden compass bezel ring at r = 80.2..82.5
        // (absent in combat radar, world map & safe lock screens), low RGB chroma, and at least
        // modest architectural contrast (std >= 4.5, allowing large open rooms like warehouses & ballrooms).
        Cv2.MeanStdDev(miniGray, out _, out var stdScalar, indoorInnerMask);
        if(stdScalar.Val0 < 4.5) return false;

        using var brightBezel = new Mat();
        Cv2.Compare(miniGray, 110.0, brightBezel, CmpTypes.GT);
        Cv2.BitwiseAnd(brightBezel, indoorBezelMask, brightBezel);
        double bezelBright = Cv2.CountNonZero(brightBezel) / indoorBezelArea;
        if(bezelBright < 0.42) return false;

        double bezelMean = Cv2.Mean(miniGray, indoorBezelMask).Val0;
        double rimMean = Cv2.Mean(miniGray, indoorRimMask).Val0;
        double outerMean = Cv2.Mean(miniGray, indoorOuterMask).Val0;
        if(bezelMean - rimMean < 10.0 && bezelMean - outerMean < 12.0) return false;

        var ch = Cv2.Split(miniBgr);
        try {
            using var max1 = new Mat();
            using var maxAll = new Mat();
            using var min1 = new Mat();
            using var minAll = new Mat();
            using var chroma = new Mat();
            using var lowChroma = new Mat();
            Cv2.Max(ch[0], ch[1], max1);
            Cv2.Max(max1, ch[2], maxAll);
            Cv2.Min(ch[0], ch[1], min1);
            Cv2.Min(min1, ch[2], minAll);
            Cv2.Subtract(maxAll, minAll, chroma);
            Cv2.Compare(chroma, 18.0, lowChroma, CmpTypes.LE);
            Cv2.BitwiseAnd(lowChroma, indoorInnerMask, lowChroma);
            return Cv2.CountNonZero(lowChroma) / indoorInnerArea >= 0.62;
        } finally {
            foreach(var c in ch) c.Dispose();
        }
    }

    sealed class RingMask {
        public readonly int Size, Pad;
        public readonly double Ppw, Area, MinMiniNorm, MinPatchNorm, MinSmallPatchNorm;
        public readonly Mat U8, F32;

        public RingMask(double ppw) {
            Ppw = ppw;
            Size = Math.Max(17, (int)Math.Round(49.0 * ppw) | 1);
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
            MinMiniNorm = 4.0 * sqrtArea;
            MinPatchNorm = 6.0 * sqrtArea;
            MinSmallPatchNorm = 3.5 * sqrtArea;
        }
    }

    static RingMask mask1x, maskHalf;
    static RingMask GetMask(bool half) => half ? (maskHalf ??= new RingMask(0.5)) : (mask1x ??= new RingMask(1.0));

    sealed class FloorPlan {
        public string Id, LocationId;
        public double X, Y, W, H;
        public Mat Gray1x, GrayHalf;
        public bool Loaded1x, LoadedHalf;

        public bool IsLarge => W > 400 || H > 400;

        public bool Near(Point2d p, double margin) =>
            p.X >= X - margin && p.X <= X + W + margin && p.Y >= Y - margin && p.Y <= Y + H + margin;

        public Mat Ensure(bool half) {
            if(!Loaded1x) {
                Loaded1x = true;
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
            }
            if(!half) return Gray1x;
            if(!LoadedHalf) {
                LoadedHalf = true;
                if(Gray1x != null && !Gray1x.Empty()) {
                    int wh = Math.Max(40,(int)Math.Round(W * 0.5));
                    int hh = Math.Max(40,(int)Math.Round(H * 0.5));
                    GrayHalf = new Mat();
                    Cv2.Resize(Gray1x,GrayHalf,new Size(wh,hh),0,0,InterpolationFlags.Area);
                }
            }
            return GrayHalf;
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
                    // Composite transparent floorplan over the in-game dark minimap backdrop.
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

    static bool TryLoadSiftCache(string mapPath, out KeyPoint[] kps, Mat outDesc) {
        kps = null;
        try {
            var cachePath = SiftCachePath;
            if(!File.Exists(cachePath) || !File.Exists(mapPath)) return false;
            var fi = new FileInfo(mapPath);
            using var fs = new FileStream(cachePath, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 16);
            using var br = new BinaryReader(fs);
            if(br.ReadUInt32() != SiftCacheMagic) return false;
            if(br.ReadInt64() != fi.Length) return false;
            if(br.ReadInt64() != fi.LastWriteTimeUtc.Ticks) return false;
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

    static void SaveSiftCache(string mapPath, KeyPoint[] kps, Mat desc) {
        try {
            if(kps == null || desc == null || desc.Empty() || !desc.IsContinuous()) return;
            var fi = new FileInfo(mapPath);
            Directory.CreateDirectory(CacheDir);
            var target = SiftCachePath;
            var tmp = target + ".tmp";
            using(var fs = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 16))
            using(var bw = new BinaryWriter(fs)) {
                bw.Write(SiftCacheMagic);
                bw.Write(fi.Length);
                bw.Write(fi.LastWriteTimeUtc.Ticks);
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
        } catch {
            // Disk cache is purely a startup accelerator; ignore I/O errors.
        }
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
                if(!TryLoadSiftCache(mapPath, out var cachedKps, descriptors)) {
                    using var half = new Mat();
                    Cv2.Resize(map, half, new Size(3072, 2048), 0, 0, InterpolationFlags.Area);
                    lock(siftLock) sharedSift.DetectAndCompute(half, null, out cachedKps, descriptors);
                    var kpsToSave = cachedKps;
                    var descToSave = descriptors.Clone();
                    _ = Task.Run(() => {
                        using(descToSave) SaveSiftCache(mapPath, kpsToSave, descToSave);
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

    // Pre-warms global SIFT cache, FLANN KD-tree, floor registry, and last known outdoor street
    // immediately on app startup so the very first in-game frame locks instantaneously.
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
                foreach(var f in floors) {
                    if(f.IsLarge) f.Ensure(true);
                }
            }
        } catch {
            // Best-effort background warmup; regular LocateFloor retries lazily if needed.
        }
    }

    static Point BuildRegion(Point center, int size, Mat features, out KeyPoint[] local, SIFT customSift = null) {
        // Compute local features at the actual HUD scale. Reusing the half-size
        // global features loses fine roof details, especially with several icons.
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

    // Never blocks the live tracking hot path: if local cache is missing or shifted,
    // immediately kick off a background rebuild while returning the matched pose in ~30ms.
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

    // Rotated test view centred on document #40000, with the player icon masked.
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
        Mat mini, FloorPlan floor, bool half, Point? center, double radiusW, int? hintDeg, bool singleAngle = false) {
        var src = floor.Ensure(half);
        if(src == null || src.Empty()) return (-1, default, 0);
        var rm = GetMask(half);

        int ix0 = 0, iy0 = 0, ix1 = src.Width, iy1 = src.Height;
        if(center.HasValue && radiusW > 0) {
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
        }

        using var roi = new Mat(src, new Rect(ix0, iy0, ix1 - ix0, iy1 - iy0));
        using var patchP = new Mat();
        Cv2.CopyMakeBorder(roi, patchP, rm.Pad, rm.Pad, rm.Pad, rm.Pad, BorderTypes.Constant, new Scalar(34.0));

        using var sumP = new Mat();
        using var patchSq = new Mat();
        using var sumP2 = new Mat();
        using var meanSq = new Mat();
        using var varP = new Mat();
        using var stdP = new Mat();
        using var safeStd = new Mat();
        using var validMask = new Mat();
        Cv2.MatchTemplate(patchP, rm.F32, sumP, TemplateMatchModes.CCorr);
        Cv2.Multiply(patchP, patchP, patchSq);
        Cv2.MatchTemplate(patchSq, rm.F32, sumP2, TemplateMatchModes.CCorr);
        Cv2.Multiply(sumP, sumP, meanSq, 1.0 / rm.Area);
        Cv2.Subtract(sumP2, meanSq, varP);
        Cv2.Max(varP, 0.0, varP);
        Cv2.Sqrt(varP, stdP);
        Cv2.Compare(stdP, floor.IsLarge ? rm.MinPatchNorm : rm.MinSmallPatchNorm, validMask, CmpTypes.GE);
        if(Cv2.CountNonZero(validMask) == 0) return (-1, default, 0);
        Cv2.Max(stdP, 1e-5, safeStd);

        double scale = IndoorWorldPerMini * rm.Ppw;
        using var rot8 = new Mat();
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
            double mu = Cv2.Mean(rot8, rm.U8).Val0;
            rot8.ConvertTo(rotF, MatType.CV_32FC1);
            Cv2.Subtract(rotF, new Scalar(mu), rotF);
            Cv2.Multiply(rotF, rm.F32, tZm);
            double normT = Cv2.Norm(tZm, NormTypes.L2);
            if(normT < rm.MinMiniNorm) { lowContrast = true; return (-1, default); }
            Cv2.MatchTemplate(patchP, tZm, cc, TemplateMatchModes.CCorr);
            Cv2.Divide(cc, safeStd, ncc, 1.0 / normT);
            Cv2.MinMaxLoc(ncc, out _, out double maxV, out _, out Point maxLoc, validMask);
            return (maxV, maxLoc);
        }

        double bestScore = -1;
        int bestDeg = 0;
        Point bestLoc = default;
        void TryAngle(int deg) {
            var r = Eval(deg);
            if(r.score > bestScore) { bestScore = r.score; bestDeg = deg; bestLoc = r.loc; }
        }

        if(singleAngle && hintDeg.HasValue) {
            TryAngle(hintDeg.Value);
        } else if(hintDeg.HasValue) {
            for(int d = hintDeg.Value - 48; d <= hintDeg.Value + 48 && !lowContrast; d += 8) TryAngle(d);
            int mid = bestDeg;
            for(int d = mid - 6; d <= mid + 6 && !lowContrast; d += 2) if(d != mid) TryAngle(d);
            if(!lowContrast && bestScore < 0.84) {
                for(int d = 0; d < 360 && !lowContrast; d += 8) TryAngle(d);
                mid = bestDeg;
                for(int d = mid - 6; d <= mid + 6 && !lowContrast; d += 2) if(d != mid) TryAngle(d);
            }
        } else if(half) {
            for(int d = 0; d < 360 && !lowContrast; d += 15) TryAngle(d);
        } else {
            // 8-deg coarse sweep catches narrow (~8-10 deg) wall peaks inside large sparse rooms
            // like warehouses and ballrooms without missing between coarse steps.
            for(int d = 0; d < 360 && !lowContrast; d += 8) TryAngle(d);
            int mid = bestDeg;
            for(int d = mid - 6; d <= mid + 6 && !lowContrast; d += 2) if(d != mid) TryAngle(d);
        }

        if(bestScore <= 0) return (-1, default, 0);
        int wx = (int)Math.Round(floor.X + ((ix0 + bestLoc.X) / (double)src.Width) * floor.W);
        int wy = (int)Math.Round(floor.Y + ((iy0 + bestLoc.Y) / (double)src.Height) * floor.H);
        int normDeg = ((bestDeg % 360) + 360) % 360;
        return (bestScore, new Point(wx, wy), normDeg);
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

    public static LiveResult LocateMat(Mat frameBgr, bool tracking = false) {
        if(frameBgr == null || frameBgr.Empty()) return default;
        EnsureGlobal();
        using var miniBgr = frameBgr.Width == 160 && frameBgr.Height == 160
            ? frameBgr.Clone()
            : new Mat();
        if(miniBgr.Empty()) Cv2.Resize(frameBgr, miniBgr, new Size(160, 160), 0, 0, InterpolationFlags.Area);
        using var mini = new Mat();
        Cv2.CvtColor(miniBgr, mini, ColorConversionCodes.BGR2GRAY);
        bool indoorMini = LooksIndoorMini(miniBgr, mini);
        var allFloors = LoadFloors();

        // 1. If already indoors and the minimap is a real indoor map, track current/sibling floors first.
        if(currentFloor != null && indoorMini) {
            var stay = MatchFloorNcc(mini, currentFloor, false, lastFloorPos, 85, lastFloorDeg);
            bool stayOk = stay.score >= StayMinScore;
            if(!stayOk && lastFloorPos.HasValue) {
                var wider = MatchFloorNcc(mini, currentFloor, false, currentFloor.IsLarge ? lastFloorPos : (Point?)null, currentFloor.IsLarge ? 240 : 0, null);
                if(wider.score >= WideStayMinScore) { stay = wider; stayOk = true; }
            }
            if(stayOk) {
                var winner = currentFloor;
                var winHit = stay;
                if(stay.score < 0.96) {
                    foreach(var sibling in allFloors.Where(f => f != currentFloor && f.LocationId == currentFloor.LocationId)) {
                        var sib = !currentFloor.IsLarge && stay.score < 0.90
                            ? MatchFloorNcc(mini, sibling, false, null, 0, lastFloorDeg)
                            : MatchFloorNcc(mini, sibling, false, stay.pos, 16, stay.deg, singleAngle: true);
                        if(sib.score >= 0.68 && sib.score > winHit.score + 0.025) {
                            winner = sibling;
                            winHit = sib;
                        }
                    }
                }
                currentFloor = winner;
                lastFloorPos = winHit.pos;
                lastFloorDeg = winHit.deg;
                return new LiveResult(new Point2d(winHit.pos.X, winHit.pos.Y), winner.Id, NormalizeDeg(-winHit.deg), true);
            }
            FloorPlan bestSib = null;
            (double score, Point pos, int deg) bestSibHit = (-1, default, 0);
            foreach(var sibling in allFloors.Where(f => f != currentFloor && f.LocationId == currentFloor.LocationId)) {
                var moved = MatchFloorNcc(mini, sibling, false, sibling.IsLarge ? lastFloorPos : (Point?)null, sibling.IsLarge ? 120 : 0, lastFloorDeg);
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
                return new LiveResult(new Point2d(bestSibHit.pos.X, bestSibHit.pos.Y), bestSib.Id, NormalizeDeg(-bestSibHit.deg), true);
            }
        }

        using var query = new Mat();
        KeyPoint[] points;
        lock(siftLock) sharedSift.DetectAndCompute(mini, queryMask, out points, query);

        // 2. Try fast outdoor local cache (takes ~4-10ms with reused BFMatcher & zero cache rebuild stall).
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
            lastOutdoor = answer;
            var rounded = new Point((int)Math.Round(answer.Value.X), (int)Math.Round(answer.Value.Y));
            UpdateLocalCache(rounded);
            PersistLastPos(rounded);
            return new LiveResult(answer, null, heading, strong);
        }

        // 3. Just entered a building/sewer near the last outdoor position: check nearby floors immediately.
        if(indoorMini && lastOutdoor.HasValue) {
            var lastPt = new Point((int)Math.Round(lastOutdoor.Value.X), (int)Math.Round(lastOutdoor.Value.Y));
            FloorPlan bestEnter = null;
            (double score, Point pos, int deg) bestEnterHit = (-1, default, 0);
            foreach(var group in allFloors.Where(f => f != currentFloor && f.Near(lastOutdoor.Value, 140)).GroupBy(f => f.LocationId)) {
                var locFloors = group.ToArray();
                if(locFloors[0].IsLarge) {
                    var coarse = MatchFloorNcc(mini, locFloors[0], true, lastPt, 240, null);
                    if(coarse.score >= 0.62) {
                        var first = MatchFloorNcc(mini, locFloors[0], false, coarse.pos, 50, coarse.deg);
                        if(first.score >= EnterLargeMinScore) {
                            var winner = locFloors[0];
                            var winHit = first;
                            for(int i = 1; i < locFloors.Length; i++) {
                                var sib = MatchFloorNcc(mini, locFloors[i], false, first.pos, 16, first.deg, singleAngle: true);
                                if(sib.score > winHit.score + 0.03) { winner = locFloors[i]; winHit = sib; }
                            }
                            if(winHit.score > bestEnterHit.score) { bestEnter = winner; bestEnterHit = winHit; }
                        }
                    }
                    continue;
                }
                foreach(var floor in locFloors) {
                    var hit = MatchFloorNcc(mini, floor, false, null, 0, null);
                    if(hit.score >= EnterBuildingMinScore && hit.score > bestEnterHit.score) {
                        bestEnter = floor;
                        bestEnterHit = hit;
                    }
                }
            }
            if(bestEnter != null) {
                currentFloor = bestEnter;
                lastFloorPos = bestEnterHit.pos;
                lastFloorDeg = bestEnterHit.deg;
                return new LiveResult(new Point2d(bestEnterHit.pos.X, bestEnterHit.pos.Y), bestEnter.Id, NormalizeDeg(-bestEnterHit.deg), true);
            }
        }

        // 4. Rate-limited global search (ultra-fast FLANN KD-tree outdoor first, then remaining indoor floors).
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
                lastOutdoor = answer;
                var rounded = new Point((int)Math.Round(answer.Value.X), (int)Math.Round(answer.Value.Y));
                UpdateLocalCache(rounded);
                PersistLastPos(rounded);
                return new LiveResult(answer, null, heading, strong);
            }
            if(indoorMini && (!tracking || clock.ElapsedMilliseconds >= nextGlobalIndoor)) {
                FloorPlan bestGlobal = null;
                (double score, Point pos, int deg) bestGlobalHit = (-1, default, 0);
                foreach(var group in allFloors.GroupBy(f => f.LocationId)) {
                    var locFloors = group.ToArray();
                    if(locFloors[0].IsLarge) {
                        var coarse = MatchFloorNcc(mini, locFloors[0], true, null, 0, null);
                        if(coarse.score >= 0.66) {
                            var fine = MatchFloorNcc(mini, locFloors[0], false, coarse.pos, 85, coarse.deg);
                            if(fine.score >= GlobalLargeMinScore) {
                                var winner = locFloors[0];
                                var winHit = fine;
                                for(int i = 1; i < locFloors.Length; i++) {
                                    var sib = MatchFloorNcc(mini, locFloors[i], false, fine.pos, 16, fine.deg, singleAngle: true);
                                    if(sib.score > winHit.score + 0.03) { winner = locFloors[i]; winHit = sib; }
                                }
                                if(winHit.score > bestGlobalHit.score) { bestGlobal = winner; bestGlobalHit = winHit; }
                            }
                        }
                        continue;
                    }
                    foreach(var floor in locFloors) {
                        if(floor == currentFloor || (lastOutdoor.HasValue && floor.Near(lastOutdoor.Value, 140))) continue;
                        var hit = MatchFloorNcc(mini, floor, false, null, 0, null);
                        if(hit.score >= GlobalBuildingMinScore && hit.score > bestGlobalHit.score) {
                            bestGlobal = floor;
                            bestGlobalHit = hit;
                        }
                    }
                    // High-confidence building match after checking all its sibling floors: skip remaining buildings.
                    if(bestGlobal != null && bestGlobal.LocationId == locFloors[0].LocationId && bestGlobalHit.score >= 0.87)
                        break;
                }
                if(bestGlobal != null) {
                    nextGlobal = 0;
                    nextGlobalIndoor = 0;
                    currentFloor = bestGlobal;
                    lastFloorPos = bestGlobalHit.pos;
                    lastFloorDeg = bestGlobalHit.deg;
                    return new LiveResult(new Point2d(bestGlobalHit.pos.X, bestGlobalHit.pos.Y), bestGlobal.Id, NormalizeDeg(-bestGlobalHit.deg), true);
                }
                nextGlobalIndoor = clock.ElapsedMilliseconds + 500;
            }
            nextGlobal = clock.ElapsedMilliseconds + 220;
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
        // Continuous local tracking rescue: when quest/HUD icons briefly occlude half the minimap
        // on an already-tracked street, accept 7-8 exact-scale inliers close to lastOutdoor.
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
