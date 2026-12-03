/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#090B10',
          900: '#0E121B',
          850: '#131926',
          800: '#1A2233',
          700: '#263147'
        }
      }
    }
  },
  plugins: []
};
