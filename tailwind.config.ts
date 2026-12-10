import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    colors: {
      black: '#0a0a0a',
      white: '#ffffff',
      accent: '#ff2a6d',
      'mono-900': '#111111',
      'mono-800': '#1f1f1f',
      'mono-700': '#2a2a2a',
      'mono-100': '#eeeeee',
      'mono-50': '#fafafa',
      transparent: 'transparent',
    },
    fontFamily: {
      sans: [
        'ui-monospace',
        'SFMono-Regular',
        'Menlo',
        'Monaco',
        'Consolas',
        'Liberation Mono',
        'Courier New',
        'monospace',
      ],
      mono: [
        'ui-monospace',
        'SFMono-Regular',
        'Menlo',
        'Monaco',
        'Consolas',
        'Liberation Mono',
        'Courier New',
        'monospace',
      ],
    },
    fontSize: {
      xs: '0.75rem',
      sm: '0.875rem',
      base: '1rem',
      lg: '1.125rem',
      xl: '1.25rem',
      '2xl': '1.5rem',
      '3xl': '2rem',
      '4xl': '2.75rem',
      'headline': ['3.5rem', { lineHeight: '1', letterSpacing: '-0.04em', fontWeight: '700' }],
    },
    borderRadius: {
      none: '0px',
      DEFAULT: '0px',
    },
    boxShadow: {
      none: '0 0 0 0 rgb(0 0 0 / 0)',
      sm: '0 0 0 0 rgb(0 0 0 / 0)',
      DEFAULT: '0 0 0 0 rgb(0 0 0 / 0)',
      md: '0 0 0 0 rgb(0 0 0 / 0)',
      lg: '0 0 0 0 rgb(0 0 0 / 0)',
      xl: '0 0 0 0 rgb(0 0 0 / 0)',
    },
    spacing: {
      0: '0',
      1: '4px',
      2: '8px',
      3: '12px',
      4: '16px',
      5: '20px',
      6: '24px',
      8: '32px',
      10: '40px',
      12: '48px',
      16: '64px',
      20: '80px',
      24: '96px',
    },
    gridTemplateColumns: {
          '12': 'repeat(12, minmax(0, 1fr))',
    },
    lineHeight: {
      none: '1',
      tight: '1.1',
      snug: '1.25',
      normal: '1.5',
      relaxed: '1.75',
    },
  },
  plugins: [],
  corePlugins: {
    // Enforce sharp edges and no shadows at the framework level
    borderRadius: true,
    boxShadow: false,
    ringColor: false,
    ringOffsetColor: false,
  },
};

export default config;
