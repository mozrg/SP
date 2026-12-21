// Keep the last clear mini-map while a prompt is present. A short gap in
// recognition must not discard the action or replace the original location.
sealed class Interaction {
    public sealed class Action {
        public string Key;
        public byte[] Before;
        public byte[] After;
        public bool Pressed;
    }

    string key;
    byte[] before;
    long pressed, disappeared;
    int seen, misses;

    public void Reset() {
        Sequence++;
        key = null;
        before = null;
        pressed = disappeared = 0;
        seen = misses = 0;
    }

    public void Press(long now) => pressed = now;
    public int Sequence { get; private set; }
    public void Identify(string category, int sequence) {
        if(Sequence != sequence) return;
        if(key == "interact" && category != null) key = category;
    }

    public Action Observe(string prompt,byte[] mini,long now) {
        // Talking to an NPC, asking for a hint and opening a lock screen
        // are not pickups. Wait for the actual reward.
        if(prompt == "dialog" || prompt == "safe") { Reset(); return null; }
        if(prompt != null) {
            if(prompt == "chest" || prompt == "search" || key == null) key = prompt;
            before = mini;
            disappeared = 0;
            misses = 0;
            seen++;
            return null;
        }
        if(key == null) return null;
        if(++misses == 1) disappeared = now;
        bool input = pressed > 0 && now - pressed < 3000;
        if(misses < 3 || now - disappeared < (input ? 180 : 460)) return null;
        // An isolated feature match is too weak to infer a collection without input.
        Action result = null;
        if(input || seen >= 2 || key == "search") result = new Action { Key = key, Before = before, After = mini, Pressed = input };
        Reset();
        return result;
    }
}
