import { useState, useEffect } from 'react';

export default function ThemeControls() {
  const [theme, setTheme] = useState('light');
  const [bgStyle, setBgStyle] = useState('blue');

  useEffect(() => {
    const isDark = document.documentElement.classList.contains('dark');
    const savedBg = localStorage.getItem('interlag_bg') || 'blue';
    setTheme(isDark ? 'dark' : 'light');
    setBgStyle(savedBg);
  }, []);

  const handleThemeToggle = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    document.documentElement.classList.toggle('dark', newTheme === 'dark');
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('interlag_dark', newTheme === 'dark');
  };

  const handleBgChange = (style) => {
    setBgStyle(style);
    const root = document.documentElement;
    root.setAttribute('data-bg-style', style);
    localStorage.setItem('interlag_bg', style);
    // Force body background repaint
    document.body.style.background = 'none';
    requestAnimationFrame(() => {
      document.body.style.background = '';
    });
  };

  return (
    <div className="px-3 pb-3">
      <button 
        className="w-8 h-8 rounded-full border border-sidebar-border bg-sidebar-accent flex items-center justify-center text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-all text-sm"
        onClick={handleThemeToggle}
        aria-label="Basculer clair/sombre"
        title={theme === 'light' ? 'Mode sombre' : 'Mode clair'}
      >
        {theme === 'light' ? '☾' : '☀'}
      </button>
    </div>
  );
}