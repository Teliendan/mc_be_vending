r"""Build pack_icon.png for the vending machine packs.

The icon is the real machine, not an illustration of one: the shipped
vm_machine_body / vm_machine_head_<prof> / vm_machine_top textures are projected
onto a two-block-tall box, one texel at a time, with nearest-texel sampling, so
the result is as crisp as the game's own blocks -- no resampling anywhere.

Each feature pack shows its own machine (2:1 isometric camera). Core and
Resources share a group photo of all three machine families, seen through ONE
camera (owner, 2026-11-30: machines drawn with different projections looked like
separate photos). A vanilla emerald sits beside the single machines for "trading".

Run:  python mods\vending\tools\make_pack_icon.py [--review PATH]
Preview: add --preview PATH --pack PACK [--head PROFESSION]
"""

import argparse
import os
MOD = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # this mod's repo root
import sys

try:
    from PIL import Image, ImageDraw
except ImportError:
    sys.exit("Pillow is required: python -m pip install Pillow")

# Face corners and texture directions come from the shared model core (website decisions 0059, 0060).
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(MOD)), "tools", "render"))
from bedrock_model import model_faces, uv_rect  # noqa: E402

RP = os.path.join(MOD, "vending_rp")
PACK_DESIGNS = {
    "vending_bp": ("Core", None, False, "green"),
    "vending_rp": ("Resources", None, False, "green"),
    "vending_villagers_bp": ("Villagers", "librarian", False, "green"),
    "vending_wandering_bp": ("Wandering Trader", "wandering_trader", False, "blue"),
    "vending_shulker_bp": ("Shulker", "shulker", False, "purple"),
    "vending_loot_bp": ("Loot", "loot_end", False, "crimson"),
}
BLOCKS = os.path.join(RP, "textures", "blocks")
EMERALD = r"C:\mcmods\reference\vanilla\current\resource_packs\vanilla\textures\items\emerald.png"

ICON = 256
# Shade per face normal: light from the top-left, so the east face is the shadow side.
SHADE = {(0, 0, 1): 0.82, (-1, 0, 0): 0.82, (1, 0, 0): 0.62, (0, 0, -1): 0.62, "top": 1.0}

# Background: a stepped radial glow in 8 px cells, so it stays pixel-art too.
BG_PALETTES = {
    "green": [(38, 64, 58), (31, 53, 48), (25, 43, 39), (20, 34, 31)],
    "blue": [(36, 60, 83), (29, 49, 69), (23, 40, 56), (18, 31, 44)],
    "purple": [(65, 45, 75), (54, 36, 63), (44, 29, 51), (34, 23, 40)],
    "crimson": [(82, 34, 40), (68, 28, 33), (55, 22, 27), (42, 17, 21)],
}
CELL = 8


class Camera:
    """Parallel projection: one texel step along world x, y, z moves the screen
    point by ux, uy, uz; origin is world (0, 0, 0) on screen. Every machine in an
    icon goes through the same camera. Integer steps paint each texel as a polygon
    with integer corners; other steps sample every pixel centre, like the game's
    nearest-texel rendering, so texels stay crisp (a few are a pixel narrower)."""

    def __init__(self, ux, uy, uz, origin=(0, 0)):
        self.ux, self.uy, self.uz, self.origin = ux, uy, uz, origin
        self.integer = all(isinstance(c, int) for v in (ux, uy, uz, origin) for c in v)
        r1, r2 = (ux[0], uy[0], uz[0]), (ux[1], uy[1], uz[1])  # screen x and screen y rows
        # Toward the viewer: r2 x r1 (screen y points down).
        self.toward = (r2[1] * r1[2] - r2[2] * r1[1], r2[2] * r1[0] - r2[0] * r1[2], r2[0] * r1[1] - r2[1] * r1[0])

    def step(self, x, y, z):
        return (self.ux[0] * x + self.uy[0] * y + self.uz[0] * z,
                self.ux[1] * x + self.uy[1] * y + self.uz[1] * z)

    def project(self, x, y, z):
        dx, dy = self.step(x, y, z)
        return (self.origin[0] + dx, self.origin[1] + dy)

    def sees(self, normal):
        return sum(n * t for n, t in zip(normal, self.toward)) > 0

    def depth(self, x, z):
        return x * self.toward[0] + z * self.toward[2]

    def centred(self, cells, lift=2):
        """The same camera with an integer origin that centres machines on these
        footprints (texel x, z) in the icon; lift leaves room for the shadow."""
        pts = [self.step(x0 + x, y, z0 + z) for x0, z0 in cells
               for x in (0, 16) for y in (0, 32) for z in (0, 16)]
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        origin = (round((ICON - min(xs) - max(xs)) / 2), round((ICON - min(ys) - max(ys)) / 2) - lift)
        return Camera(self.ux, self.uy, self.uz, origin)


