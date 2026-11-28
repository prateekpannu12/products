#!/usr/bin/env python3
"""Render a vertical 1080x1920 Short MP4 from voiceover audio, with MULTIPLE slides
and moving captions.

v2 (Nov 18): one slide per beat, each slide slowly zooms in (Ken Burns), and the
caption for that beat slides up from the bottom as the beat starts.

Usage:
  render_short.py --audio in.mp3 --output out.mp4 --kicker TEXT
    --slides "Slide 1 headline || Slide 2 headline || Slide 3 headline"
    --captions "Caption for beat 1 || Caption for beat 2 || Caption for beat 3"
    --footer TEXT
  --slides / --captions are optional: without them it falls back to the old
  single-slide behaviour (--hook + --stats).
"""
import argparse, math, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageEnhance

W, H = 1080, 1920
BG = (11, 18, 32)
ACCENT = (250, 204, 21)   # yellow
WHITE = (255, 255, 255)
MUTED = (148, 163, 184)
CARD = (30, 41, 59)
FONT_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

# One background per slide: dark saturated gradients so white text stays
# readable, accent colour changes with the slide. (top, bottom, accent)
PALETTES = [
    ((11, 18, 32), (20, 32, 64), (250, 204, 21)),    # navy / yellow
    ((6, 50, 60), (10, 90, 95), (45, 212, 191)),     # deep teal / teal
    ((46, 16, 101), (88, 28, 135), (216, 180, 254)), # deep purple / lavender
    ((69, 10, 10), (127, 29, 29), (252, 165, 165)),  # deep crimson / coral
    ((20, 50, 20), (22, 101, 52), (134, 239, 172)),  # deep green / mint
]

def font(size, bold=True):
    return ImageFont.truetype(FONT_B if bold else FONT_R, size)

def wrap(draw, text, fnt, max_w):
    words = text.split()
    lines, cur = [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=fnt) <= max_w:
            cur = t
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines

def audio_duration(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                        "format=duration", "-of", "csv=p=0", path],
                       capture_output=True, text=True)
    return float(r.stdout.strip())

