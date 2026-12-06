/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        base: '#070A12',
        surface: '#101522',
        primary: {
          DEFAULT: '#8B7CFF',
          dim: '#6B5CE0',
          bright: '#A99FFF',
        },
        cyan: {
          accent: '#44D9FF',
        },
        ink: {
          DEFAULT: '#F5F5F7',
          muted: '#A6A9B8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
