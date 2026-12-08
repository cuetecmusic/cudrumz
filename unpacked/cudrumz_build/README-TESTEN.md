# Cudrumz – testen und installieren

## Android (ohne APK)
1. Projekt auf einem HTTPS-Webserver bereitstellen (z. B. GitHub Pages).
2. Link in Chrome auf dem Android-Gerät öffnen.
3. Chrome-Menü ⋮ → **App installieren** oder **Zum Startbildschirm hinzufügen**.
4. Cudrumz startet dann im App-Fenster und fordert im Querformat die passende Ausrichtung an.

Die Web-App ist als PWA vorbereitet: Manifest, App-Icons und Service Worker sind enthalten. Nach dem ersten erfolgreichen Laden werden die App-Shell-Dateien zwischengespeichert. Audio-Samples und lokale Pattern bleiben browserseitig gespeichert.

## Lokal starten
Benötigt Node.js 22 oder neuer.

```bash
npm install
npm run dev -- --host 0.0.0.0
```

Für einen Produktionsbuild:

```bash
npm run build
npm run preview -- --host 0.0.0.0
```

Hinweis: Eine native Android-APK ist in diesem Paket noch nicht enthalten. Dafür muss das Projekt in ein eigenes GitHub-Repository mit Android-Build-Workflow übernommen und dort mit GitHub Actions gebaut werden.
