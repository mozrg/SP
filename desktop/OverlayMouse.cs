using System;
using System.Runtime.InteropServices;

// WS_EX_TRANSPARENT on a layered top-level window skips the whole window
// during hit testing, including WebView2's child windows in another process.
sealed class OverlayMouse {
    const int ExStyle = -20, Transparent = 0x20, Layered = 0x80000;
    const uint Alpha = 2, RefreshStyle = 0x0027;
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr hwnd,int index);
    [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr hwnd,int index,int value);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr hwnd,uint color,byte opacity,uint flags);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hwnd,IntPtr after,int x,int y,int cx,int cy,uint flags);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint pid);

    IntPtr game;
    uint gamePid;
    bool transparent, addedLayer, engagedByAlt, awaitingOverlay;

    public IntPtr Update(IntPtr overlay,IntPtr foreground,uint pid,bool playing,bool alt,bool cursor = false) {
        IntPtr restore = IntPtr.Zero;
        if(playing) {
            bool allow = alt || cursor;
            game = allow ? foreground : IntPtr.Zero;
            gamePid = pid;
            engagedByAlt = alt;
            awaitingOverlay = !alt && cursor;
        } else if(foreground != overlay && foreground != IntPtr.Zero) {
            // Alt+Tab to a different application must never pull the game back.
            game = IntPtr.Zero;
            engagedByAlt = false;
            awaitingOverlay = false;
        } else if(foreground == overlay) {
            if(awaitingOverlay) {
                awaitingOverlay = false;
                if(alt) engagedByAlt = true;
                else game = IntPtr.Zero;
            }
            if(game != IntPtr.Zero && engagedByAlt && !alt) {
                GetWindowThreadProcessId(game,out uint owner);
                if(owner == gamePid && owner != 0) restore = game;
                game = IntPtr.Zero;
                engagedByAlt = false;
            }
        }
        bool pass = playing && !(alt || cursor) || restore != IntPtr.Zero ||
                    foreground == IntPtr.Zero && transparent;
        if(pass != transparent) {
            int style = GetWindowLong(overlay,ExStyle);
            if(pass) {
                addedLayer = (style & Layered) == 0;
                SetWindowLong(overlay,ExStyle,style | Layered | Transparent);
                if(addedLayer && !SetLayeredWindowAttributes(overlay,0,255,Alpha))
                    SetWindowLong(overlay,ExStyle,style);
            } else {
                SetWindowLong(overlay,ExStyle,style & ~(Transparent | (addedLayer ? Layered : 0)));
            }
            SetWindowPos(overlay,IntPtr.Zero,0,0,0,0,RefreshStyle);
            transparent = (GetWindowLong(overlay,ExStyle) & Transparent) != 0;
        }
        return restore;
    }
}
