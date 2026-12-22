import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: "#0c2340", 900: "#002060" },
        sudah: "#16a34a",
        pernah: "#eab308",
        belum: "#dc2626",
      },
    },
  },
  plugins: [],
};
export default config;
