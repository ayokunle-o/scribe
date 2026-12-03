// Set the theme before first paint so there's no flash of the wrong colours. The app takes over once it loads.
try { document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch (e) {}
