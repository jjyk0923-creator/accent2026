#!/usr/bin/env python3
"""포즈 사진·영상으로 만화풍 POSE SHIFT 영상을 만든다.

예) python pose_shift.py poses/ --title "내 이름" --music song.mp3 -o out.mp4
"""
import argparse
import math
import random
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageOps

WIDTH, HEIGHT = 1080, 1920
INK = (30, 20, 45)
PHOTOS = {".jpg", ".jpeg", ".png", ".webp"}
VIDEOS = {".mp4", ".mov", ".m4v", ".webm"}
FONTS = [
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
    "C:/Windows/Fonts/malgunbd.ttf",
]


def parse_color(text):
    text = text.lstrip("#")
    if len(text) != 6:
        raise argparse.ArgumentTypeError("색은 #RRGGBB 형식입니다")
    return tuple(int(text[i:i + 2], 16) for i in (0, 2, 4))


def trim(cut):
    """투명한 여백을 잘라낸다. 인물이 없으면 None."""
    box = cut.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox()
    return cut.crop(box) if box else None


def sticker(cut, outline=14, shadow=18):
    """흰 테두리와 어두운 그림자를 붙인다."""
    size = (cut.width + 2 * outline + shadow, cut.height + 2 * outline + shadow)
    alpha = Image.new("L", size)
    alpha.paste(cut.getchannel("A"), (outline, outline))
    grown = alpha.filter(ImageFilter.MaxFilter(outline * 2 + 1))
    out = Image.new("RGBA", size)
    core = grown.crop((0, 0, size[0] - shadow, size[1] - shadow))
    out.paste(Image.new("RGBA", core.size, INK + (255,)), (shadow, shadow), core)
    out.paste(Image.new("RGBA", size, (255, 255, 255, 255)), (0, 0), grown)
    out.alpha_composite(cut, (outline, outline))
    return out


def frame_counts(shots, bpm, beats, fps):
    """반올림 오차가 쌓이지 않도록 누적 시각으로 나눈다."""
    step = 60 / bpm * beats * fps
    edges = [round(i * step) for i in range(shots + 1)]
    return [b - a for a, b in zip(edges, edges[1:])]


def shot_style(i):
    return ("full", "full", "close", "full", "tilt", "full", "close", "tilt")[i % 8]


def center_y(height, cy, bleed):
    """사진에서 잘린 몸은 화면 아래 끝에 붙여 평평한 단면을 감춘다."""
    return HEIGHT + 40 - height / 2 if bleed else cy


def heart(d, x, y, r, fill, outline=None):
    pts = []
    for k in range(40):
        t = k / 40 * math.tau
        pts.append((x + r / 16 * 16 * math.sin(t) ** 3,
                    y - r / 16 * (13 * math.cos(t) - 5 * math.cos(2 * t)
                                  - 2 * math.cos(3 * t) - math.cos(4 * t))))
    d.polygon(pts, fill=fill, outline=outline, width=5)


def twinkle(d, x, y, r, fill, outline=None):
    k = r * .22
    d.polygon([(x, y - r), (x + k, y - k), (x + r, y), (x + k, y + k),
               (x, y + r), (x - k, y + k), (x - r, y), (x - k, y - k)],
              fill=fill, outline=outline, width=4)


