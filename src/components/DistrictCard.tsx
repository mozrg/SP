import { useEffect, useRef, type CSSProperties } from 'react';
import { House, X } from 'lucide-react';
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
  onClose: () => void;
}

/** Карточка выбранного района: описание, прогресс и фильтр меток. */
export function DistrictCard({
  districtId,
  total,
  foundCount,
  onlyDistrict,
  onToggleOnlyDistrict,
  onClose,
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
      className="detail-card district-card"
      aria-labelledby="district-title"
      tabIndex={-1}
      style={{ '--cat-color': district.color } as CSSProperties}
    >
      <span className="detail-card__grabber" aria-hidden="true" />

      <header className="detail-card__head district-card__head">
        <div className="district-card__medallion" aria-hidden="true">
          <span>{getDistrictRoman(district.id)}</span>
        </div>
        <div className="detail-card__titles district-card__titles">
          <p className="detail-card__category">
            {group.name} · {group.side}
          </p>
          <h2 className="detail-card__title" id="district-title">
            {district.name}
          </h2>
          <p className="detail-card__original">{district.originalName}</p>
        </div>
        <button
          type="button"
          className="icon-button district-card__close"
          aria-label="Закрыть карточку района"
          title="Закрыть (Esc)"
          onClick={onClose}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </header>

      <div className="detail-card__body">
        <p className="district-card__tagline">{district.tagline}</p>
        <p className="detail-card__description">{district.description}</p>

        <div className="district-card__stats">
          <div>
            <span>Меток в районе</span>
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
          className="progress-bar district-card__bar"
          role="progressbar"
          aria-label={`Найдено в районе: ${formatPercent(foundCount, total)}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(percent)}
        >
          <span style={{ width: `${Math.min(100, percent)}%` }} />
        </div>

        <label className="district-card__scope">
          <span className="district-card__scope-text">
            <span className="district-card__scope-title">Только метки этого района</span>
            <span className="district-card__scope-hint">Скрыть метки остальных кварталов</span>
          </span>
          <input
            type="checkbox"
            className="sr-only"
            checked={onlyDistrict}
            onChange={(event) => onToggleOnlyDistrict(event.target.checked)}
          />
          <span className="switch switch--gold" aria-hidden="true">
            <span className="switch__thumb" />
          </span>
        </label>

        <div className="detail-card__actions district-card__actions">
          <button type="button" className="found-button district-card__home" onClick={onClose}>
            <span className="found-button__icon" aria-hidden="true">
              <House size={15} />
            </span>
            <span>Показать весь город</span>
          </button>
        </div>

        <p className="detail-card__footnote">
          Нажмите на метку внутри района, чтобы открыть её карточку. Границы кварталов показаны
          по игровой карте и меткам сообщества.
        </p>
      </div>
    </aside>
  );
}
