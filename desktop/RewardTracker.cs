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
    byte[] before, firstChest, previousRadar, pendingLootMini, pendingLootPrev;
    long expires, lastReceipt, lockBannerUntil, taskUntil, bannerUntil, previousTime, chestTime, pendingLootAt;
    bool showing, seenQuietLoot;

    public bool HasRecentLootOrBanner(long now) =>
        (lastReceipt > 0 && now - lastReceipt <= 3500) ||
        bannerUntil > now ||
        lockBannerUntil > now ||
        pendingLootAt > 0;

    public void Reset() {
        pending = null;
        before = firstChest = previousRadar = pendingLootMini = pendingLootPrev = null;
        showing = false;
        seenQuietLoot = false;
        lastReceipt = expires = lockBannerUntil = taskUntil = bannerUntil = previousTime = chestTime = pendingLootAt = 0;
    }

    public void Press(long now) {
        // Pressing F after an earlier receipt can open an immediately adjacent chest while
        // the previous loot feed is still fading out.
        if(showing && now - lastReceipt >= 400) showing = false;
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
        expires = now + (prompt == "safe" ? 90000 : prompt == "search" ? 2700 : 25000);
    }

    public (string category,byte[] mini,byte[] fallback) Read(RewardSignals flags,byte[] mini,long now) {
        var previous = now - previousTime <= 550 ? previousRadar : null;
        previousTime = now;
        previousRadar = mini;
        if(now > expires) { pending = null; before = null; }
        bool loot = flags.HasFlag(RewardSignals.Loot);
        bool puzzle = flags.HasFlag(RewardSignals.Puzzle);
        if(!loot) seenQuietLoot = true;
        // The objective tick can fade before the banner is fully opaque.
        if(loot && flags.HasFlag(RewardSignals.CompletedTask)) taskUntil = now+1000;
        if(flags.HasFlag(RewardSignals.Banner)) bannerUntil = now+1000;
        bool task = loot && taskUntil > now && bannerUntil > now;
        // Remember any center "Получено" banner for 7.5s so both safes and combat clearances
        // (Зачистка, Сильный противник, Поручения, Устранение угрозы, Головоломки) match reliably.
        if(flags.HasFlag(RewardSignals.Banner)) lockBannerUntil = now+7500;
        bool receiptBanner = loot && lockBannerUntil > now;
        if(now - lastReceipt > 1100) showing = false;
        if(loot || puzzle || task) {
            lastReceipt = now;
            if(!showing) {
                string category = puzzle ? "puzzle-reward" :
                    pending == "safe" && receiptBanner ? "lock-reward" :
                    pending == "chest" ? (flags.HasFlag(RewardSignals.TenReputation) ? "chest-basic" : "chest-rich") :
                    task ? "task-reward" :
                    receiptBanner ? "banner-reward" :
                    flags.HasFlag(RewardSignals.TenReputation) ? "small-reward" : null;
                if(category != null) {
                    var isChest = category == "chest-basic" || category == "chest-rich";
                    var location = isChest ? before : mini;
                    pending = null;
                    before = null;
                    pendingLootAt = 0;
                    pendingLootMini = pendingLootPrev = null;
                    showing = true;
                    return (category,location,isChest ? firstChest : previous);
                }
                // Live rising-edge Coins+Reputation without a prompt/banner (fast-opened chest,
                // balloon, mailbox, or street event). Wait 280ms so Banner/Task/Puzzle can win first.
                if(loot && seenQuietLoot && pendingLootAt == 0) {
                    pendingLootAt = now;
                    pendingLootMini = mini;
                    pendingLootPrev = previous;
                }
            }
        }
        if(pendingLootAt > 0) {
            if(showing) {
                pendingLootAt = 0;
                pendingLootMini = pendingLootPrev = null;
            } else if(now - pendingLootAt >= 280) {
                var loc = pendingLootMini ?? mini;
                var fb = pendingLootPrev ?? previous;
                pendingLootAt = 0;
                pendingLootMini = pendingLootPrev = null;
                showing = true;
                return ("loot-rich", loc, fb);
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
