"""Render seamless full-body 672x480 fighter sprite sheets and pack Phaser atlases."""

import argparse
import json
import os
import subprocess
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, fields
from io import BytesIO
from math import cos, pi, sin, sqrt
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from fighter_sprite_art import FLOOR, FRAME_SIZE, FighterArt, Pose, rotate


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'public' / 'assets' / 'characters'
STEP_SUPPORT = 0.61
BACKSTEP_SCALE = 0.79
CLIPS = {
    'idle': (8, 7, True),
    'walk': (16, 1, True),
    'backstep': (16, 1, True),
    'walk-start': (4, 1, False),
    'backstep-start': (4, 1, False),
    'jump': (14, 2, False),
    'land': (5, 1, False),
    'block': (5, 2, False),
    'guard-release': (4, 1, False),
    'hit': (8, 2, False),
    'tumble': (10, 2, False),
    'ko': (5, 2, False),
    'getup': (9, 1, False),
    'rage': (7, 2, False),
    'celebrate': (12, 4, False),
    'punch-startup': (7, 1, False),
    'punch-active': (4, 1, False),
    'punch-recovery': (9, 1, False),
    'kick-startup': (8, 1, False),
    'kick-active': (4, 1, False),
    'kick-recovery': (10, 1, False),
}


@dataclass(frozen=True)
class Movement:
    stride: int
    foot_lift: int
    bounce: int
    guard: int
    walk_lean: int
    idle_hold: int
    jump: tuple
    punch: tuple
    kick: tuple
    cheer: tuple
    walk_style: str = 'karate'
    punch_style: str = 'karate'
    base_hands: tuple = ((0, 0), (0, 0))
    base_lean: float = 0.0
    hover_amp: float = 0.0


# Per-fighter personality tuning:
# jump: (lead_tuck, rear_tuck, air_lean, spread)
# punch: (limb_index, windup_pull, windup_raise, shoulder_turn, step, follow_drop)
# kick: (chamber_height, step, torso_lean, foot_angle)
# cheer: (lead_hand_raise, rear_hand_raise, tilt)
MOVEMENT = {
    'ryu':      Movement(92, 34, 6, 9, 7,   8, (72, 44, 11, 24), (0, 28, 12, 16, 24, 8),   (82, 22, -16, -24), (105, 18, -8),  'karate', 'karate'),
    'akari':    Movement(86, 54, 9, 13, 12, 6, (96, 98, 18, 12), (1, 22, 16, 15, 34, -12),  (108, 24, -10, 28), (94, 74, 7),    'boxer',  'wushu'),
    'arjun':    Movement(94, 30, 11, 7, 9,  9, (68, 60, -8, 36), (0, 42, 18, 26, 30, 16),   (64, 30, 10, 10),  (84, 66, -10),  'sumo',   'lariat'),
    'arudora':  Movement(88, 42, 8, 12, 11, 6, (86, 62, 20, 30), (0, 28, 26, 22, 28, 18),   (102, 24, -14, 14), (42, 110, 11),  'boxer',  'hook'),
    'ren':      Movement(114, 38, 6, 8, 17, 5, (104, 84, 24, 16),(0, 24, -10, 22, 38, -8),  (92, 34, -8, -22),  (68, 22, -14),  'prowl',  'slash'),
    'chun-li':  Movement(78, 42, 7, 10, -2, 7, (118, 76, -8, 10),(0, 12, 8, 12, 24, -4),   (124, 18, -24, 38), (92, 92, -3),   'wushu',  'wushu',   base_hands=((8, -4), (-4, 4))),
    'dhalsim':  Movement(98, 52, 5, 10, -5, 9, (76, 38, -12, 12),(0, 18, 22, 6, 20, 8),     (78, 14, 18, 36),   (76, 65, 0),    'hover',  'stretch', hover_amp=9.0),
    'gen':      Movement(74, 24, 5, 8, 7,   9, (90, 48, 14, 18), (0, 38, -6, 12, 14, 4),    (64, 20, 16, -4),   (60, 38, 9),    'karate', 'slash'),
    'mei':      Movement(88, 38, 8, 12, 2,  8, (96, 66, -14, 44),(0, 34, 24, 8, 24, -22),   (116, 26, -24, 28), (84, 112, -8),  'wushu',  'wushu'),
    'kuro':     Movement(98, 34, 9, 12, 15, 7, (88, 70, 22, 20), (0, 20, 26, 22, 34, 14),   (86, 36, -12, 18),  (62, 58, -14),  'prowl',  'claw',    base_hands=((14, -18), (18, -14)), base_lean=5.0),
    'tora':     Movement(108, 54, 11, 14, 13,6, (108, 90, 20, 32),(0, 24, 22, 24, 40, -10),  (104, 36, -10, -8), (82, 78, 10),   'prowl',  'claw',    base_hands=((16, -24), (20, -18)), base_lean=4.0),
    'mika':     Movement(76, 48, 11, 10, 8, 5, (94, 74, -12, 16),(0, 30, 20, 18, 32, -26),  (118, 22, -20, 30), (48, 110, 14),  'boxer',  'hook'),
    'zora':     Movement(92, 42, 10, 12, 5, 6, (96, 54, 6, 28),  (0, 26, 26, 16, 24, 6),    (128, 18, -26, 42), (110, 68, -8),  'boxer',  'karate'),
    'cammy':    Movement(106, 50, 6, 9, 16, 5, (104, 92, -20, 8),(1, 30, 10, 24, 38, -28),  (124, 28, -26, 8),  (92, 36, 6),    'prowl',  'hook'),
    'e-honda':  Movement(86, 26, 9, 6, 8,  10, (52, 38, 6, 32),  (0, 22, -6, 20, 18, 10),   (86, 18, -8, 32),   (98, 88, -12),  'sumo',   'wushu'),
    'rook':     Movement(84, 32, 7, 14, 13, 7, (68, 72, 16, 24), (0, 32, 18, 24, 26, 14),   (66, 24, 8, -16),   (94, 40, 8),    'boxer',  'hook'),
}


