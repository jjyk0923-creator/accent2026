#!/usr/bin/env python3
"""두 손의 엄지·검지 끝을 추적해, 그 사이 창에 변환 영상을 합성한다.

예) python hand_window.py --original me.mp4 --window comic.mp4 -o out.mp4
"""
import argparse
import shutil
import subprocess
import tempfile
import urllib.request
from pathlib import Path

import cv2
import numpy as np

MODEL_URL = ("https://storage.googleapis.com/mediapipe-models/hand_landmarker/"
             "hand_landmarker/float16/1/hand_landmarker.task")
THUMB_TIP, INDEX_TIP = 4, 8


def hands_to_quad(hands):
    """hands: 손마다 21개 (x, y) 픽셀 좌표. 두 손이 아니면 None."""
    if len(hands) < 2:
        return None
    left, right = sorted(hands[:2], key=lambda h: h[0][0])  # 손목 x 기준
    # 손마다 위/아래를 화면 높이로 정해야 손이 뒤집혀도 창이 꼬이지 않는다
    (lt, lb), (rt, rb) = (sorted((h[THUMB_TIP], h[INDEX_TIP]), key=lambda p: p[1])
                          for h in (left, right))
    return np.array([lt, rt, rb, lb], dtype=np.float32)


class QuadTracker:
    """떨림을 줄이고, 잠깐 놓친 프레임은 마지막 창을 유지한다."""

    def __init__(self, smooth=0.5, hold=8):
        self.smooth, self.hold = smooth, hold
        self.quad, self.missed = None, 0

    def update(self, quad):
        if quad is None:
            self.missed += 1
            if self.missed > self.hold:
                self.quad = None
        else:
            self.missed = 0
            self.quad = quad if self.quad is None else (
                self.smooth * self.quad + (1 - self.smooth) * quad)
        return self.quad


def composite(base, inside, quad, feather=3, border=2):
    """quad 안쪽만 inside 영상으로 바꾼다."""
    min_area = base.shape[0] * base.shape[1] * 0.002  # 손을 모으면 창을 닫는다
    if quad is None or cv2.contourArea(quad.astype(np.float32)) < min_area:
        return base.copy()
    pts = np.round(quad).astype(np.int32)
    mask = np.zeros(base.shape[:2], np.uint8)
    cv2.fillPoly(mask, [pts], 255)
    if feather > 0:
        mask = cv2.GaussianBlur(mask, (feather * 2 + 1,) * 2, 0)
    alpha = mask[..., None].astype(np.float32) / 255
    out = (inside * alpha + base * (1 - alpha)).astype(np.uint8)
    if border > 0:
        cv2.polylines(out, [pts], True, (255, 255, 255), border, cv2.LINE_AA)
    return out


def in_ranges(t, ranges):
    return any(start <= t < end for start, end in ranges)


def parse_range(text):
    start, end = (float(v) for v in text.split("-"))
    if end <= start:
        raise argparse.ArgumentTypeError(f"끝이 시작보다 커야 합니다: {text}")
    return start, end


def normalize(src, dst, fps, size=None):
    """폰 영상의 가변 프레임·회전·크기 차이를 없앤다."""
    vf = f"fps={fps}"
    if size:  # 비율을 유지하며 채운 뒤 잘라낸다
        w, h = size
        vf += f",scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}"
    else:
        vf += ",scale=trunc(iw/2)*2:trunc(ih/2)*2"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-an", "-vf", vf,
                    "-c:v", "libx264", "-crf", "14", "-pix_fmt", "yuv420p", str(dst)],
                   check=True)


class Reader:
    """영상이 끝나면 마지막 프레임을 반복한다."""

    def __init__(self, path):
        self.cap, self.last = cv2.VideoCapture(str(path)), None
        self.ended = False

    def read(self):
        ok, frame = self.cap.read()
        if ok:
            self.last = frame
        else:
            self.ended = True
        return self.last


