# Third-party notices

The production build copies the following browser runtimes into `dist/` so PDF processing works without sending documents to an external service.

| Component | Version | License | Use |
|---|---:|---|---|
| Mozilla PDF.js (`pdfjs-dist`) | 6.2.108 | Apache-2.0 | PDF parsing, text-layer extraction and page rendering |
| Tesseract.js | 7.0.0 | Apache-2.0 | Browser-side OCR orchestration |
| tesseract.js-core | 7.0.0 | Apache-2.0 | WebAssembly OCR runtime |
| `@tesseract.js-data/chi_tra` | 1.0.0 | MIT | Traditional Chinese horizontal OCR model |
| `@tesseract.js-data/chi_tra_vert` | 1.0.0 | MIT | Traditional Chinese vertical OCR model |

Upstream projects and license texts are available in their installed npm packages and at:

- https://github.com/mozilla/pdf.js
- https://github.com/naptha/tesseract.js
- https://github.com/naptha/tessdata

These components are provided under their respective licenses. OCR output is machine-derived text and must be checked against the source page before scholarly use.
