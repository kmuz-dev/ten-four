#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=11", "numpy>=2"]
# ///
"""Build every Ten-Four icon file from the logo masters.

The logo is a 3D object. ``scripts/render_app_icon.mjs`` photographs it into the
PNG masters in ``scripts/app-icon``. This script turns the masters into the files
that ship, and draws the one-color menu bar icons:

    uv run scripts/gen_brand_assets.py

It needs macOS (``iconutil``) and ``bun install``. It writes the menu bar icons
in ``src-tauri/resources``, the platform icons in ``src-tauri/icons``, and the
picture the app shows in its own window.
"""

import io
import struct
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
MASTERS = ROOT / "scripts" / "app-icon"
RES = ROOT / "src-tauri" / "resources"
ICONS = ROOT / "src-tauri" / "icons"
UI_ICON = ROOT / "src" / "components" / "icons" / "app-icon.png"

TALLY = (255, 74, 38, 255)  # #FF4A26
WHITE = (255, 255, 255, 255)
BLACK = (0, 0, 0, 255)
SS = 8

# The number in the logo needs about 32 px. Below that, the small drawing keeps
# only the reel and the record key.
SMALL_UP_TO = 24


def app_icon(px=1024, drawing=None):
    """Place a master on Apple's icon grid: a rounded tile, 824 of 1024 px.

    The margin stays fully clear. macOS 26 and later put an icon with a painted
    shadow on a gray plate; a clean tile fills the system shape instead.
    """
    if drawing is None:
        drawing = "small" if px <= SMALL_UP_TO else "full"
    tile = Image.open(MASTERS / f"{drawing}.png").convert("RGB").resize((824, 824), Image.LANCZOS)

    mask = Image.new("L", (1024 * 4, 1024 * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((400, 400, 3695, 3695), 185.4 * 4, fill=255)
    icon = Image.new("RGB", (1024, 1024), tile.getpixel((0, 0)))
    icon.paste(tile, (100, 100))
    icon.putalpha(mask.reduce(4))
    return icon if px == 1024 else icon.resize((px, px), Image.LANCZOS)


def tray(ink, state="idle", badge=False, px=64):
    """Render the one-color pocket recorder on the 32-unit tray grid.

    macOS uses these as template images: it keeps the alpha channel and drops
    the color. So each state has its own shape, and Tally is only an extra cue
    on Windows, which shows the color.

    - idle: an outline
    - recording: a solid body with the display and controls cut out
    - transcribing: an outline with a solid display
    """
    big = px * SS
    unit = big / 32
    image = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    recording = state == "recording"
    transcribing = state == "transcribing"
    control = (0, 0, 0, 0) if recording else ink

    draw.rounded_rectangle(
        (21.5 * unit, 0.5 * unit, 25.5 * unit, 7 * unit),
        2 * unit,
        outline=ink,
        width=round(2 * unit),
    )
    draw.rounded_rectangle(
        (3 * unit, 5 * unit, 29 * unit, 30 * unit),
        4 * unit,
        fill=ink if recording else None,
        outline=ink,
        width=round(2.1 * unit),
    )
    draw.rounded_rectangle(
        (7 * unit, 9 * unit, 25 * unit, 17 * unit),
        2 * unit,
        fill=ink if transcribing else (0, 0, 0, 0),
        outline=control,
        width=round(1.7 * unit),
    )

    # While recording, the light moves left so its clear ring misses the stop key.
    cx, cy, radius = (9.4 if recording else 10) * unit, 23 * unit, 2.3 * unit
    record = (cx - radius, cy - radius, cx + radius, cy + radius)
    if recording:
        # The clear ring keeps the record light visible without its color.
        ring = 3.5 * unit
        draw.ellipse((cx - ring, cy - ring, cx + ring, cy + ring), fill=control)
        draw.ellipse(record, fill=TALLY)
    elif transcribing:
        draw.ellipse(record, outline=ink, width=round(1.1 * unit))
    else:
        draw.ellipse(record, fill=ink)
    draw.rounded_rectangle((14 * unit, 20.7 * unit, 18.6 * unit, 25.3 * unit), unit, fill=control)
    draw.polygon(
        [(21.5 * unit, 20.5 * unit), (26.5 * unit, 23.3 * unit), (21.5 * unit, 26.1 * unit)],
        fill=control,
    )

    if badge:
        bx, by, radius = 26 * unit, 26 * unit, 6.2 * unit
        gap = Image.new("L", (big, big), 255)
        ImageDraw.Draw(gap).ellipse(
            (bx - radius - 1.5 * unit, by - radius - 1.5 * unit, bx + radius + 1.5 * unit, by + radius + 1.5 * unit),
            fill=0,
        )
        image.putalpha(Image.fromarray(np.minimum(np.array(image.getchannel("A")), np.array(gap))))
        draw = ImageDraw.Draw(image)
        draw.ellipse((bx - radius, by - radius, bx + radius, by + radius), fill=ink)
        draw.rounded_rectangle(
            (bx - 0.9 * unit, by - 4 * unit, bx + 0.9 * unit, by + 1.1 * unit),
            0.9 * unit,
            fill=(0, 0, 0, 0),
        )
        draw.ellipse((bx - unit, by + 2 * unit, bx + unit, by + 4 * unit), fill=(0, 0, 0, 0))

    return image.resize((px, px), Image.LANCZOS)


def colored(state, warning=False):
    """Render the full-color tray theme. The lit window shows the state."""
    icon = app_icon(512, "small" if state == "idle" else f"small-{state}")
    if warning:
        draw = ImageDraw.Draw(icon)
        scale = 512 / 128
        bx, by, radius = 98 * scale, 98 * scale, 17 * scale
        draw.ellipse((bx - radius, by - radius, bx + radius, by + radius), fill=(217, 119, 6, 255))
        draw.rounded_rectangle(
            (bx - 2.4 * scale, by - 10 * scale, bx + 2.4 * scale, by + 3 * scale),
            2.4 * scale,
            fill=WHITE,
        )
        draw.ellipse((bx - 2.8 * scale, by + 5 * scale, bx + 2.8 * scale, by + 10.6 * scale), fill=WHITE)
    return icon.crop((40, 40, 472, 472)).resize((64, 64), Image.LANCZOS)


def ui_icon():
    """The picture for the app's own window, with a narrower margin."""
    return app_icon().crop((64, 64, 960, 960)).resize((256, 256), Image.LANCZOS)


def icns():
    """Pack the macOS icon. The 16 pt slot gets the small drawing at 1x and 2x.

    macOS 26 and later put the 16 px and 32 px 1x pictures of every app on a gray
    plate. The 32 px one is left out, so macOS shrinks the 64 px picture, which
    fills the shape. The 16 px one stays, because the number is a blur at that size.
    """
    with tempfile.TemporaryDirectory() as folder:
        iconset = Path(folder) / "icon.iconset"
        iconset.mkdir()
        for points in (16, 32, 128, 256, 512):
            drawing = "small" if points <= SMALL_UP_TO else "full"
            if points != 32:
                app_icon(points, drawing).save(iconset / f"icon_{points}x{points}.png")
            app_icon(points * 2, drawing).save(iconset / f"icon_{points}x{points}@2x.png")
        packed = Path(folder) / "icon.icns"
        subprocess.run(["iconutil", "-c", "icns", "-o", packed, iconset], check=True)
        return packed.read_bytes()


def ico():
    """Pack the Windows icon. Tauri takes the first image for the window, so 32 leads."""
    sizes = (32, 16, 24, 48, 64, 256)
    images = []
    for px in sizes:
        png = io.BytesIO()
        app_icon(px).save(png, "PNG")
        images.append(png.getvalue())
    offset = 6 + 16 * len(sizes)
    directory = struct.pack("<HHH", 0, 1, len(sizes))
    for px, png in zip(sizes, images):
        directory += struct.pack("<BBBBHHII", px % 256, px % 256, 0, 0, 1, 32, len(png), offset)
        offset += len(png)
    return directory + b"".join(images)


def main():
    for suffix, ink in (("", WHITE), ("_dark", BLACK)):
        tray(ink).save(RES / f"tray_idle{suffix}.png")
        tray(ink, state="recording").save(RES / f"tray_recording{suffix}.png")
        tray(ink, state="transcribing").save(RES / f"tray_transcribing{suffix}.png")
        tray(ink, badge=True).save(RES / f"tray_idle_warning{suffix}.png")

    colored("idle").save(RES / "handy.png")
    colored("recording").save(RES / "recording.png")
    colored("transcribing").save(RES / "transcribing.png")
    colored("idle", warning=True).save(RES / "handy_warning.png")

    ui_icon().save(UI_ICON)
    app_icon().save(ICONS / "app-icon.png")
    # Tauri makes the whole platform set from one picture. The two files below
    # hold sizes that need the small drawing, so they are packed again here.
    subprocess.run(["bun", "run", "tauri", "icon", ICONS / "app-icon.png"], cwd=ROOT, check=True)
    (ICONS / "icon.icns").write_bytes(icns())
    (ICONS / "icon.ico").write_bytes(ico())
    print("wrote the menu bar icons to", RES, "and the app icons to", ICONS)


if __name__ == "__main__":
    main()
