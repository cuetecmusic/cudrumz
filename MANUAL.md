# CUDRUMZ — Bedienungsanleitung / User Manual

CUDRUMZ ist eine 8-spurige Hardware-inspirierte Groovebox und Drum-Maschine mit internem Synthesizer/Sample-Player (110 interne Samples + eigener Audio-Upload), 64-Step-Sequenzer, 50 Factory-Presets, 33 Genre-Randomizer-Styles, XY-Kaoss-Pad, Live-Loop-Performance-Effekten und einer integrierten Live-Master-Aufnahmefunktion mit Count-In.

---

## Inhaltsverzeichnis

1. [Kopfzeile & Global-Steuerung](#1-kopfzeile--global-steuerung)
2. [Top Loop FX Rack (Live-Performance-Effekte)](#2-top-loop-fx-rack-live-performance-effekte)
3. [6-Modul Sound- & Effekt-Rack](#3-6-modul-sound---effekt-rack)
4. [Utility-Leiste & Preset-/WAV-Verwaltung](#4-utility-leiste--preset--wav-verwaltung)
5. [OLED-Display, Transport & Live-Aufnahme (`rec`)](#5-oled-display-transport--live-aufnahme-rec)
6. [XY-Kaoss-Pad & Performance-Modi](#6-xy-kaoss-pad--performance-modi)
7. [Instrument-Pads (Mute/Solo) & 64-Step-Sequenzer](#7-instrument-pads-mutesolo--64-step-sequenzer)
8. [Tastenkürzel & Datenspeicherung](#8-tastenkürzel--datenspeicherung)

---

## 1. Kopfzeile & Global-Steuerung

- **vol** (0–110 %): Gesamtlautstärke am Master-Ausgang (hinter dem Master-Kompressor).
- **swg** (0–55 %): Globaler Swing/Shuffle verschiebt ungerade 16tel-Steps für groovige Rhythmen.
- **hum** (0–100 %): *Humanize* fügt dezentes Mikro-Timing, Dynamik-Variationen und leichte Tonhöhen-Abweichungen hinzu (Kick bleibt timing-stabil).
- **bpm** (60–200 BPM): Tempo-Drehregler; alternativ über **tap** eintappen.
- **Skin-Schalter (`classic` / `cream`)**: Wechselt zwischen dem klassischen dunklen Studio-Design und der hellen Cream-Oberfläche (wird gespeichert).
- **random** + **styles**: Erzeugt sofort ein neues Drum-Pattern im ausgewählten Genre. Über **styles** stehen **33 Musikstile** (u. a. *Tech House, Melodic Tech, Hard Techno, Drum & Bass, Amapiano, UK Drill, Drift Phonk, Jersey Club, Reggaeton, Hyperpop, TR-808/909, Lo-Fi, Euclidean, IDM*) sowie deine gespeicherten User-Presets bereit.
- **steps** (1–64): Regler für die Loop-Länge in Steps (bis zu 4 Takte à 16 Steps).

---

## 2. Top Loop FX Rack (Live-Performance-Effekte)

Die 8 Performance-Pads wirken auf die gesamte Master-Summe (ideal für Builds, Drops und Live-Übergänge):

- **latch / punch-in**:
  - *punch-in* (Standard): Effekt ist aktiv, solange das Pad gedrückt gehalten wird.
  - *latch*: Klick schaltet das Pad dauerhaft ein bzw. aus.
- **clear**: Deaktiviert alle aktiven Loop-Effekte sofort.

### Die 8 Pads im Überblick

| Pad | Funktion | XY-Pad-Steuerung |
| :--- | :--- | :--- |
| **hp filter** | Master-Hochpassfilter | X: Cutoff (60 Hz – 6,5 kHz), Y: Resonanz |
| **lp filter** | Master-Tiefpassfilter | X: Cutoff (120 Hz – 16 kHz), Y: Resonanz |
| **stut 1/8** | Stutter wiederholt den Loop in 2-Step-Schritten | — |
| **stut 1/16** | Stutter wiederholt den aktuellen Step im 16tel-Raster | — |
| **roll 1/32** | Schneller 1/32-Drum-Roll auf dem aktiven Step | — |
| **delay** | Artefaktfreies Master-Loop-Delay (90–580 ms, Bandpass-gedämpftes Feedback bis 72 %) | X: Delay-Zeit, Y: Feedback & Mix |
| **flanger** | Kammfilter-/Flanger-Sweep über die Summe | X: LFO-Rate & Tiefe, Y: Feedback & Mix |
| **reverb** | Master-Raumhall (schickt das gesamte Summensignal in den Hall) | X: Wet-Mix & Dry-Ducking, Y: Hallfahne (Decay) |

*Hinweis zum **delay**: Zeitbereich (90–580 ms), geglättetes Parameter-Tracking und Feedback-Begrenzung (140 Hz – 3,6 kHz Bandpass im Rückkopplungsweg) verhindern Klicks, Zipper-Geräusche und unkontrollierte Selbstoszillation.*

---

## 3. 6-Modul Sound- & Effekt-Rack

Alle Parameter in den ersten 5 Modulen beziehen sich auf das **aktuell gewählte Instrument** (Spur 1–8); das Modul **effects** steuert den globalen Insert-/Master-Effektblock.

1. **oscillator**:
   - **Sample-Button** (z. B. `BD909`): Öffnet die **Sample Bank** mit **110 internen Samples** (Kick, Snare, Clap, Closed/Open Hat, Tom, Perc, Synth/Bass/FX) sowie dem Button **load audio** zum Import eigener WAV-, MP3-, OGG-, FLAC-, AAC-, M4A- oder AIFF-Dateien.
   - **pitch** (-12 bis +12 Halbtöne) & **drive** (0–100 % Sättigung/Verzerrung).
   - **< / >**: Schnelles Durchschalten durch die Sample-Bank.
2. **sample len**:
   - **start** / **end**: Zerstörungsfreies Sample-Trimming mit automatischen Klick-freien Fade-Ramps.
   - **full**: Setzt Start/Ende zurück auf `0 % – 100 %`.
3. **filter** (pro Spur):
   - **cutoff** (60 Hz – 18 kHz), **reso** (Resonanz), **eg int** (-100 % bis +100 % Filter-Hüllkurven-Sweep).
4. **modulation** (LFO pro Spur):
   - **speed** (0,2–20 Hz), **depth** (0–100 %), Umschalter **flt** (Filter-Cutoff) / **ptc** (Tonhöhe).
5. **amp / eg**:
   - **level** (Lautstärke), **pan** (L/R-Panorama), **attack** (weiches Einblenden), **decay** (Hüllkurven-Länge), **dly** (Delay-Send), **rev** (Reverb-Send).
6. **effects** (Globaler FX-Block):
   - **fx:on / fx:off**: Schaltet die volle Send-Intensität (`ifxOn`) für die gewählte Spur um.
   - **delay / reverb / filter / chorus**: Wählt den aktiven Insert-Effekt für das OLED-/XY-Display und die beiden Drehregler (**mix / cut** & **time / dec / res / rate**). Im Modus **filter** schaltet der Button zwischen `lpf` (Tiefpass) und `hpf` (Hochpass) um.

*Tipp für alle Drehregler: **Doppelklick** setzt den Regler sofort auf seinen Standardwert zurück.*

---

## 4. Utility-Leiste & Preset-/WAV-Verwaltung

- **mute**: Schaltet das aktuell gewählte Instrument stumm oder wieder laut.
- **prob**: Aktiviert den **Step-Probability-Modus**. Im Sequenzer schalten Klicks auf Steps dann die Auslösewahrscheinlichkeit zyklisch um (`75 % → 50 % → 25 % → 100 %`).
- **÷2 / ×2**: Halbiert oder verdoppelt die aktive Pattern-Länge (1–64 Steps). Wenn jenseits der aktuellen Länge noch keine aktiven Steps liegen, wird das bestehende Pattern automatisch in die zweite Hälfte dupliziert.
- **undo / redo**: Bis zu 30 Schritte rückgängig machen oder wiederherstellen.
- **load preset**: Öffnet die **Preset Bank** (**50 Factory-Presets** aus vielen Genres + eigene gespeicherte **User Presets**).
- **save preset**: Speichert den aktuellen Groove inklusive Sound-, FX- und Step-Einstellungen dauerhaft im Browser (`localStorage`, bis zu 24 User-Presets; alte können überschrieben oder gelöscht werden).
- **save wav** / **rec wav**:
  - **Ohne Live-Aufnahme**: Rendert die aktive Sequenz inklusive Swing, Humanize, Filtern, Effekten und aktiven Loop-FX hochpräzise offline als 16-Bit Stereo-WAV (`44.1 / 48 kHz`).
  - **Mit vorhandener Live-Aufnahme (`rec wav`)**: Lädt direkt deine aufgenommene Live-Performance (inkl. aller Echtzeit-Effektfahrten, XY-Modulationen und Mute/Solo-Schaltungen) als WAV herunter. Über das kleine **×**-Symbol neben dem Button kannst du die Live-Aufnahme verwerfen und wieder zum normalen Offline-Render zurückkehren.

---

## 5. OLED-Display, Transport & Live-Aufnahme (`rec`)

Das **OLED-Display** zeigt BPM, aktive Loop-Länge, aktuellen Step/Takt, gewähltes Instrument samt Sample, sowie beim Live-Recording den Count-In und den Aufnahmestatus (`COUNT-IN 1..4` / `REC 05/16` / `REC TAKE READY`).

### Transport-Tasten

- **stop**: Stoppt Playback oder bricht eine laufende Aufnahme/Count-In ab.
- **play / pause**: Startet oder stoppt den Step-Sequenzer.
- **rec** (Count-In Live Master Recorder):
  1. Nach Klick auf **rec** zählt ein präziser **4-Beat-Count-In-Klick** vorab ein (der Klick selbst wird *nicht* mit aufgenommen).
  2. Exakt auf Schlag 1 startet die Aufnahme automatisch für genau die aktuell gewählte Step-Länge (`pattern.stepCount`).
  3. Während der Aufnahme wird der komplette Master-Ausgang inklusive aller Live-Aktionen (Loop-FX, XY-Pad-Sweeps, Mute/Solo, Regler-Bewegungen) mitgeschnitten.
  4. Am Ende des Loops stoppt die Aufnahme exakt auf den Sample-Frame genau und steht als **rec wav** zum Download bereit.
- **tap**: Erfasst dein Tempo durch mehrfaches Tippen.

---

## 6. XY-Kaoss-Pad & Performance-Modi

Das XY-Pad steuert dynamisch je nach Priorität:
1. **Aktive Loop FX** (`hp filter`, `lp filter`, `delay`, `flanger`, `reverb`) – solange ein Loop-FX-Pad aktiv ist.
2. **scale**: Chromatisches/Pentatonisches Live-Spiel der gewählten Spur (X = Tonhöhe, Y = Filter-Cutoff).
3. **m.fx**: Direkte Steuerung des Master-Filters (X = Cutoff, Y = Resonanz).
4. **Aktiver Insert FX** (`ifxDelay`, `ifxReverb`, `ifxFilter`, `ifxChorus`), wenn kein anderer Modus aktiv ist.

**Die 4 Modus-Tasten unter dem Pad:**
- **arp**: Aktiviert den 16tel-Gate-Arpeggiator beim Halten auf dem Pad.
- **scale**: Tonleiter-Spielmodus.
- **m.fx**: Master-Filter-XY-Modus.
- **hold**: Hält die letzte XY-Position nach dem Loslassen bei (bei `hold: off` federt der Punkt zurück).

---

## 7. Instrument-Pads (Mute/Solo) & 64-Step-Sequenzer

### Die 8 Instrument-Pads
- **Pad antippen**: Wählt die Spur zur Bearbeitung aus und triggert den Sound live vor.
- **M (Mute)** / **Rechtsklick auf das Pad**: Schaltet die Spur stumm (rote LED).
- **S (Solo)**: Schaltet eine oder mehrere Spuren solo (gelbe LED).
- Die LED in der oberen Ecke zeigt Status (`rot` = Mute, `gelb` = Solo, `orange` = gewählt, `blau` = aktive Steps vorhanden).

### Der 16-Step-Sequenzer (bis 64 Steps / 4 Seiten)
- **Step antippen**: Step an-/ausschalten (oder im `prob`-Modus Wahrscheinlichkeit zyklisch umschalten).
- **Rechtsklick auf einen Step**: Schaltet **Accent** (Akzentuierung) für diesen Step um.
- **Seiten-Umschalter (`1..16`, `17..32`, `33..48`, `49..64`) & `follow`**: Erscheint automatisch bei Pattern-Längen über 16 Steps; mit `follow` blättert die Ansicht im Takt mit dem Playhead mit.

---

## 8. Tastenkürzel & Datenspeicherung

| Taste | Aktion |
| :--- | :--- |
| **Leertaste (`Space`)** | Play / Stop |
| **`R`** | Zufälliges Pattern im gewählten Genre erzeugen |
| **`1` – `8`** | Instrument-Spur 1–8 auswählen und Sound triggern |
| **`Strg/Cmd + Z`** | Rückgängig (`undo`) |
| **`Strg/Cmd + Shift + Z` / `Strg/Cmd + Y`** | Wiederherstellen (`redo`) |
| **`Esc`** | Geöffnetes Auswahl-Overlay schließen |

**Lokale Speicherung:** Aktuelles Pattern, User-Presets und gewähltes UI-Skin werden automatisch im lokalen Browser-Speicher (`localStorage`) gesichert. Eigene hochgeladene Audio-Samples werden lokal im Arbeitsspeicher dekodiert — es findet kein Server-Upload statt.
