#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=11", "numpy>=2"]
# ///
"""Small deterministic checks for the generated Ten-Four brand assets."""

import io
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops

from gen_brand_assets import BLACK, ICONS, RES, TALLY, UI_ICON, WHITE, app_icon, colored, tray, ui_icon


def looks_like(icon, shrunk):
    """How well a small icon still matches the large one: 1.0 is a perfect match.

    Both are seen on a mid gray, and the clear margin is left out of the score.
    """

    def tile(picture, resample):
        seen = Image.new("RGBA", picture.size, "#8f8674")
        seen.alpha_composite(picture)
        box = tuple(picture.width * n / 1024 for n in (100, 100, 924, 924))
        return np.array(seen.convert("L").resize((192, 192), resample, box=box), float).ravel()

    return float(np.corrcoef(tile(icon, Image.LANCZOS), tile(shrunk, Image.BICUBIC))[0, 1])


class BrandAssetTests(unittest.TestCase):
    def assert_same(self, first, second, message=None):
        self.assertEqual(first.size, second.size, message)
        difference = ImageChops.difference(first.convert("RGBA"), second.convert("RGBA"))
        self.assertIsNone(difference.getbbox(alpha_only=False), message)

    def test_app_icon_fills_the_apple_grid_and_paints_no_shadow(self):
        alpha = app_icon().getchannel("A")
        self.assertEqual(alpha.point(lambda a: 255 * (a >= 250)).getbbox(), (100, 100, 924, 924))
        # A soft edge outside the tile makes macOS put the icon on a gray plate.
        self.assertEqual(alpha.getbbox(), (100, 100, 924, 924))

    def test_app_icon_has_an_orange_record_key(self):
        red, green, blue = np.array(app_icon(256).convert("RGB"), int).transpose(2, 0, 1)
        orange = (red > 200) & (green < 110) & (blue < 90)
        self.assertGreater(int(orange.sum()), 1000)

    def test_small_icons_lose_less_detail_than_the_first_ten_four_icon(self):
        # The limits are the scores of the icon this one replaced (REQ-008). The
        # score is about lost detail only. A person must judge what still reads.
        for px, first_icon in ((16, 0.785), (24, 0.888)):
            with self.subTest(px=px):
                self.assertGreater(looks_like(app_icon(1024, "small"), app_icon(px)), first_icon)

    def test_tray_states_keep_recording_semantics(self):
        idle = np.array(tray(WHITE, state="idle"))
        recording = np.array(tray(WHITE, state="recording"))
        transcribing = np.array(tray(WHITE, state="transcribing"))

        tally = np.array(TALLY)
        self.assertFalse(np.any(np.all(idle == tally, axis=2)))
        self.assertTrue(np.any(np.all(recording == tally, axis=2)))
        self.assertFalse(np.any(np.all(transcribing == tally, axis=2)))

        dark_idle = tray(BLACK, state="idle")
        self.assertIsNotNone(dark_idle.getchannel("A").getbbox())

    def test_colored_tray_states_differ_at_panel_size(self):
        states = {
            state: np.array(colored(state).resize((22, 22), Image.LANCZOS).convert("RGB"), int)
            for state in ("idle", "recording", "transcribing")
        }
        for first, second in (("idle", "recording"), ("idle", "transcribing"), ("recording", "transcribing")):
            with self.subTest(first=first, second=second):
                changed = np.abs(states[first] - states[second]).max(axis=2) > 64
                self.assertGreater(changed.mean(), 0.2)

    def test_every_platform_picture_shows_the_logo(self):
        # Tauri shrinks these with its own filter, so they are close, not equal.
        pictures = [file for file in ICONS.glob("*.png") if file.name != "app-icon.png"]
        self.assertGreater(len(pictures), 10)
        for file in pictures:
            with self.subTest(file=file.name):
                self.assertGreater(looks_like(app_icon(), Image.open(file).convert("RGBA")), 0.85)

    def test_committed_files_match_generator(self):
        for suffix, ink in (("", WHITE), ("_dark", BLACK)):
            for state in ("idle", "recording", "transcribing"):
                name = f"tray_{state}{suffix}"
                self.assert_same(Image.open(RES / f"{name}.png"), tray(ink, state=state), name)
            name = f"tray_idle_warning{suffix}"
            self.assert_same(Image.open(RES / f"{name}.png"), tray(ink, badge=True), name)
        self.assert_same(Image.open(ICONS / "app-icon.png"), app_icon())
        self.assert_same(Image.open(UI_ICON), ui_icon())
        for name, picture in {
            "handy": colored("idle"),
            "recording": colored("recording"),
            "transcribing": colored("transcribing"),
            "handy_warning": colored("idle", warning=True),
        }.items():
            self.assert_same(Image.open(RES / f"{name}.png"), picture, name)

    def test_windows_icon_uses_the_small_drawing_at_small_sizes(self):
        data = (ICONS / "icon.ico").read_bytes()
        sizes = [data[6 + 16 * i] or 256 for i in range(data[4])]
        self.assertEqual(sizes, [32, 16, 24, 48, 64, 256])
        icon = Image.open(io.BytesIO(data))
        for px in sizes:
            icon.size = (px, px)
            icon.load()
            self.assert_same(icon.copy(), app_icon(px, "small" if px <= 24 else "full"), f"{px} px")

    @unittest.skipUnless(shutil.which("iconutil"), "iconutil needs macOS")
    def test_mac_icon_uses_the_small_drawing_at_16_points(self):
        with tempfile.TemporaryDirectory() as folder:
            iconset = Path(folder) / "icon.iconset"
            subprocess.run(["iconutil", "-c", "iconset", "-o", iconset, ICONS / "icon.icns"], check=True)
            for name, px, drawing, other in (
                ("16x16", 16, "small", "full"),
                ("16x16@2x", 32, "small", "full"),
                ("32x32@2x", 64, "full", "small"),
                ("512x512@2x", 1024, "full", "small"),
            ):
                packed = Image.open(iconset / f"icon_{name}.png").convert("RGBA")
                self.assertEqual(packed.size, (px, px))
                right, wrong = (looks_like(app_icon(1024, each), packed) for each in (drawing, other))
                self.assertGreater(right, wrong, name)
            # macOS would put this one on a gray plate, so it must stay out.
            self.assertFalse((iconset / "icon_32x32.png").exists())


if __name__ == "__main__":
    unittest.main()
