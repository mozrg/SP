using System;
using System.IO;
using System.Linq;
using OpenCvSharp;
using OpenCvSharp.Features2D;

// Coordinates are pixels on the full 6144 × 4096 map, before Leaflet zoom.
static class Locator {
    static readonly Mat descriptors = new Mat();
    static KeyPoint[] landmarks;
    static Mat localDescriptors;
    static KeyPoint[] localLandmarks;
    static Point origin;

    // Most successive readings use the same few streets. Only run a global
    // search after a teleport, on first launch or when local matching fails.
    static void Cache(Point center) {
        if(localDescriptors != null && Math.Abs(origin.X-center.X)<160 && Math.Abs(origin.Y-center.Y)<160) return;
        var ids = Enumerable.Range(0,landmarks.Length).Where(i =>
            Math.Abs(2*landmarks[i].Pt.X-center.X) < 320 &&
            Math.Abs(2*landmarks[i].Pt.Y-center.Y) < 320).ToArray();
        localDescriptors?.Dispose();
        localDescriptors = new Mat(ids.Length,descriptors.Cols,descriptors.Type());
        localLandmarks = ids.Select(i => landmarks[i]).ToArray();
        var source = descriptors.AsRows<float>();
        var subset = localDescriptors.AsRows<float>();
        for(int i=0;i<ids.Length;i++) source[ids[i]].CopyTo(subset[i]);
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
            using var map = Cv2.ImRead(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"silvernia.webp"),ImreadModes.Grayscale);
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
            answer = Match(query,points,localDescriptors,localLandmarks);
        // Menus and transitions may hide the map for minutes. Keep checking
        // local streets immediately, but limit expensive global retries.
        if(answer == null && (!tracking || clock.ElapsedMilliseconds >= nextGlobal)) {
            answer = Match(query,points,descriptors,landmarks);
            nextGlobal = answer.HasValue ? 0 : clock.ElapsedMilliseconds+900;
        }
        if(answer.HasValue) Cache(answer.Value);
        return answer;
    }

    static Point? Match(Mat query,KeyPoint[] points,Mat descriptors,KeyPoint[] landmarks) {
        using var matcher = new BFMatcher(NormTypes.L2);
        var pairs = matcher.KnnMatch(query,descriptors,2)
            .Where(p => p.Length == 2 && p[0].Distance < .82*p[1].Distance)
            .Select(p => p[0]).GroupBy(p => p.TrainIdx).Select(g => g.OrderBy(m => m.Distance).First()).ToArray();
        if(pairs.Length < 9) return null;
        using var src = InputArray.Create(pairs.Select(p => points[p.QueryIdx].Pt - new Point2f(80,80)).ToArray());
        using var dst = InputArray.Create(pairs.Select(p => landmarks[p.TrainIdx].Pt).ToArray());
        using var inliers = new Mat();
        using var transform = Cv2.EstimateAffinePartial2D(src,dst,inliers,RobustEstimationAlgorithms.RANSAC,2);
        if(transform.Empty() || Cv2.CountNonZero(inliers) < Math.Max(9,pairs.Length*.55)) return null;
        double a = transform.At<double>(0,0), b = transform.At<double>(1,0);
        double scale = 2*Math.Sqrt(a*a+b*b);
        if(scale < .9 || scale > 2.1) return null;
        return new Point((int)Math.Round(2*transform.At<double>(0,2)),(int)Math.Round(2*transform.At<double>(1,2)));
    }
}