# Single machines: 2:1 isometric (yaw 45, pitch 30; |rows|^2 = 32 and 33, so near-orthographic).
ISO = Camera((4, 2), (0, -5), (-4, 2), (116, 176))
# Group photo (owner, 2026-11-30): the original V -- Librarian in front, the other two families
# behind on either side, floor between them -- but through one camera: the singles' 2:1 angle
# (yaw 45, pitch 30) at 2.75 px per texel, the largest scale at which the back machines' inner
# sides stay in view. Fractional steps are drawn by pixel-centre sampling; 3.5 px per texel of
# height (orthographic: 3.37) keeps the machines' proportions.
GROUP_STEPS = ((2.75, 1.375), (0, -3.5), (-2.75, 1.375))
# (head, footprint x, footprint z) in texels (owner's pick): the back machines stand 10 texels of floor to
# either side of the Librarian and 2 texels forward of its back edge.
GROUP = (("wandering_trader", -26, 2), ("shulker", 2, -26), ("librarian", 0, 0))


def shade(color, factor):
    r, g, b, a = color
    return (int(r * factor), int(g * factor), int(b * factor), a)


def fill_parallelogram(img, p0, a, b, color_at):
    """Give every pixel whose centre lies at p0 + s*a + t*b (0 <= s, t < 1) the
    colour color_at(s, t). Faces sharing an edge split its pixels exactly."""
    det = a[0] * b[1] - a[1] * b[0]
    xs = [p0[0], p0[0] + a[0], p0[0] + b[0], p0[0] + a[0] + b[0]]
    ys = [p0[1], p0[1] + a[1], p0[1] + b[1], p0[1] + a[1] + b[1]]
    px = img.load()
    for py in range(max(0, int(min(ys))), min(img.height, int(max(ys)) + 1)):
        for qx in range(max(0, int(min(xs))), min(img.width, int(max(xs)) + 1)):
            dx, dy = qx + 0.5 - p0[0], py + 0.5 - p0[1]
            s = (dx * b[1] - dy * b[0]) / det
            t = (a[0] * dy - a[1] * dx) / det
            if 0 <= s < 1 and 0 <= t < 1:
                px[qx, py] = color_at(s, t)


def draw_face(img, camera, texture, corner, du, dv, factor):
    """Paint a 16x16 texture onto the face spanned from `corner` by the texel
    steps du (along u) and dv (along v), both 3D vectors."""
    px = texture.load()
    if not camera.integer:
        a, b = camera.step(*[16 * c for c in du]), camera.step(*[16 * c for c in dv])
        fill_parallelogram(img, camera.project(*corner), a, b,
                           lambda s, t: shade(px[int(s * 16), int(t * 16)], factor))
        return
    draw = ImageDraw.Draw(img)
    for v in range(16):
        for u in range(16):
            color = px[u, v]
            if color[3] < 128:
                continue
            pts = []
            for cu, cv in ((u, v), (u + 1, v), (u + 1, v + 1), (u, v + 1)):
                p = [corner[i] + cu * du[i] + cv * dv[i] for i in range(3)]
                pts.append(camera.project(*p))
            draw.polygon(pts, fill=shade(color, factor))


def background(palette):
    img = Image.new("RGBA", (ICON, ICON))
    draw = ImageDraw.Draw(img)
    cx, cy = ICON * 0.45, ICON * 0.5
    reach = ICON * 0.72
    for gy in range(0, ICON, CELL):
        for gx in range(0, ICON, CELL):
            d = ((gx + CELL / 2 - cx) ** 2 + (gy + CELL / 2 - cy) ** 2) ** 0.5 / reach
            ramp = BG_PALETTES[palette]
            step = ramp[min(len(ramp) - 1, int(d * len(ramp)))]
            draw.rectangle((gx, gy, gx + CELL - 1, gy + CELL - 1), fill=step + (255,))
    return img


def draw_shadow(img, camera, x0=0, z0=0):
    """Ground shadow: the footprint, darkened, nudged down a touch."""
    color = (10, 18, 16, 255)
    if not camera.integer:
        x, y = camera.project(x0, 0, z0)
        fill_parallelogram(img, (x, y + 4), camera.step(16, 0, 0), camera.step(0, 0, 16), lambda s, t: color)
        return
    foot = [camera.project(x0 + x, 0, z0 + z) for x, z in ((0, 0), (16, 0), (16, 16), (0, 16))]
    ImageDraw.Draw(img).polygon([(x, y + 4) for x, y in foot], fill=color)


