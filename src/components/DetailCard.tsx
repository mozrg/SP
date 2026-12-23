import { useEffect, useRef, type CSSProperties } from 'react';
import { Bookmark, Check, Link2, MapPin, X } from 'lucide-react';
import {
  DISTRICT_BY_ID,
  getDistrictRoman,
  type DistrictId,
} from '../data/districts';
import { formatCount, type Place } from '../lib/atlas';
import { useI18n } from '../lib/i18n';
import {
  getCategoryText,
  getDistrictGroupText,
  getDistrictText,
  getPlaceDescription,
  getPlaceTitle,
} from '../lib/i18n-data';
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
  const { lang, t } = useI18n();
  const cardRef = useRef<HTMLElement>(null);
  const category = place.category;
  const catText = getCategoryText(category, lang);
  const district = DISTRICT_BY_ID[place.district];
  const distText = getDistrictText(place.district, lang);
  const groupText = getDistrictGroupText(district.group, lang);
  const title = getPlaceTitle(place, lang);
  const description = getPlaceDescription(place, lang);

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
            <p className="sp-card__kicker">{catText.name}</p>
            <h2 className="sp-card__title" id="detail-title">
              {title}
            </h2>
            {lang === 'ru' && place.subtitle && <p className="sp-card__sub">{place.subtitle}</p>}
          </div>
        </div>
        <div className="sp-card__tools">
          <button
            type="button"
            className={`sp-card__tool ${isFavorite ? 'is-active' : ''}`}
            aria-pressed={isFavorite}
            aria-label={isFavorite ? t('removeFavorite') : t('addFavorite')}
            title={isFavorite ? t('removeFavorite') : t('addFavorite')}
            onClick={onToggleFavorite}
          >
            <Bookmark size={15} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="sp-card__tool sp-card__tool--close"
            aria-label={t('close')}
            title={`${t('close')} (Esc)`}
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
            title={distText.name}
          >
            <MapPin size={12} aria-hidden="true" />
            <span className="sp-card__district-roman">{getDistrictRoman(place.district)}</span>
            <span>{distText.name}</span>
            <span className="sp-card__district-group">· {groupText.name}</span>
          </button>
          <span className="sp-card__tag">
            {t('sectorLabel')} {place.sector}
          </span>
          <span className="sp-card__tag">
            #{formatCount(place.ordinal)}/{formatCount(categoryTotal)}
          </span>
        </div>

        <p className="sp-card__desc">{description}</p>

        <div className="sp-card__actions">
          <button
            type="button"
            className={`sp-card__found ${isFound ? 'is-found' : ''}`}
            aria-pressed={isFound}
            onClick={onToggleFound}
          >
            <Check size={15} strokeWidth={2.7} aria-hidden="true" />
            <span>{isFound ? t('unmarkFound') : t('markFound')}</span>
          </button>
          <button
            type="button"
            className="sp-card__copy"
            onClick={onCopyLink}
            aria-label={t('copyLink')}
            title={t('copyLink')}
          >
            <Link2 size={14} aria-hidden="true" />
            <span>{t('copyLink')}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
