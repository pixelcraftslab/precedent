import React from 'react';
import { createRoot } from 'react-dom/client';
import { view } from '@forge/bridge';
import App from './App';
import './styles.css';
view.theme && view.theme.enable && view.theme.enable().catch(() => {});
createRoot(document.getElementById('root')).render(<App />);
