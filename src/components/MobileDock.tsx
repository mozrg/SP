import { useEffect, useRef } from 'react';
import { Bookmark, Map as MapIcon, Search, SlidersHorizontal } from 'lucide-react';
import { SidebarContent, type SidebarContentProps } from './Sidebar';

export type MobilePanel = 'filters' | 'districts' | 'search' | 'favorites' | null;

interface MobileDockProps {
  panel: MobilePanel;
  onOpenPanel: (panel: Exclude<MobilePanel, null>) => void;
  onClosePanel: () => void;
  sidebar: SidebarContentProps;
  favoritesCount: number;
  districtSelected: boolean;
}

/** Нижняя панель инструментов и выдвижной лист реестра для узких экранов. */
export function MobileDock({
  panel,
  onOpenPanel,
  onClosePanel,
  sidebar,
  favoritesCount,
  districtSelected,
}: MobileDockProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const open = panel !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const togglePanel = (next: Exclude<MobilePanel, null>) => {
    if (panel === next) onClosePanel();
    else onOpenPanel(next);
  };

  return (
    <>
      <nav className="mobile-dock" aria-label="Инструменты карты">
        <button
          type="button"
          className={`mobile-dock__button ${panel === 'filters' ? 'is-active' : ''}`}
          aria-pressed={panel === 'filters'}
          onClick={() => togglePanel('filters')}
        >
          <SlidersHorizontal size={17} aria-hidden="true" />
          <span>Фильтры</span>
        </button>
        <button
          type="button"
          className={`mobile-dock__button ${districtSelected ? 'is-marked' : ''} ${panel === 'districts' ? 'is-active' : ''}`}
          aria-pressed={panel === 'districts'}
          onClick={() => togglePanel('districts')}
        >
          <span className="mobile-dock__icon-wrap">
            <MapIcon size={17} aria-hidden="true" />
            {districtSelected && <span className="mobile-dock__dot" aria-hidden="true" />}
          </span>
          <span>Районы</span>
        </button>
        <button
          type="button"
          className={`mobile-dock__button mobile-dock__button--primary ${panel === 'search' ? 'is-active' : ''}`}
          aria-pressed={panel === 'search'}
          onClick={() => togglePanel('search')}
        >
          <Search size={17} aria-hidden="true" />
          <span>Поиск</span>
        </button>
        <button
          type="button"
          className={`mobile-dock__button ${panel === 'favorites' ? 'is-active' : ''}`}
          aria-pressed={panel === 'favorites'}
          onClick={() => togglePanel('favorites')}
        >
          <span className="mobile-dock__icon-wrap">
            <Bookmark size={17} aria-hidden="true" />
            {favoritesCount > 0 && (
              <span className="mobile-dock__badge" aria-hidden="true">
                {favoritesCount > 99 ? '99+' : favoritesCount}
              </span>
            )}
          </span>
          <span>Избранное</span>
        </button>
      </nav>

      <dialog
        ref={dialogRef}
        className="mobile-sheet"
        aria-label="Реестр меток"
        onClose={onClosePanel}
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close();
        }}
      >
        <div className="mobile-sheet__surface">
          <span className="mobile-sheet__grabber" aria-hidden="true" />
          <SidebarContent
            {...sidebar}
            variant="sheet"
            onCloseSheet={() => dialogRef.current?.close()}
          />
        </div>
      </dialog>
    </>
  );
}
