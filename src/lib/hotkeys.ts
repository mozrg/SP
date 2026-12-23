export type HotkeyAction =
  | 'interact'
  | 'toggle'
  | 'mark'
  | 'search'
  | 'random'
  | 'home'
  | 'zoomIn'
  | 'zoomOut'
  | 'help';

export const MAP_HOTKEY_ACTIONS = ['mark', 'search', 'random', 'home', 'zoomIn', 'zoomOut', 'help'] as const;
export type MapHotkeyAction = (typeof MAP_HOTKEY_ACTIONS)[number];

export interface KeyCombo {
  code: string;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  /** Windows Virtual-Key code для RegisterHotKey / GetAsyncKeyState. */
  vk: number;
  label: string;
  /** В оверлее: разрешить срабатывание в игре без зажатой клавиши взаимодействия (Alt). */
  withoutAlt?: boolean;
}

export type HotkeyMap = Record<HotkeyAction, KeyCombo>;

export interface HotkeyMeta {
  action: HotkeyAction;
  label: string;
  desktopOnly?: boolean;
  /** Показывать переключатель «Без Alt» в оверлее (для клавиш, работающих прямо во время игры). */
  supportsNoAlt?: boolean;
  allowModifierOnly?: boolean;
}

export const HOTKEY_META: readonly HotkeyMeta[] = [
  {
    action: 'interact',
    label: 'Удерживать — навести курсор и кликать по карте поверх игры',
    desktopOnly: true,
    allowModifierOnly: true,
  },
  {
    action: 'toggle',
    label: 'Скрыть или показать окно Атласа',
    desktopOnly: true,
  },
  {
    action: 'mark',
    label: 'Отметить ближайшую метку под игроком (или выбранную)',
    desktopOnly: true,
    supportsNoAlt: true,
  },
  { action: 'zoomIn', label: 'Приблизить карту', supportsNoAlt: true },
  { action: 'zoomOut', label: 'Отдалить карту', supportsNoAlt: true },
  { action: 'search', label: 'Открыть быстрый поиск по меткам', supportsNoAlt: true },
  { action: 'random', label: 'Случайная ненайденная метка', supportsNoAlt: true },
  { action: 'home', label: 'Показать весь город', supportsNoAlt: true },
  { action: 'help', label: 'Открыть справку', supportsNoAlt: true },
];

export const DEFAULT_HOTKEYS: HotkeyMap = {
  interact: { code: 'AltLeft', ctrl: false, shift: false, alt: false, vk: 0x12, label: 'Alt' },
  toggle: { code: 'KeyM', ctrl: true, shift: true, alt: false, vk: 0x4d, label: 'Ctrl + Shift + M' },
  mark: { code: 'F8', ctrl: false, shift: false, alt: false, vk: 0x77, label: 'F8', withoutAlt: true },
  search: { code: 'Slash', ctrl: false, shift: false, alt: false, vk: 0xbf, label: '/', withoutAlt: false },
  random: { code: 'KeyR', ctrl: false, shift: false, alt: false, vk: 0x52, label: 'R', withoutAlt: false },
  home: { code: 'Digit0', ctrl: false, shift: false, alt: false, vk: 0x30, label: '0', withoutAlt: false },
  zoomIn: { code: 'Equal', ctrl: false, shift: false, alt: false, vk: 0xbb, label: '+', withoutAlt: true },
  zoomOut: { code: 'Minus', ctrl: false, shift: false, alt: false, vk: 0xbd, label: '−', withoutAlt: true },
  help: { code: 'Slash', ctrl: false, shift: true, alt: false, vk: 0xbf, label: '?', withoutAlt: false },
};

const STORAGE_KEY = 'atlas-hotkeys:v1';
export const HOTKEYS_EVENT = 'atlas-hotkeys-changed';

const CODE_TO_VK: Record<string, [number, string]> = {
  AltLeft: [0x12, 'Alt'],
  AltRight: [0x12, 'Alt'],
  ControlLeft: [0x11, 'Ctrl'],
  ControlRight: [0x11, 'Ctrl'],
  ShiftLeft: [0x10, 'Shift'],
  ShiftRight: [0x10, 'Shift'],
  Tab: [0x09, 'Tab'],
  CapsLock: [0x14, 'CapsLock'],
  Space: [0x20, 'Space'],
  Enter: [0x0d, 'Enter'],
  Backspace: [0x08, 'Backspace'],
  Insert: [0x2d, 'Insert'],
  Delete: [0x2e, 'Delete'],
  Home: [0x24, 'Home'],
  End: [0x23, 'End'],
  PageUp: [0x21, 'PageUp'],
  PageDown: [0x22, 'PageDown'],
  ArrowLeft: [0x25, '←'],
  ArrowUp: [0x26, '↑'],
  ArrowRight: [0x27, '→'],
  ArrowDown: [0x28, '↓'],
  Backquote: [0xc0, '`'],
  Minus: [0xbd, '−'],
  Equal: [0xbb, '+'],
  BracketLeft: [0xdb, '['],
  BracketRight: [0xdd, ']'],
  Backslash: [0xdc, '\\'],
  Semicolon: [0xba, ';'],
  Quote: [0xde, "'"],
  Comma: [0xbc, ','],
  Period: [0xbe, '.'],
  Slash: [0xbf, '/'],
  NumpadAdd: [0x6b, 'Num +'],
  NumpadSubtract: [0x6d, 'Num −'],
  NumpadMultiply: [0x6a, 'Num *'],
  NumpadDivide: [0x6f, 'Num /'],
};

