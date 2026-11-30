/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
theme: {
  extend: {
    colors: {
      brand: {
        50:  "#effaf9",
        100: "#d5f2f0",
        500: "#20b2aa",
        600: "#1a9a93",
        700: "#157d78",
      },
    },
  },
},
  plugins: [],
};