def ease(value):
    return value * value * (3.0 - 2.0 * value)


def _add_pair(a, b):
    return ((a[0][0] + b[0][0], a[0][1] + b[0][1]), (a[1][0] + b[1][0], a[1][1] + b[1][1]))


def interpolate(a, b, progress):
    def mix(first, second):
        if isinstance(first, tuple):
            return tuple(mix(x, y) for x, y in zip(first, second))
        return first + (second - first) * progress

    return Pose(**{field.name: mix(getattr(a, field.name), getattr(b, field.name)) for field in fields(Pose)})


def transition(keys, count):
    for tick in np.linspace(0.0, 1.0, count):
        for (start, pose), (end, following) in zip(keys, keys[1:]):
            if tick <= end + 1e-9:
                span = max(1e-6, end - start)
                yield interpolate(pose, following, ease(np.clip((tick - start) / span, 0.0, 1.0)))
                break


def stance(style, phase):
    wave = sin(phase * 2.0 * pi)
    breath = cos(phase * 2.0 * pi)
    # Custom rhythm per fighting silhouette
    hover = -abs(sin(phase * 2.0 * pi)) * style.hover_amp if style.hover_amp else (1.0 - breath) * style.bounce * 0.44
    hand_circle_x = wave * style.guard * (0.9 if style.walk_style == 'wushu' else 0.58)
    hand_circle_y = -breath * style.guard * (0.85 if style.walk_style == 'boxer' else 0.52)
    return Pose(
        shift=(wave * style.bounce * 0.36, hover),
        lean=style.base_lean + wave * style.walk_lean * 0.25,
        head=-wave * 1.9,
        hands=_add_pair(
            style.base_hands,
            ((hand_circle_x, hand_circle_y), (-hand_circle_x * 0.9, -hand_circle_y * 0.8)),
        ),
        fists=(breath * 6.0, -wave * 7.0),
        tail=breath * 20.0,
    )


