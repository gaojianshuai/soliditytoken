/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        "bg-deep": "#020617",
        "bg-elevated": "rgba(15,23,42,0.9)",
        "accent-neon": "#38bdf8",
        "accent-neon-soft": "#22c55e",
      },
      boxShadow: {
        "neon": "0 0 30px rgba(56,189,248,0.55)",
        "neon-soft": "0 0 30px rgba(34,197,94,0.45)",
      },
      backdropBlur: {
        xs: "2px",
      },
    },
  },
  plugins: [],
};

