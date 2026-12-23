import { useEffect, useRef } from 'react';
import { Bookmark, Map as MapIcon, Search, SlidersHorizontal } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { SidebarContent, type SidebarContentProps, type SidebarTab } from './Sidebar';

export type MobilePanel = 'filters' | 'districts' | 'search' | 'favorites' | null;

interface MobileDockProps {
  panel: MobilePanel;
  activeTab: SidebarTab;
  showDistricts: boolean;
  activeCategoriesCount: number;
  selectedDistrictColor: string | null;
  onOpenPanel: (panel: Exclude<MobilePanel, null>) => void;
  onClosePanel: () => void;
  sidebar: SidebarContentProps;
  favoritesCount: number;
  districtSelected: boolean;
}

function tabToDock(tab: SidebarTab): Exclude<MobilePanel, null> {
  if (tab === 'districts') return 'districts';
  if (tab === 'search') return 'search';
  if (tab === 'favorites') return 'favorites';
  return 'filters';
}

/** Нижняя панель инструментов и выдвижной лист реестра — единый вид и связанное состояние. */
export function MobileDock({
  panel,
  activeTab,
  showDistricts,
  activeCategoriesCount,
  selectedDistrictColor,
  onOpenPanel,
  onClosePanel,
  sidebar,
  favoritesCount,
  districtSelected,
}: MobileDockProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const open = panel !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  // Активная кнопка нижней панели всегда совпадает с активным режимом карты и вкладкой листа.
  const currentDock: Exclude<MobilePanel, null> = open
    ? tabToDock(activeTab)
    : showDistricts
      ? 'districts'
      : 'filters';

  const togglePanel = (next: Exclude<MobilePanel, null>) => {
    if (open && currentDock === next) onClosePanel();
    else onOpenPanel(next);
  };

  return (
    <>
      <nav className="mobile-dock" aria-label="Инструменты карты">
        <button
          type="button"
          className={`mobile-dock__button ${currentDock === 'filters' ? 'is-active' : ''}`}
          aria-pressed={currentDock === 'filters'}
          onClick={() => togglePanel('filters')}
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
          <span>{t('filters')}</span>
          <span className="mobile-dock__pill">{activeCategoriesCount}</span>
        </button>

        <button
          type="button"
          className={`mobile-dock__button ${districtSelected ? 'is-marked' : ''} ${
            currentDock === 'districts' ? 'is-active' : ''
          }`}
          aria-pressed={currentDock === 'districts'}
          onClick={() => togglePanel('districts')}
        >
          <MapIcon size={15} aria-hidden="true" />
          <span>{t('districts')}</span>
          {districtSelected && (
            <span
              className="mobile-dock__state-dot"
              style={{ background: selectedDistrictColor ?? '#d8b474' }}
              aria-hidden="true"
            />
          )}
        </button>

        <button
          type="button"
          className={`mobile-dock__button ${currentDock === 'search' ? 'is-active' : ''}`}
          aria-pressed={currentDock === 'search'}
          onClick={() => togglePanel('search')}
        >
          <Search size={15} aria-hidden="true" />
          <span>{t('search')}</span>
        </button>

        <button
          type="button"
          className={`mobile-dock__button ${currentDock === 'favorites' ? 'is-active' : ''}`}
          aria-pressed={currentDock === 'favorites'}
          onClick={() => togglePanel('favorites')}
        >
          <Bookmark size={15} aria-hidden="true" />
          <span>{t('favorites')}</span>
          {favoritesCount > 0 && (
            <span className="mobile-dock__pill">{favoritesCount > 99 ? '99+' : favoritesCount}</span>
          )}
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
