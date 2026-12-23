using System.IO;
using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;

static class ReplayTests {
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point point);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr window,uint flags);

    // Run explicitly on an interactive desktop. No real clicks or key presses.
    public static void CheckMouse(Form overlay) {
        var route = new OverlayMouse();
        using var game = new Form();
        var other = game.Handle;
        var hwnd = overlay.Handle;
        uint pid = (uint)System.Diagnostics.Process.GetCurrentProcess().Id;
        void Check(IntPtr active,bool playing,bool alt,bool passes,bool restore = false,bool cursor = false) {
            var target = route.Update(hwnd,active,pid,playing,alt,cursor);
            if(target != (restore ? other : IntPtr.Zero)) throw new InvalidDataException("Unexpected focus target");
            foreach(var y in new[]{12,overlay.ClientSize.Height/2}) {
                var point = overlay.PointToScreen(new Point(overlay.ClientSize.Width/2,y));
                var hit = WindowFromPoint(point);
                if((hit == hwnd || GetAncestor(hit,2) == hwnd) == passes)
                    throw new InvalidDataException($"Mouse hit test at {y}: game={playing}, alt={alt}, cursor={cursor}, pass={passes}");
            }
        }
        Check(other,false,false,false);
        Check(other,true,false,true);
        Check(other,true,true,false);
        Check(hwnd,false,true,false);
        Check(hwnd,false,false,true,true);
        Check(other,true,false,true);
        Check(other,true,true,false);
        Check(other,false,false,false);
        Check(hwnd,false,false,false);
        // Elevated game fallback: UIPI hides Alt while game is active, cursor unlocks overlay.
        Check(other,true,false,true,false,false);
        Check(other,true,false,false,false,true);
        Check(hwnd,false,true,false,false,false);
        Check(hwnd,false,false,true,true,false);
        // Clicking overlay when cursor is visible without Alt keeps overlay focused.
        Check(other,true,false,false,false,true);
        Check(hwnd,false,false,false,false,false);
        Check(other,true,false,true,false,false);
    }

    public static void CheckRewards() {
        var tracker = new RewardTracker();
        var first = new byte[] {1};
        var lockScreen = new byte[] {2};
        var opened = new byte[] {3};
        var moved = new byte[] {4};
        void Check(long time,RewardSignals signals,string expected = null,byte[] location = null) {
            var result = tracker.Read(signals,moved,time);
            if(result.category != expected || result.mini != location)
                throw new InvalidDataException($"Reward at {time}: expected {expected}, got {result.category}");
        }

        // Walk past, enter the lock screen, then open the same chest.
        tracker.Observe("chest",first,87250);
        Check(88000,RewardSignals.None);
        tracker.Observe("chest",lockScreen,91750);
        Check(92500,RewardSignals.None);
        tracker.Observe("chest",opened,101750);
        Check(103500,RewardSignals.Loot,"chest-rich",opened);
        Check(103900,RewardSignals.None);
        Check(104000,RewardSignals.Loot | RewardSignals.TenReputation);
        Check(104900,RewardSignals.Loot);
        Check(107000,RewardSignals.None);
        Check(108000,RewardSignals.Loot | RewardSignals.CompletedTask);
        Check(108500,RewardSignals.Loot | RewardSignals.Banner,"task-reward",moved);
        Check(108800,RewardSignals.Loot);

        tracker.Observe("safe",first,316500);
        Check(380500,RewardSignals.Banner);
        Check(383000,RewardSignals.None);
        Check(386000,RewardSignals.Loot,"lock-reward",moved);
        // 13s lagged game reward still remembers the original opened chest location (within 25s window).
        tracker.Observe("chest",first,400000);
        Check(413000,RewardSignals.Loot | RewardSignals.TenReputation,"chest-basic",first);
        Check(413300,RewardSignals.Loot | RewardSignals.TenReputation);
        // After >25s without reward, stale chest prompt expires cleanly.
        tracker.Reset();
        tracker.Observe("chest",first,400000);
        Check(426000,RewardSignals.Loot | RewardSignals.TenReputation,"small-reward",moved);
        tracker.Observe("chest",first,430000);
        tracker.Reset();
        Check(430500,RewardSignals.Loot);
        Check(431000,RewardSignals.Parcel,"lost-package",moved);
        // Combat-unlocked chest with an active Open Chest prompt stays a chest even alongside CompletedTask.
        tracker.Reset();
        tracker.Observe("chest",opened,435000);
        Check(436000,RewardSignals.Loot | RewardSignals.CompletedTask | RewardSignals.Banner,"chest-rich",opened);
        // Fast-opened safe or combat clearance (Зачистка) without explicit safe prompt emits banner-reward.
        tracker.Reset();
        Check(500000,RewardSignals.Banner);
        Check(502000,RewardSignals.Loot,"banner-reward",moved);
        // Live rising-edge Coins+Reputation without a banner/prompt falls back to loot-rich after 280ms.
        tracker.Reset();
        Check(600000,RewardSignals.None);
        Check(600200,RewardSignals.Loot);
        Check(600500,RewardSignals.Loot,"loot-rich",moved);
        // Back-to-back chests reset showing when the second chest prompt appears.
        tracker.Reset();
        tracker.Observe("chest",first,700000);
        Check(700200,RewardSignals.Loot,"chest-rich",first);
        tracker.Observe("chest",opened,700600);
        Check(700800,RewardSignals.Loot,"chest-rich",opened);
        // Fast F press on an adjacent chest resets showing even if the prompt frame was missed.
        tracker.Reset();
        tracker.Observe("chest",first,710000);
        Check(710200,RewardSignals.Loot,"chest-rich",first);
        tracker.Press(710700);
        Check(710800,RewardSignals.Loot | RewardSignals.TenReputation,"small-reward",moved);
    }
}
