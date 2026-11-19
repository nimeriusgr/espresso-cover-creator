# Espresso Cover Creator

Εργαλείο για το EspressoTV:

- **Covers** — τίτλος + φωτογραφία (ή καρέ από βίντεο) → cover Instagram (1080×1920) και TikTok (1450×1920).
- **Βίντεο** — βάζει την ταμπέλα με το όνομα της παρουσιάστριας και το standard outro στο τέλος, και βγάζει MP4 (H.264). Ανοίγει και .mov σε ProRes.

## Δομή

| Φάκελος | Τι είναι |
|---|---|
| `app/` | Οι σελίδες της desktop εφαρμογής (Electron). |
| `main.js`, `preload.js` | Electron: παράθυρο, ffmpeg (μέσω `ffmpeg-static`), διάλογοι αρχείων. |
| `web/` | Η web έκδοση που τρέχει στο Cloudflare Pages (`espresso-covers.pages.dev`). |
| `.github/workflows/build.yml` | Χτίζει τον Windows installer στο GitHub Actions. |

## Πώς βγαίνει το .exe

Κάθε push στο `main` χτίζει τον installer στο GitHub Actions. Τον κατεβάζεις από το
**Actions → τελευταίο run → Artifacts → Espresso-Cover-Creator-Setup**.

Για επίσημη έκδοση: tag `v1.0.1` κλπ. → ο installer μπαίνει και στα **Releases**.

Ο installer δεν είναι ψηφιακά υπογεγραμμένος, οπότε τα Windows (SmartScreen) θα δείξουν
προειδοποίηση την πρώτη φορά: «Περισσότερες πληροφορίες → Εκτέλεση οπωσδήποτε».
