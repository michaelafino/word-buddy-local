# Word Buddy 2.0 — local AI experiment

This separate static prototype was adapted from the supplied Word Buddy source archive. It reuses the original icon assets, color palette, photo/text views, bottom meaning panel, and original hand-written starter dictionary. It does not connect to Lovable, modify the original GitHub repository, or require an API key. The UI is a lightweight reimplementation, not an exact pixel-for-pixel copy.

## Publish and test on the iPhone

1. Unzip this archive on your Mac. Keep the contents of the `word-buddy-2` folder together.
2. Go to https://github.com/new and create a **new** public repository called `word-buddy-local` (not the Lovable repository). A public repository is needed for ordinary free GitHub Pages; only the app files, no private photos or credentials, should be uploaded.
3. On the new repository's page, choose **uploading an existing file** (or Add file > Upload files). Upload the files inside `word-buddy-2`, including index.html at the repository root. Commit changes. No npm install or build is needed for hosting.
4. Open repository Settings > Pages. Under Build and deployment choose Deploy from a branch, then `main` and `/ (root)`, and Save. Open the HTTPS link shown on the Pages settings screen when GitHub finishes publishing.
5. Open the URL directly in Safari on the iPhone 15 Pro. Try the sample page. In Grown-up setup, select Prepare local AI on Wi-Fi. It downloads the Qwen2.5-1.5B model for this site. The earlier WebLLM demo's cache may not be reused because it is a different site.
6. Test a real photograph of a Kindle page. Tap a word after text recognition completes. Try Bigger text, multiple words, and Read it to me. Test a second page and reopening the app. For home-screen installation, use Safari Share > Add to Home Screen.

## Implementation and limitations

- Tesseract.js 6.0.1 is loaded from jsDelivr and recognizes images locally. Bounding boxes create invisible accessible buttons over the photographed words; if unavailable, recognized text is tappable in the text view.
- WebLLM 0.2.89 is loaded from esm.run and uses the Qwen2.5-1.5B-Instruct-q4f16_1-MLC model, with a dictionary-assisted prompt when a local meaning exists. Unknown words rely on the local model without dictionary grounding. Model answers are not independently verified; supervise testing for a child. There is no guarantee of correct definitions or safe output for every possible input.
- 154 distinct starter dictionary headwords (plus simple inflections) are included. This is an expansion, not a comprehensive dictionary. The original 102-word dictionary is preserved. Unknown words have no dictionary fallback; a comprehensive licensed offline lexicon remains future work.
- Dictionary entries and model results can be displayed/read aloud. Results are cached by word and sentence (up to 500) in localStorage. Clear them via Grown-up setup. A generated definition can contain mistakes; no book photos are saved by this app.
- OCR and inference take turns; the model is unloaded before scanning a new page to lower peak memory use. This may make the first lookup on each new page slower. If the model stalls, close/reopen the site. Safari may evict model assets or terminate the tab. The service worker caches the local app shell, but the remote libraries/model assets may need internet on later visits. Full offline use is not proven.
- No external inference or image upload is implemented. Third-party CDNs serve code/model assets and receive normal download request metadata. Speech uses a local English voice if one is listed; if no voices are listed yet, Safari uses its default. The default voice's offline behavior is not guaranteed.
- Page/paragraph explanations are implemented but experimental; text is capped to limit model workload. Camera access uses the native file picker. OCR may be imperfect on glare, tilted photos, or small Kindle text.
- No paid inference service, credit system, or subscription is included. Free static hosting and asset availability are subject to provider limits and changes.

## Verification

`npm test` runs five dependency-free Node tests for dictionary lookup, sentence boundaries, OCR structure parsing, model JSON parsing and cache keys. All passed in the development environment. JavaScript syntax checks also passed. The environment blocked external package downloads and browser navigation, so actual OCR/model loading and the integrated iPhone workflow have **not** been verified. Treat this as a prototype, not a finished replacement for the original app.

References for the libraries: https://github.com/naptha/tesseract.js and https://webllm.mlc.ai/docs/user/basic_usage.html . The source dictionary entries are from the supplied app, with additional hand-written entries.
