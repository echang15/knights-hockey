import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { loadConfig } from './config';
import { refreshAuth } from './auth';
import { DataProvider } from './DataContext';
import App from './App';
import './styles.css';
import './arena.css';

loadConfig().then(() => {
  refreshAuth();
  createRoot(document.getElementById('root')!).render(
    <StrictMode><BrowserRouter><DataProvider><App /></DataProvider></BrowserRouter></StrictMode>,
  );
});

// Installable as a home-screen app (public/sw.js caches nothing). Not in local dev, where it would only get in the way.
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => { /* still works as a website */ }));
}
