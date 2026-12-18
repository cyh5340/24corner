"""Capture a short Corner 24 gameplay clip with headless Edge and CDP."""

import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import wave
from pathlib import Path

import numpy as np
import requests
import websocket
from PIL import Image, ImageDraw, ImageFont

sys.stdout.reconfigure(encoding="utf-8")


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "promo"
FRAMES = OUT / ".frames"
EDGE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
PORT = 9237
FPS = 12
SCALE = 1.25
WIDTH, HEIGHT = 1600, 900
FONT = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 43)
FONT_BIG = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 63)

HOOK = r"""
window.__promo = {
  start(name){ const button=document.querySelector(`[data-shift="${name}"]`);button.scrollIntoView({block:'center'});button.click() },
  pause(){ document.querySelector('#pause-game').click() },
  status(){ return {mode, running, player:player?.state, path:player?.path?.length, product:!!shelfFocus?.mesh,
    basket:player?.basket?.map(x=>x.n),owned:player?.owned?.map(x=>({name:x.it.n,state:x.st})),
    checkout:!!pco,scanned:pco?.scanned,spot:spot?.self,steep:player?.cur?.el,
    queue:queue.length,served:stats.served,challengeTime,session:sess?.phase} },
  startRush(){
    if(this.rushTimer)return;
    this.rushTimer=setInterval(()=>{
      if(mode!=='challenge'||!running||!sess)return;
      const s=sess,click=(selector)=>document.querySelector('#counter '+selector)?.click();
      if(s.phase==='scan'){
        if(s.needId&&!s.idDone){click('[data-a="id"]');click('[data-a="idok"]');return}
        const unscanned=document.querySelector('#counter [data-a="scan"]:not(:disabled)');
        if(unscanned){unscanned.click();return}
        if(s.lines.some(l=>l.ht>0))return;
        if(s.invWant==='carrier')click('[data-a="inv"][data-v="carrier"]');
        click(`[data-a="pay"][data-m="${s.pay}"]`);
      }else if(s.phase==='card')click('[data-a="tap"]');
      else if(s.phase==='change'){
        const due=s.cash-s.T,remaining=due-s.given;
        if(remaining>0){const d=[500,100,50,10,5,1].find(v=>v<=remaining);click(`[data-a="coin"][data-d="${d}"]`)}
        else click('[data-a="give"]');
      }else if(s.phase==='oops')click('[data-a="reprint"]');
    },650);
  },
  pickNoodle(){ const cat=CATS.find(c=>c.id==='noodle');const mesh=cat.meshes.find(m=>m.visible&&m.userData.it.n==='台酒 花雕雞麵')||cat.meshes.find(m=>m.visible&&isNood(m.userData.it));
    if(!mesh)return 'no visible noodle';goProduct(cat,mesh);return mesh.userData.it.n },
  addProduct(){ document.querySelector('#shelf-focus [data-focus="add"]')?.click() },
  joinQueue(){ pJoinQ() },
  async pay(){ if(!pco||pco.scanned<player.basket.length)return false;
    document.querySelector('#basket [data-o="chop"][data-v="y"]')?.click();
    await new Promise(resolve=>setTimeout(resolve,250));
    document.querySelector('#basket [data-o="pay"][data-v="card"]')?.click();
    await new Promise(resolve=>setTimeout(resolve,250));
    document.querySelector('#basket [data-o="paynow"]')?.click();
    await new Promise(resolve=>setTimeout(resolve,250));return player.owned.length>0 },
  water(){ waterFor(0) },
  unlock(){ document.querySelector('#shelfv [data-s="unlock"]')?.click() },
  pourStart(){ document.querySelector('#shelfv [data-s="pour"]')?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:99,pointerType:'mouse'})) },
  pourEnd(){ window.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:99,pointerType:'mouse'})) },
  peek(){ document.querySelector('#shelfv [data-c="peek"]')?.click() },
  eat(){ document.querySelector('#shelfv [data-c="eat"]')?.click() }
};
"""


