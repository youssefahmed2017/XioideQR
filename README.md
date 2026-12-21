# XioideQR

A browser QR designer. Pick content, colors, shapes, and a logo, then export PNG, JPG, SVG, or PDF. Everything runs locally in the page.

![Editor with a classic QR code](screenshots/editor.png)

## Features

- Content types: link, text, email, phone, SMS, WiFi, vCard, MeCard, location, event, crypto, and social profile
- Themes, solid or gradient fills, custom eye colors, and a transparent background
- Body shapes, eye frames, and eye balls, with live thumbnail pickers
- Logo upload or built-in icons, background knockout, and auto-fit so the code still scans
- Square editor: flip, paint, fill, mirror, undo, and a Photopea handoff
- Live scan check with an in-page decoder
- Save and load a design as JSON

![Sunset theme](screenshots/sunset.png)

![Logo on the code](screenshots/logo.png)

![Mobile layout](screenshots/mobile.png)

## Run

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8765
```

Then visit [http://127.0.0.1:8765](http://127.0.0.1:8765).

## Layout

```
index.html          page markup
css/app.css         styles
js/app.js           designer logic
vendor/qrcode.js    QR encoder (Kazuhiko Arase, MIT)
vendor/jsQR.js      QR decoder
screenshots/        README images
```

## Credits

QR encoding uses [qrcode-generator](http://www.d-project.com/) by Kazuhiko Arase (MIT). Scan checks use jsQR. The word QR Code is a registered trademark of DENSO WAVE INCORPORATED.
