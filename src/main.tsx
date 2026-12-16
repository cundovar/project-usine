import '@fontsource/eb-garamond/400.css';
import '@fontsource/eb-garamond/400-italic.css';
import '@fontsource/eb-garamond/500.css';
import '@fontsource/eb-garamond/600.css';
import './lecteur/theme.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Visite } from './lecteur/Visite';

createRoot(document.getElementById('racine') as HTMLElement).render(
  <StrictMode>
    <Visite />
  </StrictMode>,
);
