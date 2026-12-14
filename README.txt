DÖNER NR. 1 – PWA-STARTVERSION

Dateien:
- index.html: Oberfläche und Styling
- app.js: Bestelllogik, Adresse lokal, Zeiten, WhatsApp
- menu.json: Speisekarte
- manifest.webmanifest: PWA-Manifest
- sw.js: Service Worker / Offline-Caching
- icons/icon-192.png: App-Icon (192 × 192)
- icons/icon-512.png: App-Icon (512 × 512)

Veröffentlichen:
1. Alle Dateien und Ordner auf einen HTTPS-Webhost laden (z. B. GitHub Pages).
2. Die Startseite muss über eine feste URL erreichbar sein.
3. Diese URL als QR-Code verteilen.
4. Android: Browser-Menü > Zum Startbildschirm hinzufügen / App installieren.

Wichtige Hinweise vor Livegang:
- Die Speisekarte wurde aus den zwei Flyerfotos übertragen. Bitte Preise und schwer lesbare Zutaten vor Veröffentlichung mit dem Restaurant abgleichen.
- Dienstags sperrt die App die Bestelloberfläche automatisch (Zeitzone Europe/Berlin).
- Abholzeit-Auswahl wird anhand der Öffnungszeiten begrenzt; an Sonn- und Feiertagen wird aktuell nur der Sonntag-Zeitplan berücksichtigt.
- Lieferadresse wird ausschließlich im localStorage des jeweiligen Browsers gespeichert.
- WhatsApp öffnet eine vorbereitete Nachricht; der Kunde muss selbst auf Senden tippen.
- Das Gesamt wird nur in der App angezeigt, nicht in der WhatsApp-Nachricht.
- Lieferbedingungen / Mindestbestellwerte sind Hinweise; eine automatische Prüfung des Liefergebiets ist noch nicht integriert.
- Die Service-Worker-Offline-Caches müssen bei Änderungen an der App-Version angepasst werden (CACHE in sw.js).

Vor öffentlichem Einsatz empfehlenswert:
- Verbindliche Bestätigung von Speisekarte, Preisen, Liefergebieten und Öffnungszeiten durch Döner Nr. 1.
- Rechtliche Pflichtangaben/Datenschutzhinweise des Betreibers ergänzen.
- Für öffentlich verteilte Version: Restaurant als Verantwortlichen / Herausgeber nennen.
