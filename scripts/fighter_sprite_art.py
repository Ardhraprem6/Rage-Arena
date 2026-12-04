"""Continuous bone-weighted 2D mesh skinning renderer for Rage Arena fighter sprites."""

from dataclasses import dataclass
from functools import cached_property
from math import cos, pi, radians, sin

import cv2
import numpy as np
from PIL import Image


ART_SIZE = (672, 480)
FRAME_SIZE = (672, 480)
FLOOR = 410
EMPTY_PAIR = ((0, 0), (0, 0))


@dataclass
class Pose:
    shift: tuple = (0, 0)
    lean: float = 0
    head: float = 0
    hands: tuple = EMPTY_PAIR
    feet: tuple = EMPTY_PAIR
    fists: tuple = (0, 0)
    toes: tuple = (0, 0)
    tail: float = 0
    roll: float = 0


# Coordinates on 672x480 normalized idle-01 master poses:
# (head, neck, limb0(far arm), limb1(near arm), limb2(front leg), limb3(rear leg))
LANDMARKS = {
    'ryu': (
        (351, 134), (348, 158),
        ((382, 174), (401, 217), (425, 195), (448, 170)),
        ((288, 170), (266, 212), (304, 210), (334, 198)),
        ((372, 266), (425, 300), (428, 381), (470, 400)),
        ((301, 267), (270, 320), (221, 382), (201, 403)),
    ),
    'akari': (
        (350, 154), (344, 180),
        ((365, 195), (397, 228), (419, 206), (434, 188)),
        ((306, 194), (280, 226), (308, 220), (334, 204)),
        ((357, 268), (420, 307), (435, 383), (463, 402)),
        ((314, 270), (262, 327), (217, 387), (201, 405)),
    ),
    'arjun': (
        (359, 143), (348, 167),
        ((398, 180), (404, 219), (428, 224), (458, 216)),
        ((274, 172), (240, 214), (274, 220), (312, 216)),
        ((370, 274), (408, 302), (397, 378), (436, 396)),
        ((298, 279), (253, 327), (229, 381), (214, 404)),
    ),
    'arudora': (
        (344, 144), (338, 171),
        ((374, 182), (395, 220), (421, 206), (432, 174)),
        ((301, 178), (265, 215), (300, 211), (327, 196)),
        ((353, 263), (399, 311), (433, 380), (451, 395)),
        ((315, 266), (283, 321), (235, 379), (215, 404)),
    ),
    'ren': (
        (344, 136), (343, 161),
        ((378, 166), (414, 192), (430, 168), (438, 146)),
        ((298, 174), (292, 208), (274, 228), (254, 244)),
        ((348, 254), (406, 317), (458, 377), (477, 402)),
        ((310, 253), (261, 308), (262, 383), (233, 400)),
    ),
    'chun-li': (
        (315, 160), (313, 186),
        ((348, 200), (364, 232), (412, 240), (450, 232)),
        ((280, 194), (252, 172), (268, 134), (312, 114)),
        ((344, 294), (418, 286), (382, 366), (404, 392)),
        ((284, 290), (240, 326), (184, 378), (155, 405)),
    ),
    'dhalsim': (
        (349, 138), (346, 165),
        ((372, 168), (384, 201), (416, 192), (456, 180)),
        ((288, 162), (259, 192), (252, 155), (239, 130)),
        ((345, 264), (358, 308), (327, 376), (355, 401)),
        ((298, 254), (279, 267), (343, 319), (351, 353)),
    ),
    'gen': (
        (348, 151), (344, 179),
        ((386, 186), (413, 216), (451, 199), (476, 188)),
        ((292, 188), (244, 212), (273, 215), (324, 198)),
        ((357, 269), (421, 305), (436, 376), (485, 404)),
        ((308, 271), (257, 330), (242, 384), (218, 399)),
    ),
    'mei': (
        (338, 149), (332, 174),
        ((372, 188), (400, 221), (429, 211), (452, 176)),
        ((298, 188), (272, 226), (303, 230), (332, 234)),
        ((350, 264), (412, 300), (452, 383), (481, 404)),
        ((309, 264), (246, 304), (235, 382), (208, 403)),
    ),
    'mika': (
        (320, 146), (318, 168),
        ((348, 178), (359, 205), (376, 181), (382, 164)),
        ((289, 178), (271, 205), (287, 227), (304, 228)),
        ((334, 264), (355, 323), (357, 381), (388, 402)),
        ((308, 264), (293, 326), (273, 382), (269, 404)),
    ),
    'zora': (
        (334, 151), (327, 175),
        ((358, 185), (374, 214), (394, 204), (414, 178)),
        ((292, 184), (282, 218), (303, 209), (334, 200)),
        ((336, 260), (387, 302), (398, 379), (433, 403)),
        ((308, 262), (265, 319), (226, 378), (216, 404)),
    ),
    'cammy': (
        (348, 153), (340, 181),
        ((388, 190), (416, 214), (362, 224), (332, 210)),
        ((318, 198), (320, 238), (378, 244), (416, 232)),
        ((358, 263), (440, 282), (397, 371), (418, 394)),
        ((308, 267), (262, 323), (213, 361), (177, 401)),
    ),
    'e-honda': (
        (371, 149), (357, 179),
        ((406, 178), (412, 216), (444, 235), (466, 240)),
        ((274, 168), (234, 200), (266, 233), (306, 240)),
        ((381, 260), (406, 295), (403, 361), (435, 380)),
        ((266, 259), (229, 293), (212, 371), (190, 401)),
    ),
    'rook': (
        (347, 122), (338, 152),
        ((362, 168), (384, 205), (399, 188), (418, 158)),
        ((284, 164), (274, 203), (304, 199), (334, 188)),
        ((352, 240), (393, 298), (387, 372), (423, 394)),
        ((310, 238), (287, 311), (267, 379), (262, 408)),
    ),
    'kuro': (
        (348, 126), (344, 156),
        ((378, 184), (390, 216), (396, 242), (400, 268)),
        ((294, 176), (282, 212), (298, 248), (316, 274)),
        ((352, 268), (362, 324), (366, 368), (386, 379)),
        ((312, 270), (298, 328), (292, 384), (274, 406)),
    ),
    'tora': (
        (380, 144), (364, 172),
        ((388, 194), (398, 224), (418, 248), (428, 272)),
        ((310, 188), (296, 226), (322, 256), (344, 272)),
        ((366, 268), (386, 318), (402, 374), (432, 392)),
        ((322, 270), (304, 324), (284, 374), (272, 402)),
    ),
}


def rotate(degrees):
    angle = radians(degrees)
    return np.array(((cos(angle), -sin(angle)), (sin(angle), cos(angle))))


def unit(vector):
    return vector / max(1e-5, np.linalg.norm(vector))


