/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        obsidian: {
          950: '#050810',
          900: '#090E1A',
          850: '#0E1526',
          800: '#131C31',
          700: '#1C2842',
        },
        intent: {
          50: '#EEF2FF',
          400: '#818CF8',
          500: '#6366F1',
          600: '#4F46E5',
        },
      },
      boxShadow: {
        panel: '0 0 0 1px rgba(148, 163, 184, 0.12), 0 12px 32px -12px rgba(0, 0, 0, 0.65)',
        glow: '0 0 24px -4px rgba(99, 102, 241, 0.25)',
      },
    },
  },
  plugins: [],
};
