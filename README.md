# ESPRESSO STUDIO (πρώην Espresso Cover Creator)

Εργαλείο για το EspressoTV:

- **Covers** — τίτλος + φωτογραφία (ή καρέ από βίντεο) → cover Instagram (1080×1920) και TikTok (1450×1920).
- **Βίντεο** — βάζει την ταμπέλα με το όνομα της παρουσιάστριας και το standard outro στο τέλος, και βγάζει MP4 (H.264). Ανοίγει και .mov σε ProRes.
- **Υπότιτλοι** (μόνο web) — το Whisper (large-v3-turbo, Cloudflare Workers AI) βγάζει τις λέξεις με χρόνους, διορθώνεις στον editor και βγάζεις MP4 με «καμένους» υπότιτλους (στυλ EspressoTV: λέξη σε κόκκινο κουτί) ή .srt.

## Δομή

| Φάκελος | Τι είναι |
|---|---|
| `app/` | Οι σελίδες της desktop εφαρμογής (Electron). |
| `main.js`, `preload.js` | Electron: παράθυρο, ffmpeg (μέσω `ffmpeg-static`), διάλογοι αρχείων. |
| `web/` | Η web έκδοση που τρέχει στο Cloudflare Pages (`espresso-covers.pages.dev`). |
| `functions/api/transcribe.js` | Pages Function που στέλνει τον ήχο στο Whisper (binding `AI` στο `wrangler.toml`). |
| `.github/workflows/build.yml` | Χτίζει τον Windows installer στο GitHub Actions. |

## Πώς βγαίνει το .exe

Κάθε push στο `main` χτίζει τον installer στο GitHub Actions. Τον κατεβάζεις από το
**Actions → τελευταίο run → Artifacts → Espresso-Cover-Creator-Setup**.

Για επίσημη έκδοση: tag `v1.0.1` κλπ. → ο installer μπαίνει και στα **Releases**.

Ο installer δεν είναι ψηφιακά υπογεγραμμένος, οπότε τα Windows (SmartScreen) θα δείξουν
προειδοποίηση την πρώτη φορά: «Περισσότερες πληροφορίες → Εκτέλεση οπωσδήποτε».

## Πώς ανεβαίνει το site

Από αυτόν τον φάκελο: `wrangler pages deploy --branch main`. Ανεβάζει το `web/` και το `functions/`.
Το drag & drop στο dashboard του Cloudflare **δεν** ανεβάζει το `functions/`, οπότε οι Υπότιτλοι θα σταματούσαν να δουλεύουν.