def limb_joints(rest, start, target, stretch):
    """Solve 2-bone IK keeping the bend direction matching the fighter's source pose."""
    length_a = np.linalg.norm(rest[1] - rest[0])
    length_b = np.linalg.norm(rest[2] - rest[1])
    distance = np.linalg.norm(target - start)
    extension = np.clip(distance / max(1e-4, length_a + length_b), 1.0, stretch)
    length_a *= extension
    length_b *= extension
    distance = np.clip(distance, abs(length_a - length_b) + 1.0, length_a + length_b - 1.0)
    along = unit(target - start if distance > 1 else rest[2] - rest[0])
    normal = np.array((-along[1], along[0]))
    rest_axis = rest[2] - rest[0]
    bend = rest_axis[0] * (rest[1, 1] - rest[0, 1]) - rest_axis[1] * (rest[1, 0] - rest[0, 0])
    projection = (distance ** 2 + length_a ** 2 - length_b ** 2) / (2 * distance)
    side = np.sqrt(max(0.0, length_a ** 2 - projection ** 2)) * (-1 if bend < 0 else 1)
    return start + along * projection + normal * side, start + along * distance


def bone_matrix(source, target, allow_stretch=False):
    """2x2 linear transform + translation mapping rest segment -> target segment."""
    a0, b0 = source
    a1, b1 = target
    v0 = b0 - a0
    v1 = b1 - a1
    l0 = max(1e-4, np.linalg.norm(v0))
    l1 = max(1e-4, np.linalg.norm(v1))
    u0 = v0 / l0
    u1 = v1 / l1
    n0 = np.array((-u0[1], u0[0]))
    n1 = np.array((-u1[1], u1[0]))
    scale_along = (l1 / l0) if allow_stretch else 1.0
    m_src = np.column_stack((u0 * l0, n0 * l0))
    m_dst = np.column_stack((u1 * (l0 * scale_along), n1 * l0))
    mat = m_dst @ np.linalg.inv(m_src)
    delta = a1 - mat @ a0
    return mat, delta