class CDP:
    def __init__(self, url):
        self.ws = websocket.create_connection(url, timeout=60, suppress_origin=True)
        self.next_id = 0

    def call(self, method, params=None):
        self.next_id += 1
        ident = self.next_id
        self.ws.send(json.dumps({"id": ident, "method": method, "params": params or {}}))
        while True:
            reply = json.loads(self.ws.recv())
            if reply.get("id") != ident:
                continue
            if "error" in reply:
                raise RuntimeError(f"CDP {method}: {reply['error']}")
            return reply.get("result", {})

    def js(self, expression):
        result = self.call("Runtime.evaluate", {"expression": expression, "returnByValue": True,
                                                 "awaitPromise": True})
        if "exceptionDetails" in result:
            raise RuntimeError(result["exceptionDetails"].get("text", expression))
        return result.get("result", {}).get("value")

    def screenshot(self):
        result = self.call("Page.captureScreenshot", {"format": "jpeg", "quality": 94,
                                                      "optimizeForSpeed": True})
        return base64.b64decode(result["data"])


def wait_for(cdp, predicate, label, timeout=35):
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        state = cdp.js("__promo.status()")
        if predicate(state):
            print(label, state, flush=True)
            return state
        time.sleep(0.3)
    raise RuntimeError(f"Timed out waiting for {label}: {cdp.js('__promo.status()')}")


def capture(cdp, name, seconds, interval=0.25):
    directory = FRAMES / name
    directory.mkdir(parents=True, exist_ok=True)
    for old in directory.glob("*.jpg"):
        old.unlink()
    count = max(1, round(seconds / interval))
    for i in range(count):
        start = time.monotonic()
        (directory / f"{i:03d}.jpg").write_bytes(cdp.screenshot())
        time.sleep(max(0, interval - (time.monotonic() - start)))
    print("captured", name, count, flush=True)


