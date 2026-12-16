/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        /* Main */
        primary: 'rgb(var(--color-primary) / <alpha-value>)',
        secondary: 'rgb(var(--color-secondary) / <alpha-value>)',
        third: 'rgb(var(--color-third) / <alpha-value>)',
        accent: 'rgb(var(--color-accent) / <alpha-value>)',
        pink: 'rgb(var(--color-pink) / <alpha-value>)',
        purple: 'rgb(var(--color-purple) / <alpha-value>)',
        teal: 'rgb(var(--color-teal) / <alpha-value>)',
        orange: 'rgb(var(--color-orange) / <alpha-value>)',
        blue: 'rgb(var(--color-blue) / <alpha-value>)',
        light: 'rgb(var(--color-light) / <alpha-value>)',
        medium: 'rgb(var(--color-medium) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        regular: 'rgb(var(--color-regular) / <alpha-value>)',
        white: 'rgb(var(--color-white) / <alpha-value>)',
        black: 'rgb(var(--color-black) / <alpha-value>)',
        'black-mid': 'rgb(var(--color-black-mid) / <alpha-value>)',
        'black-soft': 'rgb(var(--color-black-soft) / <alpha-value>)',

        /* System */
        success: 'rgb(var(--color-success) / <alpha-value>)',
        error: 'rgb(var(--color-error) / <alpha-value>)',
        warning: 'rgb(var(--color-warning) / <alpha-value>)',
        url: 'rgb(var(--color-url) / <alpha-value>)',
        away: 'rgb(var(--color-away) / <alpha-value>)',

        /* Base */
        border: 'rgb(var(--color-border) / <alpha-value>)',
        disabled: 'rgb(var(--color-disabled) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        'surface-soft': 'rgb(var(--color-surface-soft) / <alpha-value>)',
        'surface-gray': 'rgb(var(--color-surface-gray) / <alpha-value>)',

        /* Color Text */
        text: 'rgb(var(--color-text) / <alpha-value>)',
        'text-sub': 'rgb(var(--color-text-sub) / <alpha-value>)',
        'text-body': 'rgb(var(--color-text-body) / <alpha-value>)',

        /* Card */
        'card-teal': 'rgb(var(--color-card-teal) / <alpha-value>)',
        'card-yellow': 'rgb(var(--color-card-yellow) / <alpha-value>)',
        'card-purple': 'rgb(var(--color-card-purple) / <alpha-value>)',
        'card-orange': 'rgb(var(--color-card-orange) / <alpha-value>)',
        'card-pink': 'rgb(var(--color-card-pink) / <alpha-value>)',
        'card-blue': 'rgb(var(--color-card-blue) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Poppins', 'Alexandria', 'sans-serif'],
      },
      fontSize: {
        /* Body Texts — Figma Text 1–6 */
        'body-1': ['var(--text-body-1)', { lineHeight: 'var(--leading-body-1)' }],
        'body-2': ['var(--text-body-2)', { lineHeight: 'var(--leading-body-2)' }],
        'body-3': ['var(--text-body-3)', { lineHeight: 'var(--leading-body-3)' }],
        'body-4': ['var(--text-body-4)', { lineHeight: 'var(--leading-body-4)' }],
        'body-5': ['var(--text-body-5)', { lineHeight: 'var(--leading-body-5)' }],
        'body-6': ['var(--text-body-6)', { lineHeight: 'var(--leading-body-6)' }],
        /* Heading Title — Figma Text 1–6 */
        'heading-1': ['var(--text-heading-1)', { lineHeight: 'var(--leading-heading-1)' }],
        'heading-2': ['var(--text-heading-2)', { lineHeight: 'var(--leading-heading-2)' }],
        'heading-3': ['var(--text-heading-3)', { lineHeight: 'var(--leading-heading-3)' }],
        'heading-4': ['var(--text-heading-4)', { lineHeight: 'var(--leading-heading-4)' }],
        'heading-5': ['var(--text-heading-5)', { lineHeight: 'var(--leading-heading-5)' }],
        'heading-6': ['var(--text-heading-6)', { lineHeight: 'var(--leading-heading-6)' }],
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