def make_detector(model_path, confidence):
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision

    if not model_path.exists():
        print("손 인식 모델을 내려받습니다...")
        urllib.request.urlretrieve(MODEL_URL, model_path)
    landmarker = vision.HandLandmarker.create_from_options(vision.HandLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(model_path)),
        running_mode=vision.RunningMode.VIDEO, num_hands=2,
        min_hand_detection_confidence=confidence,
        min_tracking_confidence=confidence))

    def detect(frame, ms):
        image = mp.Image(image_format=mp.ImageFormat.SRGB,
                         data=cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
        h, w = frame.shape[:2]
        found = landmarker.detect_for_video(image, ms).hand_landmarks
        return [[(p.x * w, p.y * h) for p in hand] for hand in found]

    return detect, landmarker.close


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--original", required=True, help="원본 영상 (손 추적과 음성에 사용)")
    ap.add_argument("--window", required=True, help="창 안에 보일 변환 영상")
    ap.add_argument("-o", "--output", default="out.mp4")
    ap.add_argument("--full", help="--full-range 구간에서 화면 전체가 될 영상")
    ap.add_argument("--window2", help="--full-range 구간에서 창 안에 보일 영상")
    ap.add_argument("--full-range", type=parse_range, action="append", default=[],
                    metavar="시작-끝", help="초 단위, 예: 18-23 (여러 번 사용 가능)")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--smooth", type=float, default=0.5, help="0~0.9, 클수록 부드럽고 느림")
    ap.add_argument("--hold", type=int, default=8, help="손을 놓쳐도 창을 유지할 프레임 수")
    ap.add_argument("--feather", type=int, default=3, help="창 가장자리 흐림")
    ap.add_argument("--border", type=int, default=2, help="창 테두리 두께, 0이면 없음")
    ap.add_argument("--confidence", type=float, default=0.3, help="손 인식 문턱값")
    ap.add_argument("--debug", action="store_true", help="추적한 꼭짓점 표시")
    ap.add_argument("--model", type=Path,
                    default=Path(__file__).with_name("hand_landmarker.task"))
    args = ap.parse_args()

    if not shutil.which("ffmpeg"):
        ap.error("ffmpeg가 필요합니다")
    if not 0 <= args.smooth < 1:
        ap.error("--smooth는 0 이상 1 미만이어야 합니다")
    if (args.full or args.window2) and not args.full_range:
        ap.error("--full/--window2에는 --full-range가 필요합니다")
    if args.full_range and not (args.full or args.window2):
        ap.error("--full-range에는 --full 또는 --window2가 필요합니다")
    for path in (args.original, args.window, args.full, args.window2):
        if path and not Path(path).is_file():
            ap.error(f"파일이 없습니다: {path}")

    detect, close_detector = make_detector(args.model, args.confidence)

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        normalize(args.original, tmp / "orig.mp4", args.fps)
        cap = cv2.VideoCapture(str(tmp / "orig.mp4"))
        size = (int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)),
                int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)))
        cap.release()

        readers = {"orig": Reader(tmp / "orig.mp4")}
        for name in ("window", "full", "window2"):
            if getattr(args, name):
                normalize(getattr(args, name), tmp / f"{name}.mp4", args.fps, size)
                readers[name] = Reader(tmp / f"{name}.mp4")

        writer = cv2.VideoWriter(str(tmp / "video.mp4"),
                                 cv2.VideoWriter_fourcc(*"mp4v"), args.fps, size)
        tracker = QuadTracker(args.smooth, args.hold)
        index = opened = 0
        while True:
            original = readers["orig"].read()
            if readers["orig"].ended:
                break
            frames = {name: r.read() for name, r in readers.items() if name != "orig"}
            quad = tracker.update(hands_to_quad(detect(original, index * 1000 // args.fps)))
            base, inside = original, frames["window"]
            if in_ranges(index / args.fps, args.full_range):
                base = frames.get("full", base)
                inside = frames.get("window2", inside)
            out = composite(base, inside, quad, args.feather, args.border)
            if quad is not None:
                opened += 1
                if args.debug:
                    for i, p in enumerate(quad):
                        xy = (int(p[0]), int(p[1]))
                        cv2.circle(out, xy, 6, (0, 255, 0), -1)
                        cv2.putText(out, str(i), xy, 0, 0.8, (0, 255, 0), 2)
            writer.write(out)
            index += 1
        writer.release()
        close_detector()

        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp / "video.mp4"),
                        "-i", args.original, "-map", "0:v:0", "-map", "1:a:0?",
                        "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p",
                        "-c:a", "aac", "-shortest", args.output], check=True)

    print(f"완료: {args.output} (전체 {index}프레임 중 {opened}프레임에서 손 추적됨)")


if __name__ == "__main__":
    main()
