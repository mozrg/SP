import { useEffect, useRef, useState } from 'react';
import { BookOpen, CircleHelp, Maximize, Minus, Radio, X } from 'lucide-react';

const bridge = (window as Window & { chrome?: { webview?: EventTarget & {
  postMessage(value: string): void;
} } }).chrome?.webview;

function command(name: string) { bridge?.postMessage('ui:' + name); }

export function DesktopBar() {
  const [status, setStatus] = useState('Ожидание игры');
  const [history, setHistory] = useState<string[]>([]);
  const [version, setVersion] = useState('');
  const [panel, setPanel] = useState<'help' | 'log'>();
  const modal = useRef<HTMLDialogElement>(null);
  const active = status !== 'Пауза';
  useEffect(() => {
    const receive = (e: Event) => {
      const data = String((e as MessageEvent).data);
      if (data.startsWith('ui:state:')) setStatus(data.slice(9));
      if (data.startsWith('ui:version:')) setVersion(data.slice(11));
      if (data.startsWith('ui:history:')) setHistory(data.slice(11).split('\n').filter(Boolean));
    };
    bridge?.addEventListener('message', receive);
    command('ready');
    return () => bridge?.removeEventListener('message', receive);
  }, []);
  useEffect(() => { if (panel) modal.current?.showModal(); }, [panel]);
  const actions = [
    ['Справка', CircleHelp, () => setPanel('help')],
    ['Свернуть', Minus, () => command('min')],
    ['Изменить размер', Maximize, () => command('size')],
    ['Закрыть', X, () => command('close')],
  ] as const;
  return <>
    <div className="window-tools">
      {actions.map(([title, Icon, onClick]) =>
        <button key={title} aria-label={title} title={title} onClick={onClick}><Icon size={16}/></button>)}
    </div>
    <div className="watch">
      <button aria-pressed={active} onClick={() => command('auto')} title="Автоматические отметки">
        <Radio size={16}/> Авто
      </button>
      <span>{status}</span>
      <button className="ledger" onClick={() => setPanel('log')} title="Журнал событий">
        <BookOpen size={15}/><span>{history[0]?.slice(11) || 'Журнал'}</span>
      </button>
    </div>
    <dialog className="game-dialog" ref={modal} onClose={() => setPanel(undefined)}>
      <header>{panel === 'log' ? 'Журнал событий' : 'Атлас Сильвернии · ' + version}
        <button aria-label="Закрыть панель" onClick={() => modal.current?.close()}><X size={18}/></button>
      </header>
      {panel === 'log' ? history.map((line,i) => <p key={i}><time>{line.slice(0,8)}</time>{line.slice(11)}</p>) : <>
        <p>Обновления загружаются в фоне и применяются при следующем запуске. Прогресс хранится на этом компьютере.</p>
        <p>Оставьте мини-карту и награды видимыми. Синяя точка следует за персонажем. Кнопка с прицелом переключает слежение и свободный просмотр. При слежении масштаб меняется кнопками карты.</p>
        <p>«Авто» включает распознавание. Нажмите на последнее событие, чтобы открыть журнал. Ошибочную отметку можно снять в карточке места.</p>
        <p><b>Alt</b>Удерживайте в игре, чтобы пользоваться картой. Отпустите, чтобы вернуть управление камере.</p>
        <p><b>Ctrl + Shift + M</b>Скрыть или вернуть атлас</p>
        <p><b>Ctrl + Shift + F</b>Отметить выбранное место</p>
        <p>Перетаскивайте окно за заголовок. Двойной щелчок меняет размер.</p>
      </>}
    </dialog>
  </>;
}
