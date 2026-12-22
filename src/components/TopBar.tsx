import { useEffect, useRef, useState } from 'react';
import { ChevronDown, CircleHelp, Download, RotateCcw } from 'lucide-react';
import { formatCount, formatPercent, pluralRu } from '../lib/atlas';
import '../styles/download.css';
import { SilverPalaceCrest } from './SilverPalaceCrest';
import { APP_VERSION } from './DownloadsDialog';

export interface GroupStat {
  id: string;
  name: string;
  found: number;
  total: number;
}

interface TopBarProps {
  foundCount: number;
  totalCount: number;
  groupStats: GroupStat[];
  visibleCount: number;
  activeCategoriesCount: number;
  onResetProgress: () => void;
  onOpenHelp: () => void;
  onOpenDownloads: () => void;
  onHome: () => void;
}

export function TopBar({
  foundCount,
  totalCount,
  groupStats,
  visibleCount,
  activeCategoriesCount,
  onResetProgress,
  onOpenHelp,
  onOpenDownloads,
  onHome,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const menuRef = useRef<HTMLDialogElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const percent = totalCount > 0 ? (foundCount / totalCount) * 100 : 0;

  // Журнал находок открывается как модальный <dialog>: фон становится инертным,
  // Escape и клик по подложке закрывают меню, а фокус возвращается на кнопку.
  useEffect(() => {
    if (!menuOpen) return;
    const dialog = menuRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, [menuOpen]);

  const closeMenu = () => {
    const dialog = menuRef.current;
    if (dialog?.open) dialog.close();
    else {
      setMenuOpen(false);
      setConfirmReset(false);
    }
  };

  return (
    <header className="topbar">
      <button
        type="button"
        className="brand"
        onClick={onHome}
        aria-label="Silver Palace — Атлас Сильвернии. Вернуться к обзору карты"
        title="К обзору карты"
      >
        <span className="brand__crest">
          <SilverPalaceCrest className="brand__emblem" size={42} />
        </span>
        <span className="brand__text">
          <span className="brand__title">Silver Palace</span>
          <span className="brand__sub">Атлас Сильвернии · интерактивная карта города</span>
        </span>
      </button>
      <span className="topbar__filigree" aria-hidden="true">
        <i />
      </span>

      <div className="topbar__spacer" />

      <div className="topbar__actions">
        {location.hostname !== 'silvernia.invalid' && (
          <button
            type="button"
            className="download-atlas"
            onClick={onOpenDownloads}
            title={`Скачать Атлас Сильвернии для Windows · все версии (актуальная v${APP_VERSION})`}
            aria-label="Открыть окно загрузки всех версий для Windows"
          >
            <Download size={16} aria-hidden="true" />
            <span className="download-atlas__label">Скачать</span>
            <span className="download-atlas__ver">v{APP_VERSION}</span>
          </button>
        )}
        <button
          type="button"
          className="topbar-action"
          onClick={onOpenHelp}
          aria-label="Как пользоваться картой"
          title="Как пользоваться картой"
        >
          <CircleHelp size={18} aria-hidden="true" />
          <span className="topbar-action__label">Как пользоваться</span>
        </button>

        <div className="progress">
          <button
            ref={buttonRef}
            type="button"
            className={`progress-button ${menuOpen ? 'is-open' : ''}`}
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            aria-controls="progress-menu"
            aria-label={`Журнал находок: найдено ${formatCount(foundCount)} из ${formatCount(totalCount)}. Открыть прогресс`}
            onClick={() => {
              if (menuOpen) closeMenu();
              else setMenuOpen(true);
            }}
          >
            <ProgressRing percent={percent} complete={totalCount > 0 && foundCount === totalCount} />
            <span className="progress-button__text">
              <span className="progress-button__label">Журнал находок</span>
              <span className="progress-button__value">
                {formatCount(foundCount)} <span>из {formatCount(totalCount)}</span>
              </span>
            </span>
            <span className="progress-button__mobile" aria-hidden="true">
              {formatCount(foundCount)} / {formatCount(totalCount)}
            </span>
            <ChevronDown
              size={16}
              className={`progress-button__chevron ${menuOpen ? 'is-open' : ''}`}
              aria-hidden="true"
            />
          </button>

          <dialog
            ref={menuRef}
            className="progress-menu"
            id="progress-menu"
            aria-label="Журнал находок"
            onClose={() => {
              setMenuOpen(false);
              setConfirmReset(false);
            }}
            onClick={(event) => {
              const dialog = menuRef.current;
              if (!dialog || event.target !== dialog) return;
              const rect = dialog.getBoundingClientRect();
              const outside =
                event.clientX < rect.left ||
                event.clientX > rect.right ||
                event.clientY < rect.top ||
                event.clientY > rect.bottom;
              if (outside) dialog.close();
            }}
          >
            {menuOpen && (
              <>
                <div className="progress-menu__top">
                  <div>
                    <p className="progress-menu__title">Прогресс исследования</p>
                    <p className="progress-menu__total">
                      {formatCount(foundCount)} <span>из {formatCount(totalCount)} меток</span>
                    </p>
                  </div>
                  <span className="progress-menu__percent">{formatPercent(foundCount, totalCount)}</span>
                </div>

                <div className="progress-bar" aria-hidden="true">
                  <span style={{ width: `${Math.min(100, percent)}%` }} />
                </div>

                <ul className="progress-menu__groups" role="list">
                  {groupStats.map((group) => (
                    <li key={group.id}>
                      <div className="progress-menu__group-row">
                        <span>{group.name}</span>
                        <span className="progress-menu__group-count">
                          {formatCount(group.found)} / {formatCount(group.total)}
                        </span>
                      </div>
                      <div className="mini-bar" aria-hidden="true">
                        <span
                          style={{ width: `${group.total ? (group.found / group.total) * 100 : 0}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>

                <p className="progress-menu__note">
                  Отметки и избранное сохраняются в этом браузере. Сейчас на карте{' '}
                  {formatCount(visibleCount)} {pluralRu(visibleCount, ['метка', 'метки', 'меток'])} в{' '}
                  {activeCategoriesCount}{' '}
                  {pluralRu(activeCategoriesCount, ['категории', 'категориях', 'категориях'])}.
                </p>

                {confirmReset ? (
                  <div className="progress-confirm" role="group" aria-label="Подтверждение сброса прогресса">
                    <p>Снять все отметки о находках? Избранное останется на месте.</p>
                    <div className="progress-confirm__actions">
                      <button
                        type="button"
                        className="danger-button"
                        onClick={() => {
                          onResetProgress();
                          closeMenu();
                        }}
                      >
                        Сбросить
                      </button>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => setConfirmReset(false)}
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="menu-action"
                    disabled={foundCount === 0}
                    onClick={() => setConfirmReset(true)}
                  >
                    <RotateCcw size={16} aria-hidden="true" />
                    Сбросить прогресс
                  </button>
                )}
              </>
            )}
          </dialog>
        </div>
      </div>
    </header>
  );
}

interface ProgressRingProps {
  percent: number;
  complete: boolean;
}

function ProgressRing({ percent, complete }: ProgressRingProps) {
  const radius = 15;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(100, Math.max(0, percent)) / 100);

  return (
    <span className={`progress-ring ${complete ? 'is-complete' : ''}`} aria-hidden="true">
      <svg width="38" height="38" viewBox="0 0 38 38" fill="none">
        <circle cx="19" cy="19" r={radius} stroke="currentColor" strokeOpacity="0.16" strokeWidth="3" />
        <circle
          cx="19"
          cy="19"
          r={radius}
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 19 19)"
        />
      </svg>
      <span className="progress-ring__core" />
    </span>
  );
}
