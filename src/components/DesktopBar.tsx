import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Download,
  Keyboard,
  Maximize,
  Minus,
  Radio,
  RefreshCw,
  RotateCw,
  Settings,
  X,
} from 'lucide-react';
import {
  DEFAULT_HOTKEYS,
  eventToKeyCombo,
  HOTKEY_META,
  HOTKEYS_EVENT,
  isModifierCode,
  loadHotkeys,
  saveHotkeys,
  serializeDesktopHotkeys,
  serializeMapHotkeys,
  type HotkeyAction,
  type HotkeyMap,
} from '../lib/hotkeys';
import { hotkeyLabel, translateOverlayStatus, useI18n } from '../lib/i18n';
import { SettingsDialog } from './SettingsDialog';
import '../styles/update.css';

const bridge = (window as Window & { chrome?: { webview?: EventTarget & {
  postMessage(value: string): void;
} } }).chrome?.webview;

function command(name: string) { bridge?.postMessage('ui:' + name); }

type UpdatePhase =
  | 'idle'
  | 'checking'
  | 'uptodate'
  | 'available'
  | 'downloading'
  | 'verifying'
  | 'extracting'
  | 'installed'
  | 'ready'
  | 'error';

interface UpdateInfo {
  phase: UpdatePhase;
  version: string;
  percent: number;
  received: number;
  total: number;
  message: string;
}

const INITIAL_UPDATE: UpdateInfo = {
  phase: 'checking',
  version: '',
  percent: 0,
  received: 0,
  total: 0,
  message: '',
};

function parseUpdate(raw: string): UpdateInfo {
  const parts = raw.split('|');
  const phase = (parts[0] || 'idle') as UpdatePhase;
  return {
    phase,
    version: parts[1] || '',
    percent: Math.max(0, Math.min(100, Number(parts[2]) || 0)),
    received: Number(parts[3]) || 0,
    total: Number(parts[4]) || 0,
    message: parts.slice(5).join('|'),
  };
}

function formatMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1).replace('.', ',');
}

