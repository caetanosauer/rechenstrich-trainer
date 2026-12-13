# Rechenstrich-Trainer

Übungs-App für Plus und Minus bis 100 am Rechenstrich (2. Klasse), mit Arbeitsblatt-Generator.

**Ausprobieren:** https://caetanosauer.github.io/rechenstrich-trainer/

Statische Seite: Vite + React + TypeScript, ohne Backend. Der Lernstand liegt im `localStorage` des Browsers.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Unit-Tests für Generator, Prüfer und Fehlererkennung
npm run build    # statische Dateien in dist/ (beliebig hosten, läuft danach auch offline)
npm run preview  # dist/ lokal ansehen
```

- `src/core/` – Aufgaben-Generator (mit Seed), Rechenwege (S/H), Antwortprüfung mit Fehlerdiagnose, Lernstand
- `src/components/Rechenstrich.tsx` – der Rechenstrich als SVG
- `src/modes/` – Entdecken, Aufgabe finden (`Lesen.tsx`), Zeichnen, Rechenweg, Ergänzen (`Ergaenzen.tsx`), Zuordnen, Froschsprung (`Frosch.tsx`: Spiel mit animiertem Frosch auf dem Rechenstrich, Antworten per Zahlen-Tasten, Sternen und Teich; Bühne in `src/game/Szene.tsx`, Grafik, Klänge und Teich in `src/game/`), Lernstand (`Eltern.tsx`)
- `src/worksheet/` – Arbeitsblätter (A4, Druck-CSS, Lösungen auf eigener Seite)

Arbeitsblatt drucken: Menü (☰) → „Arbeitsblätter“ → „Drucken“. Für ein PDF im Druckdialog „Als PDF speichern“ wählen.
Die Blatt-Nummer ist der Seed: gleiche Nummer und gleiche Einstellungen ergeben dasselbe Blatt.

Jeder Push auf `main` testet, baut und veröffentlicht die Seite über GitHub Actions.
