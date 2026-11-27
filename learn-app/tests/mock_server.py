# Giả lập API Shadowly để test chế độ tích hợp: /api/auth/session, /api/tts, /api/assess, /api/learn/ai, /learn
# Chạy: python3 tests/mock_server.py [--no-ai]   (--no-ai: AI chưa cấu hình)
import sys
NO_AI = "--no-ai" in sys.argv
import json, base64, io, wave, struct, math
from email.parser import BytesParser
from email.policy import default
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
def tone():
    b = io.BytesIO(); w = wave.open(b, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000)
    w.writeframes(b"".join(struct.pack("<h", int(3000*math.sin(i/8))) for i in range(4000))); w.close(); return base64.b64encode(b.getvalue()).decode()
TONE = tone(); LOG = []
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, body, ct="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(code); self.send_header("Content-Type", ct); self.end_headers(); self.wfile.write(data)
    def do_GET(self):
        if self.path.startswith("/api/auth/session"): return self.send(200, {"user": {"name": "Test User"}})
        if self.path.startswith("/learn"): return self.send(200, open("dist/index.html","rb").read(), "text/html")
        if self.path == "/log": return self.send(200, LOG)
        if self.path == "/api/learn/ai": return self.send(200, {"provider": None if NO_AI else "claude"})
        self.send(404, {"error": "nf"})
    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0)); raw = self.rfile.read(n)
        if self.path == "/api/tts":
            LOG.append({"tts": json.loads(raw)["text"]}); return self.send(200, {"audioBase64": TONE, "mimeType": "audio/wav", "durationMs": 250, "words": []})
        if self.path == "/api/assess":
            msg = BytesParser(policy=default).parsebytes(b"Content-Type: " + self.headers["Content-Type"].encode() + b"\r\n\r\n" + raw)
            f = {part.get_param("name", header="content-disposition"): part.get_payload(decode=True) for part in msg.iter_parts()}
            audio = f["audio"]; ref = f["referenceText"].decode(); LOG.append({"assess": ref, "wavHeader": audio[:4].decode(), "bytes": len(audio), "accent": f["accent"].decode()})
            words = [{"word": w, "accuracy": 45 if i == 2 else 92, "errorType": "Mispronunciation" if i == 2 else "None", "phonemes": []} for i, w in enumerate(ref.split())]
            return self.send(200, {"scores": {"pronunciation": 78, "accuracy": 80, "fluency": 75, "completeness": 100, "prosody": 70}, "words": words, "recognizedText": ref, "phonemeAlphabet": "IPA", "assessedAt": "now"})
        if self.path == "/api/learn/ai":
            body = json.loads(raw); t = body["task"]; LOG.append({"ai": t})
            if NO_AI: return self.send(503, {"error": "Chưa cấu hình AI"})
            if t == "enrich":
                return self.send(200, {"provider": "claude", "items": [{"input": w["en"], "en": w["en"], "ipa": "/test/", "stress": "TEST", "vi": w.get("vi") or "nghĩa AI", "exEn": f"I use {w['en']} every day.", "exVi": "Ví dụ AI."} for w in body["words"]]})
            if t == "suggest":
                return self.send(200, {"provider": "claude", "items": [{"en": f"suggested phrase {i}", "ipa": "/s/", "stress": "SUG", "vi": f"gợi ý {i}", "exEn": "Example.", "exVi": "Ví dụ.", "why": "Hữu ích."} for i in range(body.get("count", 6))]})
            if t == "grade":
                ok = body["answer"].strip().rstrip(".").lower() == body["reference"][0].strip().rstrip(".").lower()
                crit = [{"key": k, "score": m if ok else m // 2, "noteVi": "ok" if ok else "cần sửa"} for k, m in [("structure", 40), ("meaning", 20), ("grammar", 25), ("vocab", 10), ("natural", 5)]]
                sc = sum(c["score"] for c in crit)
                return self.send(200, {"provider": "claude", "verdict": "correct" if ok else "partial", "criteria": [{**c, "max": m} for c, m in zip(crit, [40, 20, 25, 10, 5])], "score": sc, "corrected": body["reference"][0], "explanationVi": "Giải thích.", "alsoAccepted": None, "mistakeTag": None if ok else "Thiếu mạo từ a/an"})
            if t == "generate":
                return self.send(200, {"provider": "claude", "items": [{"level": "Basic", "vi": f"Câu luyện thêm {i}", "answers": [f"Extra answer {i}."], "hintWords": ["extra"], "hintStructure": "S + V"} for i in range(body["count"])]})
        self.send(404, {"error": "nf"})
ThreadingHTTPServer(("127.0.0.1", 8765), H).serve_forever()
