// Genesis Theme Initialization Script & CSP Hash (SEC-01, Item 10, Item 11)
// Inlined in <head> to prevent theme flash (FOUC) while respecting strict CSP

export const THEME_INIT_SCRIPT = `
(function() {
  try {
    var match = document.cookie.match(/(?:^|; )pearlians_theme=([^;]*)/);
    var cookieTheme = match ? decodeURIComponent(match[1]) : null;
    var stored = cookieTheme || localStorage.getItem('pearlians_theme');
    var isDark = stored === 'dark' || (!stored && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (isDark) {
      document.documentElement.classList.add('dark', 'theme-dark');
      document.documentElement.classList.remove('theme-light');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark', 'theme-dark');
      document.documentElement.classList.add('theme-light');
      document.documentElement.style.colorScheme = 'light';
    }
  } catch (e) {}
})();
`;

// SHA-256 base64 digest of THEME_INIT_SCRIPT (normalized \\r\\n -> \\n).
// Unit test tests/unit/theme_csp_hash.test.ts strictly verifies this against Node crypto at test time.
export const THEME_SCRIPT_CSP_HASH = "'sha256-CyB13BH5PBrfY4UHaM/2klgjbPpoydQOoj3cBBWO1j0='";
