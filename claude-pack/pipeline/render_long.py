#!/usr/bin/env python3
"""Render a horizontal 1920x1080 long-form video MP4 from voiceover audio, with
MULTIPLE slides and moving captions.

v2 (Nov 18): one slide per section/beat, each slide slowly zooms in (Ken Burns),
and the caption for that beat slides up from the bottom as the beat starts.
Same branding as render_short.py (dark navy + yellow), 16:9 for the daily
7-min close video.

v3 (Nov 18): podcast mode — one slide per dialogue turn, with the two hosts'
avatars on every slide. --avatars "maya.png || dev.png" and --speakers
"Maya || Dev || ..." (one per slide): the speaking host gets an accent ring
and a coloured name label, the other is dimmed. Speaker colours: Maya yellow,
Dev teal.

Usage:
  render_long.py --audio in.mp3 --output out.mp4 --kicker TEXT
    --slides "Slide 1 headline || Slide 2 headline || ..."
    --captions "Caption for beat 1 || Caption for beat 2 || ..."
    --footer TEXT
  --slides / --captions are optional: without them it falls back to the old
  single-slide behaviour (--hook + --stats).
"""
import argparse, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageEnhance

W, H = 1920, 1080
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
        for x in range(90, W, 130):
            for y in range(90, H, 130):
                d.ellipse([x, y, x + 14, y + 14], fill=(255, 255, 255, 22))
    elif style == 1:  # diagonal lines
        for k in range(-H, W + H, 150):
            d.line([(k, 0), (k + H, H)], fill=(255, 255, 255, 16), width=6)
    elif style == 2:  # big faint rings
        for cx, cy, r in [(W - 200, 380, 340), (240, H - 420, 280), (W // 2, 240, 190)]:
            d.ellipse([cx - r, cy - r, cx + r, cy + r],
                      outline=(255, 255, 255, 22), width=10)
    elif style == 3:  # plus signs
        for x in range(110, W, 190):
            for y in range(110, H, 190):
                d.line([(x - 16, y), (x + 16, y)], fill=(255, 255, 255, 24), width=6)
                d.line([(x, y - 16), (x, y + 16)], fill=(255, 255, 255, 24), width=6)
    else:  # diagonal stripes
        for k in range(-H, W + H, 300):
            d.polygon([(k, 0), (k + 100, 0), (k + 100 + H, H), (k + H, H)],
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


# Speaker accent colours for podcast mode (fallback: slide palette accent).
SPEAKER_COLORS = {
    "Maya": (250, 204, 21),   # yellow
    "Dev": (45, 212, 191),    # teal
    "Ava": (244, 114, 182),   # rose pink (Sweet Romance)
    "Ben": (251, 191, 36),    # amber gold (Sweet Romance)
    "Max": (74, 222, 128),    # gamer green (GTA 6)
    "Zoe": (192, 132, 252),   # purple (GTA 6)
    "Mira": (249, 115, 22),   # saffron (Spiritual / Level 3)
    "Arjun": (96, 165, 250),  # calm blue (Spiritual / Level 3)
}

def _circle_avatar(path, size):
    """Square avatar image -> circular RGBA thumbnail of `size` px."""
    im = Image.open(path).convert("RGBA").resize((size, size))
    mask = Image.new("L", (size, size), 0)
    md = ImageDraw.Draw(mask)
    md.ellipse([0, 0, size, size], fill=255)
    im.putalpha(mask)
    return im


def slide_image(text, kicker, footer, idx, total, png, speaker="", avatars=None, accent=None, hosts=None, dot_idx=None, dot_total=None, summary="", bg=None, subliminal="", transparent_bg=False, watermark=True):
    top, bottom, accent = PALETTES[idx % len(PALETTES)]
    if accent is None:
        accent = SPEAKER_COLORS.get(speaker, PALETTES[idx % len(PALETTES)][2])
    if transparent_bg:
        # Real-3D background-video mode (Nov 20, blender-threejs-video):
        # NO baked background at all — the slide is a transparent RGBA
        # overlay drawn on top of the looping 3D video by ffmpeg. Only a
        # dark top/bottom shade is baked in, so white text stays readable
        # over the moving scene (same alpha ramp as _photo_bg).
        img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        for y in range(H):
            t = y / max(H - 1, 1)
            if t < 0.45:
                a = 140 - (140 - 60) * (t / 0.45)
            elif t < 0.70:
                a = 60
            else:
                a = 60 + (150 - 60) * ((t - 0.70) / 0.30)
            od.line([(0, y), (W, y)], fill=(0, 0, 0, int(a)))
        img = Image.alpha_composite(img, ov)
    elif bg:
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
    d.rectangle([0, 0, W, 12], fill=accent)
    if watermark:
        d.text((90, 70), kicker, font=font(40), fill=accent)
    y = 160
    for line in wrap(d, text, font(76), W - 180):
        d.text((90, y), line, font=font(76), fill=WHITE)
        y += 96
    if avatars and len(avatars) >= 2:
        # Two circular host portraits, speaking host ringed + named in colour.
        # Host names come from the speakers list (first-appearance order),
        # NOT from SPEAKER_COLORS keys: that dict holds every video's hosts,
        # so iterating it would index past the two avatars passed for this video.
        names = hosts if hosts else list(SPEAKER_COLORS.keys())[:len(avatars)]
        size, gap, top_y = 180, 60, 365
        total_w = size * 2 + gap
        x0 = (W - total_w) // 2
        base = img.convert("RGBA")
        od = ImageDraw.Draw(base)
        for j, name in enumerate(names):
            av = _circle_avatar(avatars[j], size)
            x = x0 + j * (size + gap)
            active = (speaker == name)
            if not active:
                # dim the listening host
                alpha = av.split()[3].point(lambda a: int(a * 0.45))
                av.putalpha(alpha)
            base.alpha_composite(av, (x, top_y))
            if active:
                od.ellipse([x - 8, top_y - 8, x + size + 8, top_y + size + 8],
                           outline=SPEAKER_COLORS[name] + (255,), width=8)
            label = name.upper()
            lf = font(30)
            lw = od.textlength(label, font=lf)
            lx = x + (size - lw) // 2
            ly = top_y + size + 12
            od.text((lx, ly), label, font=lf,
                    fill=SPEAKER_COLORS[name] + (255,) if active else MUTED + (255,))
        img = base if transparent_bg else base.convert("RGB")
        d = ImageDraw.Draw(img)
    if summary:
        # static one-line summary text (used with --no-captions): sits
        # below the avatars, above the dots. PIL-drawn, so % is fine here.
        sf = font(44)
        sy = 660
        for line in wrap(d, summary, sf, W - 180):
            d.text((90, sy), line, font=sf, fill=accent)
            sy += 56
    if subliminal:
        # faint, small affirmation line (opt-in --subliminals): visible if
        # you look, not shouting — low alpha on its own overlay layer
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        sf2 = font(30, bold=False)
        sl = wrap(od, subliminal, sf2, W - 300)
        if sl:
            # draw ALL wrapped lines (Nov 21 fix: the decree line wrapped
            # to two lines and only sl[0] was drawn, dropping "asking.")
            y0 = 810
            for ln in sl:
                lw = od.textlength(ln, font=sf2)
                od.text(((W - lw) / 2, y0), ln, font=sf2,
                        fill=(255, 255, 255, 85))
                y0 += 40
        if transparent_bg:
            img = Image.alpha_composite(img.convert("RGBA"), ov)
        else:
            img = Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB")
        d = ImageDraw.Draw(img)
    dot_y = H - 150
    # progress dots: shrink spacing when there are many slides (podcast turns).
    # dot_idx/dot_total let a split render (e.g. halves) keep one continuous
    # dot row across the whole video instead of restarting the count per part.
    di = dot_idx if dot_idx is not None else idx
    dt = dot_total or total
    spacing = min(44, max(20, (W - 180) // max(dt, 1)))
    for i in range(dt):
        x = 90 + i * spacing
        r = 11 if i == di else 8
        d.ellipse([x, dot_y, x + 2 * r, dot_y + 2 * r],
                  fill=accent if i == di else (148, 163, 184))
    if watermark:
        d.text((90, H - 80), footer, font=font(32, bold=False), fill=MUTED)
    img.save(png)
    return png

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--audio", required=True)
    p.add_argument("--output", required=True)
    p.add_argument("--kicker", default="THE DAILY CLOSE")
    p.add_argument("--hook", default="")
    p.add_argument("--stats", default="")
    p.add_argument("--slides", default="")
    p.add_argument("--captions", default="")
    p.add_argument("--avatars", default="",
                   help="Podcast mode: two avatar PNGs, 'maya.png || dev.png'")
    p.add_argument("--hosts", default="",
                   help="Podcast mode: speaker name per avatar, in the SAME order "
                        "as --avatars, e.g. 'Maya || Dev'. The avatar<->name "
                        "pairing is positional: hosts[i] is the host whose "
                        "portrait is avatars[i]. If omitted, names fall back to "
                        "first-appearance order in --speakers, which is only "
                        "correct when the first speaker is the first avatar — "
                        "always pass --hosts explicitly.")
    p.add_argument("--dots-offset", type=int, default=0,
                   help="Progress dots: index offset for this part of a split "
                        "render (e.g. second half starts at 27).")
    p.add_argument("--dots-total", type=int, default=0,
                   help="Progress dots: total dot count for the whole video "
                        "(e.g. 53 for a 53-turn video split in halves). "
                        "0 means this part's own slide count.")
    p.add_argument("--speakers", default="",
                   help="Podcast mode: speaker per slide, 'Maya || Dev || ...'")
    p.add_argument("--durations", default="",
                   help="Exact seconds per slide, 'd1 || d2 || ...' — measured "
                        "from the real audio (e.g. one TTS file per turn). "
                        "When given, these replace the word-count split, which "
                        "drifts because real speech rate varies per turn and "
                        "makes captions lead the voice.")
    p.add_argument("--no-captions", action="store_true",
                   help="OPT-IN (Nov 19 close batch): skip the moving drawtext "
                        "captions entirely. Use with --summary-texts to put a "
                        "short static summary line on each slide instead. "
                        "Default behaviour (captions on) is unchanged — the "
                        "cron builds must stay captioned.")
    p.add_argument("--summary-texts", default="",
                   help="With --no-captions: one short static summary line per "
                        "slide, 's1 || s2 || ...' (e.g. the chapter title or a "
                        "one-line takeaway). Drawn on the slide under the "
                        "avatars; empty items draw nothing.")
    p.add_argument("--backgrounds", default="",
                   help="OPT-IN (Nov 20 calm batch): 3D photo backgrounds, "
                        "'bg1.png || bg2.png || ...' — one per slide, cycled. "
                        "Replaces the gradient background; images are darkened "
                        "for text legibility. Default (no flag) keeps gradients.")
    p.add_argument("--background-video", default="",
                   help="OPT-IN (Nov 20 blender-threejs-video): a seamless "
                        "3D loop MP4 (e.g. a 12s Blender/Three.js loop) played "
                        "BEHIND the slides. Slides are rendered as transparent "
                        "PNG overlays (no zoompan — the motion comes from the "
                        "3D loop) and composited with ffmpeg overlay; the loop "
                        "runs continuously across slides (offset = cumulative "
                        "time mod loop duration). Use --no-captions with this "
                        "mode; the static summary lines stay on the slides.")
    p.add_argument("--subliminals", default="",
                   help="OPT-IN (Nov 20 calm batch): faint affirmation lines, "
                        "'a1 || a2 || ...' — one per slide, cycled. Drawn "
                        "small and low-contrast (alpha 85) under the summary "
                        "line. Default (no flag) draws nothing.")
    p.add_argument("--footer", default="Not financial advice")
    p.add_argument("--no-watermark", action="store_true",
                   help="OPT-IN (Nov 20 Sweet Romance polish): do not draw the "
                        "kicker (top) or footer (bottom) channel-name text on "
                        "any slide. Default (no flag) keeps them — the Daily "
                        "Close cron builds must stay watermarked.")
    a = p.parse_args()

    avatars = [s.strip() for s in a.avatars.split("||") if s.strip()] if a.avatars else []
    if a.speakers:
        speakers = [s.strip() for s in a.speakers.split("||")]
    else:
        speakers = []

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
    if len(speakers) < len(slides):
        speakers += [""] * (len(slides) - len(speakers))
    speakers = speakers[:len(slides)]
    if a.summary_texts:
        summaries = [s.strip() for s in a.summary_texts.split("||")]
    else:
        summaries = []
    if len(summaries) < len(slides):
        summaries += [""] * (len(slides) - len(summaries))
    summaries = summaries[:len(slides)]
    if a.backgrounds:
        backgrounds = [s.strip() for s in a.backgrounds.split("||") if s.strip()]
    else:
        backgrounds = []
    if a.subliminals:
        subliminals = [s.strip() for s in a.subliminals.split("||") if s.strip()]
    else:
        subliminals = []

    total_dur = audio_duration(a.audio)
    if a.durations:
        # exact per-slide durations measured from the real audio — use as-is
        durs = [float(x) for x in a.durations.split("||") if x.strip()]
        assert len(durs) == len(slides), \
            f"durations {len(durs)} != slides {len(slides)}"
        # only rescale if the sum is off by more than rounding (the audio
        # file and the measured durations should agree to ~0.1s)
        s = sum(durs)
        if abs(s - total_dur) > 0.25:
            scale = total_dur / s
            durs = [d * scale for d in durs]
    else:
        # word-count split: a rough guess — real speech rate varies per turn,
        # so slide boundaries drift and captions can lead the voice
        weights = [max(len(c.split()), 6) for c in captions]
        wsum = sum(weights)
        durs = [max(2.5, total_dur * w / wsum) for w in weights]
        scale = total_dur / sum(durs)
        durs = [d * scale for d in durs]

    # Frame-quantized segment lengths (Nov 21 audio-cut fix): each segment is
    # rendered from a still image, so its real length is a whole number of
    # frames at 30 fps. Flooring each duration separately (int(dur*30)) lost
    # up to one frame per segment — ~0.7s on a 40-turn long — and the final
    # mux's -shortest then trimmed the AUDIO tail (the closing line) to the
    # shorter video. Cumulative rounding keeps every slide boundary within
    # half a frame of its audio boundary, and a +0.5s margin on the last
    # slide guarantees the video outlives the audio, so -shortest trims
    # video only and the full narration plays to the end.
    FPS = 30
    seg_frames = []
    cum = 0.0
    for d in durs:
        f = max(30, round((cum + d) * FPS) - round(cum * FPS))
        seg_frames.append(f)
        cum += f / FPS
    seg_frames[-1] += 15  # +0.5s tail margin on the last slide
    seg_durs = [f / FPS for f in seg_frames]

    tmp = tempfile.mkdtemp(prefix="longslides_")
    seg_files = []
    if a.hosts:
        hosts = [s.strip() for s in a.hosts.split("||") if s.strip()]
    else:
        hosts = []
        for s in speakers:
            if s and s not in hosts:
                hosts.append(s)
    dot_total = a.dots_total or len(slides)
    loop_dur = audio_duration(a.background_video) if a.background_video else 0.0
    offset = 0.0  # running time into the 3D loop, for continuous playback
    for i, (slide, cap, dur) in enumerate(zip(slides, captions, seg_durs)):
        png = os.path.join(tmp, f"slide{i}.png")
        slide_image(slide, a.kicker, a.footer, i, len(slides), png,
                    speaker=speakers[i] if speakers else "",
                    avatars=avatars if avatars else None, hosts=hosts,
                    dot_idx=i + a.dots_offset, dot_total=dot_total,
                    summary=summaries[i] if summaries else "",
                    bg=backgrounds[i % len(backgrounds)] if backgrounds else None,
                    subliminal=subliminals[i % len(subliminals)] if subliminals else "",
                    transparent_bg=bool(a.background_video),
                    watermark=not a.no_watermark)
        frames = seg_frames[i]
        seg = os.path.join(tmp, f"seg{i}.mp4")
        if a.background_video:
            # Real-3D background: loop video behind a transparent slide
            # overlay. No zoompan — the 3D motion is the movement. The loop
            # plays continuously across slides (offset wraps mod loop_dur;
            # stream_loop restarts it seamlessly because frame 0 == frame N).
            seg_offset = offset % loop_dur if loop_dur else 0.0
            vf = (
                f"[0:v]trim=0:{dur:.2f},setpts=PTS-STARTPTS,"
                f"eq=brightness=-0.12:saturation=0.9,fps=30,"
                f"scale=1920:1080[bg];[bg][1:v]overlay=0:0,format=yuv420p[v]"
            )
            cmd = ["ffmpeg", "-y", "-stream_loop", "-1",
                   "-ss", f"{seg_offset:.2f}", "-i", a.background_video,
                   "-loop", "1", "-t", f"{dur:.2f}", "-i", png,
                   "-filter_complex", vf, "-map", "[v]",
                   "-t", f"{dur:.2f}", "-c:v", "libx264", "-r", "30", seg]
            r = subprocess.run(cmd, capture_output=True, text=True)
            if r.returncode != 0:
                print(r.stderr[-3000:], file=sys.stderr)
                sys.exit(r.returncode)
            seg_files.append(seg)
            offset += dur
            continue
        if a.no_captions:
            # no moving captions at all — static summary text is already
            # baked into the slide PNG; just the Ken Burns zoom
            vf = (f"zoompan=z='min(zoom+0.0012,1.06)':d={frames}:"
                  f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1920x1080:fps=30")
            cmd = ["ffmpeg", "-y", "-i", png, "-vf", vf, "-t", f"{dur:.2f}",
                   "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", seg]
            r = subprocess.run(cmd, capture_output=True, text=True)
            if r.returncode != 0:
                print(r.stderr[-3000:], file=sys.stderr)
                sys.exit(r.returncode)
            seg_files.append(seg)
            continue
        cap_file = os.path.join(tmp, f"cap{i}.txt")
        # wrap caption for the drawtext box; auto-fit the font down for long
        # captions so the box never covers the dots/footer
        fs = 44
        wrapped = []
        probe = Image.new("RGB", (W, H))
        pd = ImageDraw.Draw(probe)
        for line in wrap(pd, cap, font(fs), W - 260):
            wrapped.append(line)
        if len(wrapped) > 5:
            fs = 38
            wrapped = []
            for line in wrap(pd, cap, font(fs), W - 260):
                wrapped.append(line)
        if len(wrapped) > 7:
            fs = 32
            wrapped = []
            for line in wrap(pd, cap, font(fs), W - 260):
                wrapped.append(line)
        with open(cap_file, "w") as f:
            # drawtext drops any text containing a bare % ("Stray %") and
            # %% in a textfile still leaves a stray % after expansion, so
            # spell it out instead: 103% -> 103 percent
            f.write("\n".join(wrapped).replace("%", " percent"))
        box_h = len(wrapped) * int(fs * 1.25) + 44
        y_final = 140 + box_h
        frames = seg_frames[i]
        seg = os.path.join(tmp, f"seg{i}.mp4")
        vf = (
            f"zoompan=z='min(zoom+0.0012,1.06)':d={frames}:"
            f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1920x1080:fps=30,"
            f"drawtext=fontfile={FONT_B}:textfile='{cap_file}':fontsize={fs}:"
            f"fontcolor=white:x=(w-text_w)/2:y='h-{y_final}+110*exp(-3*t)':"
            f"box=1:boxcolor=black@0.55:boxborderw=22"
        )
        cmd = ["ffmpeg", "-y", "-i", png, "-vf", vf, "-t", f"{dur:.2f}",
               "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", seg]
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode != 0:
            print(r.stderr[-3000:], file=sys.stderr)
            sys.exit(r.returncode)
        seg_files.append(seg)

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
