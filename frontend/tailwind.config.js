/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        night: { DEFAULT: "#0B2623", 2: "#12403B", 3: "#1B5750" },
        paper: { DEFAULT: "#F1F4EA", 2: "#E6EBDD" },
        ember: { DEFAULT: "#FF5C39", soft: "#FFD9CE" },
        sun: { DEFAULT: "#FFC857", soft: "#FFEFC2" },
        lilac: { DEFAULT: "#B8A1FF", soft: "#E6DEFF" },
        moss: { DEFAULT: "#17695A", soft: "#CDE8DF" },
        stone: "#4B5B58",
        mist: "#D3DACB",
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', "ui-sans-serif", "system-ui", "sans-serif"],
        text: ['"Instrument Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
      borderRadius: { DEFAULT: "6px", md: "8px", lg: "14px", xl: "20px", "2xl": "28px" },
      keyframes: {
        marquee: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        floaty: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-8px)" } },
      },
      animation: { marquee: "marquee 38s linear infinite", floaty: "floaty 6s ease-in-out infinite" },
    },
  },
  plugins: [],
};
