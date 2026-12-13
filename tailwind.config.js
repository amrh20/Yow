/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        primary: 'rgb(var(--color-primary) / <alpha-value>)',
        secondary: 'rgb(var(--color-secondary) / <alpha-value>)',
        accent: 'rgb(var(--color-accent) / <alpha-value>)',
        black: 'rgb(var(--color-black) / <alpha-value>)',
        'black-mid': 'rgb(var(--color-black-mid) / <alpha-value>)',
        'black-soft': 'rgb(var(--color-black-soft) / <alpha-value>)',
        white: 'rgb(var(--color-white) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        'surface-soft': 'rgb(var(--color-surface-soft) / <alpha-value>)',
        'surface-gray': 'rgb(var(--color-surface-gray) / <alpha-value>)',
        border: 'rgb(var(--color-border) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        light: 'rgb(var(--color-light) / <alpha-value>)',
        text: 'rgb(var(--color-text) / <alpha-value>)',
        'text-sub': 'rgb(var(--color-text-sub) / <alpha-value>)',
        'text-body': 'rgb(var(--color-text-body) / <alpha-value>)',
        success: 'rgb(var(--color-success) / <alpha-value>)',
        error: 'rgb(var(--color-error) / <alpha-value>)',
        warning: 'rgb(var(--color-warning) / <alpha-value>)',
        url: 'rgb(var(--color-url) / <alpha-value>)',
        'card-yellow': 'rgb(var(--color-card-yellow) / <alpha-value>)',
        'card-purple': 'rgb(var(--color-card-purple) / <alpha-value>)',
        'card-teal': 'rgb(var(--color-card-teal) / <alpha-value>)',
        'card-orange': 'rgb(var(--color-card-orange) / <alpha-value>)',
        'card-pink': 'rgb(var(--color-card-pink) / <alpha-value>)',
        'card-blue': 'rgb(var(--color-card-blue) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Poppins', 'Alexandria', 'sans-serif'],
      },
      maxWidth: {
        content: '1320px',
      },
      borderRadius: {
        card: '16px',
        pill: '20px',
      },
    },
  },
  plugins: [],
};
