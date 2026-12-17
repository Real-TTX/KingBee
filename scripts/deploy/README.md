# King Bee ausliefern

Ein erfolgreicher Push-Build auf `main` veröffentlicht `kingbee-plugin.tar.gz` im vorhandenen GitHub-Release `release-channel`.
Der Paketbau verwendet die Buildnummer des Workflows plus 100, damit die Zählung oberhalb des bisherigen MatGame-Builds 84 beginnt.
Der Windows-Kanal zählt unabhängig weiter. Ein manueller Workflow-Start, ein Pull Request oder ein Push auf `dev` löst keine Installation aus.

Ein Cronjob ruft `bash update.sh` einmal pro Minute als Betreiber des MatDock-Stacks auf. Er gleicht die Spitze von `main` mit
dem letzten installierten Commit ab. Für ein Update prüft er den zugehörigen Push-Lauf und die erfolgreichen Jobs
`Tests und Plugin` und `Serverpaket`. Der Name des Prüfschritts `SHA256 <digest>` bindet die heruntergeladene Datei an diesen Lauf.
Bei Umbenennungen im Workflow auch `release.py` aktualisieren. GitHub benötigt keinen Zugang zum Server.
Wer auf `main` veröffentlichen darf, kann Code des KingBee-Moduls im gemeinsamen Webdienst ausliefern.

## Betrieb

Der Betreiber installiert die Skripte und eine private `site.conf` separat. Änderungen der Deploy-Skripte im Repo werden geprüft und
von Hand übernommen. Die Installation benötigt Bash, Python 3.11+, Git, Docker Compose, curl, flock und die lokale MatDock-Registry.
Die Konfiguration definiert die Pfade `state`, `stack`, `releases`, die beiden URLs `local_url` und `public_url`, die lokalen
Registry-Adressen `registry` und `writer` sowie das über den Digest festgelegte `registry_image`.
Für lokale Tests im Repository reicht `python3 -B -m unittest discover -s scripts/deploy`.

1. Der Host prüft das Archiv, die SDK-Bindung und alle Routen. Das neue Image erbt das aktuelle Produktionsimage.
   Aus dem Paket übernimmt er nur KingBee, dessen Einträge in den beiden Manifesten und die Commit-ID.
2. Eine isolierte Instanz mit leerer Testdatenbank prüft die Spieleliste, die Erreichbarkeit und die Dateien.
   Von allen anderen DLLs werden die SHA-256-Prüfsummen verglichen.
3. Unter der gemeinsamen Sperre `matgame-switch.lock` prüft der Dienst den Commit, das bisherige Image und die Compose-Dateien erneut.
   Er sichert Datenbank und Datenvolume. Bei offenen Verbindungen oder laufenden KingBee-Partien wartet die Auslieferung.
   Nur der gemeinsame Webcontainer wird kurz neu erstellt.
4. Eine fehlgeschlagene interne Prüfung stellt das vorherige Image wieder her und pausiert die Automatik.
   Ein Fehler bei der abschließenden öffentlichen Prüfung wiederholt nur diese Prüfung.

## Status und Rückweg

Im Installationsordner lädt `source ./site.conf` die Einstellungen. `cat "$state/deployed"` zeigt den aktiven Commit.
`cat "$state/current"` zeigt den Release-Ordner mit Herkunft, Sicherungen und Nachweisen `stage.ok`, `live.ok`, `public.ok`.
Die öffentliche Spielversion steht unter `/kingbee/api/info`. Die Versionsnummer der Hostassembly bleibt beim Update unverändert.

- Für eine Pause `touch "$state/paused"` ausführen. Nach der Prüfung mit `rm -f "$state/paused"` fortsetzen.
- Im Release-Ordner stellt `bash rollback.sh` den direkten Vorgänger wieder her und pausiert die Automatik.
  Das Skript stoppt, wenn zwischenzeitlich ein anderes Image ausgewählt wurde. In diesem Fall einen korrigierten KingBee-Commit
  auf Basis des aktuellen Stands veröffentlichen. Die Datenbank läuft weiter und behält neuere Spielstände.
- Nach einer Korrektur startet der nächste Cronlauf automatisch, sobald die Pause aufgehoben wurde.
  Ein vorübergehendes Hindernis löst nach einer Wartezeit einen erneuten Versuch aus. Ein neuer Commit überspringt diese Wartezeit.