def gait(art, style, phase, backward=False):
    support = STEP_SUPPORT
    sign = -1 if backward else 1
    stride = style.stride * (BACKSTEP_SCALE if backward else 1.0)
    ankles = art.limbs[2:, 2, 0]
    center = ankles.mean()
    feet, toes = [], []
    is_hover = style.walk_style == 'hover'
    is_sumo = style.walk_style == 'sumo'
    is_prowl = style.walk_style == 'prowl'
    for index in range(2):
        step = (phase + 0.5 * index) % 1.0
        inset = (center - ankles[index]) * (0.12 if is_hover else 0.26)
        if step < support:
            frac = step / support
            hover_y = -10.0 * sin(pi * frac) if is_hover else 0.0
            feet.append((inset + sign * stride * (0.5 - frac), hover_y))
            toes.append(sign * 14.0 * (ease(frac) ** 2.5))
        else:
            lift = (step - support) / (1.0 - support)
            lift_h = style.foot_lift * (1.28 if is_sumo else 1.0)
            feet.append((inset + sign * stride * (ease(lift) - 0.5), -lift_h * sin(pi * lift)))
            toes.append(sign * (18.0 * cos(pi * lift)))

    wave = sin(2.0 * pi * phase)
    dip = cos(4.0 * pi * phase)
    y_bob = -8.0 + 4.0 * dip if is_hover else (style.bounce * (0.65 + 0.55 * dip) if is_sumo else style.bounce * (0.5 + 0.45 * dip))
    lean_base = style.base_lean + (style.walk_lean * sign * (1.2 if is_prowl else 1.0))
    arm_swing = 15.0 + style.guard * (1.1 if is_prowl else 0.9)
    return Pose(
        shift=(sign * style.walk_lean * 0.68, y_bob),
        lean=lean_base + wave * (4.0 if is_prowl else 2.8),
        head=-sign * style.walk_lean * 0.34,
        feet=tuple(feet),
        toes=tuple(toes),
        hands=_add_pair(
            style.base_hands,
            ((-wave * arm_swing, 6.0 * dip), (wave * (arm_swing + 2), -8.0 * dip)),
        ),
        fists=(wave * 8.0, -wave * 6.0),
        tail=wave * (18.0 + style.foot_lift * 0.25),
    )


