/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: '#F3ECDD',
          dark: '#E8DEC8',
        },
        ink: {
          DEFAULT: '#2A2018',
          soft: '#5A4E3F',
        },
        felt: {
          DEFAULT: '#2F4A3C',
          dark: '#1F3329',
          light: '#3E6350',
        },
        garnet: {
          DEFAULT: '#8C2F39',
          dark: '#6E2028',
        },
        gold: {
          DEFAULT: '#C08A3E',
          light: '#DCB877',
        },
      },
      fontFamily: {
        display: ['"Fraunces"', 'serif'],
        body: ['"Inter"', 'sans-serif'],
      },
      borderRadius: {
        card: '0.875rem',
      },
      boxShadow: {
        stack: '0 1px 0 #E8DEC8, 0 2px 0 #E8DEC8, 0 10px 20px -8px rgba(42, 32, 24, 0.35)',
        card: '0 6px 16px -6px rgba(42, 32, 24, 0.25)',
      },
    },
  },
  plugins: [],
}
