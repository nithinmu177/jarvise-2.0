# Merged JARVIS Backend

The Python backend on port `8000` is now the main merged backend for the app.

It combines:

- Existing frontend WebSocket support
- Existing laptop/system controls
- Face/password access flow
- Local Ollama-first AI
- Emotion-aware prompts
- Optional web search with Serper.dev or SerpAPI
- Web content extraction for RAG
- Conversation memory context
- Custom API key system with roles, expiry, and rate limiting

The separate `backend-node` implementation is still present as a standalone reference backend. It was not deleted.

## Local AI

Install and run Ollama:

```bash
ollama pull phi3
ollama pull llama3
ollama serve
```

The merged backend reads:

```env
AI_PROVIDER=ollama
ALLOW_CLOUD_AI=false
OLLAMA_GENERATE_URL=http://localhost:11434/api/generate
OLLAMA_MODEL=phi3
```

## Secure API Key

Local master key:

```text
jarvis_local_master_26012811
```

## Secure JARVIS Endpoint

```bash
curl -X POST http://localhost:8000/api/jarvis ^
  -H "Content-Type: application/json" ^
  -H "x-api-key: jarvis_local_master_26012811" ^
  -d "{\"message\":\"what time is it\",\"search\":false}"
```

## Create API Key

```bash
curl -X POST http://localhost:8000/api/keys ^
  -H "Content-Type: application/json" ^
  -H "x-api-key: jarvis_local_master_26012811" ^
  -d "{\"label\":\"laptop\",\"role\":\"device\",\"expires_in_days\":30}"
```

Roles:

- `master`: full secure API access and key management
- `device`: assistant/device requests
- `guest`: minimal requests

## Web Search

Set one optional key:

```env
SERPER_API_KEY=
SERPAPI_API_KEY=
```

JARVIS does not scrape Google directly.

## Fast Commands

These bypass AI and execute immediately:

- `open calculator`
- `open browser`
- `open files`
- `open terminal`
- `open notepad`
- `what time is it`
- `take screenshot`

