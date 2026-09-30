"""Private CPU transcription service. No audio is retained after each request."""
import json, os, sys, tempfile, subprocess, threading, time, re, signal
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

if '--document' in sys.argv:
    source = sys.argv[-1]
    pages = []
    with tempfile.TemporaryDirectory() as folder:
        with open(source, 'rb') as f: pdf = f.read(5) == b'%PDF-'
        if pdf:
            info = subprocess.check_output(['pdfinfo', source], timeout=15).decode(errors='replace')
            count = re.search(r'Pages:\s*(\d+)', info)
            if not count or int(count.group(1)) > 10: raise ValueError('Maximum 10 pages')
            text = subprocess.check_output(['pdftotext', '-layout', source, '-'], timeout=30).decode(errors='replace')
            if len(text.strip()) >= 40:
                pages = [{'page': i+1, 'text': t.strip()} for i,t in enumerate(text.split('\f')) if t.strip()]
            else:
                subprocess.run(['pdftoppm','-r','120','-png',source,folder+'/page'],check=True,timeout=60)
        else:
            subprocess.run(['cp',source,folder+'/page-1'],check=True)
        if not pages:
            for i,name in enumerate(sorted(os.listdir(folder))):
                text = subprocess.check_output(['tesseract',folder+'/'+name,'stdout','-l','tur+eng'],stderr=subprocess.DEVNULL,timeout=30).decode(errors='replace')
                pages.append({'page': i+1, 'text': text.strip()})
    print(json.dumps({'text':'\n\n'.join('[Sayfa %s]\n%s'%(p['page'],p['text']) for p in pages)[:10000], 'pages':pages[:10]},ensure_ascii=False))
    sys.exit()

if '--transcribe' in sys.argv:
    from faster_whisper import WhisperModel
    from faster_whisper.audio import decode_audio
    audio = decode_audio(sys.argv[-1], sampling_rate=16000)
    if len(audio) > 16000 * 600:
        raise ValueError('Maximum 10 minutes')
    model = WhisperModel(os.environ.get('WHISPER_MODEL', 'small'), device='cpu', compute_type='int8', cpu_threads=2, download_root='/opt/nwcrm-audio-models')
    segments, info = model.transcribe(audio, language='tr', beam_size=3, vad_filter=True, condition_on_previous_text=False)
    print(json.dumps({'text': ' '.join(s.text.strip() for s in segments), 'duration': len(audio)/16000}, ensure_ascii=False))
    sys.exit()

jobs, lock = {}, threading.Lock()
def kill(p):
    if p and p.poll() is None:
        try: os.killpg(p.pid, signal.SIGKILL)
        except ProcessLookupError: pass
class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args): pass
    def reply(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(data))); self.end_headers()
        try: self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError): pass
    def allowed(self):
        return self.client_address[0] in ('127.0.0.1', '10.10.10.10')
    def do_GET(self):
        self.reply(200 if self.allowed() else 403, {'service': 'nwcrm-audio', 'maxMinutes': 10})
    def do_DELETE(self):
        if not self.allowed(): return self.reply(403, {})
        key = self.path.split('/')[-1]
        with lock:
            job = jobs.get(key)
            if job:
                job['cancelled'] = True
                kill(job['process'])
        self.reply(200, {'cancelled': bool(job)})
    def do_POST(self):
        if not self.allowed(): return self.reply(403, {})
        key = self.path.split('/')[-1]
        if not re.fullmatch(r'[a-f0-9-]{36}', key): return self.reply(400, {})
        try: size = int(self.headers.get('Content-Length', '0'))
        except ValueError: return self.reply(400, {})
        if not 0 < size <= 25*1024*1024: return self.reply(413, {'error': 'En fazla 25 MB dosya yükleyin.'})
        with lock:
            if jobs: return self.reply(429, {'error': 'Başka bir dosya işleniyor. Birazdan deneyin.'})
            jobs[key] = {'process': None, 'cancelled': False}
        try:
            self.connection.settimeout(30)
            with tempfile.NamedTemporaryFile(suffix='.audio') as f:
                content = self.rfile.read(size)
                if len(content) != size: return self.reply(400, {})
                f.write(content); f.flush()
                with lock:
                    if jobs[key]['cancelled']: return self.reply(409, {'error': 'İşlem iptal edildi.'})
                    p = subprocess.Popen([sys.executable, __file__, '--document' if self.path.startswith('/document/') else '--transcribe', f.name], stdout=subprocess.PIPE, stderr=subprocess.PIPE, start_new_session=True)
                    jobs[key]['process'] = p
                try:
                    out, _ = p.communicate(timeout=480)
                    if p.returncode: return self.reply(422, {'error': 'Dosya çözümlenemedi veya işlem iptal edildi. En fazla 10 dakika ses ya da 10 sayfa belge kullanın.'})
                    self.reply(200, json.loads(out))
                except subprocess.TimeoutExpired:
                    kill(p); p.communicate(); self.reply(504, {'error': 'Dosya çözümleme süresi doldu.'})
        except Exception:
            self.reply(400, {'error': 'Dosya okunamadı.'})
        finally:
            with lock: jobs.pop(key, None)
ThreadingHTTPServer(('0.0.0.0', 11436), Handler).serve_forever()
