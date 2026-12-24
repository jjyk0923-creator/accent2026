import numpy as np

from hand_window import QuadTracker, composite, hands_to_quad, in_ranges


def hand(wrist_x, thumb, index):
    pts = [(wrist_x, 0)] * 21
    pts[4], pts[8] = thumb, index
    return pts


def test_quad_is_ordered_left_to_right_regardless_of_detection_order():
    left, right = hand(10, (20, 80), (20, 20)), hand(90, (80, 80), (80, 20))
    expected = [[20, 20], [80, 20], [80, 80], [20, 80]]
    assert hands_to_quad([right, left]).tolist() == expected
    assert hands_to_quad([left]) is None


def test_tracker_smooths_holds_then_closes():
    t = QuadTracker(smooth=0.5, hold=2)
    t.update(np.zeros((4, 2)))
    assert t.update(np.full((4, 2), 10.0))[0, 0] == 5
    assert t.update(None) is not None
    assert t.update(None) is not None
    assert t.update(None) is None


def test_composite_changes_only_inside_quad():
    base = np.zeros((100, 100, 3), np.uint8)
    inside = np.full((100, 100, 3), 200, np.uint8)
    quad = np.array([[20, 20], [80, 20], [80, 80], [20, 80]], np.float32)
    out = composite(base, inside, quad, feather=0, border=0)
    assert out[50, 50, 0] == 200 and out[5, 5, 0] == 0
    assert not composite(base, inside, None).any()


def test_ranges_include_start_exclude_end():
    assert in_ranges(18, [(18, 23)]) and not in_ranges(23, [(18, 23)])


def test_flipped_hand_does_not_twist_window():
    left = hand(10, thumb=(20, 20), index=(20, 80))  # 엄지가 위
    right = hand(90, thumb=(80, 80), index=(80, 20))
    assert hands_to_quad([left, right]).tolist() == [[20, 20], [80, 20], [80, 80], [20, 80]]


def test_tiny_quad_is_not_drawn():
    base = np.zeros((100, 100, 3), np.uint8)
    inside = np.full((100, 100, 3), 200, np.uint8)
    quad = np.array([[50, 50], [53, 50], [53, 53], [50, 53]], np.float32)
    assert not composite(base, inside, quad).any()
