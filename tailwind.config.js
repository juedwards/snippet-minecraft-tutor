/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Nunito', 'Avenir Next', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'SF Mono', 'Menlo', 'Consolas', 'monospace']
      },
      colors: {
        grass: { 400: '#7bc043', 500: '#5ba32b', 600: '#468221' },
        dirt:  { 400: '#a9744f', 500: '#8b5e3c' }
      }
    }
  },
  plugins: []
}
