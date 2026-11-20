# New World assistant workspace

## Release and configuration

Deploy the CRM through the existing Jenkins pipeline. `scripts/deploy.sh` applies
Prisma migrations before replacing the CRM container. This release requires
`20260928170000_assistant_workspace` (attachment order and private preferences).
Do not start the new application against the old schema.

The assistant's language model is selected by `CRM_AI_PROVIDER`: `claude` calls
the Claude API with `ANTHROPIC_API_KEY` (`CRM_CLAUDE_MODEL`, default
`claude-haiku-5-5`, with one bounded retry on `CRM_CLAUDE_FALLBACK_MODEL`, default
`claude-sonnet-5-5`); `ollama` keeps the on-server models. When the variable is
empty, a present key selects Claude. Set `CRM_AI_PROVIDER=ollama` to roll back
without removing the key. With Claude active, the message, recent conversation and
the open record's context leave the private network; permissions, signed drafts
and the commit boundary are unchanged. Keep the key only in the server environment
and set a monthly spend cap in the Claude Console.

The existing `CRM_AI_URL` and model configuration remain valid. `CRM_AUDIO_URL`
can explicitly configure the private extraction service; otherwise the app uses
the AI host with port 11436 (local development AI port 11435 also maps to 11436).
Do not publish this service through the public reverse proxy. It accepts only
loopback and the CRM host 10.10.10.10; adjust that allowlist and the firewall if
the private network changes. Uploaded files never execute CRM operations directly.

## Audio/document service installation

On the AI Ubuntu host, with administrative access:

```sh
apt-get update
apt-get install -y python3-venv tesseract-ocr tesseract-ocr-tur poppler-utils
python3 -m venv /opt/nwcrm-audio-venv
/opt/nwcrm-audio-venv/bin/pip install faster-whisper==1.2.1
install -d -o orkun -g orkun /opt/nwcrm-audio-models
install -d /opt/nwcrm-ai
install -m 644 audio-service.py /opt/nwcrm-ai/audio-service.py
sudo -u orkun /opt/nwcrm-audio-venv/bin/python -c "from faster_whisper import WhisperModel; WhisperModel('small', device='cpu', compute_type='int8', download_root='/opt/nwcrm-audio-models')"
install -m 644 nwcrm-audio.service /etc/systemd/system/nwcrm-audio.service
systemctl daemon-reload
systemctl enable --now nwcrm-audio
ufw allow from 10.10.10.10 to any port 11436 proto tcp
```

Run the install commands from this directory after copying its files to the AI
host. Adapt `User` and directory ownership if the service user differs. The model
downloads once; runtime has offline mode enabled. Health check from the web host:
`curl --fail http://10.10.10.238:11436/health`.

The CPU service handles one file at a time, up to 25 MB, 10 minutes of audio or
10 PDF pages, with an eight-minute worker timeout. It deletes temporary input
files. Cancel kills the worker process group, including OCR children. A cancel
received during upload prevents the worker from starting. The CRM shows extracted
text for review; speech recognition may get names, numbers or property details
wrong. Only text the user submits becomes part of the saved conversation.

## Shipped behavior

- Persistent private chat, elapsed time, server cancellation and a protected
  commit boundary. Cancellation cannot undo a transaction already being saved.
- Fast model with one bounded stronger-model fallback; deterministic common
  commands; truthful New World branding and underlying Qwen/Ollama disclosure.
- Audio transcription, PDF/image text extraction, editable property draft,
  photo deduplication/order/cover and signed save confirmation.
- Scoped portfolio cards, filters, comparison, map, customer matches and reasons,
  CSV, PDF portfolio and existing seven-day customer selection links.
- Guided multi-step plans. Each step is reviewed and started separately; this
  is not an unattended background workflow runner.
- Daily tasks, record staleness, offers and tapu status/documents/custom checklist.
- Meeting notes, editable property price/description/status, own audit history,
  version-checked undo for those property edits, personal meeting duration/style.
- Tour ordering by straight-line proximity, previewed dates/intervals and one
  idempotent calendar transaction. This is not traffic-aware route optimization.
- New-match badge while CRM is open, refreshed every five minutes. No offline
  push is sent. Workspace queries are capped at 500 customers/properties and
  explain truncation; matching is based on recorded requests, not inferred facts.
- Browser dictation and optional spoken responses. Support depends on the
  browser; this is not a continuous real-time voice call.

Photo uploads attach images, but do not infer room types or dimensions from them.
Checklist entries are office tracking aids, not a statement of legally required
documents. PDF uses stored database cover photos when available and excludes
private owner/contact/financial notes. Sharing generates a link; no external
message is sent automatically. Authorization is checked server-side for every
operation; the assistant does not gain administrator access through a prompt.

## Verification

- `npx tsx --test scripts/crm-assistant.test.ts scripts/crm-assistant-routing.test.ts scripts/crm-assistant-navigation.test.ts scripts/customer-search.test.ts`
- `scripts/crm-assistant-history-api.test.mjs`: private history, reload,
  idempotency, attachment privacy and signed photo save.
- `scripts/crm-assistant-workspace-api.test.mjs`: cancellation/write race,
  commit boundary, editable property save, scopes/PDF, idempotent edits/tours,
  private preferences and undo.

API suites use only the isolated fixture PostgreSQL port 55433, development app
port 3003 and mocked model port 11436. Never point them at the production database.
The mock port conflicts with a local transcription tunnel; stop that tunnel for
these suites. Real service checks should use synthetic fixtures, not customer data.
