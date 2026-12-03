# -*- coding: utf-8 -*-
"""Update Snack AI KB + prompt via ElevenLabs REST API (no MCP Sign-in).

Usage:
  1) Put ELEVENLABS_API_KEY=... in SnackHunter/.env  (never paste the key in chat)
  2) python scripts/apply-elevenlabs-via-api.py

Reads:
  assets/snack-kb.txt
  assets/agent-prompt-fix.txt
"""
from __future__ import annotations

import json
import os
import pathlib
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
AGENT_ID = "agent_0201m882mk8xf57sqc05ee2k7mz9"
BRANCH_ID = "agtbrch_7401m882mmq3farbays2v78e17bv"
KB_DOC_ID = "2Xbcnh4HvInK2AzNDyCT"
API = "https://api.elevenlabs.io"


def load_dotenv():
    path = ROOT / ".env"
    if not path.exists():
        return
    text = path.read_text(encoding="utf-8-sig")  # strip BOM from Windows editors
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip().lstrip("\ufeff")
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


def key():
    return (os.environ.get("ELEVENLABS_API_KEY") or os.environ.get("XI_API_KEY") or "").strip()


def call(method, path, body=None):
    data = None if body is None else json.dumps(body).encode("utf-8")
    req = urllib.request.Request(
        API + path,
        data=data,
        method=method,
        headers={
            "xi-api-key": key(),
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            raw = res.read().decode("utf-8")
            return res.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", errors="replace")
        raise SystemExit("HTTP {} {}\n{}".format(err.code, path, detail[:800]))


def main():
    load_dotenv()
    if not key():
        raise SystemExit(
            "Missing ELEVENLABS_API_KEY.\n"
            "Create SnackHunter/.env with one line:\n"
            "ELEVENLABS_API_KEY=your-key\n"
            "Get a key at https://elevenlabs.io/app/settings/api-keys"
        )

    status, user = call("GET", "/v1/user")
    print("auth ok", status, "subscription", (user.get("subscription") or {}).get("tier") or "?")

    kb_text = (ROOT / "assets" / "snack-kb.txt").read_text(encoding="utf-8")
    prompt = (ROOT / "assets" / "agent-prompt-fix.txt").read_text(encoding="utf-8")

    print("updating knowledge base", KB_DOC_ID, "chars", len(kb_text))
    st, _ = call(
        "PATCH",
        "/v1/convai/knowledge-base/" + KB_DOC_ID,
        {"name": "Snack Hunter menu", "content": kb_text},
    )
    print("kb", st)

    # first_message uses {{user_name}} from the page (Google first name) or empty.
    # Spanish language_presets first_message MUST be empty — otherwise language_detection
    # re-plays a second opener ("¿Qué se te antoja…") right after the LLM ack.
    first_en = (
        "Welcome to Snack Hunter Cafeteria{{user_name}}. "
        "Would you like Spanish, or keep going in English?"
    )
    voice_file = ROOT / "assets" / "snack-voice-id.txt"
    VOICE_ID = voice_file.read_text(encoding="utf-8").strip() if voice_file.exists() else "PkXdd1CtcEwYvEaKpJSR"
    payload = {
        "conversation_config": {
            "agent": {
                "prompt": {
                    "prompt": prompt
                },
                "first_message": first_en,
                "language": "en",
                "disable_first_message_interruptions": True,
                "dynamic_variables": {
                    "dynamic_variable_placeholders": {
                        "user_name": "",
                        "guest_first_name": "",
                        "live_prices": "",
                        "guest_allergy": "",
                        "allergy_asked": "no"
                    }
                },
            },
            "tts": {
                "voice_id": VOICE_ID,
            },
            "language_presets": {
                "es": {
                    "overrides": {
                        "agent": {
                            # Empty on purpose: avoid double start after switching to Spanish.
                            "first_message": "",
                            "language": "es",
                        }
                    }
                }
            },
            "turn": {
                "turn_eagerness": "normal",
                "turn_timeout": 12,
                "silence_end_call_timeout": -1,
                "soft_timeout_config": {
                    "timeout_seconds": -1
                },
            },
        }
    }
    print("updating agent", AGENT_ID, "branch", BRANCH_ID)
    try:
        st, _ = call(
            "PATCH",
            "/v1/convai/agents/{}?branch_id={}".format(AGENT_ID, BRANCH_ID),
            payload,
        )
        print("agent", st, "voice", VOICE_ID)
    except SystemExit as err:
        msg = str(err)
        if "voice_not_found" in msg or "voices_read" in msg:
            print("voice patch skipped — API key cannot see voice", VOICE_ID)
            print("Set it in ElevenLabs UI → Agent → Voice, or recreate the key with voices_read.")
            # Apply everything else without tts so prompt/greeting still land.
            payload["conversation_config"].pop("tts", None)
            st, _ = call(
                "PATCH",
                "/v1/convai/agents/{}?branch_id={}".format(AGENT_ID, BRANCH_ID),
                payload,
            )
            print("agent", st, "(without voice)")
        else:
            raise
    print("done — retest Snack AI")


if __name__ == "__main__":
    main()
