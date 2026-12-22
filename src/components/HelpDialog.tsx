import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ExternalLink,
  MapPin,
  Move,
  Shuffle,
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
  type HotkeyAction,
  type HotkeyMap,
} from '../lib/hotkeys';

interface HelpDialogProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    icon: Move,
    title: 'Двигайте карту',
    text: 'Тяните мышью или пальцем. Колесо мыши и щипок двумя пальцами меняют масштаб.',
  },
  {
    icon: MapPin,
    title: 'Открывайте метки и районы',
    text: 'У каждой точки свой значок. Приблизьте карту, чтобы разделить соседние находки. Нажмите на значок для просмотра карточки. Вкладка «Районы» подсветит границы и покажет прогресс.',
  },
  {
    icon: Check,
    title: 'Отмечайте найденное',
    text: 'Кнопка «Отметить найденной» добавляет метку в журнал находок. Прогресс сохраняется в этом браузере.',
  },
  {
    icon: Bookmark,
    title: 'Собирайте избранное',
    text: 'Закладка в карточке сохраняет место во вкладке «Избранное». А «Случайная находка» выбирает неотмеченную метку из включённых категорий.',
  },
];

export function HelpDialog({ open, onClose }: HelpDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [hotkeys, setHotkeys] = useState<HotkeyMap>(() => loadHotkeys());
  const [recording, setRecording] = useState<HotkeyAction | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) {
      dialog.close();
      setRecording(null);
    }
  }, [open]);

  useEffect(() => {
    const sync = () => setHotkeys(loadHotkeys());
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
      saveHotkeys({
        ...prev,
        [recording]: prevWithoutAlt !== undefined ? { ...combo, withoutAlt: prevWithoutAlt } : combo,
      });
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
      commit(eventToKeyCombo(event, { allowModifierOnly: meta?.allowModifierOnly }));
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (!pendingModifier || !meta?.allowModifierOnly || event.code !== pendingModifier.code) return;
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

  return (
    <dialog
      ref={dialogRef}
      className="help-dialog"
      aria-labelledby="help-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <div className="help-dialog__surface">
        <header className="help-dialog__head">
          <div>
            <p className="help-dialog__kicker">Справка</p>
            <h2 className="help-dialog__title" id="help-title">
              Как читать атлас
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Закрыть справку"
            onClick={() => dialogRef.current?.close()}
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <div className="help-dialog__scroll">
          <p className="help-dialog__lead">
            «Атлас» — интерактивный навигатор по Сильвернии для Silver Palace. Здесь собраны
            сундуки, ресурсы, когнито-пины, головоломки, помещения и двенадцать районов города.
          </p>

          <div className="help-dialog__columns">
            <section aria-labelledby="help-basics">
              <h3 className="help-dialog__section-title" id="help-basics">
                С чего начать
              </h3>
              <ol className="help-steps">
                {STEPS.map((step, index) => {
                  const Icon = step.icon;
                  return (
                    <li className="help-step" key={step.title}>
                      <span className="help-step__icon" aria-hidden="true">
                        <Icon size={18} />
                      </span>
                      <div>
                        <p className="help-step__title">
                          <span className="help-step__num">{index + 1}.</span> {step.title}
                        </p>
                        <p className="help-step__text">{step.text}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="help-tip">
                <Shuffle size={17} aria-hidden="true" />
                <p>
                  Не знаете, куда пойти? Откройте вкладку <strong>«Районы»</strong> — атлас
                  подсветит границы квартала, покажет его описание и статистику. А{' '}
                  <strong>«Случайная находка»</strong> на панели управления картой откроет случайную
                  неотмеченную метку.
                </p>
              </div>
            </section>

            <div className="help-dialog__side">
              <section aria-labelledby="help-hotkeys">
                <div className="hotkey-head">
                  <h3 className="help-dialog__section-title" id="help-hotkeys">
                    Горячие клавиши
                  </h3>
                  <button
                    type="button"
                    className="sp-hotkeys__reset"
                    onClick={() => {
                      setRecording(null);
                      saveHotkeys({ ...DEFAULT_HOTKEYS });
                    }}
                  >
                    Сбросить
                  </button>
                </div>
                <p className="sp-hotkeys__hint">
                  Нажмите на клавишу, чтобы переназначить на любую свою клавишу или комбинацию.
                </p>
                <dl className="hotkey-list">
                  {HOTKEY_META.filter((item) => !item.desktopOnly).map((item) => {
                    const isRec = recording === item.action;
                    return (
                      <div className="hotkey-row" key={item.action}>
                        <dt>
                          <button
                            type="button"
                            className={`sp-hotkeys__key ${isRec ? 'is-recording' : ''}`}
                            onClick={() => setRecording(isRec ? null : item.action)}
                            title="Нажмите, чтобы изменить сочетание"
                          >
                            {isRec ? 'Нажмите…' : hotkeys[item.action].label}
                          </button>
                        </dt>
                        <dd>{item.label}</dd>
                      </div>
                    );
                  })}
                  <div className="hotkey-row">
                    <dt>
                      <kbd>←</kbd>
                      <kbd>↑</kbd>
                      <kbd>→</kbd>
                      <kbd>↓</kbd>
                    </dt>
                    <dd>Сдвинуть карту</dd>
                  </div>
                  <div className="hotkey-row">
                    <dt>
                      <kbd>Esc</kbd>
                    </dt>
                    <dd>Закрыть карточку, район или меню</dd>
                  </div>
                </dl>
              </section>

              <section aria-labelledby="help-data" className="help-about">
                <h3 className="help-dialog__section-title" id="help-data">
                  О данных
                </h3>
                <p>
                  На карте <strong>1 494 метки</strong> в 23 категориях. Подложка — внутриигровая
                  карта Сильвернии размером 2,4 × 1,6 км, значки — официальные игровые иконки.
                  Координаты, названия и границы 12 районов сверены по игровым данным и наборам
                  сообщества{' '}
                  <a
                    href="https://www.prydwen.gg/silver-palace/map"
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    Prydwen
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>{' '}
                  (декабрь 2026). Границы 12 районов построены по игровой карте и меткам кварталов
                  сообщества.
                </p>
                <p>
                  Отметки о найденном, избранное и выбранные категории хранятся только в вашем
                  браузере и никуда не отправляются. После обновлений игры расположение отдельных
                  меток может измениться.
                </p>
                <p className="help-about__disclaimer">
                  Неофициальный фанатский проект. Silver Palace, Сильверния и игровые материалы
                  принадлежат Elementa Games и Silver Studio. Проект не связан с правообладателями и
                  не одобрен ими.
                </p>
                <a
                  className="text-link"
                  href="https://silverpalace.elementagames.com/en-us/"
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  Официальный сайт Silver Palace
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              </section>
            </div>
          </div>
        </div>

        <footer className="help-dialog__foot">
          <p>Прогресс хранится локально — регистрация не нужна.</p>
          <button
            type="button"
            className="primary-button"
            onClick={() => dialogRef.current?.close()}
          >
            Вернуться к карте
          </button>
        </footer>
      </div>
    </dialog>
  );
}
