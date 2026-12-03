"""Local house server. Static site plus the order ledger.

The public page can leave an order and later ask for that one ticket.
The full book, the price list, and status changes stay behind the house pin.
"""
import base64
import hmac
import json
import os
import socket
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, "data", "orders.json")
BOOK = os.path.join(ROOT, "data", "book.json")
CHAT = os.path.join(ROOT, "data", "chat.json")
VAULT = os.path.join(ROOT, "data", "vault.jsonl")
VAULT_KEY_FILE = os.path.join(ROOT, "data", ".vault_key")
LOCK = threading.Lock()
STREAM_LOCK = threading.Lock()
STREAM_CLIENTS = []
ORDERS_REV = 0
BOOK_REV = 0
DEFAULT_PIN = "3799"
STATUSES = {"nueva", "plancha", "carrito", "lista", "entregada", "recogida", "cancelada"}
PAYS = {"efectivo", "tarjeta", "zelle", "mostrador"}
CHAT_ROLES = {"boss", "crew"}
CONSENT_VERSION = 1
KB_SYNC_LOCK = threading.Lock()
KB_LAST_SYNC = 0.0


def _load_dotenv():
    path = os.path.join(ROOT, ".env")
    if not os.path.exists(path):
        return
    try:
        with open(path, "r", encoding="utf-8-sig") as handle:
            text = handle.read()
    except OSError:
        return
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip().lstrip("\ufeff")
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


