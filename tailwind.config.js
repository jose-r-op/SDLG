/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          deep: '#070709',
          surface: '#0f0f13',
          card: '#15151a',
          elevated: '#1d1d24'
        },
        gold: {
          DEFAULT: '#f5b82e',
          bright: '#ffd166',
          dim: '#b88214'
        },
        cash: {
          DEFAULT: '#10b981',
          bright: '#22c55e',
          dark: '#065f46'
        },
        jackpot: {
          DEFAULT: '#ef4444',
          bright: '#ff2e4c',
          dark: '#991b1b'
        }
      },
      fontFamily: {
        display: ['Bebas Neue', 'Impact', 'sans-serif'],
        street: ['Space Grotesk', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        sans: ['Space Grotesk', 'system-ui', 'sans-serif']
      },
      keyframes: {
        bump: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.2)' }
        }
      },
      animation: {
        bump: 'bump 260ms ease-out'
      }
    }
  },
  plugins: []
};
