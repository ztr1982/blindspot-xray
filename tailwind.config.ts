import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["selector", '[data-theme="dark"]'],
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: "#FAFAF7",
        ink: "#1A1917",
        zhihu: {
          DEFAULT: "#0066FF",
          hover: "#0052CC",
          soft: "#EBF3FF",
        },
      },
    },
  },
  plugins: [],
};

export default config;
