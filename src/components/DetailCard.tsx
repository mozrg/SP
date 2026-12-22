import { useEffect, useRef, type CSSProperties } from 'react';
import { Bookmark, Check, Link2, MapPin, X } from 'lucide-react';
import {
  DISTRICT_BY_ID,
  DISTRICT_GROUPS,
  getDistrictRoman,
  type DistrictId,
} from '../data/districts';
import { formatCount, type Place } from '../lib/atlas';
import { assetUrl } from '../lib/map';

interface DetailCardProps {
  place: Place;
  categoryTotal: number;
  isFound: boolean;
  isFavorite: boolean;
  onClose: () => void;
  onToggleFound: () => void;
  onToggleFavorite: () => void;
  onCopyLink: () => void;
  onSelectDistrict?: (id: DistrictId) => void;
}

/** Карточка выбранной метки: досье места, район и действия. */
export function DetailCard({
  place,
  categoryTotal,
  isFound,
  isFavorite,
  onClose,
  onToggleFound,
  onToggleFavorite,
  onCopyLink,
  onSelectDistrict,
}: DetailCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const category = place.category;
  const district = DISTRICT_BY_ID[place.district];
  const group = DISTRICT_GROUPS.find((item) => item.id === district.group);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      cardRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [place.id]);

  return (
    <aside
      ref={cardRef}
      className="detail-card sp-card"
      aria-labelledby="detail-title"
      tabIndex={-1}
      style={{ '--cat-color': category.color, '--dc': district.color } as CSSProperties}
    >
      <header className="sp-card__head">
        <div className="sp-card__identity">
          <span className="sp-card__icon" aria-hidden="true">
            <img
              src={assetUrl(`icons/${category.key}.webp`)}
              alt=""
              width={40}
              height={40}
              draggable={false}
            />
          </span>
          <div className="sp-card__titles">
            <p className="sp-card__kicker">{category.name}</p>
            <h2 className="sp-card__title" id="detail-title">
              {place.title}
            </h2>
            {place.subtitle && <p className="sp-card__sub">{place.subtitle}</p>}
          </div>
        </div>
        <div className="sp-card__tools">
          <button
            type="button"
            className={`sp-card__tool ${isFavorite ? 'is-active' : ''}`}
            aria-pressed={isFavorite}
            aria-label={isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
            title={isFavorite ? 'Убрать из избранного' : 'В избранное'}
            onClick={onToggleFavorite}
          >
            <Bookmark size={15} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="sp-card__tool sp-card__tool--close"
            aria-label="Закрыть карточку"
            title="Закрыть (Esc)"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="sp-card__body">
        <div className="sp-card__meta">
          <button
            type="button"
            className="sp-card__district"
            onClick={() => onSelectDistrict?.(place.district)}
            title={`Показать только метки района «${district.name}»`}
          >
            <MapPin size={12} aria-hidden="true" />
            <span className="sp-card__district-roman">{getDistrictRoman(place.district)}</span>
            <span>{district.name}</span>
            {group && <span className="sp-card__district-group">· {group.name}</span>}
          </button>
          <span className="sp-card__tag">Сектор {place.sector}</span>
          <span className="sp-card__tag">
            № {formatCount(place.ordinal)}/{formatCount(categoryTotal)}
          </span>
        </div>

        <p className="sp-card__desc">{place.description}</p>

        <div className="sp-card__actions">
          <button
            type="button"
            className={`sp-card__found ${isFound ? 'is-found' : ''}`}
            aria-pressed={isFound}
            onClick={onToggleFound}
          >
            <Check size={15} strokeWidth={2.7} aria-hidden="true" />
            <span>{isFound ? 'Найдено · снять отметку' : 'Отметить найденной'}</span>
          </button>
          <button
            type="button"
            className="sp-card__copy"
            onClick={onCopyLink}
            aria-label="Скопировать ссылку на метку"
            title="Скопировать ссылку на метку"
          >
            <Link2 size={14} aria-hidden="true" />
            <span>Ссылка</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
