import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#0B2A5B",
          dark: "#081D40",
          light: "#1B3E7A",
        },
        bordo: {
          DEFAULT: "#7A1F2B",
          dark: "#5E1620",
          light: "#9A2E3B",
        },
        paper: "#F4F5F7",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "Segoe UI", "Arial", "sans-serif"],
      },
      keyframes: {
        growbar: {
          "0%": { width: "0%" },
          "100%": { width: "var(--bar-width)" },
        },
        fadein: {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        growbar: "growbar 0.7s ease-out forwards",
        fadein: "fadein 0.4s ease-out forwards",
      },
    },
  },
  plugins: [],
};
export default config;
