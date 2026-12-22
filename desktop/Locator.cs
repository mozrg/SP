using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using OpenCvSharp;
using OpenCvSharp.Features2D;

// Coordinates are pixels on the full 6144 × 4096 map, before Leaflet zoom.
static class Locator {
    static readonly Mat descriptors = new Mat();
    static KeyPoint[] landmarks;
    static Mat map;
    static Mat localDescriptors;
    static KeyPoint[] localLandmarks;
    static Point origin, offset;
    static Point? lastOutdoor;
    static FloorPlan currentFloor;
    static FloorPlan[] floors;
    const double MiniScale = 1.37;
    const double IndoorPxPerWorld = 2.76;

    sealed class FloorPlan {
        public string Id, LocationId;
        public double X, Y, W, H;
        public double ImgW, ImgH;
        public KeyPoint[] Points;
        public Mat Descriptors;
        public bool Loaded;

        public bool Near(Point p, double margin) =>
            p.X >= X - margin && p.X <= X + W + margin && p.Y >= Y - margin && p.Y <= Y + H + margin;

        public void Ensure(SIFT sift) {
            if(Loaded) return;
            Loaded = true;
            var path = Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"atlas","map","floors",Id+".webp");
            if(!File.Exists(path)) return;
            using var raw = Cv2.ImRead(path,ImreadModes.Unchanged);
            if(raw.Empty()) return;
            using var gray = ToIndoorGray(raw);
            int targetW = Math.Max(160,Math.Min(gray.Width,(int)Math.Round(W*IndoorPxPerWorld)));
            int targetH = Math.Max(160,Math.Min(gray.Height,(int)Math.Round(H*IndoorPxPerWorld)));
            using var view = new Mat();
            Cv2.Resize(gray,view,new Size(targetW,targetH),0,0,InterpolationFlags.Area);
            ImgW = targetW;
            ImgH = targetH;
            Descriptors = new Mat();
            sift.DetectAndCompute(view,null,out Points,Descriptors);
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

    // Most successive readings use the same few streets. Only run a global
    // search after a teleport, on first launch or when local matching fails.
    static Point Region(Point center, int size, SIFT sift, Mat features, out KeyPoint[] local) {
        // Compute local features at the actual HUD scale. Reusing the half-size
        // global features loses fine roof details, especially with several icons.
        var topLeft = new Point(Math.Max(0,Math.Min(map.Width-size,center.X-size/2)),
            Math.Max(0,Math.Min(map.Height-size,center.Y-size/2)));
        using var region = new Mat(map,new Rect(topLeft.X,topLeft.Y,size,size));
        using var view = new Mat();
        Cv2.Resize(region,view,new Size(),1/MiniScale,1/MiniScale,InterpolationFlags.Area);
        sift.DetectAndCompute(view,null,out local,features);
        return topLeft;
    }

    static void Cache(Point center, SIFT sift) {
        if(localDescriptors != null && Math.Abs(origin.X-center.X)<160 && Math.Abs(origin.Y-center.Y)<160) return;
        var features = new Mat();
        var topLeft = Region(center,720,sift,features,out var local);
        localDescriptors?.Dispose();
        localDescriptors = features;
        localLandmarks = local;
        offset = topLeft;
        origin = center;
    }

    // Rotated test view centred on document #40000, with the player icon masked.
    public static byte[] TestFrame(int x = 4008,int y = 1148) {
        using var map = Cv2.ImRead(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"silvernia.webp"),ImreadModes.Grayscale);
        using var transform = Cv2.GetRotationMatrix2D(new Point2f(x,y),63,1/1.37);
        transform.Set(0,2,transform.At<double>(0,2)-x+80);
        transform.Set(1,2,transform.At<double>(1,2)-y+80);
        using var frame = new Mat();
        Cv2.WarpAffine(map,frame,transform,new Size(160,160));
        Cv2.Circle(frame,new Point(80,80),12,Scalar.White,-1);
        Cv2.ImEncode(".png",frame,out var bytes);
        return bytes;
    }

