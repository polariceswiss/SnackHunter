# Fix Snack AI lechuga / silence loops

ElevenLabs MCP must be authenticated in Cursor, then paste `assets/agent-prompt-fix.txt` into the agent system prompt (branch Main).

Also set turn / soft timeout:
- `turn_eagerness`: normal
- `soft_timeout_config.timeout_seconds`: `-1` (off) — stops “I’m still here” loops
- `turn_timeout`: 12

Never auto-upsell lechuga on tortilla-pan.
