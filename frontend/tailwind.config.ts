import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        warmwhite: '#FAFAF7',
        charcoal: '#292D2A',
        slate: '#737A73',
        lightgrey: '#E7E9E4',
        mutedlime: '#B8C99A',
        deepolive: '#596B45',
        softsage: '#E9EFE2',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        heading: ['var(--font-dm-sans)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
