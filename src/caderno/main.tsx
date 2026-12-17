import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../arc/arc-tokens.css';
import '../styles.css';
import './caderno.css';
import CadernoApp from './Caderno';
import { ErroTela } from '../components/ErroTela';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErroTela telaCheia>
      <CadernoApp />
    </ErroTela>
  </StrictMode>,
);
