import json
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse
from uuid import UUID


ROOT = Path(__file__).resolve().parent
DATA_ROOT = ROOT / "data"
CHARACTERS_DIR = DATA_ROOT / "characters"
HOMEBREW_DIR = DATA_ROOT / "homebrew"
HOME_BREW_TYPES = {"spells", "items", "monsters", "classes", "races"}
MAX_BODY_SIZE = 2 * 1024 * 1024


class SheetHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def _send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError as error:
            raise ValueError("Invalid content length.") from error
        if length < 1 or length > MAX_BODY_SIZE:
            raise ValueError("Request must contain JSON under 2 MB.")
        try:
            payload = json.loads(self.rfile.read(length))
        except (json.JSONDecodeError, UnicodeDecodeError) as error:
            raise ValueError("Request body must be valid JSON.") from error
        if not isinstance(payload, dict):
            raise ValueError("JSON record must be an object.")
        return payload

    @staticmethod
    def _safe_id(value):
        try:
            return str(UUID(value))
        except (ValueError, TypeError, AttributeError):
            raise ValueError("Record ID must be a UUID.")

    def do_GET(self):
        path = unquote(urlparse(self.path).path)
        if path == "/api/characters":
            records = []
            CHARACTERS_DIR.mkdir(parents=True, exist_ok=True)
            for record_path in sorted(CHARACTERS_DIR.glob("*.json")):
                try:
                    records.append(json.loads(record_path.read_text(encoding="utf-8")))
                except (OSError, json.JSONDecodeError):
                    continue
            self._send_json(200, records)
            return

        if path == "/api/homebrew":
            records = []
            for kind in sorted(HOME_BREW_TYPES):
                kind_dir = HOMEBREW_DIR / kind
                kind_dir.mkdir(parents=True, exist_ok=True)
                for record_path in sorted(kind_dir.glob("*.json")):
                    try:
                        records.append(json.loads(record_path.read_text(encoding="utf-8")))
                    except (OSError, json.JSONDecodeError):
                        continue
            self._send_json(200, records)
            return

        if path.startswith("/api/"):
            self.send_error(404, "Unknown API route.")
            return
        super().do_GET()

    def do_POST(self):
        path = unquote(urlparse(self.path).path)
        try:
            record = self._read_json()
            record_id = self._safe_id(record.get("id"))
            if path == "/api/characters":
                target = CHARACTERS_DIR / f"{record_id}.json"
            elif path == "/api/homebrew":
                kind = record.get("kind")
                if kind not in HOME_BREW_TYPES:
                    raise ValueError("Unknown homebrew record type.")
                record["id"] = record_id
                target = HOMEBREW_DIR / kind / f"{record_id}.json"
            else:
                self.send_error(404, "Unknown API route.")
                return
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            self._send_json(200, {"ok": True, "id": record_id, "file": target.relative_to(ROOT).as_posix()})
        except ValueError as error:
            self._send_json(400, {"error": str(error)})

    def do_DELETE(self):
        path = unquote(urlparse(self.path).path)
        character_match = re.fullmatch(r"/api/characters/([0-9a-fA-F-]{36})", path)
        homebrew_match = re.fullmatch(r"/api/homebrew/(spells|items|monsters|classes|races)/([0-9a-fA-F-]{36})", path)
        if not character_match and not homebrew_match:
            self.send_error(404, "Unknown API route.")
            return
        try:
            if character_match:
                record_id = self._safe_id(character_match.group(1))
                target = CHARACTERS_DIR / f"{record_id}.json"
            else:
                kind = homebrew_match.group(1)
                record_id = self._safe_id(homebrew_match.group(2))
                target = HOMEBREW_DIR / kind / f"{record_id}.json"
        except ValueError as error:
            self._send_json(400, {"error": str(error)})
            return
        if not target.is_file():
            self.send_error(404, "Record not found.")
            return
        target.unlink()
        self._send_json(200, {"ok": True, "id": record_id})


if __name__ == "__main__":
    CHARACTERS_DIR.mkdir(parents=True, exist_ok=True)
    HOMEBREW_DIR.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 8765), SheetHandler)
    print("D&D Character Ledger running at http://127.0.0.1:8765")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()