    static Point? MatchFloor(Mat query, KeyPoint[] points, FloorPlan floor, SIFT sift, int minInliers) {
        floor.Ensure(sift);
        if(floor.Points == null || floor.Points.Length < 10 || floor.Descriptors == null || floor.Descriptors.Empty()) return null;
        using var matcher = new BFMatcher(NormTypes.L2);
        var pairs = matcher.KnnMatch(query,floor.Descriptors,2)
            .Where(p => p.Length == 2 && p[0].Distance < .82*p[1].Distance)
            .Select(p => p[0]).GroupBy(p => p.TrainIdx).Select(g => g.OrderBy(m => m.Distance).First()).ToArray();
        if(pairs.Length < 4) return null;
        using var src = InputArray.Create(pairs.Select(p => points[p.QueryIdx].Pt - new Point2f(80,80)).ToArray());
        using var dst = InputArray.Create(pairs.Select(p => floor.Points[p.TrainIdx].Pt).ToArray());
        using var inliers = new Mat();
        using var transform = Cv2.EstimateAffinePartial2D(src,dst,inliers,RobustEstimationAlgorithms.RANSAC,4.0);
        if(transform.Empty()) return null;
        double a = transform.At<double>(0,0), b = transform.At<double>(1,0);
        double imgScale = Math.Sqrt(a*a+b*b);
        double worldPerMini = imgScale * (floor.W / floor.ImgW);
        if(worldPerMini < .24 || worldPerMini > 1.75) return null;
        double cx = transform.At<double>(0,2), cy = transform.At<double>(1,2);
        if(cx < -8 || cy < -8 || cx > floor.ImgW + 8 || cy > floor.ImgH + 8) return null;
        int count = Cv2.CountNonZero(inliers);
        if(count < Math.Max(minInliers, (int)Math.Ceiling(pairs.Length * .48))) return null;
        return new Point(
            (int)Math.Round(floor.X + (cx / floor.ImgW) * floor.W),
            (int)Math.Round(floor.Y + (cy / floor.ImgH) * floor.H));
    }

    static readonly System.Diagnostics.Stopwatch clock = System.Diagnostics.Stopwatch.StartNew();
    static long nextGlobal;

    public static Point? Locate(byte[] png, bool tracking = false) => LocateFloor(png, tracking).position;

    public static (Point? position, string floorId) LocateFloor(byte[] png, bool tracking = false) {
        Cv2.SetNumThreads(3);
        using var sift = SIFT.Create(0,3,.02);
        if(landmarks == null) {
            map = Cv2.ImRead(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"silvernia.webp"),ImreadModes.Grayscale);
            using var half = new Mat();
            Cv2.Resize(map,half,new Size(3072,2048),0,0,InterpolationFlags.Area);
            sift.DetectAndCompute(half,null,out landmarks,descriptors);
        }
        using var frame = Cv2.ImDecode(png,ImreadModes.Grayscale);
        using var mini = new Mat();
        Cv2.Resize(frame,mini,new Size(160,160));
        using var mask = new Mat(160,160,MatType.CV_8UC1,Scalar.Black);
        Cv2.Circle(mask,new Point(80,80),72,Scalar.White,-1);
        Cv2.Circle(mask,new Point(80,80),16,Scalar.Black,-1);
        using var query = new Mat();
        sift.DetectAndCompute(mini,mask,out var points,query);
        if(points.Length < 10) return (null, null);

        var allFloors = LoadFloors();

        // 1. If already indoors, keep tracking the current floor or sibling floors first.
        if(currentFloor != null) {
            var stay = MatchFloor(query,points,currentFloor,sift,6);
            if(stay.HasValue) return (stay, currentFloor.Id);
            foreach(var sibling in allFloors.Where(f => f != currentFloor && f.LocationId == currentFloor.LocationId)) {
                var moved = MatchFloor(query,points,sibling,sift,7);
                if(moved.HasValue) { currentFloor = sibling; return (moved, sibling.Id); }
            }
        }