def _sync_agent_kb(force=False):
    """Rebuild snack-kb.txt from house.js + live book prices; push to ElevenLabs when key exists."""
    import subprocess
    import sys
    import time
    import urllib.error
    import urllib.request

    global KB_LAST_SYNC
    now = time.time()
    with KB_SYNC_LOCK:
        if not force and now - KB_LAST_SYNC < 8:
            return {"ok": True, "skipped": "throttle"}
        KB_LAST_SYNC = now

    build = os.path.join(ROOT, "scripts", "build-kb.py")
    if not os.path.exists(build):
        return {"ok": False, "error": "build-kb missing"}
    try:
        proc = subprocess.run(
            [sys.executable, build],
            cwd=ROOT,
            capture_output=True,
            text=True,
            timeout=60,
        )
    except Exception as err:
        return {"ok": False, "error": str(err)[:200]}
    if proc.returncode != 0:
        return {"ok": False, "error": (proc.stderr or proc.stdout or "build failed")[:400]}

    _load_dotenv()
    key = (os.environ.get("ELEVENLABS_API_KEY") or os.environ.get("XI_API_KEY") or "").strip()
    kb_path = os.path.join(ROOT, "assets", "snack-kb.txt")
    if not key:
        return {"ok": True, "built": True, "pushed": False, "reason": "no_elevenlabs_key"}
    try:
        with open(kb_path, "r", encoding="utf-8") as handle:
            kb_text = handle.read()
    except OSError as err:
        return {"ok": False, "error": str(err)[:200]}

    body = json.dumps({"name": "Snack Hunter menu", "content": kb_text}).encode("utf-8")
    req = urllib.request.Request(
        "https://api.elevenlabs.io/v1/convai/knowledge-base/2Xbcnh4HvInK2AzNDyCT",
        data=body,
        method="PATCH",
        headers={
            "xi-api-key": key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            res.read()
            return {"ok": True, "built": True, "pushed": True, "status": res.status}
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", errors="replace")[:300]
        return {"ok": False, "built": True, "pushed": False, "error": "http %s %s" % (err.code, detail)}
    except Exception as err:
        return {"ok": False, "built": True, "pushed": False, "error": str(err)[:200]}


def _secure_data_file(path):
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass


def _notify_orders():
    global ORDERS_REV
    with STREAM_LOCK:
        ORDERS_REV += 1
        rev = ORDERS_REV
        clients = list(STREAM_CLIENTS)
    for queue in clients:
        try:
            queue.put_nowait({"kind": "orders", "rev": rev})
        except Exception:
            pass


def _notify_book():
    global BOOK_REV
    with STREAM_LOCK:
        BOOK_REV += 1
        rev = BOOK_REV
        clients = list(STREAM_CLIENTS)
    for queue in clients:
        try:
            queue.put_nowait({"kind": "book", "rev": rev})
        except Exception:
            pass


def _notify_chat():
    with STREAM_LOCK:
        clients = list(STREAM_CLIENTS)
    for queue in clients:
        try:
            queue.put_nowait({"kind": "chat", "rev": 1})
        except Exception:
            pass


def _vault_key():
    """AES-256 key for guest vault. Never served over HTTP."""
    env = (os.environ.get("SH_VAULT_KEY") or "").strip()
    if env:
        return __import__("hashlib").sha256(env.encode("utf-8")).digest()
    os.makedirs(os.path.dirname(VAULT_KEY_FILE), exist_ok=True)
    if os.path.exists(VAULT_KEY_FILE):
        with open(VAULT_KEY_FILE, "rb") as handle:
            raw = handle.read().strip()
        if len(raw) >= 32:
            return raw[:32]
    key = os.urandom(32)
    with open(VAULT_KEY_FILE, "wb") as handle:
        handle.write(key)
    try:
        os.chmod(VAULT_KEY_FILE, 0o600)
    except OSError:
        pass
    return key


def _vault_encrypt(obj):
    """Encrypt JSON with AES-256-GCM when available, else Fernet-like HMAC stream."""
    raw = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    key = _vault_key()
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM

        nonce = os.urandom(12)
        blob = AESGCM(key).encrypt(nonce, raw, b"snack-hunter-vault-v1")
        return "gcm:" + base64.urlsafe_b64encode(nonce + blob).decode("ascii")
    except Exception:
        pass
    # Stdlib fallback: XOR keystream from HMAC-SHA256 (not PCI; for PII envelope only).
    import hashlib
    import hmac as hm

    nonce = os.urandom(16)
    out = bytearray()
    counter = 0
    while len(out) < len(raw):
        block = hm.new(key, nonce + counter.to_bytes(4, "big"), hashlib.sha256).digest()
        out.extend(block)
        counter += 1
    xored = bytes(a ^ b for a, b in zip(raw, out[: len(raw)]))
    tag = hm.new(key, nonce + xored, hashlib.sha256).digest()[:16]
    return "hs:" + base64.urlsafe_b64encode(nonce + tag + xored).decode("ascii")


def _vault_decrypt(token):
    if not isinstance(token, str) or ":" not in token:
        return None
    kind, payload = token.split(":", 1)
    try:
        blob = base64.urlsafe_b64decode(payload.encode("ascii"))
    except Exception:
        return None
    key = _vault_key()
    if kind == "gcm":
        try:
            from cryptography.hazmat.primitives.ciphers.aead import AESGCM

            nonce, ct = blob[:12], blob[12:]
            raw = AESGCM(key).decrypt(nonce, ct, b"snack-hunter-vault-v1")
            return json.loads(raw.decode("utf-8"))
        except Exception:
            return None
    if kind == "hs" and len(blob) > 32:
        import hashlib
        import hmac as hm

        nonce, tag, xored = blob[:16], blob[16:32], blob[32:]
        expect = hm.new(key, nonce + xored, hashlib.sha256).digest()[:16]
        if not hmac.compare_digest(tag, expect):
            return None
        out = bytearray()
        counter = 0
        while len(out) < len(xored):
            block = hm.new(key, nonce + counter.to_bytes(4, "big"), hashlib.sha256).digest()
            out.extend(block)
            counter += 1
        raw = bytes(a ^ b for a, b in zip(xored, out[: len(xored)]))
        try:
            return json.loads(raw.decode("utf-8"))
        except Exception:
            return None
    return None


def _load_dotenv():
    path = os.path.join(ROOT, ".env")
    if not os.path.exists(path):
        return
    with open(path, "r", encoding="utf-8-sig") as handle:
        for line in handle:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip().lstrip("\ufeff")
            val = val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val


def _google_client_id_from_desktop():
    """Read Client ID already saved on the Desktop (google.txt). Never the secret."""
    desktop = os.path.join(os.path.expanduser("~"), "Desktop", "google.txt")
    onedrive = os.path.join(os.path.expanduser("~"), "OneDrive", "Desktop", "google.txt")
    for path in (onedrive, desktop):
        if not os.path.exists(path):
            continue
        try:
            with open(path, "r", encoding="utf-8-sig") as handle:
                for raw in handle:
                    line = raw.strip()
                    if ".apps.googleusercontent.com" in line and not line.upper().startswith("GOCSPX"):
                        return line[:200]
        except OSError:
            continue
    return ""


def _google_client_id():
    """Public OAuth Client ID only. Secret stays on Desktop / never served."""
    env = (os.environ.get("GOOGLE_CLIENT_ID") or "").strip()
    if env and ".apps.googleusercontent.com" in env:
        return env[:200]
    return _google_client_id_from_desktop()


_load_dotenv()
# Prefer already-saved Desktop credentials when .env has no Client ID yet.
if not (os.environ.get("GOOGLE_CLIENT_ID") or "").strip():
    desk = _google_client_id_from_desktop()
    if desk:
        os.environ["GOOGLE_CLIENT_ID"] = desk


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        path = urlparse(self.path).path
        # Desk HTML/JS/CSS must never stick on an old paint (print dialog / missing tabs).
        if path.startswith("/api/") or path.endswith((".html", ".js", ".css")):
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
            self.send_header("Pragma", "no-cache")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        super().end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        if path == "/api/orders":
            if not self._pin_ok():
                self._json(401, {"error": "clave"})
                return
            with LOCK:
                self._json(200, self._read())
            return
        if path == "/api/chat":
            if not self._pin_ok():
                self._json(401, {"error": "clave"})
                return
            with LOCK:
                self._json(200, self._read_chat())
            return
        if path == "/api/book":
            book = self._book()
            settings = self._public_settings(book)
            # Staff with PIN may read the shared house key (caja + cocina sync).
            if self._pin_ok():
                full = book.get("settings") or {}
                settings = dict(settings)
                settings["pin"] = str(full.get("pin") or DEFAULT_PIN)[:8]
                if isinstance(full.get("printer"), dict):
                    settings["printer"] = full.get("printer")
            self._json(200, {"prices": book.get("prices") or {}, "settings": settings})
            return
        if path == "/api/stream":
            self._stream_orders()
            return
        if path == "/api/vault":
            if not self._pin_ok():
                self._json(401, {"error": "clave"})
                return
            self._json(200, self._list_vault())
            return
        prefix = "/api/orders/"
        if path.startswith(prefix):
            oid = path[len(prefix):]
            token = (parse_qs(parsed.query).get("token") or [""])[0]
            with LOCK:
                row = self._find(oid)
            if not row or not token or not hmac.compare_digest(str(row.get("token") or ""), token):
                self._json(404, {"error": "no está"})
                return
            self._json(200, row)
            return
        if path.startswith("/data"):
            self.send_error(404)
            return
        return super().do_GET()

    def do_PUT(self):
        if urlparse(self.path).path != "/api/book":
            self.send_error(404)
            return
        if not self._pin_ok():
            self._json(401, {"error": "clave"})
            return
        book = self._body()
        if not isinstance(book, dict):
            self._json(400, {"error": "mal"})
            return
        clean = {"prices": self._prices(book.get("prices")), "settings": self._settings(book.get("settings"))}
        with LOCK:
            self._write_book(clean)
        _notify_book()
        threading.Thread(target=_sync_agent_kb, kwargs={"force": True}, daemon=True).start()
        self._json(200, {"prices": clean["prices"], "settings": self._public_settings(clean)})

    def do_POST(self):
        path = urlparse(self.path).path
        if path == "/api/print":
            self._print_raw()
            return
        if path == "/api/chat":
            self._post_chat()
            return
        if path == "/api/vault":
            self._post_vault()
            return
        if path == "/api/kb/sync":
            if not self._pin_ok():
                self._json(401, {"error": "clave"})
                return
            result = _sync_agent_kb(force=True)
            self._json(200 if result.get("ok") else 500, result)
            return
        if path != "/api/orders":
            self.send_error(404)
            return
        order = self._clean_order(self._body())
        if not order:
            self._json(400, {"error": "pedido incompleto"})
            return
        # When Google login is configured, refuse anonymous guest posts.
        pub = self._public_settings()
        if pub.get("googleClientId"):
            guest = order.get("guest") if isinstance(order.get("guest"), dict) else {}
            email = str(guest.get("email") or "").strip()
            if not guest.get("google") or "@" not in email:
                self._json(401, {"error": "logueate con Google para pedir"})
                return
        with LOCK:
            rows = [row for row in self._read() if row.get("id") != order["id"]]
            rows.insert(0, order)
            self._write(rows[:200])
        _notify_orders()
        self._json(200, order)

    def _post_chat(self):
        if not self._pin_ok():
            self._json(401, {"error": "clave"})
            return
        body = self._body()
        if not isinstance(body, dict):
            self._json(400, {"error": "mal"})
            return
        role = str(body.get("role") or "")
        text = str(body.get("text") or "").strip()[:500]
        if role not in CHAT_ROLES or len(text) < 1:
            self._json(400, {"error": "mal"})
            return
        msg = {
            "id": "msg-" + os.urandom(6).hex(),
            "role": role,
            "name": "The Big Boss" if role == "boss" else "Kitchen Crew",
            "text": text,
            "created": str(body.get("created") or "")[:40] or __import__("datetime").datetime.utcnow().isoformat() + "Z",
        }
        with LOCK:
            rows = self._read_chat()
            rows.append(msg)
            self._write_chat(rows[-200:])
        _notify_chat()
        self._json(200, msg)

    def _print_raw(self):
        """Send ESC/POS bytes to a kitchen ticket printer on the LAN (raw :9100)."""
        if not self._pin_ok():
            self._json(401, {"error": "clave"})
            return
        body = self._body()
        if not isinstance(body, dict):
            self._json(400, {"error": "mal"})
            return
        host = str(body.get("host") or "").strip()
        try:
            port = int(body.get("port") or 9100)
        except (TypeError, ValueError):
            port = 9100
        if not host or len(host) > 120 or not (1 <= port <= 65535):
            self._json(400, {"error": "impresora"})
            return
        raw = body.get("data")
        if not isinstance(raw, str) or not raw:
            self._json(400, {"error": "datos"})
            return
        try:
            payload = base64.b64decode(raw, validate=True)
        except Exception:
            self._json(400, {"error": "datos"})
            return
        if not payload or len(payload) > 120000:
            self._json(400, {"error": "datos"})
            return
        try:
            with socket.create_connection((host, port), timeout=4.0) as sock:
                sock.sendall(payload)
        except OSError:
            self._json(502, {"error": "no responde la impresora"})
            return
        self._json(200, {"ok": True, "bytes": len(payload)})

    def do_PATCH(self):
        path = urlparse(self.path).path
        prefix = "/api/orders/"
        if not path.startswith(prefix):
            self.send_error(404)
            return
        if not self._pin_ok():
            self._json(401, {"error": "clave"})
            return
        patch = self._body()
        if not isinstance(patch, dict):
            self._json(400, {"error": "mal"})
            return
        change = {}
        if patch.get("status") in STATUSES:
            change["status"] = patch["status"]
        if "paid" in patch:
            change["paid"] = bool(patch["paid"])
        if "kitchenNote" in patch:
            change["kitchenNote"] = str(patch.get("kitchenNote") or "").strip()[:400]
        if "kitchenResult" in patch:
            result = str(patch.get("kitchenResult") or "").strip().lower()
            # Allow "" to clear (e.g. reopen back to cola por preparar).
            if result in {"ok", "notes", "prep", ""}:
                change["kitchenResult"] = result
        if "kitchenSent" in patch:
            change["kitchenSent"] = bool(patch.get("kitchenSent"))
        if "kitchenSentAt" in patch:
            change["kitchenSentAt"] = str(patch.get("kitchenSentAt") or "").strip()[:40]
        for stamp_key in ("prepStartedAt", "readyAt", "closedAt", "closedAs", "previousStatus"):
            if stamp_key in patch:
                change[stamp_key] = str(patch.get(stamp_key) or "").strip()[:40]
        if "prepSecs" in patch:
            try:
                secs = int(patch.get("prepSecs"))
            except (TypeError, ValueError):
                secs = None
            if secs is not None and 0 <= secs <= 86400:
                change["prepSecs"] = secs
        if not any(
            key in change
            for key in (
                "status",
                "paid",
                "kitchenNote",
                "kitchenResult",
                "kitchenSent",
                "kitchenSentAt",
                "prepStartedAt",
                "readyAt",
                "prepSecs",
                "closedAt",
                "closedAs",
                "previousStatus",
            )
        ):
            self._json(400, {"error": "mal"})
            return
        # Stamp so desks merge without wiping fresher kitchen/caja moves.
        change["updatedAt"] = str(patch.get("updatedAt") or "").strip()[:40]
        if not change.get("updatedAt"):
            from datetime import datetime, timezone
            change["updatedAt"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"
        oid = path[len(prefix):]
        with LOCK:
            rows = self._read()
            found = None
            for i, row in enumerate(rows):
                if row.get("id") == oid:
                    row.update(change)
                    rows[i] = row
                    found = row
            if not found:
                self._json(404, {"error": "no está"})
                return
            self._write(rows)
        _notify_orders()
        self._json(200, found)

    def _stream_orders(self):
        """SSE keepalive for caja/cocina — pin via query (EventSource cannot set headers)."""
        import queue
        pin = (parse_qs(urlparse(self.path).query).get("pin") or [""])[0]
        try:
            ok = hmac.compare_digest(pin.encode("utf-8"), self._pin().encode("utf-8"))
        except (TypeError, ValueError):
            ok = False
        if not ok:
            self._json(401, {"error": "clave"})
            return
        q = queue.Queue(maxsize=16)
        with STREAM_LOCK:
            STREAM_CLIENTS.append(q)
            orev = ORDERS_REV
            brev = BOOK_REV
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "keep-alive")
        self.end_headers()
        try:
            self.wfile.write(("event: orders\ndata: {\"rev\": %d}\n\n" % orev).encode("utf-8"))
            self.wfile.write(("event: book\ndata: {\"rev\": %d}\n\n" % brev).encode("utf-8"))
            self.wfile.flush()
            while True:
                try:
                    nxt = q.get(timeout=12)
                    if isinstance(nxt, dict) and nxt.get("kind") == "book":
                        self.wfile.write(("event: book\ndata: {\"rev\": %d}\n\n" % int(nxt.get("rev") or 0)).encode("utf-8"))
                    elif isinstance(nxt, dict) and nxt.get("kind") == "chat":
                        self.wfile.write(b"event: chat\ndata: {}\n\n")
                    else:
                        rev = int(nxt.get("rev") if isinstance(nxt, dict) else nxt)
                        self.wfile.write(("event: orders\ndata: {\"rev\": %d}\n\n" % rev).encode("utf-8"))
                    self.wfile.flush()
                except queue.Empty:
                    self.wfile.write(b"event: ping\ndata: {}\n\n")
                    self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass
        finally:
            with STREAM_LOCK:
                if q in STREAM_CLIENTS:
                    STREAM_CLIENTS.remove(q)

    def _post_vault(self):
        """Store encrypted guest/order envelope. No card numbers. Requires explicit consent."""
        body = self._body()
        if not isinstance(body, dict):
            self._json(400, {"error": "mal"})
            return
        if body.get("consent") is not True:
            self._json(403, {"error": "sin consentimiento"})
            return
        guest = body.get("guest") if isinstance(body.get("guest"), dict) else {}
        pay = str(body.get("pay") or "").strip().lower()
        if pay and pay not in PAYS:
            self._json(400, {"error": "pago"})
            return
        # Never accept card PAN / CVV fields even if a client sends them.
        for banned in ("card", "pan", "cvv", "cvc", "number", "cardNumber", "expiry"):
            if banned in body or banned in guest:
                self._json(400, {"error": "no tarjetas"})
                return
        record = {
            "id": "v-" + os.urandom(6).hex(),
            "created": __import__("datetime").datetime.utcnow().isoformat() + "Z",
            "consentVersion": int(body.get("consentVersion") or CONSENT_VERSION),
            "consentAt": str(body.get("consentAt") or "")[:40],
            "orderId": str(body.get("orderId") or "")[:24],
            "pay": pay,
            "totalCents": int(body.get("totalCents") or 0),
            "guest": {
                "name": str(guest.get("name") or "").strip()[:80],
                "phone": str(guest.get("phone") or "").strip()[:32],
                "email": str(guest.get("email") or "").strip()[:120],
                "google": bool(guest.get("google")),
            },
        }
        if len(record["guest"]["name"]) < 2:
            self._json(400, {"error": "huésped"})
            return
        token = _vault_encrypt(record)
        with LOCK:
            os.makedirs(os.path.dirname(VAULT), exist_ok=True)
            with open(VAULT, "a", encoding="utf-8") as handle:
                handle.write(json.dumps({"enc": token, "id": record["id"], "at": record["created"]}, ensure_ascii=False) + "\n")
        self._json(200, {"ok": True, "id": record["id"], "stored": "encrypted"})

    def _list_vault(self):
        rows = []
        if not os.path.exists(VAULT):
            return rows
        with open(VAULT, "r", encoding="utf-8") as handle:
            for line in handle:
                line = line.strip()
                if not line:
                    continue
                try:
                    meta = json.loads(line)
                except json.JSONDecodeError:
                    continue
                plain = _vault_decrypt(meta.get("enc") or "")
                if not plain:
                    rows.append({"id": meta.get("id"), "error": "no se pudo abrir"})
                    continue
                # Mask phone for staff list (last 4).
                phone = str((plain.get("guest") or {}).get("phone") or "")
                masked = ("•••" + phone[-4:]) if len(phone) >= 4 else "•••"
                guest = dict(plain.get("guest") or {})
                guest["phone"] = masked
                rows.append({
                    "id": plain.get("id"),
                    "created": plain.get("created"),
                    "orderId": plain.get("orderId"),
                    "pay": plain.get("pay"),
                    "totalCents": plain.get("totalCents"),
                    "consentVersion": plain.get("consentVersion"),
                    "guest": guest,
                })
        return rows[-100:]

    def _pin(self):
        settings = self._book().get("settings") or {}
        pin = str(settings.get("pin") or DEFAULT_PIN)
        return pin

    def _pin_ok(self):
        given = self.headers.get("X-House-Pin", "")
        try:
            return hmac.compare_digest(given.encode("utf-8"), self._pin().encode("utf-8"))
        except (TypeError, ValueError):
            return False

    def _body(self):
        try:
            n = int(self.headers.get("Content-Length", 0) or 0)
        except ValueError:
            n = 0
        if n < 0 or n > 200000:
            return None
        raw = self.rfile.read(n) if n else b"{}"
        try:
            return json.loads(raw.decode("utf-8") or "{}")
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None

    def _read(self):
        if not os.path.exists(DATA):
            return []
        with open(DATA, "r", encoding="utf-8") as handle:
            try:
                data = json.load(handle)
            except json.JSONDecodeError:
                return []
        return data if isinstance(data, list) else []

    def _find(self, oid):
        for row in self._read():
            if row.get("id") == oid:
                return row
        return None

    def _book(self):
        if not os.path.exists(BOOK):
            return {"prices": {}, "settings": {}}
        with open(BOOK, "r", encoding="utf-8") as handle:
            try:
                data = json.load(handle)
            except json.JSONDecodeError:
                return {"prices": {}, "settings": {}}
        return data if isinstance(data, dict) else {"prices": {}, "settings": {}}

    def _public_settings(self, book=None):
        settings = (book or self._book()).get("settings") or {}
        google = str(settings.get("googleClientId") or "").strip()[:200]
        if not google or ".apps.googleusercontent.com" not in google:
            google = _google_client_id()
        return {
            "delivery": settings.get("delivery") is not False,
            "fee": settings.get("fee") if isinstance(settings.get("fee"), int) else 250,
            "tax": settings.get("tax") if isinstance(settings.get("tax"), (int, float)) else 0.07,
            "zelle": str(settings.get("zelle") or ""),
            "googleClientId": google,
            "googleFromHouse": bool(google),
        }

    def _prices(self, raw):
        if not isinstance(raw, dict):
            return {}
        clean = {}
        for key, value in raw.items():
            if not isinstance(key, str) or len(key) > 40:
                continue
            if isinstance(value, bool) or not isinstance(value, (int, float)):
                continue
            cents = int(value)
            if 0 <= cents <= 100000:
                clean[key] = cents
        return clean

    def _settings(self, raw):
        if not isinstance(raw, dict):
            return {}
        fee = raw.get("fee")
        tax = raw.get("tax")
        pin = str(raw.get("pin") or DEFAULT_PIN).strip()
        if not pin or len(pin) > 8:
            pin = DEFAULT_PIN
        google = str(raw.get("googleClientId") or "").strip()[:200]
        if not google or ".apps.googleusercontent.com" not in google:
            google = _google_client_id()
        printer = self._printer(raw.get("printer"))
        out = {
            "delivery": raw.get("delivery") is not False,
            "fee": int(fee) if isinstance(fee, (int, float)) and not isinstance(fee, bool) and 0 <= int(fee) <= 10000 else 250,
            "tax": float(tax) if isinstance(tax, (int, float)) and not isinstance(tax, bool) and 0 <= float(tax) <= 0.3 else 0.07,
            "zelle": str(raw.get("zelle") or "")[:80],
            "pin": pin,
            "googleClientId": google,
        }
        if printer:
            out["printer"] = printer
        return out

    def _printer(self, raw):
        """Kitchen printer profile (staff book only — never public)."""
        if not isinstance(raw, dict):
            return {}
        tech = str(raw.get("tech") or "none").strip().lower()
        if tech not in ("browser", "network", "serial", "none"):
            tech = "none"
        try:
            port = int(raw.get("port") or 9100)
        except (TypeError, ValueError):
            port = 9100
        if not (1 <= port <= 65535):
            port = 9100
        try:
            copies = int(raw.get("copies") or 1)
        except (TypeError, ValueError):
            copies = 1
        width = str(raw.get("width") or "80")
        if width not in ("58", "80"):
            width = "80"
        return {
            "tech": tech,
            "host": str(raw.get("host") or "").strip()[:120],
            "port": port,
            "width": width,
            "copies": max(1, min(5, copies)),
            "autoPrint": raw.get("autoPrint") is not False,
            "autoCut": raw.get("autoCut") is not False,
            "setupDone": bool(raw.get("setupDone")),
        }

    def _clean_order(self, order):
        if not isinstance(order, dict):
            return None
        oid = str(order.get("id") or "")
        if not oid.startswith("SH-") or len(oid) > 16:
            return None
        guest = order.get("guest") if isinstance(order.get("guest"), dict) else {}
        name = str(guest.get("name") or "").strip()[:80]
        phone = str(guest.get("phone") or "").strip()[:24]
        if len(name) < 2 or len(phone) < 7:
            return None
        items = order.get("items") if isinstance(order.get("items"), list) else []
        if not items or len(items) > 40:
            return None
        clean_items = []
        for line in items:
            if not isinstance(line, dict):
                continue
            try:
                cents = int(line.get("cents") or 0)
            except (TypeError, ValueError):
                cents = 0
            try:
                qty = int(line.get("qty") or 1)
            except (TypeError, ValueError):
                qty = 1
            if qty < 1 or qty > 20:
                qty = 1
            clean_items.append({
                "id": str(line.get("id") or "")[:40],
                "name": str(line.get("name") or "")[:80],
                "qty": qty,
                "note": str(line.get("note") or "")[:180],
                "cents": cents if 0 <= cents <= 100000 else 0,
            })
        if not clean_items:
            return None
        service = order.get("service") if order.get("service") in ("recoger", "carrito") else "recoger"
        drop = None
        if service == "carrito" and isinstance(order.get("drop"), dict):
            raw = order["drop"]
            try:
                lat = float(raw.get("lat"))
                lng = float(raw.get("lng"))
            except (TypeError, ValueError):
                lat = lng = None
            if lat is not None and -90 <= lat <= 90 and -180 <= lng <= 180:
                drop = {
                    "label": str(raw.get("label") or "")[:160],
                    "lat": lat,
                    "lng": lng,
                    "door": str(raw.get("door") or "")[:80],
                }
        token = str(order.get("token") or "")
        if not token.isalnum() or not 8 <= len(token) <= 48:
            token = os.urandom(12).hex()
        def num(key, limit):
            try:
                value = int(order.get(key) or 0)
            except (TypeError, ValueError):
                return 0
            return value if 0 <= value <= limit else 0
        return {
            "id": oid,
            "token": token,
            "created": str(order.get("created") or "")[:40],
            "items": clean_items,
            "service": service,
            "drop": drop,
            "miles": round(float(order.get("miles") or 0), 2) if isinstance(order.get("miles"), (int, float)) and not isinstance(order.get("miles"), bool) and 0 <= float(order.get("miles") or 0) <= 20 else 0,
            "eta": num("eta", 240),
            "guest": {
                "name": name,
                "phone": phone,
                "email": str(guest.get("email") or "").strip()[:120],
                "google": bool(guest.get("google")),
            },
            "pay": order.get("pay") if order.get("pay") in PAYS else "efectivo",
            "paid": bool(order.get("paid")),
            "status": "nueva",
            "test": bool(order.get("test")),
            "purchaseId": str(order.get("purchaseId") or "")[:64],
            "allergy": str(order.get("allergy") or "").strip().upper()[:160],
            "kitchenSent": bool(order.get("kitchenSent")),
            "kitchenSentAt": str(order.get("kitchenSentAt") or "")[:40],
            "sub": num("sub", 500000),
            "fee": num("fee", 10000),
            "tax": num("tax", 100000),
            "total": num("total", 600000),
        }

    def do_DELETE(self):
        path = urlparse(self.path).path
        if not self._pin_ok():
            self._json(401, {"error": "clave"})
            return
        if path == "/api/orders/tests":
            with LOCK:
                before = self._read()
                rows = [row for row in before if not row.get("test")]
                removed = len(before) - len(rows)
                self._write(rows)
            _notify_orders()
            self._json(200, {"ok": True, "removed": removed})
            return
        prefix = "/api/orders/"
        if not path.startswith(prefix):
            self.send_error(404)
            return
        oid = path[len(prefix):]
        with LOCK:
            before = self._read()
            rows = [row for row in before if row.get("id") != oid]
            if len(rows) == len(before):
                self._json(404, {"error": "no está"})
                return
            self._write(rows)
        _notify_orders()
        self._json(200, {"ok": True, "id": oid})

    def _write_book(self, book):
        os.makedirs(os.path.dirname(BOOK), exist_ok=True)
        with open(BOOK, "w", encoding="utf-8") as handle:
            json.dump(book, handle, ensure_ascii=False, indent=2)
        _secure_data_file(BOOK)

    def _write(self, rows):
        os.makedirs(os.path.dirname(DATA), exist_ok=True)
        with open(DATA, "w", encoding="utf-8") as handle:
            json.dump(rows, handle, ensure_ascii=False, indent=2)
        _secure_data_file(DATA)

    def _read_chat(self):
        if not os.path.exists(CHAT):
            return []
        with open(CHAT, "r", encoding="utf-8") as handle:
            try:
                data = json.load(handle)
            except json.JSONDecodeError:
                return []
        return data if isinstance(data, list) else []

    def _write_chat(self, rows):
        os.makedirs(os.path.dirname(CHAT), exist_ok=True)
        with open(CHAT, "w", encoding="utf-8") as handle:
            json.dump(rows, handle, ensure_ascii=False, indent=2)

    def _json(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    os.chdir(ROOT)
    host = os.environ.get("SH_HOST", "0.0.0.0")
    port = int(os.environ.get("SH_PORT", "8765"))
    print("Snack Hunter house server on http://{}:{}/".format(host if host != "0.0.0.0" else "127.0.0.1", port))
    print("Cocina: http://<esta-pc>:{}/cocina.html".format(port))
    print("Caja:   http://<esta-pc>:{}/caja.html".format(port))
    ThreadingHTTPServer((host, port), Handler).serve_forever()
