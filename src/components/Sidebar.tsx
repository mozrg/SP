import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import {
  Bookmark,
  Check,
  EyeOff,
  Map as MapIcon,
  MapPinned,
  PanelLeftClose,
  Search,
  SearchX,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORIES_BY_GROUP,
  GROUPS,
  type CategoryKey,
  type GroupId,
} from '../data/categories';
import {
  DISTRICT_BY_ID,
  DISTRICT_GROUPS,
  DISTRICTS_BY_GROUP,
  getDistrictRoman,
  type DistrictId,
} from '../data/districts';
import { getDistrictSewers } from '../data/locations';
import { formatCount, type Place } from '../lib/atlas';
import { useI18n } from '../lib/i18n';
import {
  getCategoryText,
  getDistrictGroupText,
  getDistrictText,
  getGroupName,
  getPlaceTitle,
} from '../lib/i18n-data';
import { assetUrl } from '../lib/map';
import '../styles/sheet-ui.css';

export type SidebarTab = 'categories' | 'districts' | 'search' | 'favorites';

const DESKTOP_TABS: SidebarTab[] = ['categories', 'districts', 'favorites'];
const SHEET_TABS: SidebarTab[] = ['categories', 'districts', 'search', 'favorites'];

const QUICK_SEARCHES: ReadonlyArray<{ label: string; query: string; enQuery: string; icon: CategoryKey }> = [
  { label: 'Сундук', query: 'сундук', enQuery: 'chest', icon: 'chest' },
  { label: 'Посылка', query: 'посылка', enQuery: 'package', icon: 'lost-package' },
  { label: 'Головоломка', query: 'головоломка', enQuery: 'puzzle', icon: 'puzzle' },
  { label: 'Когнито-пин', query: 'когнито-пин', enQuery: 'cognito pin', icon: 'teleporter' },
  { label: 'Зачистка', query: 'зачистка', enQuery: 'clearance', icon: 'boss' },
  { label: 'Сильный враг', query: 'сильный противник', enQuery: 'adversary', icon: 'adversary' },
  { label: 'Шар', query: 'шар', enQuery: 'balloon', icon: 'balloon' },
  { label: 'Магазин', query: 'магазин', enQuery: 'shop', icon: 'shop' },
  { label: 'Слухи', query: 'уличные слухи', enQuery: 'gossip', icon: 'observation' },
  { label: 'Королевский банк', query: 'королевский банк', enQuery: 'royal bank', icon: 'landmark' },
];

export interface SidebarContentProps {
  variant: 'desktop' | 'sheet';
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchClear: () => void;
  searchFocusToken: number;
  searchResults: Place[];
  searchLimit: number;
  onLoadMore: () => void;
  tab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  activeCategories: ReadonlySet<CategoryKey>;
  categoryCounts: Record<CategoryKey, number>;
  foundByCategory: Record<CategoryKey, number>;
  found: ReadonlySet<number>;
  indoorFound: ReadonlySet<string>;
  favorites: ReadonlySet<number>;
  favoritePlaces: Place[];
  selectedId: number | null;
  hideFound: boolean;
  onHideFoundChange: (value: boolean) => void;
  onToggleCategory: (key: CategoryKey) => void;
  onToggleGroup: (groupId: GroupId, enabled: boolean) => void;
  onSetAllCategories: (enabled: boolean) => void;
  onPickPlace: (place: Place) => void;
  onRemoveFavorite: (id: number) => void;
  visibleCount: number;
  totalCount: number;
  districtStats: Record<DistrictId, { total: number; found: number }>;
  selectedDistrictId: DistrictId | null;
  onlyDistrict: boolean;
  onSelectDistrict: (id: DistrictId) => void;
  onClearDistrict: () => void;
  onToggleOnlyDistrict: (value: boolean) => void;
  onCollapse?: () => void;
  onCloseSheet?: () => void;
}

export const SEARCH_STEP = 80;