def attack_poses(art, style, config, kind):
    move = config['attacks'][kind]
    hitbox = move['hitbox']
    scale_x, scale_y = config['scale']
    # Clamp target x safely inside the frame & within realistic extension relative to fighter rest anatomy
    x = 336.0 + (hitbox['offset'] + hitbox['reach'] * 0.78) / max(0.35, scale_x)
    y = FLOOR - (hitbox['top'] - hitbox['height'] / 2.0) / max(0.35, scale_y)

    def strike_endpoint(limb, shift, lean, inset, extension):
        attach = art.hips + shift + rotate(lean) @ (limb[0] - art.hips)
        length = sum(np.linalg.norm(limb[i + 1] - limb[i]) for i in range(2))
        dy = y - attach[1]
        reach = sqrt(max(0.0, (length * extension) ** 2 - dy * dy))
        tx = min(max(x - inset, attach[0] + length * 0.72), attach[0] + reach)
        ty = np.clip(y, attach[1] - length * 0.78, attach[1] + length * 0.45)
        return tx - limb[2, 0], ty - limb[2, 1]

    neutral = stance(style, 0.0)
    if kind == 'punch':
        index, pull, raise_hand, turn, step, finish = style.punch
        arm = art.limbs[index]
        p_style = style.punch_style
        lean = style.base_lean + turn * (0.95 if p_style == 'claw' else 0.72)
        drive = (step * 0.72, 6.0 if p_style == 'claw' else 4.0)
        ext = 1.48 if p_style == 'stretch' else (0.92 if p_style == 'hook' else 0.96)
        reach = strike_endpoint(arm, drive, lean, 16.0, ext)
        # Ensure Kuro & Tora's forward slash stays natural relative to waist-height rest arms
        if art.id in ('kuro', 'tora'):
            reach = (max(reach[0], 56.0), min(max(reach[1], -56.0), -18.0))

        chamber = list(style.base_hands)
        chamber[index] = (style.base_hands[index][0] - pull, style.base_hands[index][1] - raise_hand)
        chamber[1 - index] = (style.base_hands[1 - index][0] + 6, style.base_hands[1 - index][1] - 8)

        swing = [(style.base_hands[0][0] - 8, style.base_hands[0][1] - 12),
                 (style.base_hands[1][0] + 6, style.base_hands[1][1] - 14)]
        swing[index] = reach
        if p_style == 'wushu':
            # Twin-palm complement
            swing[1 - index] = (style.base_hands[1 - index][0] + 18, style.base_hands[1 - index][1] - 10)
        elif p_style == 'lariat':
            chamber[index] = (-pull * 1.25, -raise_hand * 1.1)

        finish_hands = swing.copy()
        finish_hands[index] = (reach[0] + 6.0, reach[1] + finish * 0.55)
        wrist = [-5.0, 4.0]
        wrist[index] = finish

        wind = Pose(shift=(-10, 11), lean=style.base_lean - turn * 0.65, hands=tuple(chamber), tail=-24)
        hit = Pose(
            shift=drive, lean=lean, head=-turn * 0.42, hands=tuple(swing),
            feet=((step * 0.28, 0), (-10, 0)), fists=tuple(wrist), tail=26,
        )
        follow = Pose(
            shift=(drive[0] + 4, 8), lean=lean + 2.5, head=-turn * 0.35, hands=tuple(finish_hands),
            feet=((step * 0.28, 0), (-9, 0)), fists=tuple(wrist), tail=32,
        )
        retreat = Pose(shift=(step * 0.24, 6), lean=style.base_lean - 2, hands=style.base_hands, tail=8)
    else:
        chamber_height, step, lean, foot_angle = style.kick
        front = art.limbs[2]
        foot = strike_endpoint(front, (step, -1.0), lean, 14.0, 1.0)
        if art.id == 'kuro':
            # Keep hakama kick silhouette sweeping upward cleanly without over-twisting ankle
            foot = (max(foot[0], 68.0), min(foot[1], -72.0))
        wind = Pose(
            shift=(-11, 10), lean=style.base_lean - 7,
            hands=_add_pair(style.base_hands, ((12, -22), (-14, -12))),
            feet=((-28, -chamber_height * 0.85), (0, 0)), toes=(-28, 0), tail=-28,
        )
        hit = Pose(
            shift=(step, -2), lean=lean, head=-lean * 0.48,
            hands=_add_pair(style.base_hands, ((-10, -24), (-22, 10))),
            feet=(foot, (8, 0)), toes=(foot_angle, -10), tail=28,
        )
        follow = Pose(
            shift=(step + 5, 2), lean=lean + 3.5, head=-lean * 0.4,
            hands=_add_pair(style.base_hands, ((-14, -16), (-24, 14))),
            feet=((foot[0] + 3, foot[1] + (20 if chamber_height > 107 else 10)), (7, 0)),
            toes=(foot_angle + 8, -6), tail=34,
        )
        retreat = Pose(
            shift=(8, 7), lean=style.base_lean - 3, hands=style.base_hands,
            feet=((-20, -chamber_height * 0.52), (2, 0)), toes=(-16, 0), tail=10,
        )

    pre_hit = interpolate(wind, hit, 0.64)
    return {
        kind + '-startup': transition([(0.0, neutral), (0.58, wind), (1.0, pre_hit)], CLIPS[kind + '-startup'][0]),
        kind + '-active': transition([(0.0, hit), (1.0, follow)], CLIPS[kind + '-active'][0]),
        kind + '-recovery': transition([(0.0, follow), (0.48, retreat), (1.0, neutral)], CLIPS[kind + '-recovery'][0]),
    }


