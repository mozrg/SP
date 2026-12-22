import { useEffect, useRef, type CSSProperties } from 'react';
import { House, MapPinned, X } from 'lucide-react';
import {
  DISTRICT_BY_ID,
  DISTRICT_GROUPS,
  getDistrictRoman,
  type DistrictId,
} from '../data/districts';
import { formatCount, formatPercent } from '../lib/atlas';

interface DistrictCardProps {
  districtId: DistrictId;
  total: number;
  foundCount: number;
  onlyDistrict: boolean;
  onToggleOnlyDistrict: (value: boolean) => void;
  onCloseCard: () => void;
  onClearDistrict: () => void;
}

/** Карточка выбранного района: описание, прогресс и режим лута по району. */
export function DistrictCard({
  districtId,
  total,
  foundCount,
  onlyDistrict,
  onToggleOnlyDistrict,
  onCloseCard,
  onClearDistrict,
}: DistrictCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const district = DISTRICT_BY_ID[districtId];
  const group = DISTRICT_GROUPS.find((item) => item.id === district.group)!;
  const percent = total > 0 ? (foundCount / total) * 100 : 0;

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      cardRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [districtId]);

  return (
    <aside
      ref={cardRef}
      className="detail-card district-card sp-card"
      aria-labelledby="district-title"
      tabIndex={-1}
      style={{ '--cat-color': district.color, '--dc': district.color } as CSSProperties}
    >
      <header className="sp-card__head">
        <div className="sp-card__identity">
          <div className="sp-card__crest" aria-hidden="true">
            {getDistrictRoman(district.id)}
          </div>
          <div className="sp-card__titles">
            <p className="sp-card__kicker">
              {group.name} · {group.side}
            </p>
            <h2 className="sp-card__title" id="district-title">
              {district.name}
            </h2>
            <p className="sp-card__sub">{district.originalName}</p>
          </div>
        </div>
        <div className="sp-card__tools">
          <button
            type="button"
            className="sp-card__tool sp-card__tool--close"
            aria-label="Свернуть карточку района"
            title="Свернуть карточку (Esc)"
            onClick={onCloseCard}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="sp-card__body">
        <div className="sp-district__stats">
          <div>
            <span>Меток</span>
            <strong>{formatCount(total)}</strong>
          </div>
          <div>
            <span>Найдено</span>
            <strong>{formatCount(foundCount)}</strong>
          </div>
          <div>
            <span>Прогресс</span>
            <strong>{formatPercent(foundCount, total)}</strong>
          </div>
        </div>

        <div
          className="sp-district__bar"
          role="progressbar"
          aria-label={`Найдено в районе: ${formatPercent(foundCount, total)}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(percent)}
        >
          <span style={{ width: `${Math.min(100, percent)}%` }} />
        </div>

        <p className="sp-card__desc">{district.description}</p>

        <div className="sp-card__actions">
          <button
            type="button"
            role="switch"
            aria-checked={onlyDistrict}
            className={`sp-card__found ${onlyDistrict ? 'is-found' : ''}`}
            onClick={() => onToggleOnlyDistrict(!onlyDistrict)}
          >
            <MapPinned size={15} aria-hidden="true" />
            <span>{onlyDistrict ? 'Только этот район · вкл' : 'Скрыть другие районы'}</span>
          </button>
          <button
            type="button"
            className="sp-card__copy"
            onClick={onClearDistrict}
            title="Вернуться ко всему городу и показать все районы"
          >
            <House size={14} aria-hidden="true" />
            <span>Весь город</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
