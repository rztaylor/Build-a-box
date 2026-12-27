// Draws the STL meshes as they would look printed. Used by both the converter
// and the box maker. The faceplate's colour comes only from height, as it
// does on the printer, so its sides show their stripes.
// Everything is placed as if you face the box: x right, y up, z towards you.
//
// `frame` may replace how the camera is centred and how far back it stands.
// `sunFollows` keeps the light behind the viewer's left shoulder at every turn.
// `glide` makes `look` turn smoothly, unless less motion has been asked for.
function makeViewer(canvas, { turnLimit = Infinity, tiltLimit = 1.5, frame, sunFollows = false, glide = false } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true });
  if (!gl) return null;
  const VERTEX = `#version 300 es
    in vec3 at; uniform mat4 view; uniform vec3 shift; uniform vec2 spin; uniform bool upright; out vec3 p, q;
    void main() {
      p = at; q = upright ? vec3(at.x, at.z, -at.y) : at;
      q = vec3(spin.x * q.x + spin.y * q.z, q.y, spin.x * q.z - spin.y * q.x) + shift;
      gl_Position = view * vec4(q, 1.0); }`;
  const FRAGMENT = `#version 300 es
    precision highp float; precision highp int; precision highp usampler2D;
    in vec3 p, q; out vec4 colour; uniform bool upright; uniform vec3 body, sun; uniform vec2 mark; uniform vec2 spin;
    uniform vec3 inks[16]; uniform float tops[16]; uniform int count;
    uniform usampler2D map; uniform vec2 size; uniform float layer;
    float heightAt(vec2 q) {
      if (q.x < 0.0 || q.y < 0.0 || q.x >= size.x || q.y >= size.y) return 0.0;
      ivec2 s = textureSize(map, 0);
      return tops[int(texelFetch(map, ivec2(q.x / size.x * float(s.x), (1.0 - q.y / size.y) * float(s.y)), 0).r)];
    }
    void main() {
      vec3 n = normalize(cross(dFdx(q), dFdy(q)));
      // The same directions as the part itself sees them, before it was turned or stood up.
      vec3 own = vec3(spin.x * n.x - spin.y * n.z, n.y, spin.x * n.z + spin.y * n.x), ray = vec3(spin.x * sun.x - spin.y * sun.z, sun.y, spin.x * sun.z + spin.y * sun.x);
      if (upright) { own = vec3(own.x, -own.z, own.y); ray = vec3(ray.x, -ray.z, ray.y); }
      float z = p.z - 0.02 * max(own.z, 0.0);
      int ink = 0;
      for (int i = 0; i < count - 1; i++) if (z > tops[i]) ink = i + 1;
      float lit = 1.0;
      if (own.z > 0.5 && ray.z > 0.05 && size.x > 0.0) {
        for (int i = 1; i <= 28; i++) {
          float t = float(i) * 0.28;
          if (heightAt(p.xy + ray.xy * t) > p.z + ray.z * t + 0.05) { lit = 0.0; break; }
        }
      }
      // Fine ridges: extruded lines on top faces, layer lines on the sides.
      float along = abs(own.z) > 0.5 ? (p.x + p.y) / 0.6 : p.z / layer;
      float ridge = sin(along * 6.28318) * clamp(1.0 - fwidth(along) * 2.0, 0.0, 1.0);
      float light = 0.52 + 0.52 * lit * max(dot(n, sun), 0.0) / 0.678 * 0.92 + ridge * 0.045;
      // The underside of a part that lies or stands as it prints gets no sun. It has an even
      // light of its own, dimmer inside a recess. The rest of such a part gets darker
      // towards the bottom of each section.
      if (upright && own.z < -0.5) light = p.z > 0.01 ? 0.6 : 0.8;
      else if (upright && p.x > 0.01 && p.x < body.x - 0.01 && p.y > 0.01 && p.y < body.y - 0.01) light *= 0.35 + 0.65 * exp((p.z - body.z) / 40.0);
      if (upright && own.z > 0.5 && abs(p.z - mark.x) < 0.01) light *= mark.y;
      vec3 c = pow(inks[ink], vec3(2.2)) * light * light * 1.02;
      colour = vec4(pow(c, vec3(1.0 / 2.2)), 1.0);
    }`;
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, code); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  gl.linkProgram(program); gl.useProgram(program);
  const at = name => gl.getUniformLocation(program, name);
  const slot = gl.getAttribLocation(program, 'at');
  gl.enable(gl.DEPTH_TEST); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  let parts = [], centre, size, turn = 0, tilt = 0, zoom = 1, queued = false, gliding = 0;
  function matrix(w, h) {
    // Turn about the upright axis, tilt towards the viewer, perspective.
    const [ct, st, cx, sx] = [Math.cos(turn), Math.sin(turn), Math.cos(tilt), Math.sin(tilt)];
    const r = [[ct, 0, st], [sx * st, cx, -sx * ct], [-cx * st, sx, cx * ct]];
    const F = 7, aspect = w / h, half = r.map(k => k.reduce((s, v, i) => s + Math.abs(v) * size[i] / 2, 0));
    const whole = { centre, reach: Math.max(half[1], half[0] / aspect) * 1.06 + half[2] / F };
    const { centre: c, reach } = frame ? frame({ size, aspect, turn, tilt }) : whole, D = F * reach / zoom;
    const near = Math.max(D * 0.02, D - half[2] * 1.2 - 5), far = D + half[2] * 1.2 + 5;
    const move = r.map(k => -(k[0] * c[0] + k[1] * c[1] + k[2] * c[2]));
    const row = (k, s) => [r[k][0] * s, r[k][1] * s, r[k][2] * s, move[k] * s];
    const X = row(0, F / aspect), Y = row(1, F), z = row(2, 1); z[3] -= D;
    const A = -(far + near) / (far - near), B = -2 * far * near / (far - near);
    const rows = [X, Y, z.map((v, i) => v * A + (i === 3 ? B : 0)), z.map(v => -v)];
    return new Float32Array([0, 1, 2, 3].flatMap(col => rows.map(k => k[col])));
  }
  function draw(w = canvas.width, h = canvas.height) {
    if (!parts.length) return;
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(at('view'), false, matrix(w, h));
    const [x, y, z] = [-0.55, 0.6, 0.75].map(v => v / Math.hypot(0.55, 0.6, 0.75)), a = sunFollows ? turn : 0;
    gl.uniform3f(at('sun'), x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a));
    for (const m of parts) {
      gl.bindVertexArray(m.mesh);
      if (m.map) gl.bindTexture(gl.TEXTURE_2D, m.texture);
      gl.uniform3fv(at('shift'), m.shift); gl.uniform2fv(at('spin'), m.spin); gl.uniform1i(at('upright'), m.upright ? 1 : 0); gl.uniform3fv(at('body'), m.body || [0, 0, 0]); gl.uniform2fv(at('mark'), m.mark || [-1, 1]);
      const inks = new Float32Array(48), tops = new Float32Array(16);
      m.levels.forEach((l, i) => { tops[i] = l.to; [1, 3, 5].forEach((k, c) => { inks[i * 3 + c] = parseInt(l.hex.slice(k, k + 2), 16) / 255; }); });
      gl.uniform3fv(at('inks'), inks); gl.uniform1fv(at('tops'), tops); gl.uniform1i(at('count'), m.levels.length);
      gl.uniform2f(at('size'), ...(m.map ? m.size : [0, 0])); gl.uniform1f(at('layer'), m.layer);
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
    }
  }
  const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
  function fit() {
    const scale = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
    draw();
  }
  const watch = new ResizeObserver(fit); watch.observe(canvas);

  const limit = (v, m) => Math.max(-m, Math.min(m, v));
  canvas.addEventListener('pointerdown', e => { gliding++; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    turn = limit(turn + e.movementX * 0.008, turnLimit); tilt = limit(tilt + e.movementY * 0.008, tiltLimit); redraw();
  });
  canvas.addEventListener('wheel', e => { e.preventDefault(); gliding++; zoom = Math.max(0.6, Math.min(12, zoom * Math.exp(-e.deltaY * 0.0015))); redraw(); }, { passive: false });
  canvas.addEventListener('keydown', e => {
    gliding++;
    const step = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
    if (step) { e.preventDefault(); turn = limit(turn + step[0], turnLimit); tilt = limit(tilt + step[1], tiltLimit); redraw(); }
    if (e.key === '+' || e.key === '=') { zoom = Math.min(12, zoom * 1.2); redraw(); }
    if (e.key === '-') { zoom = Math.max(0.6, zoom / 1.2); redraw(); }
  });

  return {
    get tilt() { return tilt; }, // below zero when seen from below
    // Each part has positions, levels, a layer height and a shift. Those with a
    // map of their levels also get shadows. `upright` puts a part's height upwards,
    // as it prints; without it, its height is towards you. `spin` is the cosine and sine of a turn
    // about the upright axis, made before the shift. `mark` is a height and how
    // much brighter to draw flat tops there, so that text stands out.
    show(list) {
      for (const m of parts) { gl.deleteVertexArray(m.mesh); gl.deleteBuffer(m.data); gl.deleteTexture(m.texture); }
      const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
      parts = list.map(m => {
        const mesh = gl.createVertexArray(), data = gl.createBuffer(), p = m.positions, [c, s] = m.spin || [1, 0];
        gl.bindVertexArray(mesh); gl.bindBuffer(gl.ARRAY_BUFFER, data); gl.bufferData(gl.ARRAY_BUFFER, p, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 0, 0);
        for (let i = 0; i < p.length; i += 3) {
          const [x, y, z] = m.upright ? [p[i], p[i + 2], -p[i + 1]] : [p[i], p[i + 1], p[i + 2]];
          [c * x + s * z, y, c * z - s * x].forEach((v, k) => { v += m.shift[k]; if (v < low[k]) low[k] = v; if (v > high[k]) high[k] = v; });
        }
        const texture = m.map ? gl.createTexture() : null;
        if (m.map) {
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, m.W, m.H, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, m.map);
        }
        return { ...m, positions: null, spin: [c, s], mesh, data, texture, count: p.length / 3 };
      });
      centre = low.map((v, k) => (v + high[k]) / 2); size = low.map((v, k) => high[k] - v);
      redraw();
    },
    look(a, b) {
      const mine = ++gliding, start = performance.now(), from = [turn, tilt, zoom], round = 2 * Math.PI, by = a - turn - round * Math.round((a - turn) / round);
      if (!glide || !parts.length || matchMedia('(prefers-reduced-motion: reduce)').matches) { turn = a; tilt = b; zoom = 1; redraw(); return; }
      const step = () => {
        if (mine !== gliding) return; // something else has moved the view since
        const t = Math.min(1, (performance.now() - start) / 350), eased = 1 - (1 - t) ** 3;
        turn = from[0] + by * eased; tilt = from[1] + (b - from[1]) * eased; zoom = from[2] + (1 - from[2]) * eased;
        draw();
        if (t < 1) requestAnimationFrame(step);
      };
      step();
    },
    picture() { // a large still of the current view
      const w = 2400, h = Math.round(w * canvas.clientHeight / canvas.clientWidth);
      canvas.width = w; canvas.height = h; draw(w, h);
      return new Promise(done => canvas.toBlob(b => { fit(); done(b); }, 'image/png'));
    },
  };
}
