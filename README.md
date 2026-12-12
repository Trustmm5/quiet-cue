# QuietCue

Live interview teleprompter and stealth companion that captures meeting audio or microphone speech, detects questions in real time, and streams structured talking points outside screen sharing.

## Why It Needs a Node.js Server (Not GitHub Pages Alone)

GitHub Pages only serves static HTML/CSS/JS files and cannot run the Node.js/Express backend (`server.ts`), WebSockets (`/ws/transcribe`, `/ws/companion`), or protect your `GEMINI_API_KEY` on the server.

To publish your GitHub repository live, deploy it to any Node.js hosting provider such as **Render**, **Railway**, **Fly.io**, or **Google Cloud Run**.

## Local Development & Deployment

1. Install dependencies:
   ```bash
   npm install
   ```

2. Set environment variables (create a `.env` file locally, or set them in your hosting provider's dashboard — never commit `.env` to GitHub):
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   ```

3. Run in development:
   ```bash
   npm run dev
   ```

4. Build and start in production:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```
