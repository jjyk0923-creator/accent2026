import numpy as np
from PIL import Image

from pose_shift import center_y, frame_counts, parse_color, shot_style, sticker, trim


def cutout():
    img = np.zeros((100, 100, 4), np.uint8)
    img[30:70, 40:60] = (200, 0, 0, 255)
    return Image.fromarray(img)


def test_trim_removes_empty_margin():
    assert trim(cutout()).size == (20, 40)
    assert trim(Image.new("RGBA", (10, 10))) is None


def test_sticker_adds_white_outline_and_dark_shadow():
    out = sticker(trim(cutout()), outline=4, shadow=6)
    assert out.size == (20 + 2 * 4 + 6, 40 + 2 * 4 + 6)
    assert out.getpixel((1, 24))[:3] == (255, 255, 255)
    assert out.getpixel((out.width - 2, 30))[:3] == (30, 20, 45)


def test_beat_frames_do_not_drift():
    counts = frame_counts(shots=16, bpm=128, beats=1, fps=30)
    assert sum(counts) == round(16 * 60 / 128 * 30)
    assert set(counts) <= {14, 15}


def test_shot_styles_cycle_and_start_full():
    assert shot_style(0) == "full"
    assert {shot_style(i) for i in range(8)} == {"full", "close", "tilt"}


def test_parse_color():
    assert parse_color("#7B4DDB") == (123, 77, 219)


def test_cropped_pose_sits_on_bottom_edge():
    assert center_y(1000, 960, bleed=False) == 960
    assert center_y(1000, 960, bleed=True) + 500 > 1920
