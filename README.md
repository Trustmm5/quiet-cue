# QuietCue

Live interview teleprompter, Chrome/Edge Side Panel extension, and second-device stealth companion built with React, Express, WebSockets, and Gemini.

## Push to Your GitHub Repository

```bash
git init
git add .
git commit -m "Initial commit: QuietCue"
git branch -M main
git remote add origin https://github.com/Trustmm5/<your-repo-name>.git
git push -u origin main
```

## Option 1: Publish Publicly Full-Stack (Recommended — Live AI + WebSockets)

Because QuietCue uses a Node.js backend (`server.ts`) to stream Gemini AI answers, transcribe live audio over WebSockets, and protect your `GEMINI_API_KEY`, deploy your GitHub repository to a Node.js host:

1. **Render (1-Click Blueprint via `render.yaml`)**:
   - Go to [Render](https://render.com) -> **New +** -> **Blueprint** -> connect your GitHub repo.
   - Enter your `GEMINI_API_KEY` when prompted.
   - Render runs `npm install && npm run build` and starts `NODE_ENV=production npm start`.
2. **Railway / Fly.io / Google Cloud Run**:
   - Build command: `npm install && npm run build`
   - Start command: `NODE_ENV=production npm start`
   - Environment variable: `GEMINI_API_KEY=<your-key>`

## Option 2: GitHub Pages (Static Frontend + Extension Download Only)

A GitHub Actions workflow is included at `.github/workflows/deploy-pages.yml`:
1. On GitHub, open **Settings -> Pages** and set **Source** to **GitHub Actions**.
2. Push to `main`. GitHub will publish `dist/` to `https://trustmm5.github.io/<your-repo-name>/`.
3. Note: GitHub Pages only serves static files, so live AI streaming and WebSocket sync require Option 1 (a Node.js backend host).

## Local Development

```bash
npm install
# Add GEMINI_API_KEY to .env (never commit .env)
npm run dev
```
