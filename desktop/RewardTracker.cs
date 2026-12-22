using System;

[Flags]
enum RewardSignals {
    None = 0, Parcel = 1, Search = 2, Loot = 4, TenReputation = 8,
    Banner = 16, Puzzle = 32, CompletedTask = 64
}

// Prompts disappear when the player walks away or enters the lock screen.
// Only a new receipt can consume a pending prompt. Keep the original minimap
// because the player can already be several roofs away when the feed appears.
sealed class RewardTracker {
    string pending;
    byte[] before, firstChest, previousRadar;
    long expires, lastReceipt, lockBannerUntil, taskUntil, bannerUntil, previousTime, chestTime;
    bool showing;

    public void Reset() {
        pending = null;
        before = firstChest = previousRadar = null;
        showing = false;
        lastReceipt = expires = lockBannerUntil = taskUntil = bannerUntil = previousTime = chestTime = 0;
    }

    public void Observe(string prompt,byte[] mini,long now) {
        if(prompt != "chest" && prompt != "search" && prompt != "safe") return;
        if(prompt == "chest") {
            if(pending != prompt || now - chestTime > 750) firstChest = mini;
            // A fresh chest prompt after an earlier receipt means the player moved to another chest.
            if(showing && now - lastReceipt >= 250) showing = false;
            chestTime = now;
        }
        if(prompt != pending || now > expires) lockBannerUntil = 0;
        pending = prompt;
        before = mini;
        expires = now + (prompt == "safe" ? 90000 : prompt == "search" ? 2700 : 12000);
    }

    public (string category,byte[] mini,byte[] fallback) Read(RewardSignals flags,byte[] mini,long now) {
        var previous = now - previousTime <= 550 ? previousRadar : null;
        previousTime = now;
        previousRadar = mini;
        if(now > expires) { pending = null; before = null; }
        bool loot = flags.HasFlag(RewardSignals.Loot);
        bool puzzle = flags.HasFlag(RewardSignals.Puzzle);
        // The objective tick can fade before the banner is fully opaque.
        if(loot && flags.HasFlag(RewardSignals.CompletedTask)) taskUntil = now+1000;
        if(flags.HasFlag(RewardSignals.Banner)) bannerUntil = now+1000;
        bool task = loot && taskUntil > now && bannerUntil > now;
        // The safe opens in a fullscreen view. Remember any receipt banner so fast-opened
        // safes still match lock-reward even if F was pressed before the Safe prompt faded in.
        if(flags.HasFlag(RewardSignals.Banner)) lockBannerUntil = now+7500;
        bool safeBanner = loot && lockBannerUntil > now;
        if(now - lastReceipt > 1100) showing = false;
        if(loot || puzzle || task) {
            lastReceipt = now;
            if(!showing) {
                string category = puzzle ? "puzzle-reward" :
                    pending == "safe" && safeBanner ? "lock-reward" :
                    pending == "chest" ? "chest" :
                    task ? "task-reward" :
                    flags.HasFlag(RewardSignals.TenReputation) ? "small-reward" :
                    safeBanner ? "lock-reward" : null;
                // The coin and reputation rows can arrive before the objective tick.
                if(category != null) {
                    var location = category == "chest" ? before : mini;
                    pending = null;
                    before = null;
                    showing = true;
                    return (category,location,category == "chest" ? firstChest : previous);
                }
            }
        }
        if(flags.HasFlag(RewardSignals.Parcel)) return ("lost-package",mini,previous);
        if(!loot && pending == "search" && flags.HasFlag(RewardSignals.Search)) {
            var location = before;
            pending = null;
            before = null;
            return ("cache",location,null);
        }
        return default;
    }
}