def motion_poses(art, config):
    style = MOVEMENT[art.id]
    neutral = stance(style, 0.0)
    front, rear, lean, spread = style.jump
    bh = style.base_hands

    wind = Pose(shift=(-5, 18), lean=style.base_lean + lean * 0.3, feet=((-5, -5), (4, 0)),
                hands=_add_pair(bh, ((-12, 10), (-10, 8))), tail=22)
    rise = Pose(shift=(8, -9), lean=lean, feet=((spread, -front * 0.53), (-spread, -rear * 0.56)),
                hands=_add_pair(bh, ((14, -30), (-10, -22))), toes=(-18, 14), tail=-32)
    crest = Pose(shift=(0, -13), lean=lean * 0.77, feet=((spread * 0.81, -front), (-spread * 0.82, -rear)),
                 hands=_add_pair(bh, ((8, -40), (-15, -26))), toes=(15, -18), tail=-40)
    descend = Pose(shift=(6, 2), lean=lean * 0.3, feet=((spread * 0.8, -front * 0.22), (-spread, -rear * 0.35)),
                   hands=_add_pair(bh, ((18, -12), (-15, -16))), toes=(8, 15), tail=20)
    squash = Pose(shift=(4, 28 + style.bounce * 0.45), lean=style.base_lean + 11,
                  hands=_add_pair(bh, ((20, 12), (-10, 16))), feet=((10, 0), (-8, 0)), tail=26)
    guard = Pose(shift=(-9, 10), lean=style.base_lean - 6,
                 hands=_add_pair(bh, ((6, -style.guard * 2.1), (20, -style.guard * 2.0))),
                 fists=(-18, 8), tail=-16)

    # At roll=-90, local +X maps to world -Y (UP) and local +Y maps to world +X (RIGHT).
    # Negative local X drops limbs DOWN onto the mat floor so fighters collapse flat cleanly.
    recoil = Pose(shift=(-20, 10), lean=-20, head=-12,
                  hands=_add_pair(bh, ((-14, 14), (-20, 20))),
                  feet=((4, 0), (-8, -5)), tail=-30)
    air_arch = Pose(shift=(-16, -12), lean=-16, roll=-46, head=6,
                    hands=((10, -22), (-10, -24)), feet=((6, -32), (-12, -24)), toes=(18, -12), tail=32)
    settled_feet = tuple((art.hips[0] + d - ankle[0], -8) for d, ankle in zip((8, -10), art.limbs[2:, 2]))
    settled_hands = tuple((art.hips[0] + d - wrist[0], 14) for d, wrist in zip((-6, -16), art.limbs[:2, 2]))
    pre_slam = Pose(shift=(-10, 14), lean=-10, roll=-82, head=6,
                    hands=settled_hands, feet=tuple((fx * 0.7, -14) for fx, _ in settled_feet), toes=(10, -6), tail=-12)
    mat_bounce = Pose(shift=(-6, 20), lean=-6, roll=-85, head=4,
                      hands=settled_hands, feet=tuple((fx * 0.9, -10) for fx, _ in settled_feet), toes=(8, -6), tail=-14)
    down_flat = Pose(shift=(-4, 24), lean=-4, roll=-90, head=5,
                     hands=settled_hands, feet=settled_feet, toes=(6, -6), tail=-16)
    pushup = Pose(shift=(-12, 24), lean=20, roll=-28,
                  hands=((20, 38), (-4, 48)), feet=((-28, -16), (6, 0)), tail=20)
    brace = Pose(shift=(4, 12), lean=style.base_lean + 6, hands=_add_pair(bh, ((-12, -10), (-14, -8))), tail=-20)
    charge = Pose(shift=(1, 1), lean=style.base_lean - 7, hands=_add_pair(bh, ((26, -42), (14, -34))), fists=(-16, 12), tail=30)

    a, b, tilt = style.cheer
    cheer = Pose(shift=(4, -4), lean=tilt, head=-12,
                 hands=_add_pair(bh, ((22, -a * 0.9), (-12, -b * 0.9))), fists=(20, -18), tail=-38)

    gait_start = gait(art, style, 0.0)
    back_start = gait(art, style, 0.0, True)
    keys = {
        'walk-start': [(0.0, neutral), (1.0, gait_start)],
        'backstep-start': [(0.0, neutral), (1.0, back_start)],
        'jump': [(0.0, wind), (0.26, rise), (0.51, crest), (0.78, descend), (1.0, neutral)],
        'land': [(0.0, squash), (0.4, brace), (1.0, neutral)],
        'block': [(0.0, neutral), (0.58, guard), (1.0, guard)],
        'guard-release': [(0.0, guard), (1.0, neutral)],
        'hit': [(0.0, recoil), (0.48, recoil), (1.0, neutral)],
        'tumble': [(0.0, recoil), (0.5, air_arch), (1.0, pre_slam)],
        'ko': [(0.0, pre_slam), (0.42, mat_bounce), (1.0, down_flat)],
        'getup': [(0.0, down_flat), (0.38, pushup), (0.7, squash), (1.0, neutral)],
        'rage': [(0.0, neutral), (0.42, brace), (0.77, charge), (1.0, guard)],
        'celebrate': [(0.0, neutral), (0.24, brace), (0.57, cheer), (0.79, interpolate(neutral, cheer, 0.82)), (1.0, cheer)],
    }
    poses = {clip: list(transition(sequence, CLIPS[clip][0])) for clip, sequence in keys.items()}
    poses.update(attack_poses(art, style, config, 'punch'))
    poses.update(attack_poses(art, style, config, 'kick'))
    poses['idle'] = [stance(style, i / CLIPS['idle'][0]) for i in range(CLIPS['idle'][0])]
    for clip in ('walk', 'backstep'):
        poses[clip] = [gait(art, style, i / CLIPS[clip][0], clip == 'backstep') for i in range(CLIPS[clip][0])]
    return {clip: list(sequence) for clip, sequence in poses.items()}


