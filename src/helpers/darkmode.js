import { moonIcon, sunIcon } from '../svg-core/icons';

const THEME_STORAGE_KEY = 'theme-preference';
const themeToggleSelector = '.btn--theme-toggle';

const getSystemTheme = () =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

const getSavedTheme = () => window.localStorage.getItem(THEME_STORAGE_KEY);

const updateToggle = (theme) => {
  const toggle = document.querySelector(themeToggleSelector);
  if (!toggle) return;

  // The icon and label show the theme a click switches to.
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';
  toggle.innerHTML = isDark ? sunIcon : moonIcon;
  toggle.setAttribute('aria-label', label);
  toggle.title = label;
};

const applyTheme = (theme) => {
  document.documentElement.setAttribute('data-theme', theme);
  updateToggle(theme);
};

export const setupThemeToggle = () => {
  const initialTheme = getSavedTheme() || getSystemTheme();
  // Only an explicit toggle is saved, so the system theme is followed until then.
  applyTheme(initialTheme);

  const toggle = document.querySelector(themeToggleSelector);
  if (!toggle) return;

  toggle.addEventListener('click', () => {
    const nextTheme =
      document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    applyTheme(nextTheme);
  });
};
