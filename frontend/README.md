# React + Vite

## Local configuration

Copy `.env.example` to `.env.local` and set `VITE_GOOGLE_MAPS_EMBED_API_KEY` to a Google Maps Embed API key to show live booking routes inside the dashboards. Enable the Maps Embed API for the key and restrict it to your development and production website referrers. Vite variables are included in browser code, so restrict this key and do not use a server-side secret key here.

The map uses browser geolocation only after a participant chooses to share. Exact locations are shown to the other booking participant only when both have opted in.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
