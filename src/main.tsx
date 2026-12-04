import {PrivateCard} from './components/PrivateCard';
import {StrictMode, useSyncExternalStore} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function watchHash(update: () => void) {
  window.addEventListener('hashchange', update);
  return () => window.removeEventListener('hashchange', update);
}
function Site() {
  const hash = useSyncExternalStore(watchHash, () => location.hash);
  if (hash.startsWith('#card=')) return <PrivateCard key={hash} shareId={hash.slice(6)} />;
  return <App />;
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Site />
  </StrictMode>,
);
