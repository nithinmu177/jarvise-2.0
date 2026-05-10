# JARVIS Local AI Backend

Production-ready Node.js backend for a local JARVIS assistant:

- Express API
- Custom `jarvis_...` API key system
- Roles: `master`, `device`, `guest`
- Expiry support and rate limiting
- Local AI through Ollama only
- Serper.dev or SerpAPI web search
- Cheerio content extraction
- RAG prompt builder
- Emotion-aware personality
- Command detection
- In-memory memory and optional MongoDB persistence

## Setup

1. Install Node.js 20+.
2. Install Ollama: https://ollama.com
3. Pull local models:

```bash
ollama pull llama3
ollama pull mistral
ollama pull phi3
```

4. Start Ollama:

```bash
ollama serve
```

5. Install dependencies:

```bash
cd backend-node
npm install
```

6. Create `.env`:

```bash
copy .env.example .env
```

7. Set a stable master key in `.env`:

```env
MASTER_BOOTSTRAP_KEY=jarvis_your_secure_master_key_here
```

If you do not set it, development mode creates a temporary master key and prints it on startup.

8. Start JARVIS:

```bash
npm start
```

Server runs on:

```text
http://localhost:8080
```

## Optional Web Search

Set one of these in `.env`:

```env
SERPER_API_KEY=your_serper_key
SERPAPI_API_KEY=your_serpapi_key
```

Google is not scraped directly.

## Optional MongoDB

Set:

```env
MONGO_URI=mongodb://localhost:27017
MONGO_DB_NAME=jarvis
```

Without MongoDB, API keys and memory use in-memory storage.

## Create API Keys

Using a master key:

```bash
curl -X POST http://localhost:8080/keys ^
  -H "Content-Type: application/json" ^
  -H "x-api-key: jarvis_master_key" ^
  -d "{\"label\":\"laptop-device\",\"role\":\"device\",\"expiresInDays\":30}"
```

CLI:

```bash
npm run create-key master local-master 365
npm run create-key device laptop 30
npm run create-key guest demo 7
```

## Ask JARVIS

```bash
curl -X POST http://localhost:8080/jarvis ^
  -H "Content-Type: application/json" ^
  -H "x-api-key: jarvis_master_key" ^
  -d "{\"message\":\"I am sad today. Search what helps burnout and explain simply.\",\"model\":\"llama3\"}"
```

Response:

```json
{
  "ok": true,
  "type": "response",
  "emotion": "sad",
  "response": "..."
}
```

## Command Example

```bash
curl -X POST http://localhost:8080/jarvis ^
  -H "Content-Type: application/json" ^
  -H "x-api-key: jarvis_master_key" ^
  -d "{\"message\":\"open youtube\"}"
```

Response:

```json
{
  "ok": true,
  "type": "command",
  "command": {
    "type": "command",
    "action": "open_app",
    "target": "youtube"
  }
}
```

## Roles

- `master`: full control, key management, memory, commands, web search
- `device`: normal assistant device, commands, memory, web search
- `guest`: minimal access, no key management

## Main Flow

User text or voice transcription
→ `x-api-key` authentication
→ rate limit
→ command detection
→ emotion detection
→ web search
→ page extraction
→ memory retrieval
→ RAG prompt
→ Ollama
→ response
