import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0F1219",
          900: "#151925",
          800: "#1C2130",
          700: "#262C3F",
          600: "#333B54",
        },
        paper: "#EDEBE4",
        teal: {
          400: "#6FD1C2",
          500: "#4FB6A8",
          600: "#3A9086",
        },
        coral: {
          400: "#EB8378",
          500: "#E2574C",
          600: "#C4443A",
        },
        amber: {
          400: "#F0B65C",
          500: "#E8A33D",
          600: "#C9832A",
        },
      },
      fontFamily: {
        display: ["'Fraunces'", "serif"],
        sans: ["'IBM Plex Sans'", "sans-serif"],
        mono: ["'IBM Plex Mono'", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