function codeToVkAndName(code: string): [number, string] | null {
  if (CODE_TO_VK[code]) return CODE_TO_VK[code];
  if (/^Key([A-Z])$/.test(code)) {
    const ch = code.slice(3);
    return [ch.charCodeAt(0), ch];
  }
  if (/^Digit([0-9])$/.test(code)) {
    const ch = code.slice(5);
    return [ch.charCodeAt(0), ch];
  }
  if (/^Numpad([0-9])$/.test(code)) {
    const n = Number(code.slice(6));
    return [0x60 + n, `Num ${n}`];
  }
  const fn = /^F([1-9]|1[0-2])$/.exec(code);
  if (fn) {
    const n = Number(fn[1]);
    return [0x6f + n, `F${n}`];
  }
  return null;
}

export function isModifierCode(code: string): boolean {
  return (
    code === 'AltLeft' ||
    code === 'AltRight' ||
    code === 'ControlLeft' ||
    code === 'ControlRight' ||
    code === 'ShiftLeft' ||
    code === 'ShiftRight' ||
    code === 'MetaLeft' ||
    code === 'MetaRight'
  );
}

export function eventToKeyCombo(
  event: KeyboardEvent,
  options?: { allowModifierOnly?: boolean },
): KeyCombo | null {
  if (event.code === 'Escape' || event.code === 'MetaLeft' || event.code === 'MetaRight') {
    return null;
  }
  const modOnly = isModifierCode(event.code);
  if (modOnly && !options?.allowModifierOnly) return null;

  const info = codeToVkAndName(event.code);
  if (!info) return null;
  const [vk, keyName] = info;

  const ctrl = !modOnly && event.ctrlKey;
  const shift = !modOnly && event.shiftKey;
  const alt = !modOnly && event.altKey;

  if (!ctrl && !alt && shift && event.code === 'Slash') {
    return { code: 'Slash', ctrl: false, shift: true, alt: false, vk, label: '?' };
  }

  const parts: string[] = [];
  if (ctrl) parts.push('Ctrl');
  if (shift) parts.push('Shift');
  if (alt) parts.push('Alt');
  parts.push(keyName);
  return { code: event.code, ctrl, shift, alt, vk, label: parts.join(' + ') };
}

export function matchesCombo(
  event: KeyboardEvent,
  combo: KeyCombo,
  options?: { ignoreAlt?: boolean },
): boolean {
  if (event.metaKey) return false;
  if (event.ctrlKey !== combo.ctrl) return false;
  if (options?.ignoreAlt) {
    if (combo.alt && !event.altKey) return false;
  } else if (event.altKey !== combo.alt) {
    return false;
  }
  // Для символа «+» на стандартной раскладке Shift+= тоже считается совпадением, если не задан другой модификатор.
  if (combo.code === 'Equal' && !combo.ctrl && !combo.alt && !combo.shift) {
    return event.code === 'Equal' || event.code === 'NumpadAdd';
  }
  if (combo.code === 'Minus' && !combo.ctrl && !combo.alt && !combo.shift) {
    return event.code === 'Minus' || event.code === 'NumpadSubtract';
  }
  if (combo.code === 'Digit0' && !combo.ctrl && !combo.alt && !combo.shift) {
    return event.code === 'Digit0' || event.code === 'Numpad0';
  }
  return event.shiftKey === combo.shift && event.code === combo.code;
}

export function comboToWinMods(combo: KeyCombo): number {
  let mods = 0;
  if (combo.alt) mods |= 1; // MOD_ALT
  if (combo.ctrl) mods |= 2; // MOD_CONTROL
  if (combo.shift) mods |= 4; // MOD_SHIFT
  return mods;
}

export function serializeDesktopHotkeys(map: HotkeyMap): string {
  const encode = (c: KeyCombo) => `${comboToWinMods(c)}:${c.vk}:${c.label}`;
  return `${encode(map.interact)}|${encode(map.toggle)}|${encode(map.mark)}`;
}

export function serializeMapHotkeys(map: HotkeyMap): string {
  return MAP_HOTKEY_ACTIONS.map((action) => {
    const c = map[action];
    const withoutAlt = c.withoutAlt ? 1 : 0;
    return `${action}:${comboToWinMods(c)}:${c.vk}:${withoutAlt}`;
  }).join('|');
}

export function loadHotkeys(): HotkeyMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_HOTKEYS };
    const parsed = JSON.parse(raw) as Partial<Record<HotkeyAction, Partial<KeyCombo>>>;
    const out: HotkeyMap = { ...DEFAULT_HOTKEYS };
    for (const key of Object.keys(DEFAULT_HOTKEYS) as HotkeyAction[]) {
      const item = parsed[key];
      const def = DEFAULT_HOTKEYS[key];
      if (
        item &&
        typeof item.code === 'string' &&
        typeof item.vk === 'number' &&
        typeof item.label === 'string'
      ) {
        out[key] = {
          code: item.code,
          ctrl: Boolean(item.ctrl),
          shift: Boolean(item.shift),
          alt: Boolean(item.alt),
          vk: item.vk,
          label: item.label,
          ...(def.withoutAlt !== undefined
            ? { withoutAlt: typeof item.withoutAlt === 'boolean' ? item.withoutAlt : def.withoutAlt }
            : {}),
        };
        // Миграция со старого неработающего Ctrl+Shift+F (без withoutAlt) на свободную клавишу F8.
        if (
          key === 'mark' &&
          item.withoutAlt === undefined &&
          item.code === 'KeyF' &&
          item.ctrl &&
          item.shift &&
          !item.alt
        ) {
          out.mark = { ...DEFAULT_HOTKEYS.mark };
        }
      }
    }
    return out;
  } catch {
    return { ...DEFAULT_HOTKEYS };
  }
}

export function saveHotkeys(map: HotkeyMap): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new Event(HOTKEYS_EVENT));
}
