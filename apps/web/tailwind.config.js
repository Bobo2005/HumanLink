/** Design tokens sampled from mbodi.ai */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#E8375F", dark: "#D12B52", soft: "#FDECEF" },
        ink: "#14161F",
        body: "#4A5468",
        night: "#111722",
        ok: "#12A150",
        danger: "#D92D4A",
      },
      fontFamily: { sans: ["Outfit", "Inter", "system-ui", "sans-serif"], text: ["Inter", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
