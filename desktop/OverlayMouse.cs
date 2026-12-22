using System;
using System.Runtime.InteropServices;

// WS_EX_TRANSPARENT on a layered top-level window skips the whole window
// during hit testing, including WebView2's child windows in another process.
sealed class OverlayMouse {
    const int ExStyle = -20, Transparent = 0x20, Layered = 0x80000;
    const uint Alpha = 2;
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr hwnd,int index);
    [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr hwnd,int index,int value);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr hwnd,uint color,byte opacity,uint flags);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint pid);

    IntPtr game;
    uint gamePid;
    bool transparent, addedLayer;

    public IntPtr Update(IntPtr overlay,IntPtr foreground,uint pid,bool playing,bool alt) {
        IntPtr restore = IntPtr.Zero;
        if(playing) {
            game = alt ? foreground : IntPtr.Zero;
            gamePid = pid;
        } else if(foreground != overlay && foreground != IntPtr.Zero) {
            // Alt+Tab to a different application must never pull the game back.
            game = IntPtr.Zero;
        } else if(foreground == overlay && game != IntPtr.Zero && !alt) {
            GetWindowThreadProcessId(game,out uint owner);
            if(owner == gamePid && owner != 0) restore = game;
            game = IntPtr.Zero;
        }
        bool pass = playing && !alt || restore != IntPtr.Zero ||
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
            transparent = (GetWindowLong(overlay,ExStyle) & Transparent) != 0;
        }
        return restore;
    }
}