def _pattern_overlay(idx):
    """Subtle low-contrast pattern, one style per slide index."""
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    style = idx % 5
    if style == 0:  # dotted grid
        for x in range(70, W, 110):
            for y in range(70, H, 110):
                d.ellipse([x, y, x + 14, y + 14], fill=(255, 255, 255, 22))
    elif style == 1:  # diagonal lines
        for k in range(-H, W + H, 130):
            d.line([(k, 0), (k + H, H)], fill=(255, 255, 255, 16), width=6)
    elif style == 2:  # big faint rings
        for cx, cy, r in [(W - 150, 420, 320), (180, H - 500, 260), (W // 2, 260, 180)]:
            d.ellipse([cx - r, cy - r, cx + r, cy + r],
                      outline=(255, 255, 255, 22), width=10)
    elif style == 3:  # plus signs
        for x in range(90, W, 170):
            for y in range(90, H, 170):
                d.line([(x - 16, y), (x + 16, y)], fill=(255, 255, 255, 24), width=6)
                d.line([(x, y - 16), (x, y + 16)], fill=(255, 255, 255, 24), width=6)
    else:  # diagonal stripes
        for k in range(-H, W + H, 260):
            d.polygon([(k, 0), (k + 90, 0), (k + 90 + H, H), (k + H, H)],
                      fill=(255, 255, 255, 12))
    return ov


def _photo_bg(path, w, h):
    """3D photo background (opt-in --backgrounds): cover-crop to (w, h),
    darken uniformly, then shade darker at top and bottom where the
    kicker/headline and dots/footer sit, so white text stays readable."""
    im = Image.open(path).convert("RGB")
    im = ImageOps.fit(im, (w, h), Image.LANCZOS)
    im = ImageEnhance.Brightness(im).enhance(0.5)
    ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    for y in range(h):
        t = y / max(h - 1, 1)
        if t < 0.45:
            a = 140 - (140 - 60) * (t / 0.45)
        elif t < 0.70:
            a = 60
        else:
            a = 60 + (150 - 60) * ((t - 0.70) / 0.30)
        od.line([(0, y), (w, y)], fill=(0, 0, 0, int(a)))
    return Image.alpha_composite(im.convert("RGBA"), ov).convert("RGB")


def slide_image(text, kicker, footer, idx, total, png, bg=None, subliminal="",
                watermark=True):
    top, bottom, accent = PALETTES[idx % len(PALETTES)]
    if bg:
        # 3D photo background (opt-in --backgrounds): replaces the gradient
        img = _photo_bg(bg, W, H)
    else:
        # vertical gradient background
        grad = Image.new("RGB", (1, H))
        px = grad.load()
        for y in range(H):
            t = y / max(H - 1, 1)
            px[0, y] = tuple(int(top[c] + (bottom[c] - top[c]) * t) for c in range(3))
        img = grad.resize((W, H))
        img = Image.alpha_composite(img.convert("RGBA"), _pattern_overlay(idx)).convert("RGB")
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 14], fill=accent)
    if watermark:
        d.text((80, 110), kicker, font=font(44), fill=accent)
    y = 230
    for line in wrap(d, text, font(88), W - 160):
        d.text((80, y), line, font=font(88), fill=WHITE)
        y += 112
    if subliminal:
        # faint, small affirmation line (opt-in --subliminals): visible if
        # you look, not shouting — low alpha on its own overlay layer
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        sf2 = font(40, bold=False)
        sl = wrap(od, subliminal, sf2, W - 200)
        if sl:
            # draw ALL wrapped lines (Nov 21 fix: the decree line wrapped
            # to two lines and only sl[0] was drawn, dropping "asking.")
            y0 = 1050
            for ln in sl:
                lw = od.textlength(ln, font=sf2)
                od.text(((W - lw) / 2, y0), ln, font=sf2,
                        fill=(255, 255, 255, 85))
                y0 += 52
        img = Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB")
        d = ImageDraw.Draw(img)
    # slide dots
    dot_y = H - 240
    for i in range(total):
        x = 80 + i * 46
        r = 12 if i == idx else 9
        d.ellipse([x, dot_y, x + 2 * r, dot_y + 2 * r],
                  fill=accent if i == idx else (148, 163, 184))
    if watermark:
        d.text((80, H - 140), footer, font=font(36, bold=False), fill=MUTED)
    img.save(png)
    return png

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--audio", required=True)
    p.add_argument("--output", required=True)
    p.add_argument("--kicker", default="MARKET NEWS")
    p.add_argument("--hook", default="")
    p.add_argument("--stats", default="")
    p.add_argument("--slides", default="")
    p.add_argument("--captions", default="")
    p.add_argument("--backgrounds", default="",
                   help="OPT-IN (Nov 20 calm batch): 3D photo backgrounds, "
                        "'bg1.png || bg2.png || ...' — one per slide, cycled. "
                        "Replaces the gradient background; images are darkened "
                        "for text legibility. Default (no flag) keeps gradients.")
    p.add_argument("--subliminals", default="",
                   help="OPT-IN (Nov 20 calm batch): faint affirmation lines, "
                        "'a1 || a2 || ...' — one per slide, cycled. Drawn "
                        "small and low-contrast (alpha 85) in the open middle "
                        "of the slide. Default (no flag) draws nothing.")
    p.add_argument("--no-captions", action="store_true",
                   help="OPT-IN (Nov 20 calm batch): drop the drawtext caption "
                        "overlay entirely. --captions are still used for the "
                        "word-count duration split, but nothing is drawn. "
                        "Default (no flag) keeps captions.")
    p.add_argument("--footer", default="Not financial advice")
    p.add_argument("--no-watermark", action="store_true",
                   help="OPT-IN (Nov 20 Sweet Romance polish): do not draw the "
                        "kicker (top) or footer (bottom) channel-name text on "
                        "any slide. Default (no flag) keeps them — the Daily "
                        "Close cron builds must stay watermarked.")
    a = p.parse_args()

    if a.slides:
        slides = [s.strip() for s in a.slides.split("||") if s.strip()]
    else:
        slides = [a.hook] if a.hook else ["The Daily Close"]
        if a.stats:
            slides.append(" ".join(s.strip() for s in a.stats.split(";") if s.strip()))
    if a.captions:
        captions = [c.strip() for c in a.captions.split("||") if c.strip()]
    else:
        captions = slides[:]
    if len(captions) < len(slides):
        captions += [""] * (len(slides) - len(captions))
    captions = captions[:len(slides)]
    if a.backgrounds:
        backgrounds = [s.strip() for s in a.backgrounds.split("||") if s.strip()]
    else:
        backgrounds = []
    if a.subliminals:
        subliminals = [s.strip() for s in a.subliminals.split("||") if s.strip()]
    else:
        subliminals = []

    total_dur = audio_duration(a.audio)
    # split duration by caption word count (spoken pace), min 2.5s per slide
    weights = [max(len(c.split()), 6) for c in captions]
    wsum = sum(weights)
    durs = [max(2.5, total_dur * w / wsum) for w in weights]
    scale = total_dur / sum(durs)
    durs = [d * scale for d in durs]

    # Frame-quantized segment lengths (Nov 21 audio-cut fix): each segment is
    # rendered from a still image, so its real length is a whole number of
    # frames at 30 fps. Flooring each duration separately (int(dur*30)) lost
    # up to one frame per segment, and the final mux's -shortest then trimmed
    # the AUDIO tail to the shorter video. Cumulative rounding keeps every
    # slide boundary within half a frame of its audio boundary, and a +0.5s
    # margin on the last slide guarantees the video outlives the audio, so
    # -shortest trims video only and the full narration plays to the end.
    FPS = 30
    seg_frames = []
    cum = 0.0
    for d in durs:
        f = max(30, round((cum + d) * FPS) - round(cum * FPS))
        seg_frames.append(f)
        cum += f / FPS
    seg_frames[-1] += 15  # +0.5s tail margin on the last slide
    seg_durs = [f / FPS for f in seg_frames]

    tmp = tempfile.mkdtemp(prefix="slides_")
    seg_files = []
    for i, (slide, cap, dur) in enumerate(zip(slides, captions, seg_durs)):
        png = os.path.join(tmp, f"slide{i}.png")
        slide_image(slide, a.kicker, a.footer, i, len(slides), png,
                    bg=backgrounds[i % len(backgrounds)] if backgrounds else None,
                    subliminal=subliminals[i % len(subliminals)] if subliminals else "",
                    watermark=not a.no_watermark)
        frames = seg_frames[i]
        seg = os.path.join(tmp, f"seg{i}.mp4")
        vf = (
            f"zoompan=z='min(zoom+0.0012,1.12)':d={frames}:"
            f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=30"
        )
        if not a.no_captions:
            cap_file = os.path.join(tmp, f"cap{i}.txt")
            # wrap caption to ~26 chars/line for the drawtext box; auto-fit the
            # font down for long captions so the box never covers the dots/footer
            fs = 52
            wrapped = []
            probe = Image.new("RGB", (W, H))
            pd = ImageDraw.Draw(probe)
            for line in wrap(pd, cap, font(fs), W - 200):
                wrapped.append(line)
            if len(wrapped) > 5:
                fs = 44
                wrapped = []
                for line in wrap(pd, cap, font(fs), W - 200):
                    wrapped.append(line)
            if len(wrapped) > 7:
                fs = 38
                wrapped = []
                for line in wrap(pd, cap, font(fs), W - 200):
                    wrapped.append(line)
            with open(cap_file, "w") as f:
                # drawtext drops any text containing a bare % ("Stray %") and
                # %% in a textfile still leaves a stray % after expansion, so
                # spell it out instead: 103% -> 103 percent
                f.write("\n".join(wrapped).replace("%", " percent"))
            box_h = len(wrapped) * int(fs * 1.25) + 52
            y_final = 170 + box_h
            vf += (
                f",drawtext=fontfile={FONT_B}:textfile='{cap_file}':fontsize={fs}:"
                f"fontcolor=white:x=(w-text_w)/2:y='h-{y_final}+140*exp(-3*t)':"
                f"box=1:boxcolor=black@0.55:boxborderw=26"
            )
        cmd = ["ffmpeg", "-y", "-i", png, "-vf", vf, "-t", f"{dur:.2f}",
               "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", seg]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode != 0:
            print(r.stderr[-3000:], file=sys.stderr)
            sys.exit(r.returncode)
        seg_files.append(seg)

    # concat segments + audio
    inputs = []
    for s in seg_files:
        inputs += ["-i", s]
    inputs += ["-i", a.audio]
    n = len(seg_files)
    filt = "".join(f"[{i}:v]" for i in range(n)) + f"concat=n={n}:v=1:a=0[v]"
    cmd = ["ffmpeg", "-y"] + inputs + ["-filter_complex", filt,
           "-map", "[v]", "-map", f"{n}:a", "-c:v", "libx264",
           "-c:a", "aac", "-b:a", "192k", "-pix_fmt", "yuv420p",
           "-r", "30", "-shortest", "-movflags", "+faststart", a.output]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stderr[-3000:], file=sys.stderr)
        sys.exit(r.returncode)
    print(f"wrote {a.output} slides={n} durs={[round(d,1) for d in durs]}")

if __name__ == "__main__":
    main()
