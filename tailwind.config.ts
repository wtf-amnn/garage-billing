import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        garage: {
          bg: '#121417',        // Deep charcoal workshop floor
          surface: '#1C2026',   // Steel bay card surface
          elevated: '#262B33',  // Raised panel / input surface
          border: '#343B46',    // Brushed steel divider
          text: '#F3F4F6',      // High-contrast shop light text
          muted: '#9CA3AF',     // Secondary steel grey text
          accent: '#F59E0B',    // Warning-tape amber/yellow
          accentHover: '#D97706',
          success: '#10B981',
          danger: '#EF4444',
        },
      },
    },
  },
  plugins: [],
};

export default config;
