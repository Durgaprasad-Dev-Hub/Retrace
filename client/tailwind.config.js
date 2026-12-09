export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    borderRadius: { none: '0', DEFAULT: '0' },
    extend: {
      colors: { alabaster: '#FAF6F0', ink: '#231F20', terra: '#C84B31', 'terra-deep': '#B03F27', surface: '#F1EAE1', line: 'rgba(35,31,32,0.16)' },
      fontFamily: { serif: ['"Playfair Display"', 'Georgia', 'serif'], sans: ['Manrope', 'Inter', 'system-ui', 'sans-serif'] },
      fontSize: { display: ['clamp(3.5rem, 8vw, 6rem)', { lineHeight: '1.05', letterSpacing: '-0.02em' }], h2: ['clamp(2.25rem, 4.5vw, 4rem)', { lineHeight: '1.05' }] },
      letterSpacing: { label: '0.12em' },
    },
  },
  plugins: [],
};
