import { useEffect, useRef, type CSSProperties } from 'react';
import { Bookmark, Check, Link2, X } from 'lucide-react';
import { formatCount, formatDistance, type Place } from '../lib/atlas';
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
}

/** Карточка выбранной метки: досье места и действия с ним. */
export function DetailCard({
  place,
  categoryTotal,
  isFound,
  isFavorite,
  onClose,
  onToggleFound,
  onToggleFavorite,
  onCopyLink,
}: DetailCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const category = place.category;

  useEffect(() => {
    // rAF: дожидаемся закрытия мобильного листа, чтобы фокус остался в карточке.
    const raf = requestAnimationFrame(() => {
      cardRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [place.id]);

  return (
    <aside
      ref={cardRef}
      className="detail-card"
      aria-labelledby="detail-title"
      tabIndex={-1}
      style={{ '--cat-color': category.color } as CSSProperties}
    >
      <span className="detail-card__grabber" aria-hidden="true" />

      <header className="detail-card__head">
        <div className="detail-card__identity">
          <span className="detail-card__icon" aria-hidden="true">
            <img
              src={assetUrl(`icons/${category.key}.webp`)}
              alt=""
              width={38}
              height={38}
              draggable={false}
            />
          </span>
          <div className="detail-card__titles">
            <p className="detail-card__category">{category.name}</p>
            <h2 className="detail-card__title" id="detail-title">
              {place.title}
            </h2>
            {place.subtitle && <p className="detail-card__original">{place.subtitle}</p>}
          </div>
        </div>
        <div className="detail-card__tools">
          <button
            type="button"
            className={`icon-button ${isFavorite ? 'is-active' : ''}`}
            aria-pressed={isFavorite}
            aria-label={isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
            title={isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
            onClick={onToggleFavorite}
          >
            <Bookmark size={18} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Закрыть карточку"
            title="Закрыть (Esc)"
            onClick={onClose}
          >
            <X size={19} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="detail-card__body">
        <p className="detail-card__meta">
          <span>Сектор {place.sector}</span>
          <span className="detail-card__dot" aria-hidden="true" />
          <span>До центра ≈ {formatDistance(place.distanceKm)}</span>
          <span className="detail-card__dot" aria-hidden="true" />
          <span>
            Метка {formatCount(place.ordinal)} из {formatCount(categoryTotal)}
          </span>
        </p>

        <p className="detail-card__description">{place.description}</p>

        <div className="detail-card__actions">
          <button
            type="button"
            className={`found-button ${isFound ? 'is-found' : ''}`}
            aria-pressed={isFound}
            onClick={onToggleFound}
          >
            <span className="found-button__icon" aria-hidden="true">
              <Check size={17} strokeWidth={2.7} />
            </span>
            <span>{isFound ? 'Найдено · снять отметку' : 'Отметить найденной'}</span>
          </button>
          <button
            type="button"
            className="secondary-button detail-card__copy"
            onClick={onCopyLink}
            aria-label="Скопировать ссылку на метку"
            title="Скопировать ссылку на метку"
          >
            <Link2 size={16} aria-hidden="true" />
            <span>Ссылка</span>
          </button>
        </div>

        <p className="detail-card__footnote">
          {isFound
            ? 'Метка есть в журнале находок. Отметку можно снять в любой момент.'
            : 'Отметка сохранится в журнале находок в этом браузере.'}
        </p>
      </div>
    </aside>
  );
}
