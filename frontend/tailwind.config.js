/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                background: '#0F172A', // Slate 900
                surface: '#1E293B', // Slate 800
                surfaceHighlight: '#334155', // Slate 700
                primary: '#3B82F6', // Blue 500
                secondary: '#10B981', // Emerald 500
                accent: '#8B5CF6', // Violet 500
                danger: '#EF4444', // Red 500
                warning: '#F59E0B', // Amber 500
            },
            fontFamily: {
                sans: ['Inter', 'sans-serif'],
            }
        },
    },
    plugins: [],
}
