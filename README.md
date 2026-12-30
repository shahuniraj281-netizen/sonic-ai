# SONIC AI — Ultimate All-in-One Personal AI Assistant

Production-ready full-stack personal AI assistant supporting **Hindi (हिन्दी)**, **English**, and **Hinglish** in both text and voice, powered by **Groq AI**, **ElevenLabs**, **Web Speech API**, and a modular **OAuth 2.0 App Center**.

> **Honesty & Security Guarantee:** SONIC AI never fakes connected statuses or action completions. All API keys stay strictly on the backend, OAuth tokens are encrypted with AES-256-GCM, and every app shows its real connection state.

## Architecture

```
sonic-ai/
├── .env.example                 # Backend environment & OAuth template
├── package.json                 # Root helper scripts
├── server/                      # Node.js + Express + TypeScript + WebSocket backend
│   └── src/
│       ├── database/
│       │   ├── schema.sql       # Production PostgreSQL schema
│       │   └── connection.ts    # Persistent local dev store (mirrors PG schema)
│       ├── integrations/
│       │   └── registry.ts      # Modular registry across all 8 app categories
│       ├── middleware/          # JWT auth, rate limiting, error handling
│       ├── routes/              # auth, chat, voice, apps, oauth, memory, system
│       ├── services/            # groq, elevenlabs, languageDetection, appManager
│       ├── utils/crypto.ts      # AES-256-GCM token encryption
│       └── index.ts             # Express + WebSocket entrypoint
└── client/                      # React + Vite + TypeScript + Tailwind + Framer Motion
    └── src/
        ├── components/SonicAvatar.tsx
        ├── services/api.ts
        ├── types/index.ts
        └── App.tsx
```

## Quick Start

1. **Install dependencies:**
   ```bash
   cd sonic-ai
   npm run install:all
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `server/.env` and fill in your credentials:
   ```bash
   cp .env.example server/.env
   ```
   Set at minimum:
   - `GROQ_API_KEY` (your rotated Groq API key)
   - `ELEVENLABS_API_KEY`
   - `ELEVENLABS_VOICE_ID`
   - `SESSION_SECRET` & `ENCRYPTION_KEY`

3. **Run in development:**
   ```bash
   # Terminal 1 (Backend on http://localhost:5000)
   npm run dev:server

   # Terminal 2 (Frontend on http://localhost:5173)
   npm run dev:client
   ```

4. **Build for production:**
   ```bash
   npm run build
   ```

## OAuth 2.0 App Setup

Add official developer credentials to `server/.env` for each integration you want to enable:
- **Google (Gmail, Calendar, Drive, Docs, Sheets, Slides, Tasks, Meet, Maps, Contacts, YouTube):** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`
- **Microsoft (Outlook, Calendar, OneDrive, Teams, To Do):** `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_REDIRECT_URI`
- **GitHub:** `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_REDIRECT_URI`
- **Slack:** `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`, `SLACK_REDIRECT_URI`
- **Notion:** `NOTION_CLIENT_ID`, `NOTION_CLIENT_SECRET`, `NOTION_REDIRECT_URI`
- **Todoist:** `TODOIST_CLIENT_ID`, `TODOIST_CLIENT_SECRET`, `TODOIST_REDIRECT_URI`
- **Zoom:** `ZOOM_CLIENT_ID`, `ZOOM_CLIENT_SECRET`, `ZOOM_REDIRECT_URI`
- **Spotify:** `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REDIRECT_URI`
- **Discord:** `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `DISCORD_REDIRECT_URI`

Apps without official credentials configured remain visibly marked as `Not Connected` or `Setup Needed` until registered.

## Testing

Use the **Settings → Test Groq & ElevenLabs** button inside the app to verify live backend API connectivity. Test Hindi, English, and Hinglish prompts directly in the Command Center:
- `सोनिक, मुझे एक ईमेल लिखकर दो।`
- `Sonic, schedule my meeting.`
- `Sonic, mera calendar check karo.`
