#!/usr/bin/env python3
"""Build 1080x1920 vertical (9:16) thumbnails for YouTube Shorts.

Why this exists (Nov 22, 2026): every Shorts custom thumbnail built so
far was 1280x720 LANDSCAPE. YouTube requires 9:16 vertical for Shorts
(recommended 2160x3840; 1080x1920 accepted) — a vertical video with a
16:9 custom thumbnail gets replaced by an auto-generated 4:5 thumbnail
on Home/Explore/Subscriptions, and where the landscape image does show,
the text is cut off (user flagged Nov 22, 12:25 EST).

Rules baked in here:
- Canvas 1080x1920, text in short stacked lines (2-4 words each),
  no line wider than ~880px (auto-fit shrinks the font, never below 64px).
- Text block centred at ~37.5% of frame height (the 20-55% safe area),
  clear of the bottom third (title/buttons overlay) and side edges, so
  it survives YouTube's 4:5 Home crop (centre 1080x1350).
- NO channel-name text, NO watermark (identity: portable, rename-safe).
- Same backgrounds and white/yellow bold-caps colour language as the
  original per-batch builders: Daily Close = dark gradients, Sweet
  Romance = the calm-batch portrait stills / seasonal library, darkened
  the same way (brightness 0.55 + top/bottom shading + vignette).

Usage: python3 make_shorts_thumbnail.py   # builds all 27 live Shorts
       python3 make_shorts_thumbnail.py --check   # verify only (no writes)
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps, ImageEnhance

HERE = os.path.dirname(os.path.abspath(__file__))
CALM_BG = os.path.join(HERE, "2026-11-20", "calm-batch", "backgrounds")
SEASONAL = os.path.join(HERE, "backgrounds", "seasonal-late-autumn-2026")

W, H = 1080, 1920
FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
WHITE = (255, 255, 255)
YELLOW = (250, 204, 21)
RED = (252, 165, 165)
GREEN = (134, 239, 172)
TEAL = (45, 212, 191)
LAVENDER = (216, 180, 254)
PINK = (244, 114, 182)
BLACK = (0, 0, 0)

MAX_W = 880          # widest a text line may be
MIN_SIZE = 64        # never shrink the headline font below this
SAFE_TOP = int(H * 0.20)     # 384
SAFE_BOTTOM = int(H * 0.55)  # 1056
CROP_TOP = (H - 1350) // 2   # 285 — top of the 4:5 Home centre crop
CROP_BOTTOM = CROP_TOP + 1350  # 1635


def font(size):
    return ImageFont.truetype(FB, size)


def gradient(top, bottom):
    img = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(img)
    for y in range(H):
        t = y / (H - 1)
        d.line([(0, y), (W, y)], fill=tuple(
            int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    return img


def base_image(path, centering=(0.5, 0.5), y_crop_top=0):
    """Cover-crop a still to 1080x1920 and darken it the same way the
    per-batch landscape builders did (brightness 0.55 + shading).
    y_crop_top trims sky off the top of a figure still first, so the
    figure's face sits higher in frame and the text block below it
    stays clear of the face (the gal/guy faces end ~40% down the raw
    still; trimming 250px puts the chin at ~31% of the frame)."""
    im = Image.open(path).convert("RGB")
    if y_crop_top:
        im = im.crop((0, y_crop_top, im.width, im.height))
    im = ImageOps.fit(im, (W, H), Image.LANCZOS, centering=centering)
    im = ImageEnhance.Brightness(im).enhance(0.55)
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
    im = Image.alpha_composite(im.convert("RGBA"), ov).convert("RGB")
    vig = Image.new("L", (W, H), 0)
    vd = ImageDraw.Draw(vig)
    vd.ellipse([-W // 4, -H // 2, W + W // 4, H + H // 2], fill=60)
    vig = vig.filter(ImageFilter.GaussianBlur(120))
    im = Image.composite(im, Image.new("RGB", (W, H), (0, 0, 0)),
                         vig.point(lambda p: 255 - p))
    return im


def fit_font(draw, lines, max_w, start, step=4, min_size=MIN_SIZE):
    size = start
    while size > min_size:
        f = font(size)
        if all(draw.textlength(l, font=f) <= max_w for l in lines):
            return f
        size -= step
    return font(min_size)


def build(out, bg, lines, colors, kicker=None, kicker_color=YELLOW,
          centering=(0.5, 0.5), text_center=0.375, y_crop_top=0):
    """bg: ("gradient", top_rgb, bottom_rgb) or ("image", path).
    text_center is the fraction of frame height the text block is
    centred on (default 0.375 = middle of the 20-55% safe area;
    0.42 for figure backgrounds, whose faces end ~31% down after the
    top trim, so the text starts below the chin).
    Returns (text_top_y, text_bottom_y, headline_size) for verification."""
    if bg[0] == "gradient":
        img = gradient(bg[1], bg[2])
    else:
        img = base_image(bg[1], centering=centering, y_crop_top=y_crop_top)
    d = ImageDraw.Draw(img)
    f = fit_font(d, lines, MAX_W, 110)
    lh = int(f.size * 1.08)
    block_h = len(lines) * lh
    if kicker:
        kf = font(56)
        block_h += int(kf.size * 1.08) + 30
    y = int(H * text_center) - block_h // 2
    top_y = y
    if kicker:
        kf = font(56)
        kw = d.textlength(kicker, font=kf)
        d.text(((W - kw) / 2 + 2, y + 3), kicker, font=kf, fill=BLACK)
        d.text(((W - kw) / 2, y), kicker, font=kf, fill=kicker_color)
        y += int(kf.size * 1.08) + 30
    for ln, col in zip(lines, colors):
        w = d.textlength(ln, font=f)
        d.text(((W - w) / 2 + 3, y + 4), ln, font=f, fill=BLACK)
        d.text(((W - w) / 2, y), ln, font=f, fill=col)
        y += lh
    img.save(out)
    print("wrote", out, "font", f.size)
    return top_y, y, f.size


def verify(out, lines, kicker=None, text_center=0.375):
    """Programmatic check: every line fits, text sits inside the safe
    area and inside the 4:5 Home centre crop. Returns a list of problems."""
    img = Image.open(out)
    problems = []
    if img.size != (W, H):
        problems.append(f"size {img.size} != (1080, 1920)")
    d = ImageDraw.Draw(img)
    f = fit_font(d, lines, MAX_W, 110)
    for ln in lines:
        w = d.textlength(ln, font=f)
        if w > MAX_W:
            problems.append(f"line {ln!r} is {w:.0f}px wide at min font")
    lh = int(f.size * 1.08)
    block_h = len(lines) * lh
    if kicker:
        block_h += int(font(56).size * 1.08) + 30
    top_y = int(H * text_center) - block_h // 2
    bot_y = top_y + block_h
    if top_y < SAFE_TOP:
        problems.append(f"text top {top_y}px above safe area {SAFE_TOP}px")
    if bot_y > SAFE_BOTTOM:
        problems.append(f"text bottom {bot_y}px below safe area {SAFE_BOTTOM}px")
    if top_y < CROP_TOP or bot_y > CROP_BOTTOM:
        problems.append("text escapes the 4:5 Home crop")
    if f.size < MIN_SIZE:
        problems.append(f"font shrank to {f.size}px")
    return problems


# --- Registry: every live published Short with a local custom thumbnail.
# (out, bg, lines, colors, kicker, centering[, text_center, y_crop_top])
# Figure stills (GAL/GUY) use text_center 0.42 + y_crop_top 250 so the
# text block starts below the figure's chin; all others centre at 0.375.
# URLs are recorded in the report, not here — this file only builds images.
NAVY = ((11, 18, 32), (20, 10, 40))        # Day 1 Canva navy
RED_BG = ((69, 10, 10), (30, 8, 16))       # Daily Close red gradient
TEAL_BG = ((11, 18, 32), (6, 40, 30))      # Daily Close teal gradient
GAL = os.path.join(CALM_BG, "bg-gal-p.png")
GUY = os.path.join(CALM_BG, "bg-guy-p.png")
STARLIT = os.path.join(CALM_BG, "bg-starlit-p.png")
MOUNTAINS = os.path.join(CALM_BG, "bg-mountains-p.png")
OCEAN = os.path.join(CALM_BG, "bg-ocean-p.png")
LIGHTS = os.path.join(SEASONAL, "media-generation-bg-holiday-lights-0-34dea0f1-4b6d-496d-927f-5761119e40b4.png")
FOREST = os.path.join(SEASONAL, "media-generation-bg-autumn-forest-0-8a6ade05-c32a-4ea5-ac93-098cf4fd8757.png")
SNOWY = os.path.join(SEASONAL, "media-generation-bg-snowy-pines-0-6a6dcaf4-5b07-4c9f-9d2d-5238fb0881cf.png")
LAKE = os.path.join(SEASONAL, "media-generation-bg-winter-lake-0-c12c800f-a03d-4ed9-a5d5-fdce9b4038b6.png")
FACE_UP = (0.5, 0.22)  # keep the figure's face in the top of frame
FIG = (0.42, 250)      # figure stills: text centre + top trim (see above)

SHORTS = [
    # --- The Daily Close: Day 1 (Nov 18), Canva navy originals ---
    ("thumbnail-nvidia-v.png", ("gradient",) + NAVY,
     ["DOUBLED.", "STILL DOWN."], [WHITE, WHITE], "NVDA • NOV 18", None),
    ("thumbnail-retail-v.png", ("gradient",) + NAVY,
     ["RETAIL UP.", "MARKET DOWN."], [YELLOW, YELLOW], None, None),
    ("thumbnail-gold-v.png", ("gradient",) + NAVY,
     ["GOLD -3%", "IN A DAY"], [YELLOW, YELLOW], None, None),
    # --- The Daily Close: Nov 19 close batch ---
    ("2026-11-19/close-batch/thumbnail1-v.png", ("gradient",) + RED_BG,
     ["ANT IPO", "$2 TRILLION", "THEN IT FELL"], [YELLOW, WHITE, RED], None, None),
    ("2026-11-19/close-batch/thumbnail2-v.png", ("gradient",) + TEAL_BG,
     ["MARKET FELL 2%", "THESE TWO", "SOARED"], [RED, WHITE, GREEN], None, None),
    # --- The Daily Close: Nov 20 close batch ---
    ("2026-11-20/close-batch/thumbnail1-v.png", ("gradient",) + RED_BG,
     ["NASDAQ −5.3%", "AI TRADE", "UNWINDS"], [RED, WHITE, YELLOW], None, None),
    ("2026-11-20/close-batch/thumbnail2-v.png", ("gradient",) + TEAL_BG,
     ["NVDA −14%", "BUT THESE", "ROSE"], [RED, WHITE, GREEN], None, None),
    # --- The Daily Close: Nov 21 recap ---
    ("2026-11-21/recaps/daily-close/thumbnail1-v.png", ("gradient",) + RED_BG,
     ["NASDAQ −5.3%", "WIPED OUT", "THE YEAR"], [RED, WHITE, YELLOW], None, None),
    ("2026-11-21/recaps/daily-close/thumbnail2-v.png", ("gradient",) + TEAL_BG,
     ["THE $2T IPO", "FADED FAST", "−8.5% DAY 2"], [YELLOW, WHITE, RED], None, None),
    # --- Sweet Romance: Nov 20 calm batch ---
    ("2026-11-20/calm-batch/thumbnail1-v.png", ("image", GAL),
     ["ONE SLOW", "BREATH", "LET IT ALL GO"], [WHITE, WHITE, YELLOW], None, FACE_UP, *FIG),
    ("2026-11-20/calm-batch/thumbnail2-v.png", ("image", STARLIT),
     ["FALL ASLEEP", "CALM"], [WHITE, LAVENDER], None, None),
    # --- Sweet Romance: Nov 20 manifestation batch ---
    ("2026-11-20/manifestation-batch/thumbnail-a1-v.png", ("image", GAL),
     ["FALL ASLEEP", "ABUNDANT"], [WHITE, YELLOW], None, FACE_UP, *FIG),
    ("2026-11-20/manifestation-batch/thumbnail-a2-v.png", ("image", STARLIT),
     ["MONEY FLOWS", "WHILE YOU SLEEP"], [WHITE, LAVENDER], None, None),
    ("2026-11-20/manifestation-batch/thumbnail-b1-v.png", ("image", GAL),
     ["FALL ASLEEP", "LOVED"], [WHITE, PINK], None, FACE_UP, *FIG),
    ("2026-11-20/manifestation-batch/thumbnail-b2-v.png", ("image", STARLIT),
     ["LOVE IS", "ALREADY YOURS"], [WHITE, LAVENDER], None, None),
    # --- Sweet Romance: Nov 21 decree Shorts ---
    ("2026-11-21/decree-shorts/thumbnail1-v.png", ("image", GAL),
     ["YOU BEGIN", "RECEIVING"], [WHITE, YELLOW], None, FACE_UP, *FIG),
    ("2026-11-21/decree-shorts/thumbnail2-v.png", ("image", GUY),
     ["ASK ONCE,", "THEN REST"], [WHITE, YELLOW], None, FACE_UP, *FIG),
    # --- Sweet Romance: Nov 21 bend-time batch ---
    ("2026-11-21/bend-time/thumbnail1-v.png", ("image", GAL),
     ["TIME BENDS", "WITH ATTENTION"], [WHITE, YELLOW], None, FACE_UP, *FIG),
    ("2026-11-21/bend-time/thumbnail2-v.png", ("image", MOUNTAINS),
     ["ONE LINE", "FROM YOUR", "FUTURE SELF"], [WHITE, YELLOW, WHITE], None, None),
    # --- Sweet Romance: Nov 21 recap ---
    ("2026-11-21/recaps/sweet-romance/thumbnail1-v.png", ("image", GAL),
     ["ASK AND", "RECEIVE"], [WHITE, YELLOW], None, FACE_UP, *FIG),
    ("2026-11-21/recaps/sweet-romance/thumbnail2-v.png", ("image", MOUNTAINS),
     ["BEND TIME", "WITH ATTENTION"], [WHITE, YELLOW], None, None),
    # --- Sweet Romance: Nov 21 afternoon batch ---
    ("2026-11-21/sweet-romance-afternoon/thumbnail1-v.png", ("image", GAL),
     ["$3.79 BILLION", "IN ONE DAY"], [WHITE, YELLOW], None, FACE_UP, *FIG),
    ("2026-11-21/sweet-romance-afternoon/thumbnail2-v.png", ("image", GUY),
     ["16 MILLION", "LINES", "OF PURE MATH"], [WHITE, YELLOW, WHITE], None, FACE_UP, *FIG),
    # --- Sweet Romance: Nov 21 evening experiment ---
    ("2026-11-21/sweet-romance-evening-experiment/thumbnail1-v.png", ("image", LIGHTS),
     ["72 SECONDS", "NEVER AGAIN"], [WHITE, YELLOW], None, None),
    ("2026-11-21/sweet-romance-evening-experiment/thumbnail2-v.png", ("image", FOREST),
     ["HE JUMPED", "AND VANISHED"], [WHITE, YELLOW], None, None),
    # --- Sweet Romance: Nov 22 GTA 6 batch ---
    ("2026-11-22/gta6-launch/thumbnail1-v.png", ("image", OCEAN),
     ["NO PC.", "NO ONLINE.", "STILL $3.79B"], [WHITE, WHITE, YELLOW], None, None),
    ("2026-11-22/gta6-launch/thumbnail2-v.png", ("image", MOUNTAINS),
     ["99 OUT OF 100", "TIED FOR", "BEST EVER"], [WHITE, YELLOW, WHITE], None, None),
    # --- Sweet Romance: Nov 22 afternoon batch ---
    ("2026-11-22/sweet-romance-afternoon/thumbnail1-v.png", ("image", SNOWY),
     ["4 OCEAN", "MYSTERIES", "IN 50 SECONDS"], [WHITE, YELLOW, WHITE], None, None),
    ("2026-11-22/sweet-romance-afternoon/thumbnail2-v.png", ("image", LAKE),
     ["4 BODY", "MYSTERIES", "IN 50 SECONDS"], [WHITE, YELLOW, WHITE], None, None),
    # --- Sweet Romance: Nov 22 evening batch ---
    ("2026-11-22/sweet-romance-evening/thumbnail1-v.png", ("image", GAL),
     ["4 ANCIENT", "MYSTERIES", "IN 50 SECONDS"], [WHITE, YELLOW, WHITE], None, FACE_UP, *FIG),
    ("2026-11-22/sweet-romance-evening/thumbnail2-v.png", ("image", GUY),
     ["4 AI", "MYSTERIES", "IN 50 SECONDS"], [WHITE, YELLOW, WHITE], None, FACE_UP, *FIG),
]


def main():
    check_only = "--check" in sys.argv
    failures = 0
    for entry in SHORTS:
        rel, bg, lines, colors, kicker, centering = entry[:6]
        text_center, y_crop_top = (entry[6], entry[7]) if len(entry) > 6 else (0.375, 0)
        out = os.path.join(HERE, rel)
        if not check_only:
            build(out, bg, lines, colors, kicker=kicker,
                  centering=centering or (0.5, 0.5),
                  text_center=text_center, y_crop_top=y_crop_top)
        problems = verify(out, lines, kicker=kicker, text_center=text_center)
        if problems:
            failures += 1
            print("FAIL", rel, "—", "; ".join(problems))
        else:
            print("PASS", rel)
    print(f"{len(SHORTS) - failures}/{len(SHORTS)} pass")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
