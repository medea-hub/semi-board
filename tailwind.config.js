/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Noto Sans TC"',
          '"Plus Jakarta Sans"',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
        display: [
          '"Plus Jakarta Sans"',
          '"Noto Sans TC"',
          'system-ui',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 10px 28px -8px rgba(5, 8, 22, 0.55), 0 2px 6px rgba(5, 8, 22, 0.35)',
        glow: '0 0 24px rgba(250, 204, 21, 0.25)',
      },
    },
  },
  plugins: [],
};
