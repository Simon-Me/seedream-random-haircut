## Webcam → Business Foto (Seedream 4 / Nano Banana)

Minimal Webapp, die ein Laptop-Webcam-Foto aufnimmt und via Replicate mit Seedream 4 oder Nano Banana ein seriöses Business-Foto generiert.

### Setup

1) Node 18+ installieren.

2) Abhängigkeiten installieren:

```bash
npm install
```

3) `.env` anlegen (siehe `.env.example`) und deinen Replicate-Token setzen:

```
REPLICATE_API_TOKEN=r8_xxxxxxxxxxxxxxxxxxxxxxxxx
PORT=3000
```

4) Starten:

```bash
npm run dev
```

Öffne `http://localhost:3000`.

### Verwendung

- Erlaube Kamerazugriff.
- Foto aufnehmen.
- Prompt anpassen, Modell wählen (Seedream 4 oder Nano Banana).
- "Bild generieren" klicken, Ergebnis erscheint unten inkl. Download-Link.

### Hinweise

- Der Backend-Endpoint `/api/generate` schützt deinen API-Key. Er akzeptiert JSON:

```json
{
  "model": "seedream" | "nano-banana",
  "prompt": "...",
  "imageDataUrl": "data:image/jpeg;base64,..." // für Nano Banana erforderlich
}
```

- Seedream 4: `bytedance/seedream-4`, prompt-only oder mit `image` möglich. Wir senden `output_format: "jpg"`.
- Nano Banana: `google/nano-banana`, benötigt `image_input`.

### Links

- Seedream 4 API: https://replicate.com/bytedance/seedream-4/api



