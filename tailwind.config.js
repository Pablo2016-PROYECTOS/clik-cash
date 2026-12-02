/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        salvia:    '#CFE5D3',
        salviaMedia: '#B7D8BE',
        melocoton: '#F8DCC8',
        deep:      '#2F6A48',
        ink:       '#1E2A23',
        muted:     '#5C6660',
        paper:     '#F6F4EF',
        line:      'rgba(30,42,35,0.10)',
        err:       '#F6D4D0',
        errDeep:   '#A33A2C',
        warn:      '#F8E7B8',
        // aliases semánticos útiles
        profit:    '#2F6A48',
        loss:      '#A33A2C',
      },
      fontFamily: {
        sans: ['Archivo', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl:  '1rem',
        '2xl': '1.25rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        card: '0 2px 12px rgba(30,42,35,0.08)',
        modal: '0 8px 40px rgba(30,42,35,0.18)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: {
        'fade-in': 'fade-in 0.2s ease-out',
      },
    },
  },
  plugins: [],
}
