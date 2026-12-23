import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ExternalLink,
  MapPin,
  Move,
  Shuffle,
  X,
} from 'lucide-react';
import {
  DEFAULT_HOTKEYS,
  eventToKeyCombo,
  HOTKEY_META,
  HOTKEYS_EVENT,
  isModifierCode,
  loadHotkeys,
  saveHotkeys,
  type HotkeyAction,
  type HotkeyMap,
} from '../lib/hotkeys';
import { hotkeyLabel, useI18n } from '../lib/i18n';

interface HelpDialogProps {
  open: boolean;
  onClose: () => void;
}

export function HelpDialog({ open, onClose }: HelpDialogProps) {
  const { lang, t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [hotkeys, setHotkeys] = useState<HotkeyMap>(() => loadHotkeys());
  const [recording, setRecording] = useState<HotkeyAction | null>(null);
  const steps = [
    { icon: Move, title: t('helpStep1Title'), text: t('helpStep1Text') },
    { icon: MapPin, title: t('helpStep2Title'), text: t('helpStep2Text') },
    { icon: Check, title: t('helpStep3Title'), text: t('helpStep3Text') },
    { icon: Bookmark, title: t('helpStep4Title'), text: t('helpStep4Text') },
  ];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) {
      dialog.close();
      setRecording(null);
    }
  }, [open]);

  useEffect(() => {
    const sync = () => setHotkeys(loadHotkeys());
    window.addEventListener(HOTKEYS_EVENT, sync);
    return () => window.removeEventListener(HOTKEYS_EVENT, sync);
  }, []);

  useEffect(() => {
    if (!recording) return;
    const meta = HOTKEY_META.find((m) => m.action === recording);
    let pendingModifier: KeyboardEvent | null = null;

    const commit = (combo: ReturnType<typeof eventToKeyCombo>) => {
      if (!combo) return;
      const prev = loadHotkeys();
      const prevWithoutAlt = prev[recording].withoutAlt;
      saveHotkeys({
        ...prev,
        [recording]: prevWithoutAlt !== undefined ? { ...combo, withoutAlt: prevWithoutAlt } : combo,
      });
      setRecording(null);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.code === 'Escape') {
        setRecording(null);
        return;
      }
      if (isModifierCode(event.code)) {
        if (meta?.allowModifierOnly) pendingModifier = event;
        return;
      }
      pendingModifier = null;
      commit(eventToKeyCombo(event, { allowModifierOnly: meta?.allowModifierOnly }));
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (!pendingModifier || !meta?.allowModifierOnly || event.code !== pendingModifier.code) return;
      event.preventDefault();
      event.stopPropagation();
      const combo = eventToKeyCombo(pendingModifier, { allowModifierOnly: true });
      pendingModifier = null;
      commit(combo);
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [recording]);

  return (
    <dialog
      ref={dialogRef}
      className="help-dialog"
      aria-labelledby="help-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <div className="help-dialog__surface">
        <header className="help-dialog__head">
          <div>
            <p className="help-dialog__kicker">{t('helpTitle')}</p>
            <h2 className="help-dialog__title" id="help-title">
              {t('helpReadAtlas')}
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label={t('close')}
            onClick={() => dialogRef.current?.close()}
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <div className="help-dialog__scroll">
          <p className="help-dialog__lead">{t('helpLead')}</p>

          <div className="help-dialog__columns">
            <section aria-labelledby="help-basics">
              <h3 className="help-dialog__section-title" id="help-basics">
                {t('helpStartTitle')}
              </h3>
              <ol className="help-steps">
                {steps.map((step, index) => {
                  const Icon = step.icon;
                  return (
                    <li className="help-step" key={step.title}>
                      <span className="help-step__icon" aria-hidden="true">
                        <Icon size={18} />
                      </span>
                      <div>
                        <p className="help-step__title">
                          <span className="help-step__num">{index + 1}.</span> {step.title}
                        </p>
                        <p className="help-step__text">{step.text}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="help-tip">
                <Shuffle size={17} aria-hidden="true" />
                <p>{t('helpTip')}</p>
              </div>
            </section>

            <div className="help-dialog__side">
              <section aria-labelledby="help-hotkeys">
                <div className="hotkey-head">
                  <h3 className="help-dialog__section-title" id="help-hotkeys">
                    {t('hotkeysTitle')}
                  </h3>
                  <button
                    type="button"
                    className="sp-hotkeys__reset"
                    onClick={() => {
                      setRecording(null);
                      saveHotkeys({ ...DEFAULT_HOTKEYS });
                    }}
                  >
                    {t('resetBtn')}
                  </button>
                </div>
                <dl className="hotkey-list">
                  {HOTKEY_META.filter((item) => !item.desktopOnly).map((item) => {
                    const isRec = recording === item.action;
                    return (
                      <div className="hotkey-row" key={item.action}>
                        <dt>
                          <button
                            type="button"
                            className={`sp-hotkeys__key ${isRec ? 'is-recording' : ''}`}
                            onClick={() => setRecording(isRec ? null : item.action)}
                          >
                            {isRec ? t('pressAnyKey') : hotkeys[item.action].label}
                          </button>
                        </dt>
                        <dd>{hotkeyLabel(item.action, lang)}</dd>
                      </div>
                    );
                  })}
                  <div className="hotkey-row">
                    <dt>
                      <kbd>←</kbd>
                      <kbd>↑</kbd>
                      <kbd>→</kbd>
                      <kbd>↓</kbd>
                    </dt>
                    <dd>{t('helpPanArrows')}</dd>
                  </div>
                  <div className="hotkey-row">
                    <dt>
                      <kbd>Esc</kbd>
                    </dt>
                    <dd>{t('helpEscClose')}</dd>
                  </div>
                </dl>
              </section>

              <section aria-labelledby="help-data" className="help-about">
                <h3 className="help-dialog__section-title" id="help-data">
                  {t('helpAboutTitle')}
                </h3>
                <p>
                  {t('helpAboutText')}{' '}
                  <a href="https://github.com/mozrg/SP" target="_blank" rel="noopener noreferrer">
                    GitHub <ExternalLink size={12} aria-hidden="true" />
                  </a>
                </p>
              </section>
            </div>
          </div>
        </div>

        <footer className="help-dialog__foot">
          <p>{t('dlFootNote')}</p>
          <button
            type="button"
            className="primary-button"
            onClick={() => dialogRef.current?.close()}
          >
            {t('close')}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
