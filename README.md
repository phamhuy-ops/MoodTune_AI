# MoodTune

MoodTune is a music recommendation app that suggests songs from mood, genre, listening context, language, and a free-form description. The backend uses Groq as the AI provider and falls back to a local demo playlist if the API key is missing or the provider fails.

## Features

- Recommendation form for mood, genre, context, language, and custom description.
- Groq-powered recommendation endpoint at `POST /api/recommendations`.
- Fit scoring to reject weak AI results before returning them.
- YouTube links are resolved through the YouTube API when configured.
- Spotify uses search links, so Spotify Premium or Spotify Web API credentials are not required.
- Short audio previews are fetched from public Apple Music/Deezer preview search when available.

## Setup

Install dependencies:

```bash
npm run install:all
```

Create `server/.env` from `server/.env.example`:

```env
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.1-8b-instant
PORT=5000
AI_TIMEOUT_MS=18000
```

Run the app:

```bash
npm run dev
```

The backend runs on `http://localhost:5000`; the Vite client runs on the port shown by Vite.

## Optional YouTube Matching

Without `YOUTUBE_API_KEY`, songs still get safe YouTube search links. Add these only if you want the backend to resolve direct video URLs:

```env
YOUTUBE_API_KEY=
YOUTUBE_SEARCH_MODE=trusted-first
YOUTUBE_TRUSTED_CHANNEL_IDS=
```

`YOUTUBE_TRUSTED_CHANNEL_IDS` is a comma-separated list of channel IDs. In `trusted-first` mode, the backend checks trusted channels first and then expands the search if no confident match is found. In `trusted-only` mode, it returns a search link when no trusted match is found.
