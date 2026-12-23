import { useEffect, useRef, type CSSProperties } from 'react';
import { House, MapPinned, X } from 'lucide-react';
import {
  DISTRICT_BY_ID,
  getDistrictRoman,
  type DistrictId,
} from '../data/districts';
import { formatCount, formatPercent } from '../lib/atlas';
import { useI18n } from '../lib/i18n';
import { getDistrictGroupText, getDistrictText } from '../lib/i18n-data';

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
  const { lang, t } = useI18n();
  const cardRef = useRef<HTMLElement>(null);
  const district = DISTRICT_BY_ID[districtId];
  const distText = getDistrictText(districtId, lang);
  const groupText = getDistrictGroupText(district.group, lang);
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
              {groupText.name} · {groupText.side}
            </p>
            <h2 className="sp-card__title" id="district-title">
              {distText.name}
            </h2>
            {lang !== 'en' && <p className="sp-card__sub">{district.originalName}</p>}
          </div>
        </div>
        <div className="sp-card__tools">
          <button
            type="button"
            className="sp-card__tool sp-card__tool--close"
            aria-label={t('close')}
            title={`${t('close')} (Esc)`}
            onClick={onCloseCard}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="sp-card__body">
        <div className="sp-district__stats">
          <div>
            <span>{t('totalStat')}</span>
            <strong>{formatCount(total)}</strong>
          </div>
          <div>
            <span>{t('foundStat')}</span>
            <strong>{formatCount(foundCount)}</strong>
          </div>
          <div>
            <span>{t('progressStat')}</span>
            <strong>{formatPercent(foundCount, total)}</strong>
          </div>
        </div>

        <div
          className="sp-district__bar"
          role="progressbar"
          aria-label={`${t('progressStat')}: ${formatPercent(foundCount, total)}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(percent)}
        >
          <span style={{ width: `${Math.min(100, percent)}%` }} />
        </div>

        <p className="sp-card__desc">{distText.description}</p>

        <div className="sp-card__actions">
          <button
            type="button"
            role="switch"
            aria-checked={onlyDistrict}
            className={`sp-card__found ${onlyDistrict ? 'is-found' : ''}`}
            onClick={() => onToggleOnlyDistrict(!onlyDistrict)}
          >
            <MapPinned size={15} aria-hidden="true" />
            <span>{onlyDistrict ? t('onlyThisDistrictOn') : t('hideOtherDistricts')}</span>
          </button>
          <button
            type="button"
            className="sp-card__copy"
            onClick={onClearDistrict}
            title={t('districtResetTitle')}
          >
            <House size={14} aria-hidden="true" />
            <span>{t('wholeCity')}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