def render_clips(art, config):
    return {
        clip: [art.render(pose, ground=clip not in ('jump', 'tumble')) for pose in sequence]
        for clip, sequence in motion_poses(art, config).items()
    }


def fighter_settings():
    command = """
import { CHARACTERS } from './src/characters/CharacterConfig.js'
console.log(JSON.stringify(Object.fromEntries(CHARACTERS.map(({id, sheet, attacks}) => [
  id, { scale: [(sheet.scaleX ?? sheet.scale) * sheet.frameWidth / 672,
                (sheet.scaleY ?? sheet.scale) * sheet.frameHeight / 480], attacks }
]))))
"""
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', command], cwd=ROOT))


def read_atlas(name, include):
    info = json.loads((ASSETS / f'{name}.json').read_text(encoding='utf-8'))
    frames = {}
    if 'textures' in info:
        pages = [(ASSETS / page['image'], page['frames']) for page in info['textures']]
        for img_path, frame_list in pages:
            base = Image.open(img_path).convert('RGBA')
            for data in frame_list:
                key = data['filename']
                if not include(key):
                    continue
                rect, trim = data['frame'], data['spriteSourceSize']
                source = Image.new('RGBA', (data['sourceSize']['w'], data['sourceSize']['h']))
                tile = base.crop((rect['x'], rect['y'], rect['x'] + rect['w'], rect['y'] + rect['h']))
                source.paste(tile, (trim['x'], trim['y']))
                frames[key] = source.resize(FRAME_SIZE, Image.Resampling.LANCZOS)
        return frames

    base = Image.open(ASSETS / f'{name}.webp').convert('RGBA')
    for key, data in info['frames'].items():
        if not include(key):
            continue
        rect, trim = data['frame'], data['spriteSourceSize']
        source = Image.new('RGBA', (data['sourceSize']['w'], data['sourceSize']['h']))
        tile = base.crop((rect['x'], rect['y'], rect['x'] + rect['w'], rect['y'] + rect['h']))
        source.paste(tile, (trim['x'], trim['y']))
        frames[key] = source.resize(FRAME_SIZE, Image.Resampling.LANCZOS)
    return frames