def sampled(name, count, start=0, end=None):
    files = sorted((FRAMES / name).glob("*.jpg"))[start:end]
    if not files:
        raise RuntimeError(f"No frames for {name}")
    if count == 1:
        return [files[len(files) // 2]]
    return [files[round(i * (len(files) - 1) / (count - 1))] for i in range(count)]


def paint(path, title=None, large=False, rewind=False, zoom=False):
    with Image.open(path) as source:
        im = source.convert("RGB")
    def box(x0, y0, x1, y1):
        return tuple(round(v * SCALE) for v in (x0, y0, x1, y1))

    if zoom == "counter":
        full = im
        im = Image.new("RGB", (WIDTH, HEIGHT), "#101925")
        im.paste(full.crop(box(80, 70, 720, 430)).resize(box(0, 0, 900, 720)[2:], Image.Resampling.LANCZOS), (0, 0))
        im.paste(full.crop(box(920, 0, 1280, 720)).resize(box(0, 0, 380, 720)[2:], Image.Resampling.LANCZOS), (round(900 * SCALE), 0))
        im.paste(full.crop(box(0, 0, 690, 70)).resize(box(0, 0, 900, 91)[2:], Image.Resampling.LANCZOS), (0, 0))
    elif zoom:
        im = im.crop(box(80, 150, 720, 510)).resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)
    if title:
        draw = ImageDraw.Draw(im, "RGBA")
        font = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", round((63 if large else 43) * SCALE))
        box = draw.textbbox((0, 0), title, font=font)
        width = box[2] - box[0]
        x = (im.width - width) // 2
        y = (im.height - round(85 * SCALE)) // 2 if large else round(79 * SCALE)
        pad = round((20 if large else 14) * SCALE)
        draw.rounded_rectangle((x - pad, y - 9, x + width + pad, y + box[3] + pad),
                               radius=round(16 * SCALE), fill=(10, 20, 29, 218))
        draw.text((x, y), title, font=font, fill=(255, 255, 255, 255),
                  stroke_width=1, stroke_fill=(0, 0, 0, 255))
    if rewind:
        draw = ImageDraw.Draw(im, "RGBA")
        draw.rectangle((0, 0, im.width, im.height), fill=(15, 37, 45, 75))
    return im


def compose():
    final = FRAMES / "final"
    final.mkdir(exist_ok=True)
    for old in final.glob("*.png"):
        old.unlink()
    timeline = []
    marks = {}

    def add(name, seconds, text=None, large=False, zoom=False, start=0, end=None):
        marks[name] = len(timeline) / FPS
        timeline.extend((path, text, large, False, zoom) for path in sampled(name, round(seconds * FPS), start, end))

    add("enter", 1.5, "POV: just one snack", start=1)
    add("walk", 0.6, start=0, end=4)
    add("product", 0.9)
    add("checkout", 0.9)
    add("water", 1.5, "...and now it's dinner")
    add("seat", 1.3)
    add("peek", 0.9)
    add("eat", 2.2, "Worth it.")

    for i, (path, text, large, reverse, zoom) in enumerate(timeline):
        paint(path, text, large, reverse, zoom).save(final / f"{i:04d}.png")
    print("composed", len(timeline), "frames", len(timeline) / FPS, "seconds", flush=True)
    create_soundtrack(len(timeline) / FPS, marks)
    shutil.copyfile(final / f"{len(timeline)-1:04d}.png", OUT / "corner24-latest-hq-poster.png")
    return len(timeline)


def create_soundtrack(duration, marks):
    rate = 44100
    sound = np.zeros((int((duration + 0.3) * rate), 2), dtype=np.float32)
    rng = np.random.default_rng(24)

    def mix(start, signal, pan=0):
        start = max(0, int(start * rate))
        length = min(len(signal), len(sound) - start)
        if length <= 0:
            return
        sound[start:start + length, 0] += signal[:length] * (1 - max(0, pan))
        sound[start:start + length, 1] += signal[:length] * (1 + min(0, pan))

    def tone(start, length, high, low=None, volume=0.12, pan=0):
        n = max(1, int(length * rate))
        freq = np.linspace(high, high if low is None else low, n)
        phase = 2 * np.pi * np.cumsum(freq) / rate
        envelope = np.sin(np.linspace(0, np.pi, n)) ** 0.6
        mix(start, (np.sin(phase) + 0.22 * np.sin(2 * phase)) * envelope * volume, pan)

    def noise(start, length, volume=0.1, smooth=8, pan=0):
        n = max(1, int(length * rate))
        raw = rng.standard_normal(n).astype(np.float32)
        if smooth > 1:
            raw = np.convolve(raw, np.ones(smooth) / smooth, mode="same")
        envelope = np.sin(np.linspace(0, np.pi, n)) ** 0.7
        mix(start, raw * envelope * volume, pan)

    def entrance_chime(start, volume, pan=0):
        # The same descending pair as the game's SFX.chime() door greeting.
        tone(start, 0.50, 1319, volume=volume, pan=pan)
        tone(start + 0.28, 0.80, 1047, volume=volume * 0.9, pan=pan)

    # Original, bouncy game-meme cue: toy bass, clipped offbeat chords and little percussion.
    noise(0, duration, 0.012, smooth=48)
    beat = 60 / 124
    bass = (196, 196, 220, 196, 174, 174, 164, 147)
    melody = (784, 988, 1175, 988, 698, 784, 880, 659)
    for i, t in enumerate(np.arange(0, duration, beat)):
        tone(float(t), 0.16, bass[i % len(bass)], volume=0.13)
        noise(float(t), 0.055, 0.14, smooth=4)
        noise(float(t + beat / 2), 0.035, 0.065, smooth=2, pan=0.2)
        tone(float(t + beat / 2), 0.10, melody[i % len(melody)], volume=0.055, pan=0.22)
    entrance_chime(marks["enter"] + 0.08, 0.20, pan=0.15)
    noise(marks["enter"] + 0.02, 0.30, 0.10, smooth=8, pan=-0.15)
    for t in np.arange(marks["walk"] + 0.1, marks["product"], 0.38):
        noise(float(t), 0.085, 0.07, smooth=14, pan=-0.25)
    tone(marks["product"] + 0.1, 0.22, 650, 950, 0.11)
    tone(marks["checkout"] + 0.25, 0.09, 1100, 850, 0.15)
    tone(marks["checkout"] + 0.42, 0.09, 1200, 1000, 0.10)
    noise(marks["water"] + 0.08, 1.3, 0.32, smooth=5, pan=0.25)
    for t in np.arange(marks["water"] + 0.15, marks["seat"], 0.18):
        tone(float(t), 0.035, 400, 270, 0.035, pan=0.25)
    tone(marks["peek"] + 0.08, 0.16, 520, 760, 0.10)
    noise(marks["eat"] + 0.5, 0.55, 0.16, smooth=12, pan=-0.2)
    tone(marks["eat"] + 0.55, 0.45, 530, 240, 0.09, pan=-0.2)
    for j, pitch in enumerate((784, 988, 1175)):
        tone(marks["eat"] + 1.35 + j * 0.12, 0.3, pitch, volume=0.055)

    peak = float(np.max(np.abs(sound)))
    if peak > 0.88:
        sound *= 0.88 / peak
    pcm = (sound * 32767).astype("<i2")
    target = OUT / "corner24-latest-hq-soundtrack.wav"
    with wave.open(str(target), "wb") as wav:
        wav.setnchannels(2)
        wav.setsampwidth(2)
        wav.setframerate(rate)
        wav.writeframes(pcm.tobytes())
    print("soundtrack", target.stat().st_size, "bytes", flush=True)


def encode(cdp, frame_count):
    # All frames are local files. This avoids sending a large video through CDP.
    page = OUT / ".encode.html"
    page.write_text(f"""<!doctype html><meta charset='utf-8'><canvas id='screen' width='{WIDTH}' height='{HEIGHT}'></canvas>
<script>
window.encode = async () => {{
  const c=document.querySelector('#screen'),g=c.getContext('2d'),video=c.captureStream({FPS});
  const sound=new Audio('corner24-latest-hq-soundtrack.wav'),audioContext=new AudioContext();
  const destination=audioContext.createMediaStreamDestination();
  audioContext.createMediaElementSource(sound).connect(destination);
  await audioContext.resume();
  const stream=new MediaStream([...video.getVideoTracks(),...destination.stream.getAudioTracks()]);
  const recorder=new MediaRecorder(stream,{{mimeType:'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',videoBitsPerSecond:16000000,audioBitsPerSecond:192000}}),parts=[];
  recorder.ondataavailable=e=>parts.push(e.data);
  const stopped=new Promise(resolve=>recorder.onstop=resolve);
  recorder.start();await sound.play();
  const started=performance.now();
  for(let i=0;i<{frame_count};i++){{
    const img=new Image();img.src='.frames/final/'+String(i).padStart(4,'0')+'.png';
    await img.decode();g.drawImage(img,0,0,{WIDTH},{HEIGHT});
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,started+(i+1)*1000/{FPS}-performance.now())));
  }}
  recorder.stop();sound.pause();await stopped;
  const blob=new Blob(parts,{{type:'video/mp4'}});
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);
  link.download='corner24-latest-hq.mp4';document.body.append(link);link.click();
    return {{bytes:blob.size,type:blob.type,audioTracks:stream.getAudioTracks().length}};
}};
</script>""", encoding="utf-8")
    output = OUT / "corner24-latest-hq.mp4"
    output.unlink(missing_ok=True)
    cdp.call("Browser.setDownloadBehavior", {"behavior": "allow", "downloadPath": str(OUT)})
    cdp.call("Page.navigate", {"url": page.as_uri()})
    time.sleep(1)
    info = cdp.js("encode()")
    print("encoded", info, flush=True)
    end = time.monotonic() + 30
    while time.monotonic() < end:
        if output.exists() and output.stat().st_size == info["bytes"]:
            return output
        time.sleep(0.2)
    raise RuntimeError("MP4 download did not finish")


def encode_only():
    count = len(list((FRAMES / "final").glob("*.png")))
    if not count:
        raise RuntimeError("No composed frames to encode")
    profile = tempfile.mkdtemp(prefix="corner-encode-")
    edge = subprocess.Popen([str(EDGE), "--headless=new", f"--remote-debugging-port={PORT}",
                             "--remote-allow-origins=*", "--allow-file-access-from-files",
                             "--autoplay-policy=no-user-gesture-required", "--no-first-run",
                             f"--user-data-dir={profile}", "about:blank"],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                            creationflags=subprocess.CREATE_NO_WINDOW)
    cdp = None
    try:
        for _ in range(70):
            try:
                pages = requests.get(f"http://127.0.0.1:{PORT}/json", timeout=0.4).json()
                page = next(p for p in pages if p.get("type") == "page")
                break
            except Exception:
                time.sleep(0.2)
        else:
            raise RuntimeError("Browser debugger unavailable")
        cdp = CDP(page["webSocketDebuggerUrl"])
        output = encode(cdp, count)
        print("VIDEO", output, output.stat().st_size, flush=True)
    finally:
        if cdp:
            cdp.ws.close()
        edge.terminate()


def main():
    OUT.mkdir(exist_ok=True)
    FRAMES.mkdir(exist_ok=True)
    late_only = "--late-only" in sys.argv
    early_only = "--early-only" in sys.argv
    original = (ROOT / "index.html").read_text(encoding="utf-8")
    marker = "requestAnimationFrame(loop);\n}\n</script>"
    if marker not in original:
        raise RuntimeError("Game script insertion point changed")
    capture_page = ROOT / ".promo-capture.html"
    capture_page.write_text(original.replace(marker, HOOK + marker), encoding="utf-8")
    profile = tempfile.mkdtemp(prefix="corner-video-")
    edge = subprocess.Popen([str(EDGE), "--headless=new", f"--remote-debugging-port={PORT}",
                             "--remote-allow-origins=*", "--allow-file-access-from-files",
                             "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required", "--no-first-run", "--no-default-browser-check",
                             "--disable-background-timer-throttling", f"--user-data-dir={profile}",
                             capture_page.as_uri()], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                            creationflags=subprocess.CREATE_NO_WINDOW)
    cdp = None
    try:
        for _ in range(70):
            try:
                pages = requests.get(f"http://127.0.0.1:{PORT}/json", timeout=0.4).json()
                page = next(p for p in pages if p.get("type") == "page")
                break
            except Exception:
                time.sleep(0.2)
        else:
            raise RuntimeError("Browser debugger unavailable")
        cdp = CDP(page["webSocketDebuggerUrl"])
        cdp.call("Emulation.setDeviceMetricsOverride", {"width": 1280, "height": 720,
                                                        "deviceScaleFactor": SCALE, "mobile": False})
        end = time.monotonic() + 30
        while time.monotonic() < end:
            try:
                if cdp.js("!!window.__promo"):
                    break
            except RuntimeError:
                pass
            time.sleep(0.3)
        else:
            raise RuntimeError("Game did not load")

        cdp.js("__promo.start('cust-pm')")
        if not late_only:
            capture(cdp, "enter", 3.0)
        else:
            time.sleep(3.0)
        wait_for(cdp, lambda s: s["player"] == "walk" and not s["path"], "player entered")
        print("selected", ascii(cdp.js("__promo.pickNoodle()")), flush=True)
        if not late_only:
            capture(cdp, "walk", 3.0)
        wait_for(cdp, lambda s: s["product"], "noodle preview")
        if not late_only:
            capture(cdp, "product", 1.0)
        cdp.js("__promo.addProduct();__promo.joinQueue()")
        wait_for(cdp, lambda s: s["checkout"] and s["scanned"] >= len(s["basket"]), "checkout ready")
        if not late_only:
            capture(cdp, "checkout", 0.8)
        if not cdp.js("__promo.pay()"):
            raise RuntimeError("Noodle payment did not complete")
        cdp.js("__promo.water()")
        wait_for(cdp, lambda s: s.get("spot") == "water" and s["player"] == "walk", "hot water")
        cdp.js("__promo.unlock();__promo.pourStart()")
        if not late_only:
            capture(cdp, "water", 1.9)
        else:
            time.sleep(1.9)
        cdp.js("__promo.pourEnd()")
        if early_only:
            return
        wait_for(cdp, lambda s: s["player"] in ("toseat", "steep"), "headed to seat")
        capture(cdp, "seat", 2.0)
        wait_for(cdp, lambda s: s["player"] == "steep", "noodles steeping")
        time.sleep(6.5)
        cdp.js("__promo.peek()")
        capture(cdp, "peek", 0.8)
        cdp.js("__promo.eat()")
        wait_for(cdp, lambda s: s["player"] == "eating", "eating noodles")
        capture(cdp, "eat", 2.0)
        if late_only:
            return

        count = compose()
        output = encode(cdp, count)
        print("VIDEO", output, output.stat().st_size, flush=True)
    finally:
        if cdp:
            cdp.ws.close()
        edge.terminate()
        capture_page.unlink(missing_ok=True)


if __name__ == "__main__":
    if "--encode-only" in sys.argv:
        encode_only()
    elif "--compose-only" in sys.argv:
        compose()
    elif "--early-only" in sys.argv or "--late-only" in sys.argv:
        main()
    else:
        # Keep the graphics browser fresh for each capture leg and for encoding.
        for step in ("--early-only", "--late-only", "--compose-only", "--encode-only"):
            subprocess.run([sys.executable, __file__, step], check=True)
