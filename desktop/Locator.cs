using System;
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
    const double MiniScale = 1.37;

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

    static readonly System.Diagnostics.Stopwatch clock = System.Diagnostics.Stopwatch.StartNew();
    static long nextGlobal;
    public static Point? Locate(byte[] png, bool tracking = false) {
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
        if(points.Length < 10) return null;
        Point? answer = null;
        if(localDescriptors != null && localLandmarks.Length >= 10)
            answer = Match(query,points,localDescriptors,localLandmarks,MiniScale,offset,out _);
        // Menus and transitions may hide the map for minutes. Keep checking
        // local streets immediately, but limit expensive global retries.
        if(answer == null && (!tracking || clock.ElapsedMilliseconds >= nextGlobal)) {
            answer = Match(query,points,descriptors,landmarks,2,default,out var candidate);
            if(!answer.HasValue && candidate.HasValue) {
                // A weak global estimate is only a search area. Recompute the
                // features there and require the full inlier threshold again.
                using var details = new Mat();
                var start = Region(candidate.Value,320,sift,details,out var local);
                if(local.Length >= 10) {
                    var verified = Match(query,points,details,local,MiniScale,start,out _);
                    if(verified.HasValue && Math.Abs(verified.Value.X-candidate.Value.X) <= 6 &&
                       Math.Abs(verified.Value.Y-candidate.Value.Y) <= 6) answer = verified;
                }
            }
            nextGlobal = answer.HasValue ? 0 : clock.ElapsedMilliseconds+900;
        }
        if(answer.HasValue) Cache(answer.Value,sift);
        return answer;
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
