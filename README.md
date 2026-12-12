# Cudrumz — Pocket Drum Machine

## GitHub Pages

The GitHub Pages workflow builds the app with the repository path `/cudrumz/`:

```bash
npm install --legacy-peer-deps
npm run build -- --base=/cudrumz/
```

Deploy the generated `dist/` directory to GitHub Pages.

## Android / Capacitor

Build the web assets with a relative base path so the app works from the local Android asset bundle:

```bash
VITE_BASE_PATH=./ npm run build
```

Then run the existing Capacitor Android workflow. The Android workflow should not edit `vite.config.ts` with `sed`; the base path is selected by the environment variable above.

## Local development

```bash
npm install --legacy-peer-deps
npm run dev
```

## Notes

- Do not use the Android relative base path for the GitHub Pages deployment.
- Keep the GitHub Pages build and Android build as separate workflow steps.
- `.aistudio/` working artifacts are intentionally not included in this GitHub source package.
