/* The Ten-Four logo as a 3D object, on the 128-unit icon grid.
 *
 * loft() is the important part. It takes one outline and a side profile, and
 * stacks rings of the same outline to make a solid. The profile is a flat
 * chamfer whose two edges are slightly rounded, which is how a real moulded
 * shell is cut: the flat catches the softbox, the small rounds catch a thin line.
 *
 * scripts/render_app_icon.mjs loads this file and studio.js into a browser.
 */
{
  const T = THREE,
    U = 1 / 20;
  const X = (x) => (x - 64) * U,
    Y = (y) => (64 - y) * U;
  const v = (x, y) => new T.Vector2(X(x), Y(y));

  // ---------- outlines: each returns a function of inset ----------

  // `r` is one radius or [top right, top left, bottom left, bottom right].
  const box =
    (x, y, w, h, r) =>
    (inset = 0) => {
      const rs = Array.isArray(r) ? r : [r, r, r, r],
        steps = 12,
        pts = [];
      const x0 = x + inset,
        y0 = y + inset,
        x1 = x + w - inset,
        y1 = y + h - inset;
      [
        [x1, y0, -1, 1],
        [x0, y0, 1, 1],
        [x0, y1, 1, -1],
        [x1, y1, -1, -1],
      ].forEach(([cx, cy, sx, sy], c) => {
        const big = rs[c] > 16,
          e = big ? 2 / 2.35 : 1; // large corners ease in like a macOS tile
        const q = Math.max(
          0.12,
          Math.min(
            (rs[c] - inset) * (big ? 1.12 : 1),
            (x1 - x0) / 2 - 0.02,
            (y1 - y0) / 2 - 0.02,
          ),
        );
        for (let i = 0; i <= steps; i++) {
          const t = ((c % 2 ? steps - i : i) / steps) * (Math.PI / 2);
          pts.push(
            v(
              cx + sx * q * (1 - Math.cos(t) ** e),
              cy + sy * q * (1 - Math.sin(t) ** e),
            ),
          );
        }
      });
      return pts;
    };
  const circle =
    (cx, cy, r, n = 72) =>
    (inset = 0) =>
      Array.from({ length: n }, (_, i) =>
        v(
          cx + (r - inset) * Math.cos((i / n) * 2 * Math.PI),
          cy - (r - inset) * Math.sin((i / n) * 2 * Math.PI),
        ),
      );
  // Straight-sided outline with sharp corners, inset by moving every edge inward.
  const poly =
    (points) =>
    (inset = 0) => {
      const n = points.length;
      const area = points.reduce((s, [x, y], i) => {
        const [a, b] = points[(i + 1) % n];
        return s + x * b - a * y;
      }, 0);
      const list = area < 0 ? points : [...points].reverse(); // anticlockwise once y points up
      return list.map((p, i) => {
        const a = list[(i + n - 1) % n],
          b = list[(i + 1) % n];
        const unit = (m, k) => {
          const l = Math.hypot(k[0] - m[0], k[1] - m[1]);
          return [(k[0] - m[0]) / l, (k[1] - m[1]) / l];
        };
        const d1 = unit(a, p),
          d2 = unit(p, b),
          n1 = [d1[1], -d1[0]],
          n2 = [d2[1], -d2[0]];
        const k = inset / Math.max(0.2, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
        return v(p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k);
      });
    };

  // ---------- solids ----------

  // [inset, height] pairs: up the wall, round the first edge, across the flat, round the second.
  function chamfer(size, z0, z1) {
    if (size < 0.02)
      return [
        [0, z0],
        [0, z1],
      ];
    const e = Math.min(size * 0.22, 0.7),
      d = e * Math.SQRT1_2,
      out = [[0, z0]];
    const bend = (a, b, c) => {
      for (let i = 0; i <= 5; i++) {
        const t = i / 5,
          u = 1 - t;
        out.push(
          [0, 1].map((k) => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k]),
        );
      }
    };
    bend([0, z1 - size - e], [0, z1 - size], [d, z1 - size + d]);
    bend([size - d, z1 - d], [size, z1], [size + e, z1]);
    return out;
  }

  function finishGeometry(tris) {
    const g = new T.BufferGeometry(),
      uv = new Float32Array((tris.length / 3) * 2);
    // Lay the grain on each face from the side it points to, so walls do not smear.
    for (let t = 0; t < tris.length; t += 9) {
      const e = (k) => [
        tris[t + 3 * k] - tris[t],
        tris[t + 3 * k + 1] - tris[t + 1],
        tris[t + 3 * k + 2] - tris[t + 2],
      ];
      const a = e(1),
        b = e(2),
        nx = Math.abs(a[1] * b[2] - a[2] * b[1]),
        ny = Math.abs(a[2] * b[0] - a[0] * b[2]),
        nz = Math.abs(a[0] * b[1] - a[1] * b[0]);
      const pick =
        nz >= nx * 0.6 && nz >= ny * 0.6 ? [0, 1] : nx > ny ? [2, 1] : [0, 2];
      for (let k = 0; k < 3; k++)
        uv.set(
          [tris[t + 3 * k + pick[0]], tris[t + 3 * k + pick[1]]],
          (t / 3 + k) * 2,
        );
    }
    g.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(tris), 3),
    );
    g.setAttribute("uv", new T.BufferAttribute(uv, 2));
    return weightNormals(g);
  }

  // Area-weighted normals: big flats stay flat and only the small rounds bend light.
  function weightNormals(g, limit = 0.6) {
    const p = g.attributes.position,
      n = p.count,
      faces = new Float32Array(n * 3),
      at = new Map();
    const a = new T.Vector3(),
      b = new T.Vector3(),
      c = new T.Vector3();
    const keys = Array.from(
      { length: n },
      (_, i) =>
        `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`,
    );
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(p, i);
      b.fromBufferAttribute(p, i + 1).sub(a);
      c.fromBufferAttribute(p, i + 2).sub(a);
      b.cross(c);
      for (let k = 0; k < 3; k++) {
        faces.set([b.x, b.y, b.z], (i + k) * 3);
        (at.get(keys[i + k]) ?? at.set(keys[i + k], []).get(keys[i + k])).push(
          i + k,
        );
      }
    }
    const out = new Float32Array(n * 3),
      cos = Math.cos(limit);
    for (let i = 0; i < n; i++) {
      a.fromArray(faces, i * 3);
      const la = a.length() || 1;
      c.set(0, 0, 0);
      for (const j of at.get(keys[i])) {
        b.fromArray(faces, j * 3);
        if (a.dot(b) >= cos * la * (b.length() || 1)) c.add(b);
      }
      c.normalize().toArray(out, i * 3);
    }
    g.setAttribute("normal", new T.BufferAttribute(out, 3));
    return g;
  }

  function loft(outline, z0, z1, size, holes = []) {
    const tris = [];
    const wall = (rings, inward) => {
      for (let k = 0; k + 1 < rings.length; k++) {
        const [lo, zl] = rings[k],
          [hi, zh] = rings[k + 1],
          n = lo.length;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n,
            A = [lo[i].x, lo[i].y, zl],
            B = [lo[j].x, lo[j].y, zl],
            C = [hi[j].x, hi[j].y, zh],
            D = [hi[i].x, hi[i].y, zh];
          tris.push(
            ...(inward ? [A, C, B, A, D, C] : [A, B, C, A, C, D]).flat(),
          );
        }
      }
    };
    const outer = chamfer(size, z0, z1).map(([i, z]) => [outline(i), z * U]);
    wall(outer, false);
    const inner = holes.map(([hole, lip]) => {
      const rings = chamfer(lip, z0, z1).map(([i, z]) => [hole(-i), z * U]);
      wall(rings, true);
      return rings.at(-1)[0];
    });
    const top = outer.at(-1)[0],
      all = [...top, ...inner.flat()];
    T.ShapeUtils.triangulateShape(
      top,
      inner.map((h) => [...h]),
    ).forEach((f) => {
      const [a, b, c] = f.map((i) => all[i]);
      const up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0;
      (up ? [a, b, c] : [a, c, b]).forEach((q) => tris.push(q.x, q.y, z1 * U));
    });
    return finishGeometry(tris);
  }

  // Turned part: [radius, height] pairs spun round an axis that faces the viewer.
  function turned(cx, cy, profile, n = 96) {
    const tris = [];
    const at = (r, z, i) => [
      X(cx) + r * U * Math.cos((i / n) * 2 * Math.PI),
      Y(cy) + r * U * Math.sin((i / n) * 2 * Math.PI),
      z * U,
    ];
    for (let k = 0; k + 1 < profile.length; k++)
      for (let i = 0; i < n; i++) {
        const [r0, z0] = profile[k],
          [r1, z1] = profile[k + 1];
        const A = at(r0, z0, i),
          B = at(r0, z0, i + 1),
          C = at(r1, z1, i + 1),
          D = at(r1, z1, i);
        if (r0 > 0.001) tris.push(...A, ...B, ...C);
        if (r1 > 0.001) tris.push(...A, ...C, ...D);
      }
    return finishGeometry(tris);
  }

  // ---------- cassette parts ----------

  // One reel. `wound` is the radius of the tape on it.
  function reel(cx, cy, r, wound, z, turn = 0) {
    const parts = [];
    if (wound > r) {
      const groove = [
        [wound, z],
        [wound, z + 2.6],
      ];
      for (let q = wound - 0.15, i = 0; q > r - 1; q -= 0.42, i++)
        groove.push([q, z + 2.75 + (i % 2) * 0.13 + ((i * 7) % 5) * 0.03]);
      parts.push({ g: turned(cx, cy, groove), m: "tape" });
    }
    const hole = r * 0.66,
      tip = r * 0.4,
      tooth = [];
    for (let k = 0; k < 6; k++) {
      const c = turn + (k / 6) * 2 * Math.PI,
        half = 0.17;
      const p = (rad, ang) => [
        cx + rad * Math.cos(ang),
        cy + rad * Math.sin(ang),
      ];
      tooth.push(
        p(hole, c - half),
        p(tip, c - half * 0.95),
        p(tip, c + half * 0.95),
        p(hole, c + half),
      );
      for (let i = 1; i < 6; i++)
        tooth.push(p(hole, c + half + (i / 6) * (Math.PI / 3 - 2 * half)));
    }
    parts.push({
      g: loft(circle(cx, cy, r), z, z + 4.6, Math.min(0.9, r * 0.09), [
        [poly(tooth), 0.18],
      ]),
      m: "hub",
    });
    parts.push({
      g: turned(
        cx,
        cy,
        [
          [r * 0.3, z],
          [r * 0.3, z + 3.4],
          [r * 0.2, z + 5],
          [r * 0.08, z + 5.6],
          [0, z + 5.7],
        ],
        40,
      ),
      m: "spindle",
    });
    return parts;
  }

  const GLYPH = {
    one: [
      [
        [0, 4],
        [4, 0],
        [9, 0],
        [9, 16],
        [4.2, 16],
        [4.2, 5.2],
        [0, 8],
      ],
    ],
    four: [
      [
        [39.5, 0],
        [48.5, 0],
        [48.5, 9],
        [51.5, 9],
        [51.5, 13],
        [48.5, 13],
        [48.5, 16],
        [43.5, 16],
        [43.5, 13],
        [32.5, 13],
        [32.5, 8],
      ],
      [
        [43.5, 1.5],
        [43.5, 9],
        [38.5, 9],
      ],
    ],
  };
  // Letters from gen_brand_assets.py. `x, y` is the top left corner and `k` the scale.
  function glyph(name, x, y, k, z0, z1, m = "ink", size = 0.35) {
    const [out, hole] = GLYPH[name].map((pts) =>
      poly(pts.map(([a, b]) => [x + a * k, y + b * k])),
    );
    return { g: loft(out, z0, z1, size, hole ? [[hole, size * 0.8]] : []), m };
  }
  const lamp = (cx, cy, r, z0, z1) => ({
    g: turned(
      cx,
      cy,
      [
        [r, z0],
        [r, z1 - r * 0.3],
        [r * 0.93, z1 - r * 0.12],
        [r * 0.75, z1],
        [r * 0.4, z1 + r * 0.08],
        [0, z1 + r * 0.1],
      ],
      64,
    ),
    m: "lamp",
  });
  const pane = (outline, z) => ({
    g: loft(outline, z, z + 0.3, 0.12),
    m: "glass",
  });
  const floor = (outline, z) => ({
    g: loft(outline, z - 0.4, z, 0),
    m: "well",
  });
  const TILE = [12, 12, 104, 104, 23.5];
  const base = (depth) => ({
    g: loft(box(...TILE), -depth, -2.8, 2.2),
    m: "shell",
  });

  // Two drawings of one object. `bevel` and `depth` are in units.
  self.MODELS = {
    // The logo. The zero in 10.4 is a tape reel. A door with a window sits above
    // a metal key bed, with one shut line between them.
    full(bevel, depth) {
      const win = box(20.5, 20.5, 87, 44.5, [16, 16, 4, 4]),
        out = [base(depth)];
      out.push({
        g: loft(
          box(13.2, 13.2, 101.6, 58.4, [22.3, 22.3, 1.2, 1.2]),
          -3.4,
          7.4,
          bevel,
          [[win, 1.5]],
        ),
        m: "door",
      });
      out.push({
        g: loft(
          box(13.2, 72.8, 101.6, 42, [1.2, 1.2, 22.3, 22.3]),
          -3.4,
          5.6,
          bevel,
          [[box(22, 78.6, 84, 27.4, [3, 3, 13.4, 13.4]), 0.7]],
        ),
        m: "rail",
      });
      out.push(floor(box(19, 19, 90, 47.5, [17, 17, 4, 4]), -1), {
        ...floor(box(20.6, 77.2, 86.8, 30.2, [3, 3, 14, 14]), 0),
        m: "bed",
      });
      const k = 1.4,
        cy = 42.75,
        top = cy - 8 * k;
      out.push(
        ...reel(54.8, cy, 8.2 * k, 8.2 * k + 2.234, -1, 0.26),
        pane(box(19.6, 19.6, 88.8, 46.3, [16.6, 16.6, 4, 4]), 4.6),
      );
      out.push(
        glyph("one", 26.6, top, k, 4.9, 6.1, "print"),
        glyph("four", 74.7 - 32.5 * k, top, k, 4.9, 6.1, "print"),
        lamp(70.8, top + 13.9 * k, 2.7, 4.9, 6.4),
      );
      [
        ["record", 22.8, [2, 2, 12.6, 2]],
        ["key", 50.7, 2],
        ["key", 78.6, [2, 2, 2, 12.6]],
      ].forEach(([m, x, r]) =>
        out.push({ g: loft(box(x, 79.4, 26.6, 25.8, r), 0, 10.6, 2.4), m }),
      );
      return out;
    },
    // The same object for 24 px and below. Only the reel and the record key stay,
    // and both are larger.
    small(bevel, depth) {
      const out = [base(depth)],
        win = box(20.5, 20.5, 87, 55, [16, 16, 4, 4]);
      out.push({
        g: loft(
          box(13.2, 13.2, 101.6, 68, [22.3, 22.3, 1.2, 1.2]),
          -3.4,
          7.4,
          bevel,
          [[win, 1.5]],
        ),
        m: "door",
      });
      out.push({
        g: loft(
          box(13.2, 82.4, 101.6, 32.4, [1.2, 1.2, 22.3, 22.3]),
          -3.4,
          5.6,
          bevel,
        ),
        m: "rail",
      });
      out.push(
        floor(box(19, 19, 90, 58, [17, 17, 4, 4]), -1),
        ...reel(64, 48, 22, 26.4, -1, 0.26),
        pane(box(19.6, 19.6, 88.8, 56.8, [16.6, 16.6, 4, 4]), 5.4),
      );
      out.push({
        g: loft(box(20.5, 88.5, 40, 19.5, [2, 2, 13, 2]), 4, 10.6, 2),
        m: "record",
      });
      return out;
    },
  };
}