def seg_dist_sq(px, py, a, b):
    """Squared distance from grid points (px, py) to segment a->b."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    denom = max(1e-4, dx * dx + dy * dy)
    t = np.clip(((px - a[0]) * dx + (py - a[1]) * dy) / denom, 0.0, 1.0)
    qx = a[0] + t * dx
    qy = a[1] + t * dy
    return (px - qx) ** 2 + (py - qy) ** 2


def warp_skinned_layer(rgba, bbox, bones_src, bones_dst, sigmas, out_shape, stretches=None, weight_maps=None):
    """
    Fine-grid (step=3) premultiplied-alpha Linear Blend Skinning onto 672x480.
    Uses anatomical watershed weight_maps when provided to eliminate hand<->bicep cross-talk streaks.
    """
    if bbox is None or not bones_src:
        return None
    x0, y0, x1, y1 = bbox
    pad = 8
    x0 = max(0, x0 - pad)
    y0 = max(0, y0 - pad)
    x1 = min(rgba.shape[1], x1 + pad)
    y1 = min(rgba.shape[0], y1 + pad)
    if x1 <= x0 or y1 <= y0:
        return None

    step = 4
    xs = np.linspace(x0, x1, max(4, int(np.ceil((x1 - x0) / step)) + 1), dtype=np.float32)
    ys = np.linspace(y0, y1, max(4, int(np.ceil((y1 - y0) / step)) + 1), dtype=np.float32)
    gx, gy = np.meshgrid(xs, ys)
    gh, gw = gx.shape

    weights, mats = [], []
    iy = np.clip(np.round(gy).astype(np.int32), 0, rgba.shape[0] - 1)
    ix = np.clip(np.round(gx).astype(np.int32), 0, rgba.shape[1] - 1)
    for idx, (src, dst, sig) in enumerate(zip(bones_src, bones_dst, sigmas)):
        allow = stretches[idx] if stretches is not None else False
        mat, delta = bone_matrix(src, dst, allow_stretch=allow)
        mats.append((mat, delta))
        if weight_maps is not None:
            weights.append(weight_maps[idx][iy, ix])
        else:
            d2 = seg_dist_sq(gx, gy, src[0], src[1])
            weights.append(np.exp(-d2 / (2.0 * sig * sig)) + 1e-6 / (1.0 + d2 / (sig * sig)))

    w_arr = np.stack(weights, axis=0)
    w_sum = w_arr.sum(axis=0)
    w_norm = w_arr / np.maximum(1e-7, w_sum)

    tx = np.zeros_like(gx)
    ty = np.zeros_like(gy)
    for idx, (mat, delta) in enumerate(mats):
        wn = w_norm[idx]
        tx += wn * (mat[0, 0] * gx + mat[0, 1] * gy + delta[0])
        ty += wn * (mat[1, 0] * gx + mat[1, 1] * gy + delta[1])

    out_h, out_w = out_shape
    tx_min = max(0, int(np.floor(tx.min())) - 2)
    ty_min = max(0, int(np.floor(ty.min())) - 2)
    tx_max = min(out_w, int(np.ceil(tx.max())) + 2)
    ty_max = min(out_h, int(np.ceil(ty.max())) + 2)
    if tx_max <= tx_min or ty_max <= ty_min:
        return None

    roi_h, roi_w = ty_max - ty_min, tx_max - tx_min
    map_x = np.full((roi_h, roi_w), -1.0, dtype=np.float32)
    map_y = np.full((roi_h, roi_w), -1.0, dtype=np.float32)
    alpha_ch = rgba[:, :, 3]

    for r in range(gh - 1):
        sy0 = max(0, int(np.floor(gy[r, 0])) - 1)
        sy1 = min(rgba.shape[0], int(np.ceil(gy[r + 1, 0])) + 2)
        if alpha_ch[sy0:sy1, x0:x1].max(initial=0) == 0:
            continue
        for c in range(gw - 1):
            sx0 = max(0, int(np.floor(gx[r, c])) - 1)
            sx1 = min(rgba.shape[1], int(np.ceil(gx[r, c + 1])) + 2)
            if alpha_ch[sy0:sy1, sx0:sx1].max(initial=0) == 0:
                continue

            quad_dst = (
                (tx[r, c] - tx_min, ty[r, c] - ty_min),
                (tx[r, c + 1] - tx_min, ty[r, c + 1] - ty_min),
                (tx[r + 1, c + 1] - tx_min, ty[r + 1, c + 1] - ty_min),
                (tx[r + 1, c] - tx_min, ty[r + 1, c] - ty_min),
            )
            quad_src = (
                (gx[r, c], gy[r, c]),
                (gx[r, c + 1], gy[r, c + 1]),
                (gx[r + 1, c + 1], gy[r + 1, c + 1]),
                (gx[r + 1, c], gy[r + 1, c]),
            )
            for tri_idx in ((0, 1, 2), (0, 2, 3)):
                d_pts = np.float32([quad_dst[i] for i in tri_idx])
                s_pts = np.float32([quad_src[i] for i in tri_idx])
                area = (d_pts[1, 0] - d_pts[0, 0]) * (d_pts[2, 1] - d_pts[0, 1]) - (
                    d_pts[2, 0] - d_pts[0, 0]
                ) * (d_pts[1, 1] - d_pts[0, 1])
                if area <= 0.08:
                    continue
                bx0 = max(0, int(np.floor(d_pts[:, 0].min())))
                by0 = max(0, int(np.floor(d_pts[:, 1].min())))
                bx1 = min(roi_w, int(np.ceil(d_pts[:, 0].max())) + 1)
                by1 = min(roi_h, int(np.ceil(d_pts[:, 1].max())) + 1)
                if bx1 <= bx0 or by1 <= by0:
                    continue
                py_loc, px_loc = np.mgrid[by0:by1, bx0:bx1]
                w0 = (
                    (d_pts[1, 0] - px_loc) * (d_pts[2, 1] - py_loc)
                    - (d_pts[2, 0] - px_loc) * (d_pts[1, 1] - py_loc)
                ) / area
                w1 = (
                    (d_pts[2, 0] - px_loc) * (d_pts[0, 1] - py_loc)
                    - (d_pts[0, 0] - px_loc) * (d_pts[2, 1] - py_loc)
                ) / area
                w2 = 1.0 - w0 - w1
                inside = (w0 >= -0.015) & (w1 >= -0.015) & (w2 >= -0.015)
                if not inside.any():
                    continue
                sx = w0 * s_pts[0, 0] + w1 * s_pts[1, 0] + w2 * s_pts[2, 0]
                sy = w0 * s_pts[0, 1] + w1 * s_pts[1, 1] + w2 * s_pts[2, 1]
                map_x[by0:by1, bx0:bx1][inside] = sx[inside]
                map_y[by0:by1, bx0:bx1][inside] = sy[inside]

    # Premultiply RGB by alpha before bicubic remap to prevent black edge ringing
    rgba_f = rgba.astype(np.float32)
    a_f = rgba_f[:, :, 3:4] / 255.0
    premul = np.concatenate([rgba_f[:, :, :3] * a_f, rgba_f[:, :, 3:4]], axis=2)
    warped = cv2.remap(
        premul,
        map_x,
        map_y,
        interpolation=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(0.0, 0.0, 0.0, 0.0),
    )
    wa = np.clip(warped[:, :, 3:4], 0.0, 255.0)
    w_rgb = np.zeros_like(warped[:, :, :3])
    nz = wa[:, :, 0] > 1.5
    w_rgb[nz] = np.clip(warped[:, :, :3][nz] * (255.0 / wa[nz]), 0.0, 255.0)
    roi = np.concatenate([w_rgb, wa], axis=2).astype(np.uint8)

    out = np.zeros((out_h, out_w, 4), dtype=np.uint8)
    out[ty_min:ty_max, tx_min:tx_max] = roi
    return out


def seal_thin_gaps(rgba, size=3):
    """Fill tiny 1-2px interior pinholes inside deformed joints without blurring outer ink outlines."""
    if rgba is None:
        return None
    alpha = rgba[:, :, 3]
    fg = (alpha > 20).astype(np.uint8)
    # Fill strictly enclosed 1-2px pinholes inside the silhouette using morphological close
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size))
    closed = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, kernel)
    added = (closed > 0) & (fg == 0)
    if not added.any():
        return rgba
    # Only fill interior holes (where at least 5 of 8 neighbors are opaque), never fatten outer silhouettes
    neigh = cv2.boxFilter(fg.astype(np.float32), -1, (3, 3), normalize=False)
    interior_hole = added & (neigh >= 5.0)
    if not interior_hole.any():
        return rgba
    out = rgba.copy()
    # Copy nearest opaque color via 3x3 dilation instead of blurry Telea inpaint
    dil_rgb = cv2.dilate(rgba[:, :, :3], np.ones((3, 3), np.uint8))
    out[:, :, :3][interior_hole] = dil_rgb[interior_hole]
    out[:, :, 3][interior_hole] = 255
    return out


class FighterArt:
    def __init__(self, root, fighter):
        self.id = fighter
        head, neck, *limbs = LANDMARKS[fighter]
        self.head = np.array(head, dtype=float)
        self.neck = np.array(neck, dtype=float)
        self.limbs = np.array(limbs, dtype=float)
        self.hips = self.limbs[2:, 0].mean(axis=0)
        source_path = root / fighter / 'motions' / 'idle' / 'idle-01.png'
        self.source = Image.open(source_path).convert('RGBA')
        self.source_arr = np.array(self.source)
        self.tail_pivot = np.array((self.hips[0] - 24, self.hips[1] + 8), dtype=float)
        self.layers, self.layer_bboxes = self._build_clean_layers()

    @cached_property
    def bones(self):
        return {
            'body': (self.neck, self.hips),
            'head': (self.neck, self.head),
            **{
                (limb, part): (points[part], points[part + 1])
                for limb, points in enumerate(self.limbs)
                for part in range(3)
            },
        }

    def _build_clean_layers(self):
        """
        Separate character into unbroken anatomical layers using ink-aware cv2.watershed:
        - Region boundaries snap directly onto dark ink outlines around arms, hands, torso, and face.
        - Hard anatomical locks prevent limbs from ever stealing faces, beards, hair, or skull necklaces.
        """
        arr = self.source_arr
        alpha = arr[:, :, 3]
        h, w = alpha.shape
        yy, xx = np.indices((h, w), dtype=np.float32)
        shoulder_span = max(36.0, np.linalg.norm(self.limbs[0, 0] - self.limbs[1, 0]))
        fg = alpha > 16

        # Build an ink-highlighted guide image for cv2.watershed so boundaries lock onto dark outlines
        rgb_u8 = arr[:, :, :3]
        gray = cv2.cvtColor(rgb_u8, cv2.COLOR_RGB2GRAY).astype(np.float32)
        grad_x = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
        grad_y = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
        edge_mag = np.hypot(grad_x, grad_y)
        # Local black-hat detects thin dark ink outlines without penalizing dark suits/fur (Ren, Kuro, Tora)
        blackhat = cv2.morphologyEx(gray.astype(np.uint8), cv2.MORPH_BLACKHAT, np.ones((7, 7), np.uint8)).astype(np.float32)
        ridge = np.clip(edge_mag * 0.55 + blackhat * 1.8, 0.0, 255.0).astype(np.uint8)
        guide = np.dstack([
            np.clip(rgb_u8[:, :, 0].astype(np.int16) - ridge // 3, 0, 255).astype(np.uint8),
            np.clip(rgb_u8[:, :, 1].astype(np.int16) - ridge // 3, 0, 255).astype(np.uint8),
            ridge,
        ])

        # Tail mask for Kuro & Tora (behind hips; captures full wolf/tiger tail without stealing foot or orange cloth)
        tail_mask = np.zeros((h, w), dtype=np.uint8)
        if self.id in ('kuro', 'tora'):
            if self.id == 'kuro':
                rgb_k = arr[:, :, :3].astype(np.int16)
                is_orange = (rgb_k[:, :, 0] > rgb_k[:, :, 2] + 22)
                tail_box = (xx < 306) & (yy >= 264) & (yy <= 354) & (~is_orange)
                rear_foot_d2 = seg_dist_sq(xx, yy, self.limbs[3, 2], self.limbs[3, 3])
                tail_mask = (fg & tail_box & (rear_foot_d2 > 22 ** 2)).astype(np.uint8)
            else:
                tail_box = (xx < self.hips[0] - 36) & (yy > self.hips[1] - 10)
                rear_foot_d2 = seg_dist_sq(xx, yy, self.limbs[3, 1], self.limbs[3, 3])
                tail_mask = (fg & tail_box & (rear_foot_d2 > 34 ** 2)).astype(np.uint8)

        # Watershed markers: 1 = far background (>= 6px outside fg), 2 = torso_head, 3..6 = limb0..limb3
        # Keeping marker 1 outside a 6px buffer around fg prevents background from eating ANY outer ink/limb pixels!
        fg_buf = cv2.dilate(fg.astype(np.uint8), np.ones((11, 11), np.uint8)) > 0
        markers = np.zeros((h, w), dtype=np.int32)
        markers[~fg_buf] = 1
        markers[tail_mask > 0] = 1

        def draw_seed_seg(p0, p1, label_id, thickness=4, start_frac=0.0, end_frac=1.0):
            a = p0 + (p1 - p0) * start_frac
            b = p0 + (p1 - p0) * end_frac
            tmp = np.zeros((h, w), dtype=np.uint8)
            cv2.line(tmp, (int(round(a[0])), int(round(a[1]))), (int(round(b[0])), int(round(b[1]))), 1, thickness)
            markers[(tmp > 0) & fg & (tail_mask == 0)] = label_id

        # Protect a generous corridor around arms/legs so torso/hair seeds never steal biceps or thighs
        arm_corridor = np.zeros((h, w), dtype=bool)
        for arm_i in (0, 1):
            for part_i in range(3):
                arm_corridor |= seg_dist_sq(xx, yy, self.limbs[arm_i, part_i], self.limbs[arm_i, part_i + 1]) <= 20 ** 2
        leg_corridor = np.zeros((h, w), dtype=bool)
        for leg_i in (2, 3):
            for part_i in range(2):
                leg_corridor |= seg_dist_sq(xx, yy, self.limbs[leg_i, part_i], self.limbs[leg_i, part_i + 1]) <= 18 ** 2

        # Seed torso_head spine, narrow chest core (outside arm/leg corridors), and head
        draw_seed_seg(self.neck, self.hips, 2, thickness=14, start_frac=0.0, end_frac=0.72 if self.id == 'cammy' else 0.82)
        chest_core = fg & (seg_dist_sq(xx, yy, self.neck, self.hips) <= 18 ** 2) & (~arm_corridor) & (~leg_corridor) & (tail_mask == 0)
        markers[chest_core] = 2
        draw_seed_seg(self.neck, self.head, 2, thickness=14, start_frac=0.0, end_frac=1.0)
        head_r2 = (xx - self.head[0]) ** 2 + (yy - self.head[1]) ** 2
        markers[(head_r2 <= 18 ** 2) & fg] = 2

        # Seed trailing hair/headbands/ribbons strictly outside arm corridors
        rgb_i = arr[:, :, :3].astype(np.int16)
        if self.id == 'ryu':
            trailing = fg & (xx < 320) & (yy < 160) & (~arm_corridor)
        elif self.id == 'ren':
            trailing = fg & (xx < 325) & (yy < 155) & (rgb_i[:, :, 0] > rgb_i[:, :, 2] + 25) & (~arm_corridor)
        elif self.id == 'chun-li':
            trailing = fg & (xx < 375) & (yy < 178) & (~arm_corridor)
        elif self.id == 'cammy':
            cammy_braid = fg & (xx < 302) & (yy < 276) & (rgb_i[:, :, 0] > 130) & (rgb_i[:, :, 1] > 95) & (rgb_i[:, :, 2] < 100)
            cammy_bang = fg & (xx > self.head[0]) & (yy < self.limbs[0, 0, 1] - 10) & (rgb_i[:, :, 0] > 130) & (rgb_i[:, :, 1] > 95) & (rgb_i[:, :, 2] < 110)
            trailing = cammy_braid | cammy_bang
        elif self.id in ('akari', 'arudora', 'zora', 'tora'):
            trailing = fg & (xx < self.limbs[1, 0, 0] - 10) & (yy < self.neck[1] + (88 if self.id in ('akari', 'arudora') else 40)) & (~arm_corridor)
        else:
            trailing = np.zeros((h, w), dtype=bool)
        markers[trailing] = 2

        # Seed limbs (3..6)
        for limb in range(4):
            pts = self.limbs[limb]
            lid = 3 + limb
            if limb < 2:
                s_frac = 0.0 if self.id in ('kuro', 'tora', 'ren') else 0.08
                thick = 9 if self.id in ('kuro', 'tora', 'ren', 'e-honda', 'arjun') else 7
                draw_seed_seg(pts[0], pts[1], lid, thickness=thick, start_frac=s_frac, end_frac=1.0)
                draw_seed_seg(pts[1], pts[2], lid, thickness=6, start_frac=0.0, end_frac=1.0)
                draw_seed_seg(pts[2], pts[3], lid, thickness=5, start_frac=0.0, end_frac=0.92)
            else:
                draw_seed_seg(pts[0], pts[1], lid, thickness=10 if self.id == 'cammy' else 8, start_frac=0.0 if self.id == 'cammy' else 0.14, end_frac=1.0)
                draw_seed_seg(pts[1], pts[2], lid, thickness=6, start_frac=0.0, end_frac=1.0)
                draw_seed_seg(pts[2], pts[3], lid, thickness=5, start_frac=0.0, end_frac=0.92)
        if self.id == 'cammy':
            # Explicitly seed Cammy's rear thigh skin across the green leotard seam so limb3 owns the full thigh
            draw_seed_seg(np.array([292.0, 286.0]), self.limbs[3, 1], 6, thickness=12, start_frac=0.0, end_frac=1.0)

        # Run watershed
        ws = cv2.watershed(guide, markers.copy())
        # Guarantee ZERO dropped foreground pixels: assign any fg pixel labeled <= 1 (bg or ridge)
        # to the nearest valid anatomical region (2..6) by Euclidean distance!
        lost = fg & (tail_mask == 0) & (ws <= 1)
        if lost.any():
            part_dists = []
            for lbl in (2, 3, 4, 5, 6):
                m_lbl = ((ws == lbl) & fg).astype(np.uint8)
                if m_lbl.any():
                    part_dists.append(cv2.distanceTransform(1 - m_lbl, cv2.DIST_L2, 3))
                else:
                    part_dists.append(np.full((h, w), 1e6, dtype=np.float32))
            best_lbl = np.argmin(np.stack(part_dists, axis=0), axis=0) + 2
            ws[lost] = best_lbl[lost]

        # Hard anatomical protection locks:
        # 1) Never let arms steal face/head/neck/skulls/beard (within tight head/face radius, excluding hands clearly outside)
        face_guard = fg & (
            ((xx - self.head[0]) ** 2 + (yy - self.head[1]) ** 2 <= 24 ** 2)
            | ((np.abs(xx - self.neck[0]) < 24) & (yy >= self.head[1] - 12) & (yy <= self.neck[1] + 10))
        )
        # Keep Chun-Li's raised near hand (312, 114) and Ryu/Akari hands free if outside face_guard
        for limb in (0, 1):
            hand_d2 = seg_dist_sq(xx, yy, self.limbs[limb, 2], self.limbs[limb, 3])
            face_guard &= (hand_d2 > 14 ** 2)
        ws[face_guard] = 2

        # 2) Protect E. Honda face paint & Dhalsim skulls & Gen beard strictly on torso_head
        if self.id == 'e-honda':
            ws[fg & (xx >= 338) & (xx <= 394) & (yy <= 185)] = 2
        elif self.id == 'dhalsim':
            ws[fg & (xx >= 324) & (xx <= 372) & (yy >= 158) & (yy <= 202)] = 2
        elif self.id == 'gen':
            ws[fg & (xx >= 336) & (xx <= 374) & (yy >= 165) & (yy <= 220)] = 2
        elif self.id == 'tora':
            # Keep Tora's white tiger beard/mane and upper chest fur sharp on torso_head
            ws[fg & (xx >= 332) & (yy >= 120) & (yy <= 228) & (seg_dist_sq(xx, yy, self.limbs[0, 0], self.limbs[0, 3]) > 14 ** 2)] = 2
        elif self.id == 'cammy':
            # Keep Cammy's braids (including outline links beside shoulder), forehead bang, and green leotard protected
            rgb_cam = arr[:, :, :3].astype(np.int16)
            cam_braid = fg & (xx < 304) & (seg_dist_sq(xx, yy, self.limbs[1, 0], self.limbs[1, 1]) > 14 ** 2) & (yy <= 252)
            cam_braid |= fg & (xx < 302) & (yy < 276) & (rgb_cam[:, :, 0] > 120) & (rgb_cam[:, :, 1] > 85) & (rgb_cam[:, :, 2] < 105)
            ws[cam_braid] = 2
            ws[fg & (xx > self.head[0]) & (yy < self.limbs[0, 0, 1] - 10) & (rgb_cam[:, :, 0] > 130) & (rgb_cam[:, :, 1] > 95) & (rgb_cam[:, :, 2] < 110)] = 2
            cammy_leotard = fg & (rgb_cam[:, :, 1] > rgb_cam[:, :, 0] + 20) & (rgb_cam[:, :, 1] > rgb_cam[:, :, 2] + 20) & (xx >= 312) & (xx <= 372) & (yy >= 176) & (yy <= 308)
            ws[cammy_leotard & (seg_dist_sq(xx, yy, self.limbs[1, 1], self.limbs[1, 3]) > 15 ** 2)] = 2
            # Assign rear thigh skin + camo cleanly to limb 3 (never leave upper thigh edge stuck on torso_head!)
            cam_rear_thigh = fg & (yy > 256) & (xx < 328) & (~cammy_leotard) & (~cam_braid)
            ws[cam_rear_thigh] = 6
            # Ensure Cammy's lower fingers stay on limb 1 (near arm) and never leak to front leg (limb 2)
            ws[fg & (seg_dist_sq(xx, yy, self.limbs[1, 2], self.limbs[1, 3]) <= 16 ** 2)] = 4

        # 3) Keep skirts/sashes/belts on torso_head (never pulled into legs/arms)
        if self.id in ('akari', 'chun-li', 'gen', 'mei', 'e-honda', 'tora'):
            skirt_w = shoulder_span * (0.55 if self.id == 'mei' else (0.42 if self.id == 'chun-li' else 0.34))
            cloth = fg & (np.abs(xx - self.hips[0]) < skirt_w) & (yy > self.hips[1] - 14) & (yy < self.hips[1] + 112)
            if self.id == 'chun-li':
                rgb_c = arr[:, :, :3].astype(np.int16)
                cloth &= (rgb_c[:, :, 2] > rgb_c[:, :, 0] + 20) | (np.abs(xx - self.hips[0]) < shoulder_span * 0.28)
            if self.id in ('mei', 'tora'):
                cloth &= (seg_dist_sq(xx, yy, self.limbs[1, 1], self.limbs[1, 3]) > 14 ** 2)
            ws[cloth] = 2

        torso_mask = (fg & (ws == 2) & (tail_mask == 0)).astype(np.uint8)
        if self.id == 'cammy':
            # Keep Cammy's rear thigh (skin + camo up to green leotard border) 100% on limb3!
            rgb_c2 = arr[:, :, :3].astype(np.int16)
            cam_leo = (rgb_c2[:, :, 1] > rgb_c2[:, :, 0] + 20) & (rgb_c2[:, :, 1] > rgb_c2[:, :, 2] + 20)
            cam_br = (xx < 302) & (yy < 276) & (rgb_c2[:, :, 0] > 120) & (rgb_c2[:, :, 1] > 85) & (rgb_c2[:, :, 2] < 105)
            steal_thigh = (torso_mask > 0) & (yy > 258) & (xx < 328) & (~cam_leo) & (~cam_br)
            torso_mask[steal_thigh] = 0
            ws[steal_thigh] = 6

        rgb = arr[:, :, :3].astype(np.int16)
        kuro_hakama = (
            (self.id == 'kuro')
            & (rgb[:, :, 0] > rgb[:, :, 2] + 42)
            & (yy > 240)
        )

        limb_masks = {}
        for limb in range(4):
            lm = (fg & (ws == (3 + limb)) & (tail_mask == 0)).astype(np.uint8)
            if self.id == 'cammy' and limb == 2:
                # Never allow front thigh/leg to claim fingers or torso leotard above front hip
                cam_leo = (rgb[:, :, 1] > rgb[:, :, 0] + 20) & (rgb[:, :, 1] > rgb[:, :, 2] + 20) & (yy < 286) & (xx < 362)
                lm &= ((yy >= 246) & (~cam_leo)).astype(np.uint8)
            elif self.id == 'cammy' and limb == 3:
                cam_br = (xx < 302) & (yy < 276) & (rgb[:, :, 0] > 120) & (rgb[:, :, 1] > 85) & (rgb[:, :, 2] < 105)
                lm = ((lm > 0) | (fg & (yy > 256) & (xx < 328) & (~(rgb[:, :, 1] > rgb[:, :, 0] + 20)) & (~cam_br))).astype(np.uint8)
                lm &= (~cam_br).astype(np.uint8)
            if self.id == 'kuro' and limb < 2:
                # Clip Kuro's arms cleanly above the red hakama & belt so hanging ink/cloth lines are never pulled
                not_cloth = ~((rgb[:, :, 0] > rgb[:, :, 2] + 18) & (yy > 236))
                lm &= (not_cloth & (yy <= float(self.limbs[limb, 3, 1]) + 2.0)).astype(np.uint8)
                if limb == 0:
                    lm &= ((yy <= 250) | (seg_dist_sq(xx, yy, self.limbs[0, 1], self.limbs[0, 3]) <= 10 ** 2)).astype(np.uint8)
            elif self.id == 'kuro' and limb >= 2:
                # Partition lower hakama legs cleanly at central belt crease (no jagged hanging tassels on torso_mask)
                hak_side = (xx > self.hips[0] + 6) if limb == 2 else (xx <= self.hips[0] + 6)
                hak_leg = fg & (yy >= self.hips[1] + 16) & hak_side & (tail_mask == 0)
                lm |= hak_leg.astype(np.uint8)
                torso_mask &= (~(fg & (yy >= self.hips[1] + 24) & (tail_mask == 0))).astype(np.uint8)
            limb_masks[limb] = lm

        # Ball-and-socket joint discs at shoulder/hip/elbow/knee so bending NEVER opens wedges!
        sh_rad = max(14, int(round(shoulder_span * 0.24)))
        hip_rad = max(18, int(round(shoulder_span * 0.28)))
        for limb in range(4):
            r_joint = sh_rad if limb < 2 else hip_rad
            cap = np.zeros((h, w), dtype=np.uint8)
            for p_idx in (0, 1, 2):
                pt = self.limbs[limb][p_idx]
                cv2.circle(cap, (int(round(pt[0])), int(round(pt[1]))), r_joint if p_idx == 0 else 10, 1, -1)
            if self.id == 'cammy' and limb == 3:
                cv2.circle(cap, (320, 274), 18, 1, -1)
            claim = (cap > 0) & fg & (tail_mask == 0)
            claim &= (~face_guard)
            if limb == 0:
                claim &= (ws != (3 + 1))
            elif limb == 1:
                claim &= (ws != (3 + 0))
            if self.id == 'kuro' and limb < 2:
                claim &= (~kuro_hakama)
            limb_masks[limb] = (limb_masks[limb] | claim).astype(np.uint8)

        # Keep only largest connected component per limb (or components within 10px of limb bone)
        for limb in range(4):
            lm = limb_masks[limb]
            cn, clabels, cstats, _ = cv2.connectedComponentsWithStats(lm, connectivity=8)
            if cn > 2:
                bone_near = (
                    (seg_dist_sq(xx, yy, self.limbs[limb, 0], self.limbs[limb, 1]) <= 28 ** 2)
                    | (seg_dist_sq(xx, yy, self.limbs[limb, 1], self.limbs[limb, 2]) <= 26 ** 2)
                    | (seg_dist_sq(xx, yy, self.limbs[limb, 2], self.limbs[limb, 3]) <= 26 ** 2)
                )
                clean_lm = np.zeros_like(lm)
                for i in range(1, cn):
                    comp = clabels == i
                    if int(cstats[i, cv2.CC_STAT_AREA]) >= 25 and (comp & bone_near).any():
                        clean_lm[comp] = 1
                limb_masks[limb] = clean_lm

        layers = {}
        bboxes = {}

        # Only inpaint pixels covered by near arm (limb 1) strictly inside upper torso,
        # plus interior shoulder & hip socket pockets (>= 3px inside fg) so joints NEVER tear open!
        torso_upper = torso_mask & (yy <= self.hips[1] + 4).astype(np.uint8)
        torso_closed = cv2.morphologyEx(torso_upper, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (29, 29)))
        fg_inner = cv2.erode(fg.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
        sh_in_r = max(14, int(round(shoulder_span * 0.24)))
        sh_inner = (((xx - self.limbs[1, 0, 0]) ** 2 + (yy - self.limbs[1, 0, 1]) ** 2) <= sh_in_r ** 2) & fg_inner & (~face_guard)
        sh0_inner = (((xx - self.limbs[0, 0, 0]) ** 2 + (yy - self.limbs[0, 0, 1]) ** 2) <= (sh_in_r - 2) ** 2) & fg_inner & (~face_guard)
        occlusion_hole = (limb_masks[1] & torso_closed & fg) | sh_inner.astype(np.uint8) | sh0_inner.astype(np.uint8)
        torso_x_span = np.abs(xx - self.hips[0]) <= max(32.0, shoulder_span * 0.98)
        occlusion_hole &= (torso_x_span & (yy <= self.hips[1] + 10)).astype(np.uint8)
        if self.id == 'tora':
            # Never blur Tora's crisp white snout/jaw/chest fur
            occlusion_hole &= (~((xx >= 332) & (yy <= 226))).astype(np.uint8)
        elif self.id == 'cammy':
            # Tighten Cammy's chest occlusion hole so green neck straps stay crisp
            occlusion_hole &= (~((yy <= 198) & (xx >= 325) & (xx <= 368))).astype(np.uint8)
        # Extend crisp pelvis/hip overlap underneath leg sockets (limb 2, 3) so high kicks/jumps/falls never slice hips
        if self.id == 'cammy':
            cam_leo_all = (rgb[:, :, 1] > rgb[:, :, 0] + 20) & (rgb[:, :, 1] > rgb[:, :, 2] + 20)
            cammy_hip = (((xx - self.limbs[2, 0, 0]) ** 2 + (yy - self.limbs[2, 0, 1]) ** 2) <= 22 ** 2) & fg & cam_leo_all
            torso_mask[cammy_hip] = 1
        else:
            hip_seal = np.zeros((h, w), dtype=bool)
            for leg_i in (2, 3):
                hip_seal |= (((xx - self.limbs[leg_i, 0, 0]) ** 2 + (yy - self.limbs[leg_i, 0, 1]) ** 2) <= 18 ** 2) & fg_inner
            torso_mask[hip_seal] = 1

        torso_rgba = arr.copy()
        if occlusion_hole.any():
            rgb_bgr = cv2.cvtColor(arr[:, :, :3], cv2.COLOR_RGB2BGR)
            inpainted_bgr = cv2.inpaint(rgb_bgr, occlusion_hole * 255, 5, cv2.INPAINT_TELEA)
            inpainted_rgb = cv2.cvtColor(inpainted_bgr, cv2.COLOR_BGR2RGB)
            occ = occlusion_hole > 0
            torso_rgba[:, :, :3][occ] = inpainted_rgb[occ]
            torso_rgba[:, :, 3] = np.where((torso_mask > 0) | occ, np.maximum(arr[:, :, 3] * torso_mask, occ.astype(np.uint8) * 255), 0)
        else:
            torso_rgba[:, :, 3] = arr[:, :, 3] * torso_mask

        layers['torso_head'] = torso_rgba
        bboxes['torso_head'] = self._alpha_bbox(torso_rgba[:, :, 3])

        # Save clean exact ink-bounded limbs (no bloated 5x5 dilation stealing background/chest!)
        for limb in range(4):
            lm = limb_masks[limb]
            limb_rgba = arr.copy()
            limb_rgba[:, :, 3] = np.where(fg & (lm > 0), arr[:, :, 3], 0)
            if self.id == 'cammy' and limb == 3:
                # Extend rear thigh skin cleanly underneath Cammy's green leotard so downward leg swings NEVER open a hip notch!
                hip_ext = (
                    (((xx - 318.0) ** 2 + (yy - 270.0) ** 2 <= 25 ** 2)
                     | ((xx - 310.0) ** 2 + (yy - 262.0) ** 2 <= 22 ** 2))
                    & fg_inner & (lm == 0)
                )
                if hip_ext.any():
                    skin_src = (lm > 0) & (yy < 305) & (rgb[:, :, 0] > rgb[:, :, 1] + 25)
                    skin_tone = np.median(arr[:, :, :3][skin_src], axis=0).astype(np.uint8) if skin_src.any() else np.array([235, 168, 128], np.uint8)
                    clean_base = np.where((lm > 0)[:, :, None], arr[:, :, :3], skin_tone[None, None, :]).astype(np.uint8)
                    filled_rgb = cv2.cvtColor(cv2.inpaint(cv2.cvtColor(clean_base, cv2.COLOR_RGB2BGR), hip_ext.astype(np.uint8) * 255, 7, cv2.INPAINT_TELEA), cv2.COLOR_BGR2RGB)
                    ext_all = (lm > 0) | hip_ext
                    limb_rgba[:, :, :3][hip_ext] = filled_rgb[hip_ext]
                    limb_rgba[:, :, 3] = np.where(ext_all, np.maximum(limb_rgba[:, :, 3], hip_ext.astype(np.uint8) * 255), 0)
                    limb_masks[3] = ext_all.astype(np.uint8)
            layers[('limb', limb)] = limb_rgba
            bboxes[('limb', limb)] = self._alpha_bbox(limb_rgba[:, :, 3])

        if tail_mask.any():
            tail_rgba = arr.copy()
            tail_rgba[:, :, 3] = arr[:, :, 3] * tail_mask
            layers['tail'] = tail_rgba
            bboxes['tail'] = self._alpha_bbox(tail_rgba[:, :, 3])

        # Build smooth anatomical per-bone weight maps inside + around each limb
        # For arms (limb < 2), use ink-aware watershed so close fingers don't smear biceps.
        # For legs (limb >= 2), use pure smooth bone-distance partitions so pleated cloth (Kuro hakama, Mei gi)
        # NEVER splits along dark fold lines into vertical planks!
        self.limb_weights = {}
        for limb in range(4):
            lm = limb_masks[limb]
            if not lm.any():
                continue
            pts = self.limbs[limb]
            if limb >= 2:
                seg_dists = [
                    seg_dist_sq(xx, yy, pts[p], pts[p + 1])
                    for p in range(3)
                ]
                nearest_part = np.argmin(np.stack(seg_dists, axis=0), axis=0)
                if self.id == 'kuro':
                    # Keep the entire flowing hakama panel (above ankle) attached strictly to thigh/shin (never foot!)
                    ankle_y = float(pts[2, 1]) - 4.0
                    in_foot = (nearest_part == 2) & (yy >= ankle_y)
                    nearest_part = np.where(nearest_part == 2, np.where(in_foot, 2, 1), nearest_part)
                b0 = (nearest_part == 0).astype(np.float32)
                b1 = (nearest_part == 1).astype(np.float32)
                b2 = (nearest_part == 2).astype(np.float32)
                b2[seg_dists[0] < seg_dists[1]] = 0.0
                b0[seg_dists[2] < seg_dists[1]] = 0.0
                blur_k = (23, 23) if self.id == 'kuro' else (15, 15)
                blur_s = 6.5 if self.id == 'kuro' else 4.0
                self.limb_weights[limb] = [
                    cv2.GaussianBlur(b0, blur_k, blur_s) + 1e-5,
                    cv2.GaussianBlur(b1, blur_k, blur_s) + 1e-5,
                    cv2.GaussianBlur(b2, blur_k, blur_s) + 1e-5,
                ]
                continue

            pm = np.zeros((h, w), dtype=np.int32)
            pm[lm == 0] = 1
            for part_i in range(3):
                a, b = pts[part_i], pts[part_i + 1]
                p_a = a + (b - a) * (0.18 if part_i > 0 else 0.0)
                p_b = a + (b - a) * (0.82 if part_i < 2 else 1.0)
                tmp = np.zeros((h, w), dtype=np.uint8)
                cv2.line(tmp, (int(round(p_a[0])), int(round(p_a[1]))), (int(round(p_b[0])), int(round(p_b[1]))), 1, 4)
                pm[(tmp > 0) & (lm > 0)] = 2 + part_i
            pws = cv2.watershed(guide, pm)
            part_dists = []
            for part_i in range(3):
                p_mask = ((pws == (2 + part_i)) & (lm > 0)).astype(np.uint8)
                if not p_mask.any():
                    part_dists.append(np.full((h, w), 1e6, dtype=np.float32))
                else:
                    part_dists.append(cv2.distanceTransform(1 - p_mask, cv2.DIST_L2, 3))
            nearest_part = np.argmin(np.stack(part_dists, axis=0), axis=0)
            b0 = (nearest_part == 0).astype(np.float32)
            b1 = (nearest_part == 1).astype(np.float32)
            b2 = (nearest_part == 2).astype(np.float32)
            if (pws == 2).any() and (pws == 4).any():
                b2[part_dists[0] < part_dists[1]] = 0.0
                b0[part_dists[2] < part_dists[1]] = 0.0
            self.limb_weights[limb] = [
                cv2.GaussianBlur(b0, (13, 13), 3.4) + 1e-5,
                cv2.GaussianBlur(b1, (13, 13), 3.4) + 1e-5,
                cv2.GaussianBlur(b2, (13, 13), 3.4) + 1e-5,
            ]

        return layers, bboxes

    @staticmethod
    def _alpha_bbox(alpha):
        ys, xs = np.where(alpha > 4)
        if not len(xs):
            return None
        return (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)

    def solve_pose(self, pose):
        """Solve transformed joint positions `(hips, attach, orient, neck_t, head_t, limbs_t)` for a pose."""
        hips = self.hips + np.array(pose.shift, dtype=float)
        body_angle = rotate(pose.lean)
        roll_mat = rotate(pose.roll)
        stretch_lim = 1.62 if self.id == 'dhalsim' else 1.12

        def attach(point):
            return hips + body_angle @ (point - self.hips)

        def orient(point):
            return hips + roll_mat @ (point - hips)

        neck_t = attach(self.neck)
        head_t = neck_t + rotate(pose.lean + pose.head) @ (self.head - self.neck)

        limbs_t = []
        for index in range(4):
            rest = self.limbs[index]
            leg = index >= 2
            shift = np.array(pose.feet[index - 2] if leg else pose.hands[index], dtype=float)
            start = attach(rest[0])
            # Arms follow the fighter's torso lean/step unless offset; feet remain grounded relative to floor
            base_target = rest[2] if leg else attach(rest[2])
            bend, end = limb_joints(rest, start, base_target + shift, stretch_lim)
            if leg:
                turn = pose.toes[index - 2]
            else:
                before_ang = np.arctan2(rest[2, 1] - rest[1, 1], rest[2, 0] - rest[1, 0])
                after_ang = np.arctan2(end[1] - bend[1], end[0] - bend[0])
                delta_ang = (after_ang - before_ang + pi) % (2.0 * pi) - pi
                turn = np.degrees(delta_ang) + float(np.clip(pose.fists[index], -24.0, 24.0))
            tip = end + rotate(turn) @ (rest[3] - rest[2])
            limbs_t.append((start, bend, end, tip))

        return hips, attach, orient, neck_t, head_t, limbs_t

    def hand_anchor(self, pose, hand_idx, dy=0.0, rest_forearm_deg=None):
        """Return `(grip_x, grip_y, delta_forearm_deg)` in 672x480 frame coords for attaching held weapons."""
        _, _, orient, _, _, limbs_t = self.solve_pose(pose)
        pos = limbs_t[hand_idx]
        elbow = orient(pos[1])
        wrist = orient(pos[2])
        tip = orient(pos[3])
        grip = wrist * 0.52 + tip * 0.48
        forearm = wrist - elbow
        forearm_deg = float(np.degrees(np.arctan2(forearm[1], forearm[0])))
        if rest_forearm_deg is None:
            rest = self.limbs[hand_idx]
            rest_vec = rest[2] - rest[1]
            rest_forearm_deg = float(np.degrees(np.arctan2(rest_vec[1], rest_vec[0])))
        delta = (forearm_deg - rest_forearm_deg + 180.0) % 360.0 - 180.0
        return [round(float(grip[0]), 1), round(float(grip[1] + dy), 1), round(float(delta), 1)]

    def warp_parts(self, pose, solved=None):
        """Return every deformed anatomical layer keyed by name, back to front."""
        parts = {}
        hips, attach, orient, neck_t, head_t, limbs_t = solved if solved is not None else self.solve_pose(pose)

        def render_limb(index):
            key = ('limb', index)
            if self.layer_bboxes.get(key) is None:
                return
            rest = self.limbs[index]
            pos = limbs_t[index]
            src_bones = [(rest[p], rest[p + 1]) for p in range(3)]
            dst_bones = [(orient(pos[p]), orient(pos[p + 1])) for p in range(3)]
            allow_str = [self.id == 'dhalsim', self.id == 'dhalsim', False]
            sigmas = [11.5, 10.5, 9.5]
            warped = warp_skinned_layer(
                self.layers[key],
                self.layer_bboxes[key],
                src_bones,
                dst_bones,
                sigmas,
                (FRAME_SIZE[1], FRAME_SIZE[0]),
                stretches=allow_str,
                weight_maps=self.limb_weights.get(index),
            )
            parts[f'limb{index}'] = seal_thin_gaps(warped)

        # Draw order: optional tail -> rear leg (3) -> front leg (2) -> far arm (0) -> torso_head -> near arm (1)
        if 'tail' in self.layers and self.layer_bboxes.get('tail') is not None:
            tail_tip = np.array((self.tail_pivot[0] - 95, self.tail_pivot[1] + 15), dtype=float)
            tail_dst_tip = self.tail_pivot + rotate(pose.tail) @ (tail_tip - self.tail_pivot)
            parts['tail'] = warp_skinned_layer(
                self.layers['tail'],
                self.layer_bboxes['tail'],
                [(self.tail_pivot, tail_tip)],
                [(orient(attach(self.tail_pivot)), orient(attach(tail_dst_tip)))],
                [65.0],
                (FRAME_SIZE[1], FRAME_SIZE[0]),
            )

        for leg_idx in (3, 2):
            render_limb(leg_idx)
        render_limb(0)

        parts['torso_head'] = warp_skinned_layer(
            self.layers['torso_head'],
            self.layer_bboxes['torso_head'],
            [(self.neck, self.hips), (self.neck, self.head)],
            [(orient(neck_t), orient(hips)), (orient(neck_t), orient(head_t))],
            [56.0, 32.0],
            (FRAME_SIZE[1], FRAME_SIZE[0]),
        )

        render_limb(1)
        return parts

    def render(self, pose, ground=False):
        canvas, _ = self.render_with_offset(pose, ground=ground)
        return canvas

    def render_with_offset(self, pose, ground=False):
        canvas = Image.new('RGBA', FRAME_SIZE, (0, 0, 0, 0))
        parts = self.warp_parts(pose)
        for name in ('tail', 'limb3', 'limb2', 'limb0', 'torso_head', 'limb1'):
            layer = parts.get(name)
            if layer is not None:
                canvas.alpha_composite(Image.fromarray(layer, 'RGBA'))

        bounds = canvas.getbbox()
        dy = (FLOOR - bounds[3]) if (ground and bounds and bounds[3] != FLOOR) else 0
        if dy:
            anchored = Image.new('RGBA', FRAME_SIZE, (0, 0, 0, 0))
            anchored.paste(canvas, (0, dy))
            return anchored, dy
        return canvas, 0
