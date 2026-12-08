// Apply the saved theme before painting. Storage may be unavailable in private contexts.
try {
  const savedTheme = localStorage.getItem('locator-lens-theme');
  if (savedTheme === 'dark' || savedTheme === 'light') {
    document.documentElement.dataset.theme = savedTheme;
  }
} catch {}
