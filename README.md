# Anshu1 IDE

A polished, GitHub Pages-ready front end for an IoT and embedded-systems workspace. It combines a circuit-simulator concept, a component and project library, and a personal AI copilot for firmware and hardware help.

## Run it locally

No build step is required. Open `index.html` in a browser, or use a small local server:

```powershell
python -m http.server 8080
```

Then visit `http://localhost:8080`.

## Deploy on GitHub Pages

1. Create an empty GitHub repository.
2. Upload these files to its root and push to the `main` branch.
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, select **GitHub Actions**.
5. The included workflow publishes the site whenever you push to `main`.

## NVIDIA-powered personal copilot

The main website has no API settings for users. Its Anshu1 Copilot is configured by the workspace owner through the included Cloudflare Worker, which uses NVIDIA NIM with `nvidia/nemotron-3.5-lightning-30b-a3b` as the primary model. NVIDIA NIM provides an OpenAI-compatible chat-completions endpoint, so the Worker can retain the conversational experience without exposing a browser key.

```text
GitHub Pages (Anshu1 IDE UI) → Cloudflare Worker /api/chat → NVIDIA NIM
                                      ↑
                           NVIDIA_API_KEY stored as a secret
```

Follow [worker/README.md](worker/README.md) to deploy the safe backend, then update the key-free `api-config.js` with its public Worker URL. Do **not** put an API key into `api-config.js`, `app.js`, GitHub Secrets rendered into client code, or a public repository. Configure the Worker with the exact GitHub Pages origin and add rate limiting before making the site public.

For production accounts and cross-device persistent history, add Supabase Auth + Postgres or Firebase Authentication + Firestore. The current demo deliberately keeps project selection and a compact assistant history in the visitor’s browser via `localStorage`.

## Included interactions

- Responsive sidebar navigation and mobile menu
- Project creation, switching, and local project state
- Run/stop simulation controls with changing OLED sensor values and serial output
- Searchable component palette and simulated component placement feedback
- Example projects / learning lab
- NVIDIA NIM-ready personal copilot, prompt chips, code card, and local fallback responses
- Login modal as a front-end placeholder

## Reference

NVIDIA documents the OpenAI-compatible NIM inference interface and its `POST /v1/chat/completions` endpoint in the [NVIDIA NIM API reference](https://docs.nvidia.com/nim/large-language-models/latest/api-reference.html).
