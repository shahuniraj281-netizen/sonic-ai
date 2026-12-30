/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#040814',
          900: '#070e22',
          800: '#0c1633',
          700: '#13224a',
        },
        sonic: {
          blue: '#00a6ff',
          cyan: '#00e5ff',
          electric: '#2563eb',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        neon: '0 0 25px rgba(0, 166, 255, 0.35)',
        'neon-strong': '0 0 40px rgba(0, 229, 255, 0.5)',
      },
    },
  },
  plugins: [],
};
