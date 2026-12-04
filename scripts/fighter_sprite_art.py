"""Continuous bone-weighted 2D mesh skinning renderer for Rage Arena fighter sprites."""

from dataclasses import dataclass
from functools import cached_property
from math import cos, radians, sin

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
        ((381, 177), (401, 218), (425, 194), (447, 172)),
        ((284, 170), (267, 213), (304, 211), (330, 199)),
        ((372, 266), (425, 300), (428, 381), (470, 400)),
        ((301, 267), (270, 320), (221, 382), (201, 403)),
    ),
    'akari': (
        (350, 154), (344, 180),
        ((362, 196), (396, 228), (420, 205), (429, 190)),
        ((304, 193), (280, 226), (309, 220), (327, 208)),
        ((357, 268), (420, 307), (435, 383), (463, 402)),
        ((314, 270), (262, 327), (217, 387), (201, 405)),
    ),
    'arjun': (
        (359, 143), (348, 167),
        ((378, 179), (402, 218), (428, 224), (447, 217)),
        ((276, 164), (239, 214), (274, 221), (304, 217)),
        ((370, 274), (408, 302), (397, 378), (436, 396)),
        ((298, 279), (253, 327), (229, 381), (214, 404)),
    ),
    'arudora': (
        (344, 144), (338, 171),
        ((370, 183), (394, 220), (421, 206), (427, 173)),
        ((301, 178), (264, 215), (300, 211), (321, 198)),
        ((353, 263), (399, 311), (433, 380), (451, 395)),
        ((315, 266), (283, 321), (235, 379), (215, 404)),
    ),
    'ren': (
        (344, 136), (343, 161),
        ((374, 168), (414, 193), (430, 168), (434, 148)),
        ((291, 166), (282, 208), (262, 228), (252, 243)),
        ((348, 254), (406, 317), (458, 377), (477, 402)),
        ((310, 253), (261, 308), (262, 383), (233, 400)),
    ),
    'chun-li': (
        (331, 129), (333, 156),
        ((350, 175), (401, 208), (417, 174), (431, 147)),
        ((302, 175), (258, 216), (245, 179), (234, 159)),
        ((352, 268), (379, 315), (401, 378), (416, 402)),
        ((312, 269), (298, 323), (299, 379), (306, 403)),
    ),
    'dhalsim': (
        (349, 138), (346, 165),
        ((359, 175), (380, 201), (416, 192), (452, 180)),
        ((287, 160), (259, 192), (252, 155), (241, 124)),
        ((345, 264), (358, 308), (327, 376), (355, 401)),
        ((298, 254), (279, 267), (343, 319), (351, 353)),
    ),
    'gen': (
        (348, 151), (344, 179),
        ((373, 189), (412, 216), (449, 199), (470, 190)),
        ((292, 188), (244, 212), (273, 215), (324, 198)),
        ((357, 269), (421, 305), (436, 376), (485, 404)),
        ((308, 271), (257, 330), (242, 384), (214, 402)),
    ),
    'mei': (
        (338, 149), (332, 174),
        ((365, 190), (399, 221), (430, 209), (449, 179)),
        ((301, 188), (272, 226), (303, 230), (327, 234)),
        ((350, 264), (412, 300), (452, 383), (481, 404)),
        ((309, 264), (246, 304), (235, 382), (208, 403)),
    ),
    'mika': (
        (320, 146), (318, 168),
        ((345, 179), (359, 205), (376, 181), (382, 162)),
        ((291, 178), (271, 205), (287, 227), (302, 228)),
        ((342, 264), (355, 323), (357, 381), (388, 402)),
        ((308, 264), (293, 326), (273, 382), (269, 404)),
    ),
    'zora': (
        (334, 151), (327, 175),
        ((356, 187), (374, 214), (394, 204), (409, 180)),
        ((293, 184), (282, 218), (303, 209), (329, 201)),
        ((336, 260), (387, 302), (398, 379), (433, 403)),
        ((308, 262), (265, 319), (226, 378), (216, 404)),
    ),
    'cammy': (
        (343, 153), (336, 181),
        ((376, 186), (421, 220), (363, 215), (335, 198)),
        ((313, 189), (309, 239), (372, 243), (406, 231)),
        ((358, 263), (440, 282), (397, 371), (423, 399)),
        ((308, 267), (253, 321), (213, 361), (177, 401)),
    ),
    'e-honda': (
        (371, 149), (357, 179),
        ((388, 171), (406, 216), (444, 235), (459, 239)),
        ((284, 158), (234, 200), (266, 233), (301, 240)),
        ((381, 260), (406, 295), (403, 361), (435, 380)),
        ((266, 259), (229, 293), (212, 371), (190, 401)),
    ),
    'rook': (
        (347, 122), (338, 152),
        ((359, 169), (384, 205), (399, 188), (414, 159)),
        ((286, 161), (274, 203), (304, 199), (329, 189)),
        ((352, 240), (393, 298), (387, 372), (423, 394)),
        ((310, 238), (287, 311), (267, 379), (262, 408)),
    ),
    'kuro': (
        (348, 126), (344, 156),
        ((378, 184), (390, 216), (396, 242), (398, 262)),
        ((296, 174), (282, 212), (298, 248), (314, 268)),
        ((352, 268), (362, 324), (366, 368), (386, 379)),
        ((312, 270), (298, 328), (292, 384), (274, 406)),
    ),
    'tora': (
        (380, 144), (364, 172),
        ((386, 196), (404, 224), (418, 248), (426, 270)),
        ((312, 188), (296, 226), (322, 256), (342, 270)),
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


def warp_skinned_layer(rgba, bbox, bones_src, bones_dst, sigmas, out_shape, stretches=None):
    """
    Fast opaque-only piecewise triangle mesh Linear Blend Skinning onto 672x480 with INTER_CUBIC.
    Strict vertex barycentrics prevent branch-fold crescent arcs; tight sigmas keep limbs solid.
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

    step = 8
    xs = np.linspace(x0, x1, max(3, int(np.ceil((x1 - x0) / step)) + 1), dtype=np.float32)
    ys = np.linspace(y0, y1, max(3, int(np.ceil((y1 - y0) / step)) + 1), dtype=np.float32)
    gx, gy = np.meshgrid(xs, ys)
    gh, gw = gx.shape

    weights, mats = [], []
    for idx, (src, dst, sig) in enumerate(zip(bones_src, bones_dst, sigmas)):
        allow = stretches[idx] if stretches is not None else False
        mat, delta = bone_matrix(src, dst, allow_stretch=allow)
        mats.append((mat, delta))
        d2 = seg_dist_sq(gx, gy, src[0], src[1])
        weights.append(np.exp(-d2 / (2.0 * sig * sig)) + 1e-6 / (1.0 + d2 / (sig * sig)))

    w_arr = np.stack(weights, axis=0)
    w_norm = w_arr / np.maximum(1e-7, w_arr.sum(axis=0))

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

    # Rasterize ONLY grid quads whose source patch actually contains non-transparent pixels (~15% of bbox)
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
                if area <= 0.2:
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
                inside = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02)
                if not inside.any():
                    continue
                sx = w0 * s_pts[0, 0] + w1 * s_pts[1, 0] + w2 * s_pts[2, 0]
                sy = w0 * s_pts[0, 1] + w1 * s_pts[1, 1] + w2 * s_pts[2, 1]
                map_x[by0:by1, bx0:bx1][inside] = sx[inside]
                map_y[by0:by1, bx0:bx1][inside] = sy[inside]

    roi = cv2.remap(
        rgba,
        map_x,
        map_y,
        interpolation=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(0, 0, 0, 0),
    )
    out = np.zeros((out_h, out_w, 4), dtype=np.uint8)
    out[ty_min:ty_max, tx_min:tx_max] = roi
    return out


def seal_thin_gaps(rgba, size=4):
    '''Close hairline holes left by folded mesh triangles without fattening edges.'''
    alpha = rgba[:, :, 3]
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size))
    closed = cv2.morphologyEx(alpha, cv2.MORPH_CLOSE, kernel)
    added = (closed > 16) & (alpha <= 16)
    if not added.any():
        return rgba
    out = rgba.copy()
    bgr = cv2.cvtColor(rgba[:, :, :3], cv2.COLOR_RGB2BGR)
    filled = cv2.inpaint(bgr, added.astype(np.uint8) * 255, 3, cv2.INPAINT_TELEA)
    out[:, :, :3][added] = cv2.cvtColor(filled, cv2.COLOR_BGR2RGB)[added]
    out[:, :, 3] = np.maximum(alpha, closed)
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
        Separate character into unbroken anatomical layers:
        - torso_head: head, neck, torso, waist, belts/apron (occluded spots behind limbs inpainted!)
        - limb_0..limb_3: full unbroken 3-bone arm & leg chains (zero cut elbows/knees!)
        - tail: swirling tail layer for kuro & tora
        """
        arr = self.source_arr
        alpha = arr[:, :, 3]
        h, w = alpha.shape
        yy, xx = np.indices((h, w), dtype=np.float32)
        shoulder_span = max(36.0, np.linalg.norm(self.limbs[0, 0] - self.limbs[1, 0]))
        fg = alpha > 16

        radii = {
            'body': shoulder_span * 0.44,
            'head': 36.0,
            **{
                (limb, part): (0.24, 0.20, 0.18)[part] * shoulder_span + (7.0 if limb >= 2 else 2.5)
                for limb in range(4)
                for part in range(3)
            },
        }
        keys = list(self.bones)
        scores = []
        for key, (a, b) in self.bones.items():
            d2 = seg_dist_sq(xx, yy, a, b)
            scores.append(d2 / (radii[key] ** 2))
        labels = np.argmin(scores, axis=0)

        # Keep head, loose hair, and central torso sashes/skirts attached to torso/head
        above_neck = yy < self.neck[1] - 14
        near_head = np.abs(xx - self.head[0]) < 66
        labels[above_neck & near_head] = keys.index('head')
        if self.id in ('akari', 'arudora', 'cammy', 'ren', 'ryu', 'zora', 'tora'):
            trailing = (xx < self.limbs[1, 0, 0] + (10 if self.id == 'ryu' else -14)) & (
                yy < self.neck[1] + (10 if self.id == 'ryu' else 95)
            )
            labels[trailing] = keys.index('head')
        if self.id in ('akari', 'chun-li', 'gen', 'mei', 'e-honda'):
            skirt_w = shoulder_span * (0.28 if self.id == 'chun-li' else 0.34)
            cloth = (
                (np.abs(xx - self.hips[0]) < skirt_w)
                & (yy > self.hips[1] - 14)
                & (yy < self.hips[1] + 92)
            )
            labels[cloth] = keys.index('body')

        # Tail mask for Kuro & Tora (lower-left behind hips)
        tail_mask = np.zeros((h, w), dtype=np.uint8)
        if self.id in ('kuro', 'tora'):
            tail_box = (
                (xx < self.hips[0] - (50 if self.id == 'kuro' else 36))
                & (yy > self.hips[1] - 10)
            )
            rear_foot_d2 = seg_dist_sq(xx, yy, self.limbs[3, 1], self.limbs[3, 3])
            tail_mask = (fg & tail_box & (rear_foot_d2 > 34 ** 2)).astype(np.uint8)

        torso_idx = {keys.index('body'), keys.index('head')}
        torso_mask = (fg & np.isin(labels, list(torso_idx)) & (tail_mask == 0)).astype(np.uint8)

        # Build clean unbroken masks for each arm/leg chain
        limb_masks = {}
        rgb = arr[:, :, :3].astype(np.int16)
        # Identify bright red/orange hakama on Kuro so hanging arms NEVER grab hakama skirt pixels
        kuro_hakama = (
            (self.id == 'kuro')
            & (rgb[:, :, 0] > rgb[:, :, 2] + 35)
            & (yy > 224)
        )
        for limb in range(4):
            idxs = [keys.index((limb, p)) for p in range(3)]
            lm = (fg & np.isin(labels, idxs) & (tail_mask == 0)).astype(np.uint8)
            if self.id == 'kuro' and limb < 2:
                lm &= (~kuro_hakama).astype(np.uint8)
                if limb == 0:
                    lm &= ((xx >= 369) | (yy <= 220)).astype(np.uint8)
            elif self.id == 'kuro' and limb >= 2:
                # Assign left/right half of Kuro's wide hakama to front/rear leg cleanly
                # so kicking sweeps his crimson hakama & paw forward together without cutting feet!
                hak_side = (xx >= self.hips[0] - 4) if limb == 2 else (xx < self.hips[0] - 4)
                hak_leg = (fg & (yy >= self.hips[1] + 10) & hak_side & (tail_mask == 0))
                lm |= hak_leg.astype(np.uint8)
                torso_mask &= (~hak_leg).astype(np.uint8)
            limb_masks[limb] = lm

        # Claim a socket disc at every joint so sleeves, cuffs, gloves, and boots
        # travel with the limb instead of tearing away from its cut edge.
        arm_joint = int(round(13.0 + shoulder_span * 0.045))
        leg_joint = int(round(16.0 + shoulder_span * 0.05))
        for limb in range(4):
            radius = arm_joint if limb < 2 else leg_joint
            cap = np.zeros((h, w), dtype=np.uint8)
            for point in self.limbs[limb]:
                cv2.circle(cap, (int(round(point[0])), int(round(point[1]))), radius, 1, -1)
            claim = (cap > 0) & fg & (tail_mask == 0)
            if self.id == 'kuro' and limb < 2:
                claim &= (~kuro_hakama)
                if limb == 0:
                    claim &= (xx >= 369) | (yy <= 220)
            limb_masks[limb] = (limb_masks[limb] | claim).astype(np.uint8)

        # Bridge the limb along its bone chain. Sleeve hems and cuffs can otherwise
        # split one limb into two masks even though the artwork is continuous.
        for limb in range(4):
            corridor = np.zeros((h, w), dtype=np.uint8)
            for part in range(3):
                start, end = self.limbs[limb][part], self.limbs[limb][part + 1]
                cv2.line(
                    corridor,
                    (int(round(start[0])), int(round(start[1]))),
                    (int(round(end[0])), int(round(end[1]))),
                    1,
                    13,
                )
            claim = (corridor > 0) & fg & (tail_mask == 0)
            if self.id == 'kuro' and limb < 2:
                claim &= (~kuro_hakama)
                if limb == 0:
                    claim &= (xx >= 369) | (yy <= 220)
            limb_masks[limb] = (limb_masks[limb] | claim).astype(np.uint8)

        # Small 5px overlap along the limb edges on top of the joint sockets
        join_kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        layers = {}
        bboxes = {}

        # Inpaint occluded areas strictly inside original character silhouette behind overlapping limbs
        occlusion_hole = np.zeros((h, w), dtype=np.uint8)
        near_torso = cv2.dilate(torso_mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))) & fg
        for limb in (0, 1, 2, 3):
            dil_limb = cv2.dilate(limb_masks[limb], cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
            occlusion_hole |= (dil_limb & near_torso & (limb_masks[limb] > 0) & fg)

        torso_rgba = arr.copy()
        if occlusion_hole.any():
            rgb_bgr = cv2.cvtColor(arr[:, :, :3], cv2.COLOR_RGB2BGR)
            inpainted_bgr = cv2.inpaint(rgb_bgr, occlusion_hole * 255, 6, cv2.INPAINT_TELEA)
            inpainted_rgb = cv2.cvtColor(inpainted_bgr, cv2.COLOR_BGR2RGB)
            occ = occlusion_hole > 0
            torso_rgba[:, :, :3][occ] = inpainted_rgb[occ]
            torso_rgba[:, :, 3] = np.where((torso_mask > 0) | occ, np.maximum(arr[:, :, 3] * torso_mask, occ.astype(np.uint8) * 255), 0)
        else:
            torso_rgba[:, :, 3] = arr[:, :, 3] * torso_mask

        layers['torso_head'] = torso_rgba
        bboxes['torso_head'] = self._alpha_bbox(torso_rgba[:, :, 3])

        for limb in range(4):
            lm = cv2.dilate(limb_masks[limb], join_kernel)
            if self.id == 'kuro' and limb < 2:
                lm &= (~kuro_hakama).astype(np.uint8)
                if limb == 0:
                    lm &= ((xx >= 369) | (yy <= 220)).astype(np.uint8)
            limb_rgba = arr.copy()
            limb_rgba[:, :, 3] = np.where(fg & (lm > 0), arr[:, :, 3], 0)
            layers[('limb', limb)] = limb_rgba
            bboxes[('limb', limb)] = self._alpha_bbox(limb_rgba[:, :, 3])

        if tail_mask.any():
            tail_rgba = arr.copy()
            tail_rgba[:, :, 3] = arr[:, :, 3] * tail_mask
            layers['tail'] = tail_rgba
            bboxes['tail'] = self._alpha_bbox(tail_rgba[:, :, 3])

        return layers, bboxes

    @staticmethod
    def _alpha_bbox(alpha):
        ys, xs = np.where(alpha > 4)
        if not len(xs):
            return None
        return (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)

    def warp_parts(self, pose):
        '''Return every deformed anatomical layer keyed by name, back to front.'''
        parts = {}
        hips = self.hips + np.array(pose.shift, dtype=float)
        body_angle = rotate(pose.lean)
        roll_mat = rotate(pose.roll)
        stretch_lim = 1.62 if self.id == 'dhalsim' else 1.15

        def attach(point):
            return hips + body_angle @ (point - self.hips)

        def orient(point):
            return hips + roll_mat @ (point - hips)

        neck_t = attach(self.neck)
        head_t = neck_t + rotate(pose.lean + pose.head) @ (self.head - self.neck)

        def limb_targets(index):
            rest = self.limbs[index]
            leg = index >= 2
            shift = np.array(pose.feet[index - 2] if leg else pose.hands[index], dtype=float)
            start = attach(rest[0])
            bend, end = limb_joints(rest, start, rest[2] + shift, stretch_lim)
            turn = pose.toes[index - 2] if leg else pose.fists[index]
            if not leg:
                before = unit(rest[2] - rest[1])
                after = unit(end - bend)
                turn += np.degrees(np.arctan2(after[1], after[0]) - np.arctan2(before[1], before[0]))
            tip = end + rotate(turn) @ (rest[3] - rest[2])
            return (start, bend, end, tip)

        def render_limb(index):
            key = ('limb', index)
            if self.layer_bboxes.get(key) is None:
                return
            rest = self.limbs[index]
            pos = limb_targets(index)
            src_bones = [(rest[p], rest[p + 1]) for p in range(3)]
            dst_bones = [(orient(pos[p]), orient(pos[p + 1])) for p in range(3)]
            allow_str = [self.id == 'dhalsim', self.id == 'dhalsim', False]
            # Tight hinge sigmas keep biceps, forearms, thighs & shins solid instead of noodle-like!
            sigmas = [15.0, 14.0, 12.0]
            warped = warp_skinned_layer(
                self.layers[key],
                self.layer_bboxes[key],
                src_bones,
                dst_bones,
                sigmas,
                (FRAME_SIZE[1], FRAME_SIZE[0]),
                stretches=allow_str,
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
        canvas = Image.new('RGBA', FRAME_SIZE, (0, 0, 0, 0))
        parts = self.warp_parts(pose)
        for name in ('tail', 'limb3', 'limb2', 'limb0', 'torso_head', 'limb1'):
            layer = parts.get(name)
            if layer is not None:
                canvas.alpha_composite(Image.fromarray(layer, 'RGBA'))

        bounds = canvas.getbbox()
        if ground and bounds and bounds[3] != FLOOR:
            anchored = Image.new('RGBA', FRAME_SIZE, (0, 0, 0, 0))
            anchored.paste(canvas, (0, FLOOR - bounds[3]))
            return anchored
        return canvas
