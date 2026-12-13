import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/base.css';
import './styles/app.css';
import { App } from './App';
import { watchSession } from './auth';
import { registerSW } from './pwa';
import { StoreProvider } from './state/store';
import { ToastProvider } from './ui/Toast';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <ToastProvider>
        <App />
      </ToastProvider>
    </StoreProvider>
  </StrictMode>,
);

// Register the offline worker only once the server has confirmed this device is signed in
// (or there is no signal to ask), so a signed-out device never caches the app.
const signedIn = watchSession();
const start = () =>
  void signedIn.then((ok) => {
    if (ok) void registerSW();
  });
if (document.readyState === 'complete') start();
else window.addEventListener('load', start, { once: true });
