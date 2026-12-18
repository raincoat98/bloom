/** @type {import('tailwindcss').Config} */
const ink = {
  50: '#faf7f8', 100: '#f3edef', 200: '#e6dce0', 300: '#cec1c7',
  400: '#82737c', 500: '#74636c', 600: '#63535c', 700: '#51414b',
  800: '#42333e', 900: '#322630', 950: '#211b21',
};
const primary = {
  50: '#fff0f4', 100: '#ffe0e9', 200: '#ffbfd1', 300: '#ff9db8',
  400: '#fa799f', 500: '#d33561', 600: '#bf2854', 700: '#a5254b',
  800: '#8c2243', 900: '#701f39', 950: '#45182b',
};
const sans = ['Nunito', 'Pretendard Variable', 'Pretendard', '-apple-system', 'system-ui', 'sans-serif'];

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary,
        rose: primary,
        gray: ink,
        stone: { ...ink, 400: '#beafb9', 500: '#ab9ba6', 600: '#756470', 700: '#584551', 750: '#493944', 800: '#40323c', 850: '#372b35', 900: '#30252e' },
        sand: { 50: '#fff9fa', 100: '#faf2f5', 200: '#eddfe4' },
      },
      fontFamily: { sans, display: sans },
      boxShadow: {
        bloom: '0 12px 42px -12px rgb(76 35 53 / 20%)',
        petal: '0 4px 16px -8px rgb(76 35 53 / 12%)',
      },
    },
  },
  plugins: [],
};
