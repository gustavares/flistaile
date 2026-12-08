// Calm painted arena for Flistaile: the plate stays still except the trees (slow gusts, more at the
// tops) and the clouds (drifting slowly behind the leaves and above the hills).
//
//   const bg = PaintedBg({plate, skybg, layers}, gameCanvas);   // images from scripts/flistaile/paintlayers.py
//   bg.draw(ctx, t, view)   // view = {ox, oy, vw, vh} in arena px; ctx already in arena space (shake included)
//
// The painting is its own WebGL canvas laid exactly behind the game canvas, which stays transparent where
// the background was: the browser composites the two layers, so nothing is copied between canvases per
// frame (that copy cut the frame rate several times over). The game's camera shake is read from ctx.
//
// The plate spans arena x 0..PLATE_W (2:1); past its edges it is mirrored (darkening upward).
(function (root) {
  const PLATE_W = 905;
  const VS = 'attribute vec2 p; varying vec2 uv; uniform vec4 view;' +
    'void main(){ vec2 k = p * 0.5 + 0.5; uv = vec2(mix(view.x, view.z, k.x), mix(view.w, view.y, k.y)); gl_Position = vec4(p, 0., 1.); }';
  const FS = `precision highp float; varying vec2 uv;
uniform sampler2D plate, skybg, layers; uniform float t; uniform vec2 px; uniform vec4 band;
void main(){
  // beyond the plate (tall or wide screens) the painting is mirrored, not stretched
  vec2 q0 = 1.0 - abs(1.0 - abs(uv));
  float sw = texture2D(layers, q0).r;
  // wind: slow gusts; the wave travels across the trees, the tops move most
  float gust = 0.6 + 0.4 * sin(t * 0.43) * sin(t * 0.29 + 1.3);
  float wave = 0.7 * sin(t * 1.25 - uv.x * 7.0) + 0.3 * sin(t * 2.05 - uv.x * 15.0 + uv.y * 6.0);
  vec2 q = q0 + vec2(wave, 0.3 * wave) * gust * sw * px * 4.5;
  vec3 c = texture2D(plate, q).rgb;
  // clouds: drift across the sky strip above the hills, wrapping out of sight at its ends
  vec4 L = texture2D(layers, q);
  if (L.g > 0.0) {
    float span = band.y - band.x;
    float uu = band.x + mod(q.x - band.x - t * band.z, span);
    vec2 qc = vec2(uu, q.y);
    float ca = texture2D(layers, qc).b * smoothstep(band.x, band.x + 0.05, uu) * smoothstep(band.y, band.y - 0.05, uu);
    vec3 sky = mix(texture2D(skybg, q).rgb, texture2D(plate, qc).rgb, ca);
    c = mix(c, sky, L.g);
  }
  // above the plate the mirrored sky deepens into the night
  if (uv.y < 0.0) c = mix(c, vec3(0.05, 0.06, 0.2), 0.75 * smoothstep(0.0, 0.4, -uv.y));
  gl_FragColor = vec4(c, 1.0);
}`;
  function PaintedBg(img, game) {
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:absolute;pointer-events:none;display:block;margin:0;';
    game.parentNode.insertBefore(cv, game);
    if (getComputedStyle(game).position === 'static') game.style.position = 'relative';
    // keep the layer on the game canvas's box (offsets read only when it resizes, not every frame)
    const place = () => {
      const st = cv.style, cs = getComputedStyle(game);
      st.left = game.offsetLeft + 'px'; st.top = game.offsetTop + 'px';
      st.width = game.offsetWidth + 'px'; st.height = game.offsetHeight + 'px'; st.borderRadius = cs.borderRadius;
    };
    place();
    if (root.ResizeObserver) new ResizeObserver(place).observe(game);
    root.addEventListener('resize', place);
    const gl = cv.getContext('webgl', { premultipliedAlpha: false, alpha: false });
    if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    [['plate', img.plate], ['skybg', img.skybg], ['layers', img.layers]].forEach(([name, im], i) => {
      const tx = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.uniform1i(gl.getUniformLocation(pr, name), i);
    });
    const U = (n) => gl.getUniformLocation(pr, n);
    gl.uniform2f(U('px'), 1 / img.plate.width, 1 / img.plate.height);
    gl.uniform4f(U('band'), 0.16, 0.64, 0.004, 0);     // u0, u1, drift (plate widths per second)
    const PH = PLATE_W * img.plate.height / img.plate.width;
    const TEX = img.plate.width / PLATE_W;              // plate texels per arena px
    function draw(ctx, t) {
      // the arena px the game canvas's top-left shows (its transform includes the shake)
      const m = ctx.getTransform(), x0 = -m.e / m.a, y0 = -m.f / m.d;
      // no finer than the plate's own texels: past that the shader only interpolates what CSS scaling would
      const k = Math.min(1, TEX / m.a), W = Math.round(game.width * k), H = Math.round(game.height * k);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; place(); }
      gl.viewport(0, 0, W, H);
      gl.uniform4f(U('view'), x0 / PLATE_W, y0 / PH, (x0 + game.width / m.a) / PLATE_W, (y0 + game.height / m.d) / PH);
      gl.uniform1f(U('t'), t);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    return { draw };
  }
  root.PaintedBg = PaintedBg;
})(typeof window !== 'undefined' ? window : globalThis);
