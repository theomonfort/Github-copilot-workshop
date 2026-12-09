/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,ts,tsx,md,mdx}'],
  theme: {
    extend: {
      colors: {
        midnight: 'rgb(var(--rgb-midnight) / <alpha-value>)',
        'deep-purple': 'rgb(var(--rgb-deep-purple) / <alpha-value>)',
        'neon-magenta': 'rgb(var(--rgb-neon-magenta) / <alpha-value>)',
        'neon-cyan': 'rgb(var(--rgb-neon-cyan) / <alpha-value>)',
        'crt-amber': 'rgb(var(--rgb-crt-amber) / <alpha-value>)',
        'gb-green': 'rgb(var(--rgb-gb-green) / <alpha-value>)',
        phosphor: 'rgb(var(--rgb-phosphor) / <alpha-value>)',
        'shadow-ink': 'rgb(var(--rgb-shadow-ink) / <alpha-value>)',
      },
      fontFamily: {
        pixel: ['var(--font-display)'],
        'pixel-jp': ['var(--font-prose)'],
        terminal: ['var(--font-mono-hud)'],
        body: ['"Noto Sans JP"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      boxShadow: {
        pixel: '4px 4px 0 0 var(--c-shadow-ink)',
        'pixel-sm': '2px 2px 0 0 var(--c-shadow-ink)',
        'neon-magenta': '0 0 8px var(--c-neon-magenta), 0 0 24px rgb(var(--rgb-neon-magenta) / .4)',
        'neon-cyan': '0 0 8px var(--c-neon-cyan), 0 0 24px rgb(var(--rgb-neon-cyan) / .4)',
        'neon-amber': '0 0 8px var(--c-crt-amber), 0 0 24px rgb(var(--rgb-crt-amber) / .4)',
        'neon-green': '0 0 8px var(--c-gb-green), 0 0 24px rgb(var(--rgb-gb-green) / .4)',
      },
      animation: {
        flicker: 'flicker 6s infinite',
        'pulse-pixel': 'pulse-pixel 1.4s ease-in-out infinite',
        scanline: 'scanline 8s linear infinite',
        'blink-cursor': 'blink-cursor 1.1s step-end infinite',
      },
      keyframes: {
        flicker: {
          '0%, 100%': { opacity: '1' },
          '92%': { opacity: '1' },
          '93%': { opacity: '0.85' },
          '94%': { opacity: '1' },
          '96%': { opacity: '0.92' },
          '97%': { opacity: '1' },
        },
        'pulse-pixel': {
          '0%, 100%': { transform: 'translate(0,0)' },
          '50%': { transform: 'translate(0,-2px)' },
        },
        scanline: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100%)' },
        },
        'blink-cursor': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0' },
        },
      },
    },
  },
  plugins: [],
};
