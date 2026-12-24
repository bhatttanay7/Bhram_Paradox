/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#100d0d",
        ember: "#bd3434",
        paper: "#f1e8dc"
      }
    }
  },
  plugins: []
};
