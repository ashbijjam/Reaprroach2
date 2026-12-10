import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Plus Jakarta Sans", "Inter", "system-ui", "sans-serif"],
        quinia: ["Quinia", "Plus Jakarta Sans", "sans-serif"],
      },
      colors: {
        obsidian: {
          950: "#111113",
          900: "#141414",
          850: "#1C1C1F",
          800: "#242428",
          700: "#323238",
        },
        limecard: "#CCE86D",
        goldpill: "#FAD25A",
        coralcard: "#F15B4C",
        stonecard: "#E2E2DE",
      },
      boxShadow: {
        dock: "0 18px 45px rgba(0, 0, 0, 0.55)",
        card: "0 10px 30px rgba(0, 0, 0, 0.25)",
      },
    },
  },
  plugins: [],
} satisfies Config;
