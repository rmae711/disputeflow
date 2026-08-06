import type { Config } from "tailwindcss";

// DisputeFlow house style — navy/gold (AB Solutions design system)
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#0B1F3A",
        navy2: "#15355F",
        gold: "#B8A053", // DisputeFlow app accent
        goldbright: "#E0A030", // deck/PDF gold
        slate: "#33475B",
        ice: "#F5F9FD",
        success: "#2E9E5B",
        danger: "#D24B4B",
        line: "#1E3350",
        panel: "#0F274A",
        panel2: "#12213B",
        ink: "#0A1728",
      },
      fontFamily: {
        head: ["Cambria", "Georgia", "Times New Roman", "serif"],
        body: ["Calibri", "Helvetica", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
