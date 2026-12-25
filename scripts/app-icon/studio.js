/* The photo studio for the logo: finish, light, camera and averaging.
 *
 * The softbox is an area light. Each sample puts the lamp at a new point on it,
 * and the average of many samples is a soft shadow with smooth edges.
 */
{
  const T = THREE,
    U = 1 / 20;
  // Bevelled edge, large softbox, moulded grain. Lengths are in units, angles in degrees.
  const LOOK = {
    bevel: 3.4,
    depth: 17,
    softbox: 0.88,
    azimuth: -36,
    height: 50,
    ambient: 0.5,
    power: 2.9,
    wall: "#6f6d69",
  };
  const TALLY = "#ff4a26";
  const grain = { map: "grain", bump: 1.1 };
  const FINISH = {
    shell: { color: "#232325", roughness: 0.6, ...grain },
    door: { color: "#3b3b3e", roughness: 0.58, ...grain },
    rail: {
      color: "#c6c5c1",
      envMapIntensity: 1.3,
      roughness: 0.3,
      metalness: 1,
      map: "blast",
      bump: 0.5,
    },
    key: {
      color: "#d8d5ce",
      envMapIntensity: 1.2,
      roughness: 0.4,
      metalness: 1,
      map: "knurl",
      bump: 0.9,
    },
    record: { color: TALLY, roughness: 0.5, map: "grain", bump: 0.5 },
    print: { color: "#f1eee6", roughness: 0.5 },
    lamp: {
      color: TALLY,
      roughness: 0.28,
      clearcoat: 1,
      emissive: TALLY,
      emissiveIntensity: 0.25,
    },
    hub: { color: "#ece7da", roughness: 0.45 },
    tape: { color: "#5a3a29", roughness: 0.36 },
    spindle: { color: "#19191b", roughness: 0.35 },
    well: { color: "#121214", roughness: 0.6 },
    bed: { color: "#121214", roughness: 0.6 },
    glass: { glassy: true, roughness: 0.04, envMapIntensity: 0.55 },
  };
  // For the full-colour tray icons on Linux, the window lights up to show the state.
  // A lit window gives its own light, so it takes no colour from the room.
  const lit = (color) => ({
    color: "#000",
    roughness: 1,
    specularIntensity: 0,
    emissive: color,
    emissiveIntensity: 1,
  });
  const dim = { glassy: true, roughness: 0.04, envMapIntensity: 0.1 };
  const LIT = {
    recording: {
      well: lit(TALLY),
      glass: dim,
      tape: { color: "#2a1a12", roughness: 0.5 },
    },
    transcribing: {
      well: lit("#d8d2c4"),
      spindle: lit("#d8d2c4"),
      glass: dim,
      hub: { color: "#2b2b2e", roughness: 0.5 },
    },
  };

  const renderer = new T.WebGLRenderer({
    antialias: false,
    preserveDrawingBuffer: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NoToneMapping;
  renderer.outputColorSpace = T.SRGBColorSpace;

  // ---------- surface texture ----------

  function texture(n, repeat, paint) {
    const c = document.createElement("canvas");
    c.width = c.height = n;
    const x = c.getContext("2d"),
      d = x.createImageData(n, n);
    const height = paint(n);
    for (let i = 0; i < n * n; i++) {
      const v = height[i] * 255;
      d.data.set([v, v, v, 255], i * 4);
    }
    x.putImageData(d, 0, 0);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = 8;
    return t;
  }
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const MAPS = {
    // Moulded grain: small rounded pebbles, the texture etched into a steel mould.
    grain: texture(512, 0.62, (n) => {
      const cells = 58,
        size = n / cells,
        seeds = Array.from({ length: cells * cells }, () => [
          rnd(),
          rnd(),
          0.7 + rnd() * 0.3,
        ]);
      const out = new Float32Array(n * n);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const cx = Math.floor(x / size),
            cy = Math.floor(y / size);
          let a = 9,
            b = 9,
            tall = 1;
          for (let j = -1; j <= 1; j++)
            for (let i = -1; i <= 1; i++) {
              const s =
                seeds[
                  ((cy + j + cells) % cells) * cells +
                    ((cx + i + cells) % cells)
                ];
              const q = Math.hypot(
                cx + i + s[0] - x / size,
                cy + j + s[1] - y / size,
              );
              if (q < a) {
                b = a;
                a = q;
                tall = s[2];
              } else if (q < b) b = q;
            }
          out[y * n + x] = Math.min(1, (b - a) * 2.4) ** 0.6 * tall;
        }
      return out;
    }),
    // Diamond knurl, as cut into metal keys so a thumb does not slip.
    knurl: texture(256, 1.5, (n) => {
      const out = new Float32Array(n * n),
        k = 9;
      const tri = (v) => 1 - Math.abs((((v % 1) + 1) % 1) * 2 - 1);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++)
          out[y * n + x] =
            Math.min(tri(((x + y) / n) * k), tri(((x - y) / n) * k)) * 1.4 > 1
              ? 1
              : Math.min(tri(((x + y) / n) * k), tri(((x - y) / n) * k)) * 1.4;
      return out;
    }),
    // Bead-blasted metal: fine even noise.
    blast: texture(256, 1.1, (n) =>
      Float32Array.from({ length: n * n }, () => 0.3 + rnd() * 0.5),
    ),
  };

  // ---------- light ----------

  const rad = (degrees) => (degrees * Math.PI) / 180;
  const toLight = new T.Vector3(
    Math.sin(rad(LOOK.azimuth)) * Math.cos(rad(LOOK.height)),
    Math.sin(rad(LOOK.height)),
    Math.cos(rad(LOOK.azimuth)) * Math.cos(rad(LOOK.height)),
  );

  // The room is what the metal reflects: grey walls, the softbox and two fill panels.
  function room() {
    const s = new T.Scene();
    const glow = (v, tint = 0xffffff) =>
      new T.MeshBasicMaterial({
        color: new T.Color(tint).multiplyScalar(v),
        side: T.DoubleSide,
      });
    s.add(new T.Mesh(new T.SphereGeometry(30, 24, 16), glow(LOOK.ambient)));
    const wall = new T.Mesh(new T.PlaneGeometry(60, 60), glow(0.8, LOOK.wall));
    wall.position.z = -8;
    s.add(wall);
    const panel = (w, h, power, at) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), glow(power));
      m.position.copy(at);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    const size = 2 + LOOK.softbox * 11;
    panel(
      size,
      size,
      Math.min(150 / (size * size), 14),
      toLight.clone().multiplyScalar(11),
    );
    panel(3, 14, 1.6, new T.Vector3(13, 1, 5));
    panel(16, 3, 0.9, new T.Vector3(0, 13, 4));
    const floor = new T.Mesh(
      new T.PlaneGeometry(40, 40),
      glow(LOOK.ambient * 0.35),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -10;
    s.add(floor);
    return new T.PMREMGenerator(renderer).fromScene(s, 0.015, 0.1, 100).texture;
  }

  // ---------- scene ----------

  function material({ map, bump, glassy, ...rest }) {
    const m = new T.MeshPhysicalMaterial({
      roughness: 0.6,
      metalness: 0,
      clearcoatRoughness: 0.1,
      ior: 1.5,
      ...rest,
    });
    if (map) Object.assign(m, { bumpMap: MAPS[map], bumpScale: bump });
    // A window adds its reflection to whatever is behind it and hides nothing.
    if (glassy)
      Object.assign(m, {
        color: new T.Color(0),
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      });
    return m;
  }

  function scene(model, finish) {
    const s = new T.Scene(),
      mats = {};
    s.background = new T.Color(FINISH.shell.color);
    s.environment = room();
    MODELS[model](LOOK.bevel, LOOK.depth).forEach(({ g, m }) => {
      mats[m] ??= material(finish[m]);
      const mesh = new T.Mesh(g, mats[m]);
      mesh.castShadow = mesh.receiveShadow = !finish[m].glassy;
      s.add(mesh);
    });
    const sun = new T.DirectionalLight(0xfffaf2, LOOK.power);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -4.6,
      right: 4.6,
      top: 4.6,
      bottom: -4.6,
      near: 1,
      far: 26,
    });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.01;
    s.add(sun, sun.target);
    return { s, sun };
  }

  // ---------- averaging and tone ----------

  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadScene = new T.Scene();
  quadScene.add(quad);
  const vertexShader =
    "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }";
  const average = new T.ShaderMaterial({
    uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } },
    vertexShader,
    fragmentShader:
      "varying vec2 v; uniform sampler2D a, b; uniform float k; void main(){ gl_FragColor = mix(texture2D(a, v), min(texture2D(b, v), vec4(24.)), k); }",
    depthTest: false,
    depthWrite: false,
  });
  // Khronos PBR Neutral: made for product pictures, it keeps base colours true.
  const develop = new T.ShaderMaterial({
    uniforms: { a: { value: null } },
    vertexShader,
    fragmentShader: `varying vec2 v; uniform sampler2D a;
      vec3 neutral(vec3 c){
        float x = min(c.r, min(c.g, c.b));
        float o = x < .08 ? x - 6.25 * x * x : .04;
        c -= o;
        float peak = max(c.r, max(c.g, c.b));
        if (peak < .76) return c;
        float d = .24, np = 1. - d * d / (peak + d - .76);
        c *= np / peak;
        return mix(c, vec3(np), 1. - 1. / (.15 * (peak - np) + 1.));
      }
      void main(){ gl_FragColor = vec4(neutral(texture2D(a, v).rgb), 1.);
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const halton = (i, b) => {
    let f = 1,
      r = 0;
    while (i > 0) {
      f /= b;
      r += f * (i % b);
      i = Math.floor(i / b);
    }
    return r;
  };

  // Draw one icon, face on, cropped to the graphite door. Returns a PNG data URL.
  self.renderIcon = (model, state, px, samples) => {
    const { s, sun } = scene(model, { ...FINISH, ...LIT[state] });
    const half = (101.6 * U) / 2;
    const camera = new T.OrthographicCamera(-half, half, half, -half, 0.1, 60);
    camera.position.z = 20;
    const side = new T.Vector3()
        .crossVectors(toLight, new T.Vector3(0, 1, 0))
        .normalize(),
      up = new T.Vector3().crossVectors(side, toLight);
    const target = (depthBuffer) =>
      new T.WebGLRenderTarget(px, px, {
        type: T.HalfFloatType,
        depthBuffer,
        minFilter: T.NearestFilter,
        magFilter: T.NearestFilter,
      });
    const shot = target(true);
    let from = target(false),
      to = target(false);
    for (let i = 1; i <= samples; i++) {
      camera.setViewOffset(
        px,
        px,
        halton(i, 2) - 0.5,
        halton(i, 3) - 0.5,
        px,
        px,
      );
      const r = Math.sqrt(halton(i, 5)) * (0.12 + LOOK.softbox * 5.2),
        t = halton(i, 7) * Math.PI * 2;
      sun.position
        .copy(toLight)
        .multiplyScalar(12)
        .addScaledVector(side, Math.cos(t) * r)
        .addScaledVector(up, Math.sin(t) * r);
      renderer.setRenderTarget(shot);
      renderer.render(s, camera);
      quad.material = average;
      average.uniforms.a.value = from.texture;
      average.uniforms.b.value = shot.texture;
      average.uniforms.k.value = 1 / i;
      renderer.setRenderTarget(to);
      renderer.render(quadScene, flat);
      [from, to] = [to, from];
    }
    renderer.setRenderTarget(null);
    renderer.setPixelRatio(1);
    renderer.setSize(px, px, false);
    quad.material = develop;
    develop.uniforms.a.value = from.texture;
    renderer.render(quadScene, flat);
    return renderer.domElement.toDataURL("image/png");
  };
}
