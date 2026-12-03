import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { getLocalDb } from './data/local/db';
import './index.css';

// Initialize IndexedDB stores on startup so offline storage is ready immediately.
void getLocalDb().catch((err) => {
  console.error('Failed to initialize local IndexedDB:', err);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
