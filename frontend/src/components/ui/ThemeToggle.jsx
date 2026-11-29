import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../Context/ThemeContext';

const ThemeToggle = ({ variant = 'icon', className = '' }) => {
  const { theme, isDark, toggleTheme } = useTheme();
  const actionLabel = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  if (variant === 'drawer') {
    return (
      <button
        type="button"
        className={`theme-toggle-drawer ${className}`.trim()}
        onClick={toggleTheme}
        aria-label={actionLabel}
        aria-pressed={isDark}
        data-theme-current={theme}
      >
        <span className="theme-toggle-drawer__label">
          {isDark ? <Moon size={17} /> : <Sun size={17} />}
          <span>Appearance: {isDark ? 'Dark Mode' : 'Light Mode'}</span>
        </span>
        <span className="theme-toggle-drawer__pill">
          {isDark ? 'Switch to Light' : 'Switch to Dark'}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`theme-toggle-btn ${className}`.trim()}
      onClick={toggleTheme}
      aria-label={actionLabel}
      aria-pressed={isDark}
      title={`${isDark ? 'Dark mode' : 'Light mode'} active — ${actionLabel.toLowerCase()}`}
      data-theme-current={theme}
    >
      {isDark ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
    </button>
  );
};

export default ThemeToggle;
