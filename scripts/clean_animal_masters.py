"""Clean baked-in checkerboard backgrounds from animal master artwork cleanly."""

from pathlib import Path
import cv2
import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
ART_SIZE = (672, 480)
TARGET_HEIGHT = 310
TARGET_FLOOR = 410
TARGET_CENTER_X = 336


def extract_clean_rgba(source_path: Path) -> Image.Image:
    """Remove exterior and trapped checkerboard background pockets without eating body colors."""
    bgr = cv2.imread(str(source_path), cv2.IMREAD_COLOR)
    if bgr is None:
        raise FileNotFoundError(source_path)
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    h, w = bgr.shape[:2]

    # Candidate background pixels: strictly low-chroma neutral gray or white.
    # Checkerboard tiles in kuro.jpeg/tora.jpeg sit in V=[181..255], S=[0..12].
    sat = hsv[:, :, 1]
    val = hsv[:, :, 2]
    cand = ((sat <= 12) & (val >= 180)).astype(np.uint8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(cand)

    bg_mask = np.zeros((h, w), dtype=np.uint8)
    for i in range(1, n):
        area = int(stats[i, cv2.CC_STAT_AREA])
        x = int(stats[i, cv2.CC_STAT_LEFT])
        y = int(stats[i, cv2.CC_STAT_TOP])
        bw = int(stats[i, cv2.CC_STAT_WIDTH])
        bh = int(stats[i, cv2.CC_STAT_HEIGHT])
        touches_border = x == 0 or y == 0 or x + bw == w or y + bh == h
        comp = labels == i
        s_mean = float(sat[comp].mean())
        v_vals = val[comp]
        is_trapped_checker = (
            area >= 20
            and s_mean < 6.5
            and int(v_vals.max()) >= 242
            and int(v_vals.min()) <= 228
        )
        # Also catch tiny enclosed bright pure-white pockets directly surrounded by dark ink lines
        if touches_border or is_trapped_checker:
            bg_mask[comp] = 255

    # Check tiny neutral high-bright enclosed pockets (e.g. trapped single white checker sliver)
    # where >=80% of 1px perimeter ring is dark ink (V < 75) and S_mean < 6.0.
    ink = (val < 75).astype(np.uint8)
    for i in range(1, n):
        if bg_mask[labels == i].any():
            continue
        area = int(stats[i, cv2.CC_STAT_AREA])
        if not (15 <= area <= 450):
            continue
        comp = (labels == i).astype(np.uint8)
        s_mean = float(sat[comp > 0].mean())
        if s_mean >= 6.0 or float(val[comp > 0].mean()) < 220:
            continue
        ring = cv2.dilate(comp, np.ones((3, 3), np.uint8)) - comp
        ring_pixels = ring > 0
        if ring_pixels.any() and (ink[ring_pixels].mean() >= 0.72):
            bg_mask[comp > 0] = 255

    # Clean 1px semi-bright neutral fringe directly adjacent to background
    fg_mask = 255 - bg_mask
    near_bg = cv2.dilate(bg_mask, np.ones((3, 3), np.uint8)) > 0
    fringe = near_bg & (bg_mask == 0) & (sat <= 14) & (val >= 160)
    fg_mask[fringe] = 0

    # Smooth only the 1px outer silhouette contour
    edge = (cv2.dilate(bg_mask, np.ones((3, 3), np.uint8)) > 0) & (
        cv2.dilate(fg_mask, np.ones((3, 3), np.uint8)) > 0
    )
    alpha = fg_mask.astype(np.float32)
    alpha_blur = cv2.GaussianBlur(alpha, (3, 3), 0.65)
    alpha[edge] = alpha_blur[edge]
    alpha_u8 = np.clip(alpha, 0, 255).astype(np.uint8)

    # Color-decontaminate semi-transparent outline pixels so white fringe doesn't show
    rgba = np.dstack([rgb, alpha_u8])
    semi = (alpha_u8 > 0) & (alpha_u8 < 245)
    for ch in range(3):
        eroded = cv2.erode(rgba[:, :, ch], np.ones((3, 3), np.uint8))
        rgba[:, :, ch][semi] = eroded[semi]

    return Image.fromarray(rgba, 'RGBA')


def normalize_to_frame(clean_img: Image.Image) -> Image.Image:
    """Scale and anchor clean full-body portrait onto 672x480 with bottom at y=410."""
    bbox = clean_img.getbbox()
    if not bbox:
        raise ValueError('Empty image after background extraction')
    cropped = clean_img.crop(bbox)
    scale = TARGET_HEIGHT / cropped.height
    new_w = max(1, round(cropped.width * scale))
    new_h = max(1, round(cropped.height * scale))
    resized = cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)

    canvas = Image.new('RGBA', ART_SIZE, (0, 0, 0, 0))
    # Center horizontally by opaque pixel mass so asymmetric tail doesn't shove body off-center
    arr = np.array(resized)
    alpha = arr[:, :, 3]
    y_upper = int(new_h * 0.72)
    mass_x = np.where(alpha[:y_upper, :] > 40)[1]
    body_cx = float(mass_x.mean()) if len(mass_x) else new_w / 2.0
    paste_x = round(TARGET_CENTER_X - body_cx)
    paste_y = TARGET_FLOOR - new_h
    canvas.alpha_composite(resized, (paste_x, paste_y))
    return canvas


def main():
    for name in ('kuro', 'tora'):
        src = ROOT / 'characters' / name / f'{name}.jpeg'
        clean = extract_clean_rgba(src)
        clean.save(ROOT / 'characters' / name / 'clean-master.png')
        normalized = normalize_to_frame(clean)
        idle_path = ROOT / 'characters' / name / 'motions' / 'idle' / 'idle-01.png'
        idle_path.parent.mkdir(parents=True, exist_ok=True)
        normalized.save(idle_path)
        print(f'{name}: saved clean-master.png {clean.size} and {idle_path.relative_to(ROOT)} {normalized.size} bbox={normalized.getbbox()}')


if __name__ == '__main__':
    main()
