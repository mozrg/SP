import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react';
import {
  Bookmark,
  Check,
  ChevronRight,
  EyeOff,
  MapPinned,
  Minus,
  PanelLeftClose,
  Search,
  SearchX,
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
import { formatCount, pluralRu, type Place } from '../lib/atlas';
import { assetUrl } from '../lib/map';

export type SidebarTab = 'categories' | 'districts' | 'favorites';

const TAB_ORDER: SidebarTab[] = ['categories', 'districts', 'favorites'];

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
  const isSheet = variant === 'sheet';
  const isSearching = searchQuery.trim().length > 0;
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Фокус на поиске по «/», Ctrl+K или при открытии мобильного листа поиска.
  // На десктопе фокусируем сразу после коммита, в листе — следом за showModal().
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
  }, [searchFocusToken, isSheet]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [isSearching, tab]);

  const handleTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = TAB_ORDER.indexOf(tab);
    let next: SidebarTab = tab;
    if (event.key === 'ArrowLeft') next = TAB_ORDER[(index + TAB_ORDER.length - 1) % TAB_ORDER.length];
    else if (event.key === 'ArrowRight') next = TAB_ORDER[(index + 1) % TAB_ORDER.length];
    else if (event.key === 'Home') next = TAB_ORDER[0];
    else if (event.key === 'End') next = TAB_ORDER[TAB_ORDER.length - 1];
    onTabChange(next);
    requestAnimationFrame(() => {
      document.getElementById(`atlas-tab-${next}`)?.focus();
    });
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape') return;
    // Не закрываем мобильный лист, если первым нажатием Escape лишь очищаем запрос.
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

  return (
    <div className={`sidebar ${isSheet ? 'sidebar--sheet' : ''}`}>
      <header className="sidebar__head">
        <div className="sidebar__title-row">
          <div className="sidebar__heading">
            <span className="sidebar__heading-mark" aria-hidden="true" />
            <h2 className="sidebar__title">Реестр меток</h2>
          </div>
          {isSheet ? (
            <button
              type="button"
              className="icon-button"
              onClick={onCloseSheet}
              aria-label="Закрыть реестр"
            >
              <X size={19} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              className="icon-button icon-button--quiet"
              onClick={onCollapse}
              aria-label="Свернуть реестр"
              title="Свернуть реестр"
            >
              <PanelLeftClose size={19} aria-hidden="true" />
            </button>
          )}
        </div>

        <form
          className="search-field"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            if (isSearching && searchResults.length > 0) onPickPlace(searchResults[0]);
          }}
        >
          <Search size={17} className="search-field__icon" aria-hidden="true" />
          <input
            ref={inputRef}
            id="atlas-search-input"
            type="search"
            className="search-field__input"
            placeholder="Сундук, банк, телепорт…"
            aria-label="Поиск по меткам, категориям и английским названиям"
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
              aria-label="Очистить поиск"
            >
              <X size={16} aria-hidden="true" />
            </button>
          ) : (
            !isSheet && (
              <kbd className="search-field__kbd" aria-hidden="true">
                /
              </kbd>
            )
          )}
        </form>
      </header>

      {isSearching ? (
        <div className="sidebar__subhead sidebar__subhead--search">
          <p className="search-summary" role="status" aria-live="polite">
            {searchResults.length > 0
              ? `Найдено: ${formatCount(searchResults.length)}`
              : 'Совпадений нет'}
          </p>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              onSearchClear();
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
          >
            Сбросить
          </button>
        </div>
      ) : (
        <div
          className="sidebar__tabs"
          role="tablist"
          aria-label="Разделы реестра"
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
            title={`Включено ${activeCategories.size} из ${CATEGORIES.length} категорий`}
            onClick={() => onTabChange('categories')}
          >
            Категории
            <span className="tab-badge" aria-label={`включено ${activeCategories.size} из ${CATEGORIES.length}`}>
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
            Районы
            {selectedDistrictId && (
              <span
                className="tab-dot"
                style={{ background: DISTRICT_BY_ID[selectedDistrictId].color }}
                aria-label="район выбран"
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
            Избранное
            {favoritePlaces.length > 0 && (
              <span className="tab-badge" aria-label={`${favoritePlaces.length} в избранном`}>
                {favoritePlaces.length}
              </span>
            )}
          </button>
        </div>
      )}

      <div
        ref={scrollRef}
        id="atlas-sidebar-panel"
        className="sidebar__scroll"
        role={isSearching ? 'region' : 'tabpanel'}
        aria-label={isSearching ? 'Результаты поиска' : undefined}
        aria-labelledby={
          isSearching
            ? undefined
            : tab === 'categories'
              ? 'atlas-tab-categories'
              : tab === 'districts'
                ? 'atlas-tab-districts'
                : 'atlas-tab-favorites'
        }
        tabIndex={-1}
      >
        {isSearching ? (
          searchResults.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon">
                <SearchX size={24} aria-hidden="true" />
              </span>
              <p className="empty-state__title">Ничего не нашлось</p>
              <p className="empty-state__text">
                Попробуйте название категории — например, «сундуки» или «телепорт» — или английское имя
                метки.
              </p>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  onSearchClear();
                  requestAnimationFrame(() => inputRef.current?.focus());
                }}
              >
                Очистить поиск
              </button>
            </div>
          ) : (
            <>
              <ul className="result-list" role="list" aria-label="Найденные метки">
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
                  Показать ещё {formatCount(Math.min(SEARCH_STEP, remainingResults))}
                </button>
              )}
            </>
          )
        ) : tab === 'categories' ? (
          <>
            <div className="list-toolbar">
              <p className="list-toolbar__hint">Отметьте, что показывать на карте.</p>
              <div className="list-toolbar__actions">
                <button
                  type="button"
                  className="text-button"
                  onClick={() => onSetAllCategories(true)}
                  disabled={activeCategories.size === CATEGORIES.length}
                >
                  Все
                </button>
                <span className="list-toolbar__sep" aria-hidden="true" />
                <button
                  type="button"
                  className="text-button"
                  onClick={() => onSetAllCategories(false)}
                  disabled={activeCategories.size === 0}
                >
                  Ничего
                </button>
              </div>
            </div>

            {GROUPS.map((group) => {
              const categories = CATEGORIES_BY_GROUP[group.id];
              const activeInGroup = categories.filter((category) => activeCategories.has(category.key)).length;
              const allActive = activeInGroup === categories.length;
              const someActive = activeInGroup > 0;
              const checked: boolean | 'mixed' = allActive ? true : someActive ? 'mixed' : false;

              return (
                <section
                  key={group.id}
                  className="filter-group"
                  aria-labelledby={`filter-group-${group.id}`}
                >
                  <div className="filter-group__head">
                    <div className="filter-group__titles">
                      <h3 className="filter-group__title" id={`filter-group-${group.id}`}>
                        {group.name}
                      </h3>
                      <p className="filter-group__hint">{group.hint}</p>
                    </div>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={
                        allActive
                          ? `Скрыть всю группу «${group.name}»`
                          : `Показать всю группу «${group.name}»`
                      }
                      title={allActive ? 'Скрыть всю группу' : 'Показать всю группу'}
                      className={`group-check ${allActive ? 'is-on' : someActive ? 'is-mixed' : ''}`}
                      onClick={() => onToggleGroup(group.id, !allActive)}
                    >
                      {allActive ? (
                        <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                      ) : someActive ? (
                        <Minus size={14} strokeWidth={2.6} aria-hidden="true" />
                      ) : null}
                    </button>
                  </div>

                  <ul className="filter-rows" role="list">
                    {categories.map((category) => {
                      const isOn = activeCategories.has(category.key);
                      const total = categoryCounts[category.key];
                      const catFound = foundByCategory[category.key] ?? 0;
                      const meta =
                        catFound > 0
                          ? `Найдено ${formatCount(catFound)} из ${formatCount(total)}`
                          : `${formatCount(total)} ${pluralRu(total, ['метка', 'метки', 'меток'])}`;

                      return (
                        <li key={category.key}>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={isOn}
                            className={`filter-row ${isOn ? 'is-on' : ''}`}
                            style={{ '--cat-color': category.color } as CSSProperties}
                            onClick={() => onToggleCategory(category.key)}
                          >
                            <span className="filter-row__icon" aria-hidden="true">
                              <img
                                src={assetUrl(`icons/${category.key}.webp`)}
                                alt=""
                                width={26}
                                height={26}
                                loading="lazy"
                                draggable={false}
                              />
                            </span>
                            <span className="filter-row__text">
                              <span className="filter-row__name">{category.name}</span>
                              <span className="filter-row__meta">{meta}</span>
                            </span>
                            <span className="switch" aria-hidden="true">
                              <span className="switch__thumb" />
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}

            <div className="sidebar-option">
              <label className="option-row">
                <span className="option-row__icon" aria-hidden="true">
                  <EyeOff size={17} />
                </span>
                <span className="option-row__text">
                  <span className="option-row__title">Скрывать найденные</span>
                  <span className="option-row__hint">Отмеченные метки исчезнут с карты</span>
                </span>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={hideFound}
                  onChange={(event) => onHideFoundChange(event.target.checked)}
                />
                <span className="switch switch--plain" aria-hidden="true">
                  <span className="switch__thumb" />
                </span>
              </label>
            </div>
          </>
        ) : tab === 'districts' ? (
          <DistrictList
            districtStats={districtStats}
            selectedDistrictId={selectedDistrictId}
            onlyDistrict={onlyDistrict}
            onSelectDistrict={onSelectDistrict}
            onClearDistrict={onClearDistrict}
            onToggleOnlyDistrict={onToggleOnlyDistrict}
          />
        ) : favoritePlaces.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state__icon">
              <Bookmark size={23} aria-hidden="true" />
            </span>
            <p className="empty-state__title">Закладок пока нет</p>
            <p className="empty-state__text">
              Откройте метку на карте и нажмите на закладку в её карточке — место появится здесь.
            </p>
            <button type="button" className="secondary-button" onClick={() => onTabChange('categories')}>
              К категориям
            </button>
          </div>
        ) : (
          <ul className="result-list saved-list" role="list" aria-label="Избранные метки">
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
                  aria-label={`Убрать «${place.title}» из избранного`}
                  title="Убрать из избранного"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <footer className="sidebar__foot">
        <span className="sidebar__foot-dot" aria-hidden="true" />
        <p className="sidebar__foot-text" aria-live="polite">
          Показано <strong>{formatCount(visibleCount)}</strong> из {formatCount(totalCount)} меток
          {totalFound > 0 && (
            <span className="sidebar__foot-found"> · найдено {formatCount(totalFound)}</span>
          )}
        </p>
      </footer>
    </div>
  );
}

interface DistrictListProps {
  districtStats: Record<DistrictId, { total: number; found: number }>;
  selectedDistrictId: DistrictId | null;
  onlyDistrict: boolean;
  onSelectDistrict: (id: DistrictId) => void;
  onClearDistrict: () => void;
  onToggleOnlyDistrict: (value: boolean) => void;
}

function DistrictList({
  districtStats,
  selectedDistrictId,
  onlyDistrict,
  onSelectDistrict,
  onClearDistrict,
  onToggleOnlyDistrict,
}: DistrictListProps) {
  const selected = selectedDistrictId ? DISTRICT_BY_ID[selectedDistrictId] : null;

  return (
    <div className="district-list">
      <div className="list-toolbar">
        <p className="list-toolbar__hint">
          {selected
            ? `Выбран район «${selected.name}».`
            : 'Выберите район — атлас подсветит его границы.'}
        </p>
        {selectedDistrictId && (
          <div className="list-toolbar__actions">
            <button type="button" className="text-button" onClick={onClearDistrict}>
              Сбросить
            </button>
          </div>
        )}
      </div>

      {DISTRICT_GROUPS.map((group) => {
        const districts = DISTRICTS_BY_GROUP[group.id];
        return (
          <section
            key={group.id}
            className="district-group"
            aria-labelledby={`district-group-${group.id}`}
          >
            <div className="district-group__head">
              <div>
                <h3 className="district-group__title" id={`district-group-${group.id}`}>
                  {group.name}
                </h3>
                <p className="district-group__original">{group.originalName}</p>
              </div>
              <span className="district-group__side">{group.side}</span>
            </div>
            <p className="district-group__hint">{group.hint}</p>

            <ul className="district-rows" role="list">
              {districts.map((district) => {
                const stats = districtStats[district.id] ?? { total: 0, found: 0 };
                const active = selectedDistrictId === district.id;
                const percent = stats.total > 0 ? (stats.found / stats.total) * 100 : 0;
                return (
                  <li key={district.id}>
                    <button
                      type="button"
                      className={`district-row ${active ? 'is-active' : ''}`}
                      style={{ '--dc': district.color } as CSSProperties}
                      aria-pressed={active}
                      onClick={() => onSelectDistrict(district.id)}
                    >
                      <span className="district-row__badge" aria-hidden="true">
                        {getDistrictRoman(district.id)}
                      </span>
                      <span className="district-row__text">
                        <span className="district-row__name">{district.name}</span>
                        <span className="district-row__meta">
                          {formatCount(stats.total)}{' '}
                          {pluralRu(stats.total, ['метка', 'метки', 'меток'])} · найдено{' '}
                          {formatCount(stats.found)}
                        </span>
                        <span className="district-row__progress" aria-hidden="true">
                          <span style={{ width: `${percent}%` }} />
                        </span>
                      </span>
                      <ChevronRight size={16} className="district-row__chevron" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <div className="sidebar-option">
        <label className={`option-row ${!selectedDistrictId ? 'is-disabled' : ''}`}>
          <span className="option-row__icon" aria-hidden="true">
            <MapPinned size={17} />
          </span>
          <span className="option-row__text">
            <span className="option-row__title">Только метки района</span>
            <span className="option-row__hint">Скрыть метки остальных кварталов</span>
          </span>
          <input
            type="checkbox"
            className="sr-only"
            checked={onlyDistrict && selectedDistrictId !== null}
            disabled={!selectedDistrictId}
            onChange={(event) => onToggleOnlyDistrict(event.target.checked)}
          />
          <span className="switch switch--plain" aria-hidden="true">
            <span className="switch__thumb" />
          </span>
        </label>
      </div>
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
          width={28}
          height={28}
          loading="lazy"
          draggable={false}
        />
      </span>
      <span className="result-row__text">
        <span className="result-row__title">{place.title}</span>
        <span className="result-row__meta">
          {place.category.name}
          {place.subtitle ? ` · ${place.subtitle}` : ''}
        </span>
      </span>
      <span className="result-row__marks" aria-hidden="true">
        {favorite && <Bookmark size={13} className="result-row__bookmark" />}
        {found && <Check size={15} strokeWidth={2.6} className="result-row__check" />}
      </span>
      {found && <span className="sr-only">Найдено</span>}
    </button>
  );
}

