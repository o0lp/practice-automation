// Runs before the page paints, so a saved theme never flashes.
const savedTheme = localStorage.getItem('site-theme');
if (savedTheme) document.documentElement.dataset.theme = savedTheme;