def pack(name, frames):
    """2D Skyline Bottom-Left MultiAtlas packer keeping every texture page <= 4096x4096."""
    tiles = [(key, frame, frame.getbbox()) for key, frame in frames.items() if frame.getbbox()]
    tiles.sort(key=lambda tile: (tile[2][3] - tile[2][1], tile[2][2] - tile[2][0]), reverse=True)
    size = 4096
    max_h = 4096
    pad = 2

    pages = []
    remaining = list(tiles)
    page_idx = 0
    while remaining:
        skyline = np.full(size, pad, dtype=np.int32)
        placements = []
        frame_entries = []
        used_h = pad
        overflow = []
        for key, image, trim in remaining:
            x0, y0, x1, y1 = trim
            w, h = x1 - x0, y1 - y0
            pw, ph = w + pad, h + pad
            best_x, best_y = -1, max_h + 1
            transitions = np.flatnonzero(np.diff(skyline, prepend=-1) != 0)
            candidates = sorted(set([2, *transitions.tolist(), *range(2, size - pw, 24)]))
            for cx in candidates:
                if cx + pw >= size:
                    continue
                cy = int(skyline[cx : cx + pw].max())
                if cy < best_y:
                    best_y = cy
                    best_x = cx
            if best_x < 0 or best_y + ph > max_h:
                overflow.append((key, image, trim))
                continue
            skyline[best_x : best_x + pw] = best_y + ph
            placements.append((image, trim, best_x, best_y))
            frame_entries.append({
                'filename': key,
                'frame': {'x': best_x, 'y': best_y, 'w': w, 'h': h},
                'rotated': False,
                'trimmed': True,
                'spriteSourceSize': {'x': x0, 'y': y0, 'w': w, 'h': h},
                'sourceSize': {'w': FRAME_SIZE[0], 'h': FRAME_SIZE[1]},
            })
            used_h = max(used_h, best_y + ph)

        if not placements:
            raise ValueError(f'{name} frame exceeded 4096x4096 page bounds')
        sheet = Image.new('RGBA', (size, used_h))
        for image, trim, px, py in placements:
            sheet.paste(image.crop(trim), (px, py))
        out = BytesIO()
        sheet.save(out, format='WEBP', quality=98, alpha_quality=100, method=4)
        img_name = f'{name}.webp' if page_idx == 0 else f'{name}-{page_idx}.webp'
        pages.append((img_name, out.getvalue(), {'image': img_name, 'frames': frame_entries}))
        remaining = overflow
        page_idx += 1

    atlas_json = json.dumps({'textures': [p[2] for p in pages]}, separators=(',', ':')) + '\n'
    img_map = {p[0]: p[1] for p in pages}
    dims = [(size, used_h) for _ in pages] if len(pages) == 1 else f'{len(pages)} pages'
    return img_map, atlas_json, dims


def _render_single_fighter(args):
    key, config = args
    art = FighterArt(ROOT / 'characters', key)
    clips = render_clips(art, config)
    frames = {f'{clip}-{i}': frame for clip, sequence in clips.items() for i, frame in enumerate(sequence)}
    if key == 'e-honda':
        throws = read_atlas('e-honda', lambda name: name.startswith('sumo-'))
        if len(throws) != 19:
            raise ValueError('The E. Honda atlas must contain the 19 Sumo Slam poses')
        frames.update(throws)
    img_map, atlas_json, dims = pack(key, frames)
    idle_frames = [(f'{key}/idle-{i}', frame) for i, frame in enumerate(clips['idle'])]
    return key, img_map, atlas_json, dims, len(frames), idle_frames