export function SidebarContent({
  variant,
  searchQuery,
  onSearchChange,
  onSearchClear,
  searchFocusToken,
  searchResults,
  searchLimit,
  onLoadMore,
  tab,
  onTabChange,
  activeCategories,
  categoryCounts,
  foundByCategory,
  found,
  indoorFound,
  favorites,
  favoritePlaces,
  selectedId,
  hideFound,
  onHideFoundChange,
  onToggleCategory,
  onToggleGroup,
  onSetAllCategories,
  onPickPlace,
  onRemoveFavorite,
  visibleCount,
  totalCount,
  districtStats,
  selectedDistrictId,
  onlyDistrict,
  onSelectDistrict,
  onClearDistrict,
  onToggleOnlyDistrict,
  onCollapse,
  onCloseSheet,
}: SidebarContentProps) {
  const { lang, t } = useI18n();
  const isSheet = variant === 'sheet';
  const isSearching = searchQuery.trim().length > 0;
  const showSearchView = isSheet ? tab === 'search' || isSearching : isSearching;
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (searchFocusToken <= 0) return;
    const focusInput = () => {
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    if (isSheet) {
      const timer = window.setTimeout(focusInput, 0);
      return () => window.clearTimeout(timer);
    }
    focusInput();
  }, [searchFocusToken, isSheet, tab]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [isSearching, tab]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const order = isSheet ? SHEET_TABS : DESKTOP_TABS;
    const index = Math.max(0, order.indexOf(tab));
    let next: SidebarTab = tab;
    if (event.key === 'ArrowLeft') next = order[(index + order.length - 1) % order.length];
    else if (event.key === 'ArrowRight') next = order[(index + 1) % order.length];
    else if (event.key === 'Home') next = order[0];
    else if (event.key === 'End') next = order[order.length - 1];
    onTabChange(next);
    requestAnimationFrame(() => {
      document.getElementById(`atlas-tab-${next}`)?.focus();
    });
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape') return;
    if (searchQuery) {
      event.preventDefault();
      event.stopPropagation();
      onSearchClear();
    } else if (!isSheet) {
      inputRef.current?.blur();
    }
  };

  const visibleResults = searchResults.slice(0, searchLimit);
  const remainingResults = searchResults.length - visibleResults.length;
  const totalFound = found.size;

  const renderSearchForm = () => (
    <form
      className="search-field"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        if (isSearching && searchResults.length > 0) onPickPlace(searchResults[0]);
      }}
    >
      <Search size={15} className="search-field__icon" aria-hidden="true" />
      <input
        ref={inputRef}
        id="atlas-search-input"
        type="search"
        className="search-field__input"
        placeholder={t('searchPlaceholder')}
        aria-label={t('search')}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        maxLength={80}
        value={searchQuery}
        onChange={(event) => onSearchChange(event.target.value)}
        onKeyDown={handleSearchKeyDown}
      />
      {searchQuery ? (
        <button
          type="button"
          className="search-field__clear"
          onClick={() => {
            onSearchClear();
            inputRef.current?.focus();
          }}
          aria-label={t('clearSearch')}
        >
          <X size={15} aria-hidden="true" />
        </button>
      ) : (
        !isSheet && (
          <kbd className="search-field__kbd" aria-hidden="true">
            /
          </kbd>
        )
      )}
    </form>
  );

  return (
    <div className={`sidebar ${isSheet ? 'sidebar--sheet' : ''}`}>
      {isSheet ? (
        <>
          <header className="sheet-nav">
            <div
              className="sheet-nav__tabs"
              role="tablist"
              aria-label="Разделы реестра"
              onKeyDown={handleTabKeyDown}
            >
              <button
                type="button"
                id="atlas-tab-categories"
                role="tab"
                className="sheet-nav__tab"
                aria-selected={tab === 'categories' && !isSearching}
                aria-controls="atlas-sidebar-panel"
                tabIndex={tab === 'categories' ? 0 : -1}
                onClick={() => {
                  if (isSearching) onSearchClear();
                  onTabChange('categories');
                }}
              >
                <SlidersHorizontal size={13} aria-hidden="true" />
                <span>{t('filters')}</span>
                <span className="sheet-nav__pill">{activeCategories.size}</span>
              </button>
              <button
                type="button"
                id="atlas-tab-districts"
                role="tab"
                className="sheet-nav__tab"
                aria-selected={tab === 'districts' && !isSearching}
                aria-controls="atlas-sidebar-panel"
                tabIndex={tab === 'districts' ? 0 : -1}
                onClick={() => {
                  if (isSearching) onSearchClear();
                  onTabChange('districts');
                }}
              >
                <MapIcon size={13} aria-hidden="true" />
                <span>{t('districts')}</span>
                {selectedDistrictId && (
                  <span
                    className="sheet-nav__dot"
                    style={{ background: DISTRICT_BY_ID[selectedDistrictId].color }}
                    aria-label={t('districts')}
                  />
                )}
              </button>
              <button
                type="button"
                id="atlas-tab-search"
                role="tab"
                className="sheet-nav__tab"
                aria-selected={tab === 'search' || isSearching}
                aria-controls="atlas-sidebar-panel"
                tabIndex={tab === 'search' ? 0 : -1}
                onClick={() => {
                  onTabChange('search');
                  requestAnimationFrame(() => inputRef.current?.focus());
                }}
              >
                <Search size={13} aria-hidden="true" />
                <span>{t('search')}</span>
              </button>
              <button
                type="button"
                id="atlas-tab-favorites"
                role="tab"
                className="sheet-nav__tab"
                aria-selected={tab === 'favorites' && !isSearching}
                aria-controls="atlas-sidebar-panel"
                tabIndex={tab === 'favorites' ? 0 : -1}
                onClick={() => {
                  if (isSearching) onSearchClear();
                  onTabChange('favorites');
                }}
              >
                <Bookmark size={13} aria-hidden="true" />
                <span>{t('favorites')}</span>
                {favoritePlaces.length > 0 && (
                  <span className="sheet-nav__pill">{favoritePlaces.length}</span>
                )}
              </button>
            </div>
            <button
              type="button"
              className="sheet-nav__close"
              onClick={onCloseSheet}
              aria-label={t('close')}
              title={t('close')}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </header>

          {showSearchView && <div className="sheet-search">{renderSearchForm()}</div>}
        </>
      ) : (
        <>
          <header className="sidebar__head">
            <div className="sidebar__title-row">
              <div className="sidebar__heading">
                <h2 className="sidebar__title">{t('reopenSidebar')}</h2>
              </div>
              <button
                type="button"
                className="icon-button icon-button--quiet"
                onClick={onCollapse}
                aria-label={t('close')}
                title={t('close')}
              >
                <PanelLeftClose size={19} aria-hidden="true" />
              </button>
            </div>
            {renderSearchForm()}
          </header>

          {isSearching ? (
            <div className="sidebar__subhead sidebar__subhead--search">
              <p className="search-summary" role="status" aria-live="polite">
                {searchResults.length > 0
                  ? `${t('foundStat')}: ${formatCount(searchResults.length)}`
                  : t('noResultsTitle')}
              </p>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  onSearchClear();
                  requestAnimationFrame(() => inputRef.current?.focus());
                }}
              >
                {t('resetBtn')}
              </button>
            </div>
          ) : (
            <div
              className="sidebar__tabs"
              role="tablist"
              aria-label={t('reopenSidebar')}
              onKeyDown={handleTabKeyDown}
            >
              <button
                type="button"
                id="atlas-tab-categories"
                role="tab"
                className="sidebar-tab"
                aria-selected={tab === 'categories'}
                aria-controls="atlas-sidebar-panel"
                tabIndex={tab === 'categories' ? 0 : -1}
                onClick={() => onTabChange('categories')}
              >
                {t('filters')}
                <span className="tab-badge">
                  {activeCategories.size}
                </span>
              </button>
              <button
                type="button"
                id="atlas-tab-districts"
                role="tab"
                className="sidebar-tab"
                aria-selected={tab === 'districts'}
                aria-controls="atlas-sidebar-panel"
                tabIndex={tab === 'districts' ? 0 : -1}
                onClick={() => onTabChange('districts')}
              >
                {t('districts')}
                {selectedDistrictId && (
                  <span
                    className="tab-dot"
                    style={{ background: DISTRICT_BY_ID[selectedDistrictId].color }}
                    aria-label={t('districts')}
                  />
                )}
              </button>
              <button
                type="button"
                id="atlas-tab-favorites"
                role="tab"
                className="sidebar-tab"
                aria-selected={tab === 'favorites'}
                aria-controls="atlas-sidebar-panel"
                tabIndex={tab === 'favorites' ? 0 : -1}
                onClick={() => onTabChange('favorites')}
              >
                {t('favorites')}
                {favoritePlaces.length > 0 && (
                  <span className="tab-badge">
                    {favoritePlaces.length}
                  </span>
                )}
              </button>
            </div>
          )}
        </>
      )}

      <div
        ref={scrollRef}
        id="atlas-sidebar-panel"
        className="sidebar__scroll"
        role={showSearchView ? 'region' : 'tabpanel'}
        aria-label={showSearchView ? t('search') : undefined}
        aria-labelledby={
          showSearchView
            ? undefined
            : tab === 'categories'
              ? 'atlas-tab-categories'
              : tab === 'districts'
                ? 'atlas-tab-districts'
                : 'atlas-tab-favorites'
        }
        tabIndex={-1}
      >
        {showSearchView ? (
          !isSearching ? (
            <div className="quick-chips">
              <p className="quick-chips__label">{t('quickSearchLabel')}</p>
              <div className="quick-chips__list">
                {QUICK_SEARCHES.map((chip) => {
                  const catObj = CATEGORIES.find((c) => c.key === chip.icon);
                  const chipLabel =
                    lang === 'ru'
                      ? chip.label
                      : catObj
                        ? getCategoryText(catObj, lang).singular
                        : chip.label;
                  return (
                    <button
                      key={chip.query}
                      type="button"
                      className="quick-chip"
                      onClick={() => onSearchChange(lang === 'ru' ? chip.query : chip.enQuery)}
                    >
                      <img src={assetUrl(`icons/${chip.icon}.webp`)} alt="" draggable={false} />
                      <span>{chipLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : searchResults.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon">
                <SearchX size={20} aria-hidden="true" />
              </span>
              <p className="empty-state__title">{t('noResultsTitle')}</p>
              <p className="empty-state__text">{t('noResultsText')}</p>
              <button
                type="button"
                className="atlas-chip-btn"
                onClick={() => {
                  onSearchClear();
                  requestAnimationFrame(() => inputRef.current?.focus());
                }}
              >
                {t('clearSearch')}
              </button>
            </div>
          ) : (
            <>
              {isSheet && (
                <div className="atlas-bar">
                  <span className="atlas-bar__stat" role="status" aria-live="polite">
                    {t('foundStat')}: <strong>{formatCount(searchResults.length)}</strong>
                  </span>
                  <button
                    type="button"
                    className="atlas-chip-btn"
                    onClick={() => {
                      onSearchClear();
                      requestAnimationFrame(() => inputRef.current?.focus());
                    }}
                  >
                    {t('resetBtn')}
                  </button>
                </div>
              )}
              <ul className="result-list" role="list" aria-label={t('search')}>
                {visibleResults.map((place) => (
                  <li key={place.id}>
                    <PlaceRow
                      place={place}
                      found={found.has(place.id)}
                      favorite={favorites.has(place.id)}
                      selected={selectedId === place.id}
                      onPick={() => onPickPlace(place)}
                    />
                  </li>
                ))}
              </ul>
              {remainingResults > 0 && (
                <button type="button" className="load-more" onClick={onLoadMore}>
                  {t('loadMore', { count: formatCount(Math.min(SEARCH_STEP, remainingResults)) })}
                </button>
              )}
            </>
          )
        ) : tab === 'categories' ? (
          <>
            <div className="atlas-bar">
              <div className="atlas-bar__group">
                <button
                  type="button"
                  className="atlas-chip-btn"
                  onClick={() => onSetAllCategories(true)}
                  disabled={activeCategories.size === CATEGORIES.length}
                >
                  {t('showAll')}
                </button>
                <button
                  type="button"
                  className="atlas-chip-btn"
                  onClick={() => onSetAllCategories(false)}
                  disabled={activeCategories.size === 0}
                >
                  {t('hideAll')}
                </button>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={hideFound}
                className={`atlas-chip-btn ${hideFound ? 'is-active' : ''}`}
                onClick={() => onHideFoundChange(!hideFound)}
                title={t('hideFound')}
              >
                <EyeOff size={13} aria-hidden="true" />
                <span>{t('hideFound')}</span>
              </button>
            </div>

            {GROUPS.map((group) => {
              const categories = CATEGORIES_BY_GROUP[group.id];
              const activeInGroup = categories.filter((c) => activeCategories.has(c.key)).length;
              const allActive = activeInGroup === categories.length;
              const groupTotal = categories.reduce((sum, c) => sum + (categoryCounts[c.key] ?? 0), 0);
              const groupFound = categories.reduce((sum, c) => sum + (foundByCategory[c.key] ?? 0), 0);

              return (
                <section
                  key={group.id}
                  className="filter-group"
                  aria-labelledby={`filter-group-${group.id}`}
                >
                  <div className="atlas-group-head">
                    <div className="atlas-group-head__left">
                      <h3 className="atlas-group-head__title" id={`filter-group-${group.id}`}>
                        {getGroupName(group.id, group.name, lang)}
                      </h3>
                      <span className="atlas-group-head__count">
                        {groupFound > 0
                          ? `${formatCount(groupFound)}/${formatCount(groupTotal)}`
                          : formatCount(groupTotal)}
                      </span>
                    </div>
                    <button
                      type="button"
                      className={`atlas-group-head__toggle ${allActive ? 'is-on' : ''}`}
                      onClick={() => onToggleGroup(group.id, !allActive)}
                    >
                      {allActive ? t('hideAll') : t('showAll')}
                    </button>
                  </div>

                  <ul className="cat-grid" role="list">
                    {categories.map((category) => {
                      const isOn = activeCategories.has(category.key);
                      const total = categoryCounts[category.key];
                      const catFound = foundByCategory[category.key] ?? 0;
                      const complete = total > 0 && catFound >= total;
                      const countText =
                        catFound > 0
                          ? `${formatCount(catFound)}/${formatCount(total)}`
                          : formatCount(total);
                      const catLabel = getCategoryText(category, lang).name;

                      return (
                        <li key={category.key}>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isOn}
                            title={`${catLabel} · ${formatCount(catFound)} / ${formatCount(total)}`}
                            className={`cat-tile ${isOn ? 'is-on' : ''}`}
                            style={{ '--cat-color': category.color } as CSSProperties}
                            onClick={() => onToggleCategory(category.key)}
                          >
                            <img
                              className="cat-tile__icon"
                              src={assetUrl(`icons/${category.key}.webp`)}
                              alt=""
                              width={24}
                              height={24}
                              loading="lazy"
                              draggable={false}
                            />
                            <span className="cat-tile__name">{catLabel}</span>
                            <span
                              className={`cat-tile__count ${complete ? 'is-complete' : catFound > 0 ? 'has-found' : ''}`}
                            >
                              {countText}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </>
        ) : tab === 'districts' ? (
          <DistrictList
            districtStats={districtStats}
            indoorFound={indoorFound}
            selectedDistrictId={selectedDistrictId}
            onlyDistrict={onlyDistrict}
            onSelectDistrict={onSelectDistrict}
            onClearDistrict={onClearDistrict}
            onToggleOnlyDistrict={onToggleOnlyDistrict}
          />
        ) : favoritePlaces.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state__icon">
              <Bookmark size={20} aria-hidden="true" />
            </span>
            <p className="empty-state__title">{t('noFavoritesTitle')}</p>
            <p className="empty-state__text">{t('noFavoritesText')}</p>
            <button type="button" className="atlas-chip-btn" onClick={() => onTabChange('categories')}>
              {t('filters')}
            </button>
          </div>
        ) : (
          <ul className="result-list saved-list" role="list" aria-label={t('favorites')}>
            {favoritePlaces.map((place) => (
              <li key={place.id} className="saved-row">
                <PlaceRow
                  place={place}
                  found={found.has(place.id)}
                  favorite
                  selected={selectedId === place.id}
                  onPick={() => onPickPlace(place)}
                />
                <button
                  type="button"
                  className="icon-button saved-row__remove"
                  onClick={() => onRemoveFavorite(place.id)}
                  aria-label={t('removeFavorite')}
                  title={t('removeFavorite')}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <footer className="sidebar__foot">
        <span className="sidebar__foot-dot" aria-hidden="true" />
        <p className="sidebar__foot-text" aria-live="polite">
          {t('shownStat')}: <strong>{formatCount(visibleCount)}</strong> / {formatCount(totalCount)}
          {totalFound > 0 && (
            <span className="sidebar__foot-found"> · {t('foundStat')}: {formatCount(totalFound)}</span>
          )}
        </p>
        {isSheet && (
          <span className="sidebar__foot-keys" title={t('hotkeysTitle')}>
            <kbd>Alt</kbd> <kbd>F8</kbd>
          </span>
        )}
      </footer>
    </div>
  );
}

interface DistrictListProps {
  districtStats: Record<DistrictId, { total: number; found: number }>;
  indoorFound: ReadonlySet<string>;
  selectedDistrictId: DistrictId | null;
  onlyDistrict: boolean;
  onSelectDistrict: (id: DistrictId) => void;
  onClearDistrict: () => void;
  onToggleOnlyDistrict: (value: boolean) => void;
}

function DistrictList({
  districtStats,
  indoorFound,
  selectedDistrictId,
  onlyDistrict,
  onSelectDistrict,
  onClearDistrict,
  onToggleOnlyDistrict,
}: DistrictListProps) {
  const { lang, t } = useI18n();
  const selectedName = selectedDistrictId ? getDistrictText(selectedDistrictId, lang).name : null;

  return (
    <div className="district-list">
      <div className="atlas-bar">
        <span className="atlas-bar__stat">
          {selectedName ? (
            <strong>{selectedName}</strong>
          ) : (
            t('districts')
          )}
        </span>
        {selectedDistrictId && (
          <div className="atlas-bar__group">
            <button
              type="button"
              role="switch"
              aria-checked={onlyDistrict}
              className={`atlas-chip-btn ${onlyDistrict ? 'is-active' : ''}`}
              onClick={() => onToggleOnlyDistrict(!onlyDistrict)}
              title={t('onlyThisDistrictOn')}
            >
              <MapPinned size={12} aria-hidden="true" />
              <span>{t('onlyDistrictShort')}</span>
            </button>
            <button type="button" className="atlas-chip-btn" onClick={onClearDistrict}>
              {t('resetBtn')}
            </button>
          </div>
        )}
      </div>

      {DISTRICT_GROUPS.map((group) => {
        const districts = DISTRICTS_BY_GROUP[group.id];
        const gText = getDistrictGroupText(group.id, lang);
        return (
          <section
            key={group.id}
            className="district-group"
            aria-labelledby={`district-group-${group.id}`}
          >
            <div className="atlas-group-head">
              <div className="atlas-group-head__left">
                <h3 className="atlas-group-head__title" id={`district-group-${group.id}`}>
                  {gText.name}
                </h3>
                <span className="atlas-group-head__count">{gText.side}</span>
              </div>
            </div>

            <ul className="district-grid" role="list">
              {districts.map((district) => {
                const stats = districtStats[district.id] ?? { total: 0, found: 0 };
                const active = selectedDistrictId === district.id;
                const percent = stats.total > 0 ? Math.round((stats.found / stats.total) * 100) : 0;
                const dName = getDistrictText(district.id, lang).name;
                const sewerRem = getDistrictSewers(district.id).reduce(
                  (sum, s) => sum + s.points.filter((pt) => !indoorFound.has(pt.id)).length,
                  0,
                );
                return (
                  <li key={district.id}>
                    <button
                      type="button"
                      className={`district-tile ${active ? 'is-active' : ''}`}
                      style={{ '--dc': district.color } as CSSProperties}
                      aria-pressed={active}
                      onClick={() => onSelectDistrict(district.id)}
                    >
                      <span className="district-tile__crest" aria-hidden="true">
                        {getDistrictRoman(district.id)}
                      </span>
                      <span className="district-tile__info">
                        <span className="district-tile__name">{dName}</span>
                        <span className="district-tile__meta">
                          <span>
                            {formatCount(stats.found)}/{formatCount(stats.total)}
                          </span>
                          {stats.found > 0 && (
                            <span className="district-tile__pct">{percent}%</span>
                          )}
                          {sewerRem > 0 && (
                            <span className="district-tile__sewer">
                              {t('sewerRemainingShort', { n: sewerRem })}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="district-tile__bar" aria-hidden="true">
                        <span style={{ width: `${percent}%` }} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

interface PlaceRowProps {
  place: Place;
  found: boolean;
  favorite: boolean;
  selected: boolean;
  onPick: () => void;
}

function PlaceRow({ place, found, favorite, selected, onPick }: PlaceRowProps) {
  const { lang, t } = useI18n();
  const title = getPlaceTitle(place, lang);
  const catName = getCategoryText(place.category, lang).name;
  return (
    <button
      type="button"
      className={`result-row ${selected ? 'is-current' : ''} ${found ? 'is-found' : ''}`}
      style={{ '--cat-color': place.category.color } as CSSProperties}
      onClick={onPick}
      aria-current={selected ? 'true' : undefined}
    >
      <span className="result-row__icon" aria-hidden="true">
        <img
          src={assetUrl(`icons/${place.cat}.webp`)}
          alt=""
          width={26}
          height={26}
          loading="lazy"
          draggable={false}
        />
      </span>
      <span className="result-row__text">
        <span className="result-row__title">{title}</span>
        <span className="result-row__meta">
          {catName}
        </span>
      </span>
      <span className="result-row__marks" aria-hidden="true">
        {favorite && <Bookmark size={13} className="result-row__bookmark" />}
        {found && <Check size={14} strokeWidth={2.6} className="result-row__check" />}
      </span>
      {found && <span className="sr-only">{t('foundLabel')}</span>}
    </button>
  );
}
