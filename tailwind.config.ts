import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#FFFFFF",
        foreground: "#000000",
        card: "#F3F3F3",
        "card-foreground": "#000000",
        primary: "#000000",
        "primary-foreground": "#FFFFFF",
        secondary: "#F3F3F3",
        "secondary-foreground": "#4c4c4c",
        muted: "#F3F3F3",
        "muted-foreground": "#717e92",
        accent: "#000000",
        "accent-foreground": "#FFFFFF",
        destructive: "#EF4444",
        border: "#E4E7EC",
        input: "#E4E7EC",
        ring: "#000000",
      },
      fontFamily: {
        sans: ["Inter", "Helvetica Neue", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [tailwindcssAnimate],
};
export default config;