export function DesktopBar() {
  const { lang, t } = useI18n();
  const [status, setStatus] = useState('Ожидание игры');
  const [history, setHistory] = useState<string[]>([]);
  const [version, setVersion] = useState('');
  const [panel, setPanel] = useState<'help' | 'keys' | 'log'>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hotkeys, setHotkeys] = useState<HotkeyMap>(() => loadHotkeys());
  const [recording, setRecording] = useState<HotkeyAction | null>(null);
  const [update, setUpdate] = useState<UpdateInfo>(INITIAL_UPDATE);
  const [updateOpen, setUpdateOpen] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const updateModal = useRef<HTMLDialogElement>(null);
  const promptedVersion = useRef('');
  const active = status !== 'Пауза';

  useEffect(() => {
    const receive = (e: Event) => {
      const data = String((e as MessageEvent).data);
      if (data.startsWith('ui:state:')) setStatus(data.slice(9));
      if (data.startsWith('ui:version:')) setVersion(data.slice(11));
      if (data.startsWith('ui:history:')) setHistory(data.slice(11).split('\n').filter(Boolean));
      if (data.startsWith('ui:update:')) {
        const next = parseUpdate(data.slice(10));
        setUpdate(next);
        if ((next.phase === 'available' || next.phase === 'ready')
            && next.version && promptedVersion.current !== `${next.phase}:${next.version}`) {
          promptedVersion.current = `${next.phase}:${next.version}`;
          setUpdateOpen(true);
        } else if (next.phase === 'installed') {
          setUpdateOpen(true);
        }
      }
    };
    bridge?.addEventListener('message', receive);
    command('ready');
    const initialHotkeys = loadHotkeys();
    command('hotkeys:' + serializeDesktopHotkeys(initialHotkeys));
    command('mapkeys:' + serializeMapHotkeys(initialHotkeys));
    return () => bridge?.removeEventListener('message', receive);
  }, []);

  useEffect(() => {
    const sync = () => {
      const next = loadHotkeys();
      setHotkeys(next);
      command('hotkeys:' + serializeDesktopHotkeys(next));
      command('mapkeys:' + serializeMapHotkeys(next));
    };
    window.addEventListener(HOTKEYS_EVENT, sync);
    return () => window.removeEventListener(HOTKEYS_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!recording) return;
    const meta = HOTKEY_META.find((m) => m.action === recording);
    let pendingModifier: KeyboardEvent | null = null;

    const commit = (combo: ReturnType<typeof eventToKeyCombo>) => {
      if (!combo) return;
      const prev = loadHotkeys();
      const prevWithoutAlt = prev[recording].withoutAlt;
      const next = {
        ...prev,
        [recording]: prevWithoutAlt !== undefined ? { ...combo, withoutAlt: prevWithoutAlt } : combo,
      };
      saveHotkeys(next);
      setRecording(null);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.code === 'Escape') {
        setRecording(null);
        return;
      }
      if (isModifierCode(event.code)) {
        if (meta?.allowModifierOnly) pendingModifier = event;
        return;
      }
      pendingModifier = null;
      const combo = eventToKeyCombo(event, { allowModifierOnly: meta?.allowModifierOnly });
      commit(combo);
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (!pendingModifier || !meta?.allowModifierOnly) return;
      if (event.code !== pendingModifier.code) return;
      event.preventDefault();
      event.stopPropagation();
      const combo = eventToKeyCombo(pendingModifier, { allowModifierOnly: true });
      pendingModifier = null;
      commit(combo);
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [recording]);

  useEffect(() => {
    if (panel) modal.current?.showModal();
  }, [panel]);

  useEffect(() => {
    const dialog = updateModal.current;
    if (!dialog) return;
    if (updateOpen && !dialog.open) dialog.showModal();
    else if (!updateOpen && dialog.open) dialog.close();
  }, [updateOpen]);

  useEffect(() => {
    if (update.phase !== 'installed') return;
    const timer = window.setTimeout(() => command('update-restart'), 1100);
    return () => window.clearTimeout(timer);
  }, [update.phase]);

  const busy = update.phase === 'downloading' || update.phase === 'verifying' || update.phase === 'extracting';

  const onUpdateButton = () => {
    if (update.phase === 'uptodate' || update.phase === 'idle') {
      promptedVersion.current = '';
      command('update-check');
      return;
    }
    if (update.phase === 'checking') return;
    setUpdateOpen(true);
  };

  const updateButton = (() => {
    switch (update.phase) {
      case 'checking':
        return {
          cls: 'update-btn update-btn--checking',
          title: 'Проверка обновлений…',
          icon: <RefreshCw size={13} />,
          label: 'Проверка…',
        };
      case 'available':
        return {
          cls: 'update-btn update-btn--available',
          title: `Доступна версия ${update.version} — нажмите для установки`,
          icon: <Download size={13} />,
          label: update.version,
        };
      case 'downloading':
      case 'verifying':
      case 'extracting':
        return {
          cls: 'update-btn update-btn--busy',
          title: 'Установка обновления…',
          icon: <RefreshCw size={13} />,
          label: `${update.percent}%`,
        };
      case 'installed':
      case 'ready':
        return {
          cls: 'update-btn update-btn--ready',
          title: `Версия ${update.version} готова — перезапустить`,
          icon: <RotateCw size={13} />,
          label: 'Перезапуск',
        };
      case 'error':
        return {
          cls: 'update-btn update-btn--error',
          title: update.message || 'Ошибка проверки обновлений — повторить',
          icon: <AlertTriangle size={13} />,
          label: '',
        };
      default:
        return {
          cls: 'update-btn update-btn--uptodate',
          title: `Актуальная версия ${version || update.version} · проверить снова`,
          icon: <CheckCircle2 size={13} />,
          label: '',
        };
    }
  })();

  const progressText = (() => {
    if (update.phase === 'downloading') {
      return update.total > 0
        ? t('updateDownload', { got: formatMb(update.received), total: formatMb(update.total) })
        : t('updateDownloading');
    }
    if (update.phase === 'verifying') return t('updateVerifying');
    if (update.phase === 'extracting') return t('updateExtracting');
    if (update.phase === 'installed') return t('updateInstalledRestart');
    return '';
  })();

  const toggleWithoutAlt = (action: HotkeyAction) => {
    const prev = loadHotkeys();
    const cur = prev[action];
    saveHotkeys({
      ...prev,
      [action]: { ...cur, withoutAlt: !cur.withoutAlt },
    });
  };

  const actions = [
    [t('settings'), Settings, () => setSettingsOpen(true)],
    [t('hotkeysTitle'), Keyboard, () => setPanel('keys')],
    [t('helpTitle'), CircleHelp, () => setPanel('help')],
    [t('minimize'), Minus, () => command('min')],
    [t('maximize'), Maximize, () => command('size')],
    [t('close'), X, () => command('close')],
  ] as const;

  const displayStatus = translateOverlayStatus(status, lang);

  return <>
    <div className="window-tools">
      {actions.map(([title, Icon, onClick]) =>
        <button key={title} aria-label={title} title={title} onClick={onClick}><Icon size={15}/></button>)}
    </div>
    <div className="watch">
      <button aria-pressed={active} onClick={() => command('auto')} title={t('autoTitle')}>
        <Radio size={16}/> {t('auto')}
      </button>
      <span>{displayStatus}</span>
      <button
        type="button"
        className={updateButton.cls}
        onClick={onUpdateButton}
        title={updateButton.title}
        aria-label={updateButton.title}
      >
        {updateButton.icon}
        {updateButton.label && <span>{updateButton.label}</span>}
      </button>
      <button className="ledger" onClick={() => setPanel('log')} title={t('logTitle')}>
        <BookOpen size={15}/><span>{history[0]?.slice(11) || t('logShort')}</span>
      </button>
    </div>

    <SettingsDialog
      open={settingsOpen}
      onClose={() => setSettingsOpen(false)}
      version={version}
      isOverlay
      onOpenHotkeys={() => setPanel('keys')}
      onCheckUpdates={() => command('update-check')}
    />

    <dialog
      className={`game-dialog ${panel === 'keys' ? 'game-dialog--keys' : ''}`}
      ref={modal}
      onClose={() => {
        setPanel(undefined);
        setRecording(null);
      }}
    >
      <header>
        {panel === 'log'
          ? t('logTitle')
          : panel === 'keys'
            ? t('hotkeysTitle')
            : `${t('appName')} · ${version}`}
        <button aria-label={t('close')} onClick={() => modal.current?.close()}><X size={18}/></button>
      </header>
      {panel === 'log' ? history.map((line,i) => <p key={i}><time>{line.slice(0,8)}</time>{line.slice(11)}</p>) : panel === 'keys' ? (
        <div className="sp-hotkeys">
          <p className="sp-hotkeys__hint">
            {t('hotkeysHint', { key: hotkeys.interact.label })}
          </p>
          {HOTKEY_META.map((item) => {
            const isRec = recording === item.action;
            const combo = hotkeys[item.action];
            const noAlt = Boolean(combo.withoutAlt);
            return (
              <div className={`sp-hotkeys__row ${isRec ? 'is-recording' : ''}`} key={item.action}>
                <span>{hotkeyLabel(item.action, lang)}</span>
                <div className="sp-hotkeys__controls">
                  {item.supportsNoAlt && (
                    <button
                      type="button"
                      className={`sp-hotkeys__noalt ${noAlt ? 'is-on' : ''}`}
                      aria-pressed={noAlt}
                      onClick={() => toggleWithoutAlt(item.action)}
                      title={t('withoutKey', { key: hotkeys.interact.label })}
                    >
                      {t('withoutKey', { key: hotkeys.interact.label })}
                    </button>
                  )}
                  <button
                    type="button"
                    className={`sp-hotkeys__key ${isRec ? 'is-recording' : ''}`}
                    onClick={() => setRecording(isRec ? null : item.action)}
                  >
                    {isRec ? t('pressAnyKey') : combo.label}
                  </button>
                </div>
              </div>
            );
          })}
          <div className="sp-hotkeys__foot">
            <span className="sp-hotkeys__esc">{t('escCancel')}</span>
            <button
              type="button"
              className="sp-hotkeys__reset"
              onClick={() => {
                setRecording(null);
                saveHotkeys({ ...DEFAULT_HOTKEYS });
              }}
            >
              {t('resetDefaults')}
            </button>
          </div>
        </div>
      ) : <>
        <p><b>{t('ovHelp1Title')}</b>{t('ovHelp1Text', { interact: hotkeys.interact.label })}</p>
        <p><b>{t('ovHelp2Title')}</b>{t('ovHelp2Text', { mark: hotkeys.mark.label })}</p>
        <p><b>{t('ovHelp3Title')}</b>{t('ovHelp3Text')}</p>
        <p><b>{hotkeys.toggle.label}</b>{hotkeyLabel('toggle', lang)}</p>
        <div className="sp-settings__actions" style={{ marginTop: 10 }}>
          <button type="button" className="sp-settings__action-btn" onClick={() => setPanel('keys')}>
            <Keyboard size={14} aria-hidden="true" />
            <span>{t('ovHelpOpenKeys')}</span>
          </button>
          <button
            type="button"
            className="sp-settings__action-btn"
            onClick={() => {
              modal.current?.close();
              setSettingsOpen(true);
            }}
          >
            <Settings size={14} aria-hidden="true" />
            <span>{t('ovHelpOpenSettings')}</span>
          </button>
        </div>
      </>}
    </dialog>

    <dialog
      className="game-dialog update-dialog"
      ref={updateModal}
      onClose={() => setUpdateOpen(false)}
    >
      <header>
        {update.phase === 'error'
          ? 'Ошибка обновления'
          : busy
            ? `Установка · ${update.version}`
            : update.phase === 'installed'
              ? `Готово · ${update.version}`
              : `Обновление · ${update.version}`}
        {!busy && (
          <button aria-label="Закрыть" onClick={() => setUpdateOpen(false)}><X size={18}/></button>
        )}
      </header>

      {update.phase === 'available' && <>
        <p>
          Доступна новая версия атласа.
          {version && (
            <><br/><span className="update-dialog__versions">{version} → {update.version}</span></>
          )}
        </p>
        <p className="update-dialog__hint">
          Приложение скачает подписанный архив, покажет прогресс установки и перезапустится автоматически.
        </p>
        <div className="update-dialog__actions">
          <button type="button" className="update-action" onClick={() => setUpdateOpen(false)}>Позже</button>
          <button type="button" className="update-action update-action--primary" onClick={() => command('update-install')}>
            Установить и перезапустить
          </button>
        </div>
      </>}

      {(busy || update.phase === 'installed') && <>
        <div className="update-dialog__stage">
          <span>{progressText}</span>
          <span className="update-dialog__pct">{update.percent}%</span>
        </div>
        <div className="update-progress" role="progressbar" aria-valuenow={update.percent} aria-valuemin={0} aria-valuemax={100}>
          <div className="update-progress__fill" style={{ width: `${update.percent}%` }} />
        </div>
        <p className="update-dialog__hint">
          {update.phase === 'installed'
            ? 'Сейчас атлас автоматически перезапустится в обновлённую версию.'
            : 'Пожалуйста, не закрывайте окно до завершения установки.'}
        </p>
        {update.phase === 'installed' && (
          <div className="update-dialog__actions">
            <button type="button" className="update-action update-action--primary" onClick={() => command('update-restart')}>
              Перезапустить сейчас
            </button>
          </div>
        )}
      </>}

      {update.phase === 'ready' && <>
        <p>Версия <b>{update.version}</b> уже загружена и проверена. Перезапустите атлас, чтобы применить её.</p>
        <div className="update-dialog__actions">
          <button type="button" className="update-action" onClick={() => setUpdateOpen(false)}>Позже</button>
          <button type="button" className="update-action update-action--primary" onClick={() => command('update-restart')}>
            Перезапустить сейчас
          </button>
        </div>
      </>}

      {update.phase === 'error' && <>
        <p>{update.message || 'Не удалось проверить или установить обновление.'}</p>
        <div className="update-dialog__actions">
          <button type="button" className="update-action" onClick={() => setUpdateOpen(false)}>Закрыть</button>
          <button
            type="button"
            className="update-action update-action--primary"
            onClick={() => {
              if (update.version && version && update.version !== version) command('update-install');
              else {
                setUpdateOpen(false);
                command('update-check');
              }
            }}
          >
            Повторить
          </button>
        </div>
      </>}
    </dialog>
  </>;
}
