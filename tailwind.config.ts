import type { Config } from "tailwindcss";

/**
 * Sistema de diseño "Norte Piurano" · MAFC Restaurant
 * Paleta con nombre propio, inspirada en la cocina del norte del Perú.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Primario: rojo ají
        ceviche: {
          50: "#FDF1EC",
          100: "#FBDFD4",
          200: "#F6BBA6",
          300: "#F09372",
          400: "#EA7049",
          500: "#E4572E",
          600: "#C8421C",
          700: "#A13417",
          800: "#7A2914",
          900: "#5A1F10",
        },
        // Éxito / confirmaciones
        lima: {
          50: "#F3F9E7",
          100: "#E3F1C6",
          300: "#B3DA66",
          500: "#7CB518",
          600: "#5F8E10",
          700: "#4A6E0E",
        },
        // Texto
        algarrobo: {
          400: "#8A7465",
          500: "#6E5A4C",
          600: "#574538",
          700: "#433328",
          800: "#35271E",
          900: "#2B1D14",
        },
        // Fondos y superficies
        arena: {
          50: "#FBF7F0",
          100: "#F6EFE3",
          200: "#EDE3D1",
          300: "#E0D1B7",
          400: "#CDB892",
        },
        // Detalles / badges
        chicha: {
          50: "#F7EEF4",
          100: "#EED9E8",
          500: "#86397A",
          600: "#6B2D5C",
          700: "#53223F",
        },
        // Advertencias / cronómetro
        ambar: {
          50: "#FEF6E9",
          100: "#FDEACB",
          500: "#F2A541",
          600: "#D98A1F",
          700: "#A86812",
        },
      },
      fontFamily: {
        display: ['"Fraunces Variable"', "Georgia", "serif"],
        sans: ['"Plus Jakarta Sans Variable"', "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "16px",
        bubble: "24px",
      },
      boxShadow: {
        calida: "0 1px 2px rgba(43,29,20,0.06), 0 4px 16px -4px rgba(43,29,20,0.10)",
        "calida-lg": "0 2px 4px rgba(43,29,20,0.06), 0 16px 40px -12px rgba(43,29,20,0.22)",
        boton: "0 6px 16px -6px rgba(228,87,46,0.55)",
      },
      keyframes: {
        "llegada": {
          "0%": { backgroundColor: "#FDEACB", transform: "translateY(-6px)" },
          "100%": { backgroundColor: "#FFFFFF", transform: "translateY(0)" },
        },
        "pulso-suave": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.55" },
        },
      },
      animation: {
        llegada: "llegada 2.4s ease-out",
        "pulso-suave": "pulso-suave 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