        // 2. Try fast outdoor local cache.
        Point? answer = null;
        if(localDescriptors != null && localLandmarks.Length >= 10)
            answer = Match(query,points,localDescriptors,localLandmarks,MiniScale,offset,out _);
        if(answer.HasValue) {
            currentFloor = null;
            lastOutdoor = answer;
            Cache(answer.Value,sift);
            return (answer, null);
        }

        // 3. Just entered a building/sewer near the last outdoor position: check nearby floors immediately.
        if(lastOutdoor.HasValue) {
            foreach(var floor in allFloors.Where(f => f != currentFloor && f.Near(lastOutdoor.Value, 260))) {
                var hit = MatchFloor(query,points,floor,sift,7);
                if(hit.HasValue) { currentFloor = floor; return (hit, floor.Id); }
            }
        }

        // 4. Rate-limited global search (outdoor first, then all remaining indoor floors).
        if(!tracking || clock.ElapsedMilliseconds >= nextGlobal) {
            answer = Match(query,points,descriptors,landmarks,2,default,out var candidate);
            if(!answer.HasValue && candidate.HasValue) {
                using var details = new Mat();
                var start = Region(candidate.Value,320,sift,details,out var local);
                if(local.Length >= 10) {
                    var verified = Match(query,points,details,local,MiniScale,start,out _);
                    if(verified.HasValue && Math.Abs(verified.Value.X-candidate.Value.X) <= 6 &&
                       Math.Abs(verified.Value.Y-candidate.Value.Y) <= 6) answer = verified;
                }
            }
            if(answer.HasValue) {
                nextGlobal = 0;
                currentFloor = null;
                lastOutdoor = answer;
                Cache(answer.Value,sift);
                return (answer, null);
            }
            foreach(var floor in allFloors) {
                if(floor == currentFloor || (lastOutdoor.HasValue && floor.Near(lastOutdoor.Value, 260))) continue;
                var hit = MatchFloor(query,points,floor,sift,8);
                if(hit.HasValue) {
                    nextGlobal = 0;
                    currentFloor = floor;
                    return (hit, floor.Id);
                }
            }
            nextGlobal = clock.ElapsedMilliseconds+900;
        }
        return (null, null);
    }

    static Point? Match(Mat query,KeyPoint[] points,Mat descriptors,KeyPoint[] landmarks,double ratio,Point topLeft,out Point? candidate) {
        candidate = null;
        using var matcher = new BFMatcher(NormTypes.L2);
        var pairs = matcher.KnnMatch(query,descriptors,2)
            .Where(p => p.Length == 2 && p[0].Distance < .82*p[1].Distance)
            .Select(p => p[0]).GroupBy(p => p.TrainIdx).Select(g => g.OrderBy(m => m.Distance).First()).ToArray();
        if(pairs.Length < 4) return null;
        using var src = InputArray.Create(pairs.Select(p => points[p.QueryIdx].Pt - new Point2f(80,80)).ToArray());
        using var dst = InputArray.Create(pairs.Select(p => landmarks[p.TrainIdx].Pt).ToArray());
        using var inliers = new Mat();
        using var transform = Cv2.EstimateAffinePartial2D(src,dst,inliers,RobustEstimationAlgorithms.RANSAC,4/ratio);
        if(transform.Empty()) return null;
        double a = transform.At<double>(0,0), b = transform.At<double>(1,0);
        double scale = ratio*Math.Sqrt(a*a+b*b);
        if(scale < .9 || scale > 2.1) return null;
        var center = new Point(topLeft.X+(int)Math.Round(ratio*transform.At<double>(0,2)),
            topLeft.Y+(int)Math.Round(ratio*transform.At<double>(1,2)));
        int count = Cv2.CountNonZero(inliers);
        if(count >= Math.Max(9,pairs.Length*.55)) return center;
        if(count >= 4 && Math.Abs(scale-MiniScale) < .06) candidate = center;
        return null;
    }
}
