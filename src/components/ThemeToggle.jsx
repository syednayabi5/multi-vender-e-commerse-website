import { useState, useEffect } from 'react';
import '../addons.css'; // timeline + charts + dark-mode styles live in src/addons.css

// Light is the default. The choice is remembered in the browser.
const KEY = 'marketsphere.theme';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

// runs once when the app loads, so there is no white flash before React renders
document.documentElement.setAttribute('data-theme', read() === 'dark' ? 'dark' : 'light');

export default function ThemeToggle() {
  const [theme, setTheme] = useState(document.documentElement.getAttribute('data-theme') || 'light');
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem(KEY, theme); } catch { /* storage blocked: fine */ }
  }, [theme]);
  const dark = theme === 'dark';
  return (
    <button className="hdr-link theme-btn" onClick={() => setTheme(dark ? 'light' : 'dark')} title={dark ? 'Switch to light mode' : 'Switch to dark mode'} aria-label="Toggle dark mode">
      {dark ? '☀️' : '🌙'}
    </button>
  );
}