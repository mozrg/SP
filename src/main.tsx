import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Шрифты с кириллицей и латиницей — упакованы локально, без внешних запросов.
import '@fontsource/oranienbaum/cyrillic-400.css';
import '@fontsource/oranienbaum/latin-400.css';
import '@fontsource/golos-text/cyrillic-400.css';
import '@fontsource/golos-text/latin-400.css';
import '@fontsource/golos-text/cyrillic-500.css';
import '@fontsource/golos-text/latin-500.css';
import '@fontsource/golos-text/cyrillic-600.css';
import '@fontsource/golos-text/latin-600.css';
import '@fontsource/golos-text/cyrillic-700.css';
import '@fontsource/golos-text/latin-700.css';
import '@fontsource/ibm-plex-mono/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/cyrillic-500.css';
import '@fontsource/ibm-plex-mono/latin-500.css';

import 'leaflet/dist/leaflet.css';


import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/sidebar.css';
import './styles/map.css';
import './styles/detail.css';
import './styles/overlays.css';

import App from './App';
import { LanguageProvider } from './lib/i18n';

if (location.hostname === 'silvernia.invalid') document.documentElement.classList.add('overlay-mode');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </StrictMode>,
);
import './styles/desktop.css';
