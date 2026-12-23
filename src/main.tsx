import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { DemoApp } from './DemoApp';

// The judge demo (aggregates only) runs when the build sets VITE_DEMO=1 or the URL asks for ?demo.
const demo = import.meta.env.VITE_DEMO === '1' || new URLSearchParams(location.search).has('demo');

createRoot(document.getElementById('root')!).render(<StrictMode>{demo ? <DemoApp /> : <App />}</StrictMode>);
