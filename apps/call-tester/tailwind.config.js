import typography from '@tailwindcss/typography';

/** @type {import('tailwindcss').Config} */
export default {
	content: ['./src/**/*.{html,js,svelte,ts}'],
	theme: {
		extend: {
			colors: {
				ink: {
					950: '#0a0b0e',
					900: '#101216',
					850: '#14171c',
					800: '#1b1f25',
					700: '#272c34'
				}
			},
			fontFamily: {
				sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
				mono: ['"Roboto Mono"', 'ui-monospace', 'monospace']
			}
		}
	},
	plugins: [typography]
};
