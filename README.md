<div align="center">

<img src="docs/images/logo.png" alt="King Bee" width="620">

### Lenke den Schwarm. Füll deinen Stock. Lass die Königin schlüpfen.

Ein schnelles 3D-Strategiespiel im Browser: Hunderte Bienen schwirren über das Spielfeld,
du lenkst sie mit Pfeilen in deinen Bienenstock und schickst die Hornissen zur Konkurrenz.
Ist dein Stock voll, **schlüpft die neue Königin**.

[![Build](https://github.com/Real-TTX/KingBee/actions/workflows/build.yml/badge.svg)](https://github.com/Real-TTX/KingBee/actions/workflows/build.yml)
![Three.js](https://img.shields.io/badge/Three.js-r187-black?logo=threedotjs)
![.NET](https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet)
![SignalR](https://img.shields.io/badge/Multiplayer-SignalR-ffb000)
![MatGame](https://img.shields.io/badge/Plugin-MatGame-6d28d9)

<img src="docs/images/battle.webp" alt="Schwarm-Kampf gegen drei KI-Gegner" width="900">

</div>

---

## Was ist King Bee?

Aus Blüten schwärmen ununterbrochen Bienen. Sie fliegen stur geradeaus und biegen an Wänden ab.
Du hast nur **drei Pfeile**, um den Strom umzuleiten, und deine Gegner haben auch drei.
Wer die meisten Bienen in seinen Stock lotst, gewinnt. Wer eine Hornisse in den Stock lässt, verliert ein Drittel seines Volkes.

<table>
<tr>
<td width="50%"><img src="docs/images/menu.webp" alt="Hauptmenü"></td>
<td width="50%"><img src="docs/images/queen.png" alt="Die Königin schlüpft"></td>
</tr>
<tr>
<td align="center"><b>Hauptmenü</b> mit der Bienenkönigin auf der Blumenwiese</td>
<td align="center"><b>Sieg</b>: die neue Königin schlüpft aus deinem Stock</td>
</tr>
<tr>
<td width="50%"><img src="docs/images/event.png" alt="Ereignis-Rad"></td>
<td width="50%"><img src="docs/images/event-move.png" alt="Alle umziehen"></td>
</tr>
<tr>
<td align="center"><b>Ereignis</b>: das Spiel hält an, das Rad dreht sich in der Mitte</td>
<td align="center"><b>Alle umziehen!</b>: die Bienenstöcke fliegen auf neue Plätze</td>
</tr>
<tr>
<td width="50%"><img src="docs/images/puzzle.png" alt="Puzzle-Modus"></td>
<td width="50%"><img src="docs/images/online-lobby.png" alt="Online-Lobby"></td>
</tr>
<tr>
<td align="center"><b>Puzzle</b>: 12 Level, jedes per Solver als lösbar geprüft</td>
<td align="center"><b>Online</b>: Raum erstellen, Code teilen, losspielen</td>
</tr>
</table>

## Spielmodi

| Modus | Worum geht's |
|---|---|
| **Schwarm-Kampf** | Du gegen 1–3 KI-Gegner (Leicht / Normal / Schwer) auf 6 Karten. Erster mit vollem Stock gewinnt, sonst der Führende bei Zeitende. |
| **Solo** | Fülle deinen Stock, bevor die Zeit abläuft. Die anderen Stöcke gehören Wildbienen. |
| **Online** | Bis zu 4 Spieler, freie Plätze mit KI auffüllen. Beitritt per 4-Buchstaben-Code oder Einladungslink. Du spielst mit deinem MatGame-Konto oder einfach als Gast. |
| **Puzzle** | Pfeile legen, Start drücken: Jede Biene muss heim, keine darf gefressen werden. 12 Level mit steigender Schwierigkeit. |

## Die Regeln in 30 Sekunden

- **Bienen** fliegen geradeaus. An einer Wand biegen sie **rechts** ab, sonst links, sonst kehren sie um.
- **Pfeile** schicken alles, was darüber fliegt, in ihre Richtung. Jeder hat 3, ein vierter ersetzt den ältesten.
- **Hornissen** fressen Bienen und beschädigen Pfeile. Erreicht eine einen Stock, verliert der Besitzer **ein Drittel** seiner Bienen.
- **Löcher** verschlucken alles, was hineinfliegt.
- **Goldbienen** zählen 10 Punkte. **Blütenbienen** (rosa) bringen einen Bonus: Nektar, Raubzug, Wachsschild oder Duftspur.

### Ereignisse

Regelmäßig **hält das Spiel kurz an** und in der Bildmitte dreht sich das Ereignis-Rad. Jedes Ereignis hat eine eigene Animation,
danach geht es weiter. Wie oft das passiert, stellst du vor dem Spiel ein: **Aus, Selten, Normal, Oft oder Chaos**.

| Ereignis | Effekt |
|---|---|
| Schwarmzeit | Die Blüten sprudeln über vor Bienen |
| Hornissen-Alarm | Ein ganzes Nest fliegt aus |
| Rückenwind | Alles fliegt doppelt so schnell |
| Zeitlupe | Honigregen: alles fliegt ganz langsam |
| Goldfieber | Viele Goldbienen |
| Windstoß | Alle Pfeile werden vom Brett geweht |
| Imker-Rauch | Alle Hornissen verschwinden |
| Wirbelwind | Alle Tiere drehen um |
| **Alle umziehen!** | Die Bienenstöcke heben ab und landen auf zufälligen neuen Plätzen |
| Blütenwechsel | Die Blüten schicken ihre Bienen 12 Sekunden lang in neue Richtungen |
| Verkehrte Welt | Alle Pfeile drehen sich in die Gegenrichtung |
| Pfeilregen | 15 Sekunden lang 5 statt 3 Pfeile für alle |

Fliegt eine Hornisse in deinen Stock, ist das nicht zu übersehen: roter Bildschirmrand, großes „Autsch!“, wackelnde Punkteanzeige und auf dem Handy Vibration.

### Steuerung

| Aktion | Maus / Tastatur | Touch |
|---|---|---|
| Pfeil legen | Feld anvisieren + <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> oder Pfeiltasten, oder ziehen | Über das Feld in die Richtung wischen (mit Vorschau) |
| Pfeil drehen | Klick auf eigenen Pfeil | Tippen |
| Pfeil entfernen | Rechtsklick | Eigenen Pfeil kurz gedrückt halten |
| Puzzle starten / stoppen | <kbd>Leertaste</kbd> | Button |
| Pause / Ton | <kbd>Esc</kbd> / <kbd>M</kbd> | Buttons |

<div align="center">
<img src="docs/images/mobile.webp" alt="King Bee auf dem Handy" width="260">
<br><sub>Im Hochformat dreht sich das Brett. Beim Wischen siehst du die Pfeilrichtung über deinem Finger.</sub>
</div>

## King Bee in MatGame

King Bee ist ein **Plugin von [MatGame](https://github.com/Real-TTX/MatGame)**, dem Master der Mat-Spiele. MatGame ist eine Docker-App mit
Portal, Konten (oder Gast), Verwaltung und allen Spielen. Ein eigenes King-Bee-Image gibt es nicht mehr.

- **Im Browser:** Auf dem Master unter `/kingbee/` spielen, etwa auf [dem öffentlichen MatGame-Server](https://games.matcloud.info/kingbee/). Schwarm-Kampf, Solo und Puzzle laufen
  komplett im Browser. Für **Online** meldest du dich mit deinem MatGame-Konto an oder spielst als Gast.
- **In der App** (MatGame-Hülle für Windows, später iOS/Android): Alles außer Online geht ohne Netz. Unter **Online → Server** ist die
  Standard-Adresse eingetragen; du kannst jede andere MatGame-Instanz eintragen und testen oder **Offline spielen** wählen.
  Das Abzeichen im Menü zeigt *Online*, *Offline* oder *Update nötig*.
- **Windows-App herunterladen:** `KingBee.exe` aus dem Release [release-channel](https://github.com/Real-TTX/KingBee/releases/tag/release-channel)
  (oder [nightly-channel](https://github.com/Real-TTX/KingBee/releases/tag/nightly-channel)) starten. Sie installiert sich selbst, ohne Administrator,
  ins Startmenü und aktualisiert sich bei neuen Versionen. Entfernen über „Installierte Apps“.

**Lokal ausprobieren** (MatGame liegt als Repository neben KingBee):

```bash
./scripts/redeploy.ps1        # baut den lokalen MatGame-Stack mit King Bee neu: http://localhost:2770/kingbee/
```

**Entwicklung:**

```bash
npm install
npm run dev      # Frontend mit Hot Reload (Vite) unter http://localhost:5173/kingbee/,
                 # Vite leitet /kingbee/hub, /kingbee/api und /api/matgame an den lokalen MatGame-Stack (Port 2770)
npm run build    # baut den Client nach server/KingBee.Module/wwwroot (das liefert MatGame aus)
dotnet build KingBee.slnx
```

## Wie der Multiplayer funktioniert

King Bee nutzt **deterministischen Lockstep**. Die Simulation (inklusive KI) rechnet ausschließlich mit
Ganzzahlen und einem Zufallsgenerator mit gemeinsamem Startwert. Deshalb muss der Server das Spiel nicht
selbst simulieren: Er ist nur der **Taktgeber**.

```mermaid
sequenceDiagram
    participant A as Spieler A
    participant S as MatGame (SignalR)
    participant B as Spieler B
    A->>S: Pfeil (x, y, Richtung)
    B->>S: Pfeil (x, y, Richtung)
    loop alle 50 ms
        S-->>A: Frame n + alle Eingaben
        S-->>B: Frame n + alle Eingaben
        Note over A,B: Eingaben anwenden, 3 Ticks rechnen,<br/>beide haben exakt denselben Zustand
    end
    A->>S: Prüfsumme (alle 20 Frames)
    B->>S: Prüfsumme
    S-->>A: Warnung nur bei Abweichung
```

Das hält den Server winzig, der Netzwerkverkehr ist minimal (nur Pfeil-Eingaben) und alle sehen garantiert dasselbe Spiel.
Ein Test prüft, dass zwei unabhängige Clients über tausende Frames bit-identisch bleiben.

## Qualität & Werkzeuge

```bash
npm run verify                          # Solver prüft jedes Puzzle: lösbar und nicht mit weniger Pfeilen
node tools/test-lockstep.mjs            # zwei Clients müssen bit-identisch bleiben
node tools/sim-battle.mjs normal        # KI gegen KI auf allen Karten (Balancing)
node tools/gen-puzzle.mjs 12 40 5 2 3   # sucht knifflige Startaufstellungen für ein Puzzle
```

Bei einem Push auf `main` prüft GitHub Actions die Karten, die Puzzles, die Lockstep-Simulation und das Release-Paket.
Der Server übernimmt anschließend nur das KingBee-Modul und seine Webdateien in das aktuell laufende MatGame-Image.
Er testet den neuen Stand isoliert und wartet vor dem Wechsel des gemeinsamen Webdienstes auf eine Spielpause.
Die [KingBee-API](https://games.matcloud.info/kingbee/api/info) zeigt die ausgelieferte Spielversion.
Die Versionsnummer des MatGame-Hosts bleibt dabei gleich. [Betrieb und Rückweg](scripts/deploy/README.md)

## Projektaufbau

```
src/
  game/       Spiellogik ohne Grafik: Simulation, Kampf + Wellen, KI, Puzzles, Karten, Lockstep
  render/     Three.js: Szene, Modelle, Landschaft, Partikel, Schlüpf-Sequenz
  ui/         SVG-Logo, Icon-Set, Karten-Vorschau
  main.js     Menüs, Online-Lobby (Konto/Gast, Server-Auswahl in der App), HUD, Eingabe, Game-Loop
  net.js      die Verbindung zum Master über das MatGame-SDK
  matgame/    Kopie des MatGame-JS-SDK (nie hier ändern: node ../MatGame/tools/sdk-copy.js src/matgame)
server/KingBee.Module/        das MatGame-Plugin
  KingBeeModule.cs           Spiel-Info, Routen unter /kingbee: Client, /hub, /api/info
  Multiplayer/GameHub.cs     Räume, Plätze, Start, Eingaben, Prüfsummen
  Multiplayer/FrameLoop.cs   der 50-ms-Takt
  Pages/Admin/KingBee/       Räume in der Verwaltung von MatGame
  wwwroot/                   der gebaute Client (npm run build, nicht im Repository)
app/KingBee.App/              die Windows-App (MatGame-Hülle mit dem gebauten Client)
tools/        Solver, Generator, Tests
```

**Technik:** Three.js · Vite · WebAudio (alle Sounds werden live erzeugt, keine Audiodateien) ·
ASP.NET Core 10 · SignalR · MatGame-Plugin

<div align="center">
<br>
<sub>Lang lebe die Königin.</sub>
</div>
