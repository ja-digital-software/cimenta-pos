import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F8F9FA",
        semantica: {
          cobrar: "#15803D",      // Verde alto contraste para cobrar/emitir nota
          cobrarHover: "#166534",
          revision: "#D97706",    // Ámbar para pagos en revisión
          revisionBg: "#FEF3C7",
          evidencia: "#1D4ED8",   // Azul para detalles y respaldo fotográfico
          evidenciaBg: "#DBEAFE",
        },
      },
    },
  },
  plugins: [],
};

export default config;

