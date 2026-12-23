import { useEffect, useRef } from 'react';
import { Check, Globe, Keyboard, RefreshCw, X } from 'lucide-react';
import { LANGUAGES, useI18n, type Lang } from '../lib/i18n';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
  version?: string;
  isOverlay?: boolean;
  onOpenHotkeys?: () => void;
  onCheckUpdates?: () => void;
}

export function SettingsDialog({
  open,
  onClose,
  version,
  isOverlay,
  onOpenHotkeys,
  onCheckUpdates,
}: SettingsDialogProps) {
  const { lang, setLang, t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleSelect = (code: Lang) => {
    setLang(code);
  };

  return (
    <dialog
      ref={dialogRef}
      className="game-dialog sp-settings-dialog"
      aria-labelledby="settings-title"
      onClose={onClose}
      onClick={(event) => {
        const dialog = dialogRef.current;
        if (!dialog || event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const outside =
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom;
        if (outside) dialog.close();
      }}
    >
      <header className="sp-settings__head">
        <span className="sp-settings__head-title" id="settings-title">
          <Globe size={17} aria-hidden="true" />
          <span>{t('settings')}</span>
          {version && <span className="sp-settings__ver">v{version}</span>}
        </span>
        <button type="button" aria-label={t('close')} onClick={() => dialogRef.current?.close()}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="sp-settings__body">
        <div className="sp-settings__section">
          <p className="sp-settings__label">{t('language')}</p>
          <p className="sp-settings__hint">{t('languageHint')}</p>
          <div className="sp-lang-grid" role="radiogroup" aria-label={t('language')}>
            {LANGUAGES.map((item) => {
              const active = lang === item.code;
              return (
                <button
                  key={item.code}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`sp-lang-btn ${active ? 'is-active' : ''}`}
                  onClick={() => handleSelect(item.code)}
                >
                  <span className="sp-lang-btn__short">{item.short}</span>
                  <span className="sp-lang-btn__names">
                    <strong>{item.nativeName}</strong>
                    <span>{item.englishName}</span>
                  </span>
                  {active && <Check size={14} className="sp-lang-btn__check" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>

        {isOverlay && (onOpenHotkeys || onCheckUpdates) && (
          <div className="sp-settings__actions">
            {onOpenHotkeys && (
              <button
                type="button"
                className="sp-settings__action-btn"
                onClick={() => {
                  dialogRef.current?.close();
                  onOpenHotkeys();
                }}
              >
                <Keyboard size={14} aria-hidden="true" />
                <span>{t('hotkeysTitle')}</span>
              </button>
            )}
            {onCheckUpdates && (
              <button
                type="button"
                className="sp-settings__action-btn"
                onClick={() => {
                  dialogRef.current?.close();
                  onCheckUpdates();
                }}
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>{t('updateCheckNow')}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