def preview(choices, configs, output):
    samples = [
        ('idle', 0), ('walk', 6), ('walk', 12), ('jump', 7),
        ('block', 4), ('punch-active', 1), ('kick-active', 1), ('tumble', 5), ('ko', 4), ('celebrate', 6),
    ]
    cw, ch = 160, 140
    grid = Image.new('RGB', (110 + cw * len(samples), ch * len(choices)), '#24232e')
    draw = ImageDraw.Draw(grid)
    for row, fighter in enumerate(choices):
        art = FighterArt(ROOT / 'characters', fighter)
        clips = motion_poses(art, configs[fighter])
        draw.text((8, row * ch + ch // 2), fighter.upper(), fill='white')
        for column, (clip, index) in enumerate(samples):
            frame = art.render(clips[clip][index], ground=clip not in ('jump', 'tumble'))
            tile = frame.crop(frame.getbbox()) if frame.getbbox() else frame
            tile.thumbnail((cw - 10, ch - 18), Image.Resampling.LANCZOS)
            grid.paste(tile, (105 + column * cw, row * ch + ch - 8 - tile.height), tile)
    grid.save(output, quality=92)


def build(configs, fighters):
    previews = read_atlas('previews', lambda key: key.split('/')[0] not in fighters) if len(fighters) < len(configs) else {}
    tasks = [(key, configs[key]) for key in fighters]
    workers = min(len(tasks), max(1, (os.cpu_count() or 4) - 1))
    results = []
    if workers > 1:
        with ProcessPoolExecutor(max_workers=workers) as pool:
            for res in pool.map(_render_single_fighter, tasks):
                results.append(res)
                key, _, _, dims, n_poses, _ = res
                print(f'{key}: {n_poses} poses -> {dims}', flush=True)
    else:
        for t in tasks:
            res = _render_single_fighter(t)
            results.append(res)
            print(f'{res[0]}: {res[4]} poses -> {res[3]}', flush=True)

    # Remove stale numbered multipage webp shards before writing updated pages
    for stale in ASSETS.glob('*-*.webp'):
        if stale.stem.rsplit('-', 1)[-1].isdigit():
            stale.unlink()

    for key, img_map, atlas_json, _, _, idle_frames in results:
        for img_name, img_bytes in img_map.items():
            (ASSETS / img_name).write_bytes(img_bytes)
        (ASSETS / f'{key}.json').write_text(atlas_json, encoding='utf-8')
        for k, f in idle_frames:
            previews[k] = f

    p_map, p_json, p_dims = pack('previews', previews)
    for img_name, img_bytes in p_map.items():
        (ASSETS / img_name).write_bytes(img_bytes)
    (ASSETS / 'previews.json').write_text(p_json, encoding='utf-8')
    print(f'previews: {len(previews)} poses -> {p_dims}', flush=True)

    metadata = {
        'clips': {key: {'count': count, 'hold': hold, 'loop': loop} for key, (count, hold, loop) in CLIPS.items()},
        'fighters': {
            key: {
                'walkDistance': round(style.stride / STEP_SUPPORT, 2),
                'backstepDistance': round(style.stride * BACKSTEP_SCALE / STEP_SUPPORT, 2),
                'idleHold': style.idle_hold,
            }
            for key, style in MOVEMENT.items()
        },
    }
    (ROOT / 'src' / 'characters' / 'fighterAnimations.json').write_text(json.dumps(metadata, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--preview', type=Path)
    parser.add_argument('--fighters', nargs='+', choices=MOVEMENT, help='Build or preview only the named fighters')
    args = parser.parse_args()
    configs = fighter_settings()
    if args.preview:
        preview(args.fighters or list(MOVEMENT), configs, args.preview)
    else:
        build(configs, args.fighters or list(configs))