def draw_machine(img, camera, head_name, upgraded=False, x0=0, z0=0):
    """Project the shipped faces of the machine whose footprint starts at texel
    (x0, z0); only the faces the camera sees are drawn."""
    suffix = "_upgraded" if upgraded else ""
    load = lambda name: Image.open(os.path.join(BLOCKS, name + ".png")).convert("RGBA")
    body, top = load("vm_machine_body" + suffix), load("vm_machine_top" + suffix)
    head = load("vm_machine_head_" + head_name + suffix)
    for texture in (body, top, head):
        assert texture.size == (16, 16), "machine face textures must be 16x16"
        assert texture.getchannel("A").getextrema() == (255, 255), "machine faces must be opaque"

    bounds = [camera.project(x0 + x, y, z0 + z) for x in (0, 16) for y in (0, 32) for z in (0, 16)]
    assert all(0 <= x < ICON and 0 <= y < ICON - 4 for x, y in bounds), "machine is clipped"

    faces = machine_faces(x0, z0)
    for part, tex in (("body", body), ("head", head)):
        for name in ("south", "east", "west", "north"):
            corner, du, dv, normal = faces[part, name]
            if camera.sees(normal):
                draw_face(img, camera, tex, corner, du, dv, SHADE[normal])
    corner, du, dv, _ = faces["head", "up"]
    draw_face(img, camera, top, corner, du, dv, SHADE["top"])


def machine_faces(x0, z0):
    """{(part, face): (corner at u = 0 / v = 0, texel step along u, along v, normal)} of the two stacked 16-texel
    cubes whose footprint starts at world texel (x0, z0), from the shared model core."""
    uv = {face: {"uv": [0, 0], "uv_size": [16, 16]} for face in ("north", "south", "east", "west", "up", "down")}
    geometry = {"description": {"texture_width": 16, "texture_height": 16}, "bones": [{"name": "machine", "cubes": [
        {"origin": [-(x0 + 16), base, z0], "size": [16, 16, 16], "uv": uv} for base in (0, 16)]}]}
    out = {}
    for face in model_faces(geometry, {"*": {"asset": "machine", "renderMethod": "opaque"}}):
        (tl, tr, bl), _ = uv_rect(face)
        a, b, c = (face.points[i] for i in (tl, tr, bl))
        out[("body", "head")[face.box[1]], face.name] = (
            a, tuple((b[i] - a[i]) / 16 for i in range(3)), tuple((c[i] - a[i]) / 16 for i in range(3)), face.normal)
    return out


def build(pack, head_override=None):
    _, head, upgraded, palette = PACK_DESIGNS[pack]
    img = background(palette)
    if head_override:
        head = head_override
    if head is None:
        camera = Camera(*GROUP_STEPS).centred([(x0, z0) for _, x0, z0 in GROUP])
        for _, x0, z0 in GROUP:  # all shadows first, then far to near
            draw_shadow(img, camera, x0, z0)
        for name, x0, z0 in sorted(GROUP, key=lambda m: camera.depth(m[1], m[2])):
            draw_machine(img, camera, name, x0=x0, z0=z0)
        return img
    draw_shadow(img, ISO)
    draw_machine(img, ISO, head, upgraded)

    emerald = Image.open(EMERALD).convert("RGBA").crop((0, 0, 16, 16))
    emerald = emerald.resize((48, 48), Image.NEAREST)
    img.alpha_composite(emerald, (192, 188))
    return img


def review(images, path):
    """Pack-list sizes beside the full-size icons, with labels outside the art."""
    sheet = Image.new("RGB", (ICON * len(images), ICON + 116), (28, 30, 34))
    draw = ImageDraw.Draw(sheet)
    for i, (pack, img) in enumerate(images.items()):
        x = i * ICON
        draw.text((x + 8, 8), PACK_DESIGNS[pack][0], fill=(230, 232, 235))
        sheet.paste(img, (x, 28))
        for size, dx in ((64, 24), (32, 120)):
            sheet.paste(img.resize((size, size), Image.Resampling.NEAREST), (x + dx, 296))
    sheet.save(path)
    print("wrote", path)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--head", help="override the machine in a single preview")
    ap.add_argument("--pack", choices=PACK_DESIGNS, default="vending_bp", help="which pack to preview")
    ap.add_argument("--preview", metavar="PATH",
                    help="write only this preview file, not the packs' pack_icon.png")
    ap.add_argument("--review", metavar="PATH", help="write a review sheet at full, 64 and 32 pixel sizes")
    args = ap.parse_args()
    if args.head and not args.preview:
        ap.error("--head requires --preview; shipped icons use the pack-specific designs")
    images = {pack: build(pack) for pack in PACK_DESIGNS}
    assert images["vending_bp"].tobytes() == images["vending_rp"].tobytes(), "Core and Resources must share the group icon"
    assert len({img.tobytes() for img in images.values()}) == 5, "feature icons must differ from each other and the group"
    targets = [(args.preview, build(args.pack, args.head))] if args.preview else [
        (os.path.join(MOD, pack, "pack_icon.png"), img) for pack, img in images.items()]
    for path, img in targets:
        img.save(path)
        print("wrote", path)
    if args.review:
        review(images, args.review)


if __name__ == "__main__":
    main()