def cute_background(seed, color):
    """파스텔 방사선, 물방울, 하트, 반짝이."""
    rng = random.Random(seed)
    tints = [tuple((c * w + 255 * (10 - w)) // 10 for c in color) for w in (1, 3, 5)]
    base = (tints[0], (255, 250, 240), (232, 244, 255))[seed % 3]
    img = Image.new("RGB", (WIDTH, HEIGHT), base)
    d = ImageDraw.Draw(img)
    cx, cy = WIDTH / 2, HEIGHT * .45
    if seed % 2 == 0:  # 햇살
        for k in range(0, 24, 2):
            a, b = k / 24 * math.tau, (k + 1) / 24 * math.tau
            d.polygon([(cx, cy), (cx + 2000 * math.cos(a), cy + 2000 * math.sin(a)),
                       (cx + 2000 * math.cos(b), cy + 2000 * math.sin(b))], fill=tints[1])
    else:  # 물방울 무늬
        for y in range(0, HEIGHT, 110):
            for x in range((y // 110 % 2) * 55, WIDTH + 55, 110):
                d.ellipse((x - 17, y - 17, x + 17, y + 17), fill=tints[1])
    d.ellipse((cx - 470, cy - 470, cx + 470, cy + 470), fill=(255, 255, 255))
    for _ in range(26):
        x, y, r = rng.randint(30, WIDTH - 30), rng.randint(30, HEIGHT - 30), rng.randint(20, 56)
        fill = rng.choice([tints[2], color, (255, 214, 92), (255, 255, 255)])
        rng.choice([heart, twinkle])(d, x, y, r, fill, (255, 255, 255))
    return img


def sprinkle(canvas, seed, f, color):
    """인물 주변에서 톡톡 튀는 하트와 반짝이."""
    rng = random.Random(seed)
    d = ImageDraw.Draw(canvas)
    for k in range(7):
        x = rng.choice([rng.randint(50, 200), rng.randint(880, 1030)])
        y = rng.randint(120, 1500) - f * 3
        r = rng.randint(28, 58) * min(1, max(0, f - k) / 3)
        if r > 4:
            shape = heart if k % 2 else twinkle
            shape(d, x, y, r * (1 + .15 * math.sin(f / 2 + k)),
                  color if k % 2 else (255, 214, 92), (255, 255, 255))


def background(seed, color):
    """집중선, 망점, 원, 별로 된 만화 배경."""
    rng = random.Random(seed)
    img = Image.new("RGB", (WIDTH, HEIGHT), (250, 248, 253))
    d = ImageDraw.Draw(img)
    pale = tuple((c + 3 * 255) // 4 for c in color)
    band = rng.randint(200, 1200)
    d.polygon([(0, band), (WIDTH, band - 500), (WIDTH, band), (0, band + 500)], fill=pale)
    for y in range(HEIGHT - 700, HEIGHT, 26):  # 망점
        r = 1 + 5 * (y - (HEIGHT - 700)) / 700
        for x in range((y // 26 % 2) * 13, WIDTH, 26):
            d.ellipse((x - r, y - r, x + r, y + r), fill=pale)
    cx, cy = WIDTH / 2, HEIGHT / 2
    if seed % 2 == 0:  # 집중선
        for _ in range(130):
            a, half = rng.uniform(0, math.tau), rng.uniform(.002, .012)
            inner, far = rng.uniform(520, 900), 1600
            d.polygon([(cx + inner * math.cos(a), cy + inner * math.sin(a)),
                       (cx + far * math.cos(a - half), cy + far * math.sin(a - half)),
                       (cx + far * math.cos(a + half), cy + far * math.sin(a + half))], fill=INK)
    else:  # 원형 선
        for r, c, w in ((500, INK, 8), (545, color, 16), (700, INK, 3)):
            d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=c, width=w)
    for _ in range(14):  # 반짝이
        x, y, r = rng.randint(40, WIDTH - 40), rng.randint(40, HEIGHT - 40), rng.randint(16, 48)
        k = r * .22
        d.polygon([(x, y - r), (x + k, y - k), (x + r, y), (x + k, y + k),
                   (x, y + r), (x - k, y + k), (x - r, y), (x - k, y - k)],
                  fill=rng.choice([INK, color]))
    return img


def word(text, size, font_path, color, angle):
    font = ImageFont.truetype(font_path, size)
    pad = size // 4
    l, t, r, b = font.getbbox(text, stroke_width=size // 9)
    img = Image.new("RGBA", (r - l + 2 * pad, b - t + 2 * pad))
    d = ImageDraw.Draw(img)
    d.text((pad - l, pad - t), text, font=font, fill=INK,
           stroke_width=size // 9, stroke_fill=(255, 255, 255))
    d.text((pad - l - size // 24, pad - t - size // 24), text, font=font, fill=color,
           stroke_width=size // 40, stroke_fill=INK)
    return img.rotate(angle, expand=True, resample=Image.BICUBIC)


def paste_center(canvas, img, x, y, scale=1.0):
    if scale != 1.0:
        img = img.resize((max(1, round(img.width * scale)), max(1, round(img.height * scale))),
                         Image.LANCZOS)
    canvas.paste(img, (round(x - img.width / 2), round(y - img.height / 2)), img)


def pose_layer(cut, style):
    """구도에 맞춰 인물 크기를 정하고 스티커로 만든다. (이미지, 중심 y)"""
    bleed = cut.info.get("bleed", False) or style == "close"
    if style == "close":  # 상반신 확대
        cut = cut.crop((0, 0, cut.width, max(1, round(cut.height * .5))))
        scale, cy = min(1180 / cut.width, 1600 / cut.height), HEIGHT * .58
    else:
        scale, cy = min(960 / cut.width, 1620 / cut.height), HEIGHT * .52
    cut = cut.resize((max(1, round(cut.width * scale)), max(1, round(cut.height * scale))),
                     Image.LANCZOS)
    layer = sticker(cut)
    if style == "tilt":
        layer = layer.rotate(11, expand=True, resample=Image.BICUBIC)
    cy = center_y(layer.height, cy, bleed)
    if bleed and style == "tilt":
        cy += 110
    return layer, cy


def make_remover(model):
    from rembg import new_session, remove
    session = new_session(model)
    return lambda img: remove(img, session=session, post_process_mask=True).convert("RGBA")


def load_shot(path, remove, seconds, fps=12):
    """사진은 1장, 영상은 앞부분을 초당 fps장 누끼 딴다."""
    with tempfile.TemporaryDirectory() as tmp:
        if path.suffix.lower() in VIDEOS:
            subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-t", str(seconds),
                            "-vf", f"fps={fps}", f"{tmp}/%04d.png"], check=True)
            images = [Image.open(p).convert("RGB") for p in sorted(Path(tmp).glob("*.png"))]
        else:
            images = [ImageOps.exif_transpose(Image.open(path)).convert("RGB")]
        cuts = [remove(img) for img in images]
    cuts = [c for c in cuts if trim(c)]
    if not cuts:
        return []
    # 영상은 프레임마다 따로 자르면 크기가 튀므로 공통 영역으로 자른다
    union = cuts[0].getchannel("A")
    for c in cuts[1:]:
        union = ImageChops.lighter(union, c.getchannel("A"))
    box = union.point(lambda a: 255 if a > 40 else 0).getbbox()
    bleed = box[3] >= cuts[0].height - 4
    out = [c.crop(box) for c in cuts]
    for c in out:
        c.info["bleed"] = bleed
    return out


def render(shots, args, write):
    color, font = args.color, args.font
    counts = frame_counts(len(shots), args.bpm, args.beats, args.fps)
    paint = cute_background if args.cute else background
    backgrounds = [paint(i, color) for i in range(6)]

    for i, (cuts, n) in enumerate(zip(shots, counts)):
        style = shot_style(i)
        if args.cute and style == "close":  # 확대하면 효과음이 얼굴을 가린다
            style = "full"
        layers = [pose_layer(c, style) for c in cuts]
        sfx = None
        every = 1 if args.cute else 2
        if args.sfx and i % every == 0:
            sfx = word(args.sfx[(i // every) % len(args.sfx)], 230, font, color,
                       -9 if i % 2 == 0 else 9)
            if sfx.width > 920:  # 긴 글자는 화면에 맞춘다
                sfx = sfx.resize((920, round(sfx.height * 920 / sfx.width)), Image.LANCZOS)
        for f in range(n):
            layer, cy = layers[min(len(layers) - 1, f * 12 // args.fps)]
            pop = 1 + .14 * max(0, 1 - f / 4) + .03 * f / n  # 튀어나온 뒤 천천히 확대
            canvas = backgrounds[i % 6].copy()
            paste_center(canvas, layer, WIDTH / 2, cy, pop)
            if args.cute:
                sprinkle(canvas, i, f, color)
            if sfx:
                shake = 12 if f < 5 and f % 2 else 0
                if args.cute:  # 얼굴을 가리지 않게 아래쪽
                    x, y = WIDTH * (.42 if i % 2 == 0 else .58), HEIGHT * .84
                else:
                    x, y = WIDTH * .42, HEIGHT * (.78 if i % 4 == 0 else .17)
                scale = max(1, 1.5 - f * .12)
                scale = min(scale, WIDTH / sfx.width)
                x = min(max(x, sfx.width * scale / 2), WIDTH - sfx.width * scale / 2)
                paste_center(canvas, sfx, x + shake, y, scale)
            write(canvas)

    # 분신: 뒤에서부터 하나씩 쌓인다
    spots = [(540, 480, .34), (270, 620, .36), (810, 620, .36), (170, 940, .4),
             (910, 940, .4), (370, 830, .44), (710, 830, .44), (230, 1340, .48),
             (850, 1340, .48), (540, 1180, .78)]
    clones = []
    for i, (_, _, s) in enumerate(spots):
        layer, _ = pose_layer(shots[i % len(shots)][0], "full")
        clones.append(layer.resize((round(layer.width * s), round(layer.height * s)),
                                   Image.LANCZOS))
    rumble = word(args.rumble, 200, font, color, 8)
    stacked = paint(1, color)
    for i, ((x, y, _), clone) in enumerate(zip(spots, clones)):
        paste_center(stacked, clone, x, y)
        for f in range(3):
            canvas = stacked.copy()
            if i > 4:
                for rx, ry in ((250, 260), (830, 400), (250, 1640), (830, 1740))[:i - 4]:
                    paste_center(canvas, rumble, rx + (8 if f % 2 else 0), ry)
            write(canvas)
    for _ in range(args.fps // 2):
        write(canvas)

    # 제목: 글자가 하나씩 뜬다
    hero, _ = pose_layer(shots[-1][0], "full")
    spaced = len(args.title.split()) > 1
    letters = args.title.split() if spaced else [c for c in args.title if not c.isspace()]
    words = [word(c, 330 if spaced else 360, font, color, random.Random(i).randint(-8, 8))
             for i, c in enumerate(letters)]
    step = max(1, min(6, args.fps // max(1, len(words))))
    total = max(round(args.fps * 1.4), step * len(words) + args.fps // 2)
    bg = paint(3, color) if args.cute else Image.new("RGB", (WIDTH, HEIGHT), (250, 248, 253))
    for f in range(total):
        canvas = bg.copy()
        paste_center(canvas, hero, WIDTH / 2, HEIGHT * .52, .85 + .05 * f / total)
        if args.cute:
            sprinkle(canvas, 99, f, color)
        for i, w in enumerate(words[:f // step + 1]):
            y = 320 + i * min(520, 1300 / max(1, len(words) - 1))
            x = 230 if i % 2 == 0 else 850
            if spaced:
                x, y = WIDTH / 2, 230 + i * 1430 / max(1, len(words) - 1)
            paste_center(canvas, w, x, y, max(1, 1.4 - (f - i * step) * .1))
        write(canvas)


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("poses", type=Path, help="포즈 사진·영상이 든 폴더 (파일 이름순)")
    ap.add_argument("-o", "--output", default="pose_shift.mp4")
    ap.add_argument("--title", default="POSE SHIFT", help="마지막에 뜨는 글자")
    ap.add_argument("--sfx", default="쿵!!,탁!,슈욱,빵!", help="쉼표로 구분, 빈 값이면 없음")
    ap.add_argument("--rumble", default="두둥", help="분신 장면 글자")
    ap.add_argument("--color", type=parse_color, default=parse_color("#7B4DDB"))
    ap.add_argument("--bpm", type=float, default=128, help="음악 빠르기")
    ap.add_argument("--beats", type=float, default=1, help="포즈 하나의 박자 수")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--music", help="배경 음악 파일")
    ap.add_argument("--intro", help="앞에 붙일 영상 (예: hand_window.py 결과)")
    ap.add_argument("--font", help="효과음에 쓸 글꼴 파일")
    ap.add_argument("--cute", action="store_true", help="파스텔·하트·반짝이 스타일")
    ap.add_argument("--model", default="u2net_human_seg",
                    help="rembg 모델. 손에 든 물건이 지워지면 isnet-general-use")
    args = ap.parse_args()

    if not shutil.which("ffmpeg"):
        ap.error("ffmpeg가 필요합니다")
    if not args.poses.is_dir():
        ap.error(f"폴더가 없습니다: {args.poses}")
    for path in (args.music, args.intro):
        if path and not Path(path).is_file():
            ap.error(f"파일이 없습니다: {path}")
    args.font = args.font or next((f for f in FONTS if Path(f).exists()), None)
    if not args.font:
        ap.error("--font로 한글 글꼴 파일을 지정하세요")
    args.sfx = [s for s in args.sfx.split(",") if s]

    files = sorted(p for p in args.poses.iterdir()
                   if p.suffix.lower() in PHOTOS | VIDEOS)
    if not files:
        ap.error("폴더에 사진이나 영상이 없습니다")

    if args.cute:
        global INK
        INK = (112, 48, 96)
    remove = make_remover(args.model)
    seconds = 60 / args.bpm * args.beats
    shots = []
    for i, path in enumerate(files, 1):
        print(f"[{i}/{len(files)}] 배경 제거: {path.name}", flush=True)
        cuts = load_shot(path, remove, seconds)
        if cuts:
            shots.append(cuts)
        else:
            print("  인물을 찾지 못해 건너뜁니다")
    if not shots:
        ap.error("인물이 나온 파일이 없습니다")

    print("영상 만드는 중...", flush=True)
    with tempfile.TemporaryDirectory() as tmp:
        silent = f"{tmp}/body.mp4"
        enc = subprocess.Popen(
            ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
             "-s", f"{WIDTH}x{HEIGHT}", "-r", str(args.fps), "-i", "-",
             "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", silent],
            stdin=subprocess.PIPE)
        render(shots, args, lambda img: enc.stdin.write(img.tobytes()))
        enc.stdin.close()
        if enc.wait():
            raise SystemExit("ffmpeg 인코딩 실패")

        if args.intro:
            fit = (f"fps={args.fps},scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase,"
                   f"crop={WIDTH}:{HEIGHT},setsar=1,format=yuv420p")
            joined = f"{tmp}/joined.mp4"
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", args.intro, "-i", silent,
                            "-filter_complex", f"[0:v]{fit}[a];[1:v]{fit}[b];[a][b]concat=n=2[v]",
                            "-map", "[v]", "-c:v", "libx264", "-crf", "18", joined], check=True)
            silent = joined

        cmd = ["ffmpeg", "-v", "error", "-y", "-i", silent]
        if args.music:  # 음악이 짧으면 반복, 길면 영상 길이에서 자른다
            cmd += ["-stream_loop", "-1", "-i", args.music, "-map", "0:v", "-map", "1:a",
                    "-c:a", "aac", "-shortest"]
        subprocess.run(cmd + ["-c:v", "copy", args.output], check=True)
    print(f"완료: {args.output}")


if __name__ == "__main__":
    main()
