/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    '../src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-plus-jakarta)', 'Plus Jakarta Sans', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['var(--font-plus-jakarta)', 'Plus Jakarta Sans', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        safari: {
          dark: '#07140B',
          card: '#0D2214',
          cardHover: '#132F1C',
          elevated: '#132F1C',
          gold: '#D4AF37',
          goldLight: '#F3E5AB',
          goldMuted: 'rgba(212, 175, 55, 0.15)',
          amber: '#F59E0B',
          accent: '#2E86AB',
          emerald: '#10B981',
          border: 'rgba(212, 175, 55, 0.16)',
        },
      },
    },
  },
  plugins: [],
};
