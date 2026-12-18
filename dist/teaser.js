// The visible silhouette starts inside the Figma export's transparent padding.
const cardAlphaBounds = { left: 288, top: 289, width: 2155, height: 3446 };
// Match the original banner's visible card edges, independently of texture size.
const cardPlacement = { left: 1250, top: 100, width: 314, height: 521 };
const maxCanvasPixels = 8_300_000;

// Use the same source rectangle for WebGL, the fallback image, and the card link.
function bannerView({ width, height }, artWidth, artHeight, focus) {
  const scale = Math.max(width / artWidth, height / artHeight);
  const viewWidth = width / scale;
  const viewHeight = height / scale;
  return {
    left: (artWidth - viewWidth) * focus,
    top: (artHeight - viewHeight) / 2,
    width: viewWidth,
    height: viewHeight,
    scale,
  };
}

const vertexSource = `
  attribute vec2 a_position;
  varying vec2 v_uv;

  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_uv = vec2(a_position.x * 0.5 + 0.5, 0.5 - a_position.y * 0.5);
  }
`;

const fragmentSource = `
  precision highp float;

  varying vec2 v_uv;
  uniform sampler2D u_art;
  uniform sampler2D u_card;
  uniform bool u_hasCard;
  uniform vec4 u_cardRect;
  uniform vec4 u_view;
  uniform vec2 u_size;
  uniform vec2 u_pointer;
  uniform float u_time;
  uniform float u_motion;

  float region(vec2 point, vec2 center, vec2 radius) {
    return 1.0 - smoothstep(0.45, 1.0, length((point - center) / radius));
  }

  vec2 cloudShift(vec2 point, float time) {
    // Centers and radii refer to the original 1916 × 821 image.
    vec2 left = u_motion * vec2(17.0 * sin(time * 0.53), 12.0 * sin(time * 0.57));
    vec2 bottom = u_motion * vec2(20.0 * sin(time * 0.43 + 1.9), 13.0 * sin(time * 0.61 + 1.3));
    vec2 upper = u_motion * vec2(21.0 * sin(time * 0.48 + 0.7), 13.0 * sin(time * 0.62));
    vec2 ribbon = u_motion * vec2(15.0 * sin(time * 0.65 + 2.0), 10.0 * sin(time * 0.72));

    return left * region(point, vec2(290.0, 685.0), vec2(760.0, 380.0))
      + bottom * region(point, vec2(1610.0, 738.0), vec2(715.0, 332.0))
      + upper * region(point, vec2(1730.0, 148.0), vec2(600.0, 336.0))
      + ribbon * region(point, vec2(1093.0, 552.0), vec2(282.0, 194.0));
  }

  void main() {
    vec2 point = u_view.xy + v_uv * u_view.zw;
    vec2 cardCenter = vec2(1407.0, 360.0);
    vec2 distanceToCard = abs(point - cardCenter);
    vec2 falloff = smoothstep(vec2(186.0, 289.0), vec2(250.0, 340.0), distanceToCard);
    float cardMask = (1.0 - falloff.x) * (1.0 - falloff.y);

    // Keep the rectangular card intact, and feather the pose into the surrounding sky.
    float angle = u_motion * 0.012 * sin(u_time * 0.67) + u_pointer.x * 0.021;
    float cosine = cos(angle);
    float sine = sin(angle);
    vec2 lift = u_motion * vec2(5.0 * sin(u_time * 0.57), -16.0 * sin(u_time * 0.71))
      + u_pointer * vec2(6.0, 4.0);
    vec2 relative = point - cardCenter - lift;
    vec2 turned = vec2(cosine * relative.x + sine * relative.y,
                      -sine * relative.x + cosine * relative.y);
    float perspective = max(0.8, 1.0 + dot(turned, u_pointer * vec2(0.00024, 0.00011)));
    vec2 cardSource = cardCenter + turned / perspective;

    vec2 border = min(point, u_size - point);
    float edge = smoothstep(0.0, 33.0, min(border.x, border.y));
    vec2 source = mix(point - cloudShift(point, u_time), cardSource, cardMask);
    source = mix(point, source, edge);

    vec3 color = texture2D(u_art, source / u_size).rgb;
    if (u_hasCard) {
      // The new texture follows the same pose as the card baked into the banner.
      vec2 cardUV = (source - u_cardRect.xy) / u_cardRect.zw;
      if (all(greaterThanEqual(cardUV, vec2(0.0))) && all(lessThanEqual(cardUV, vec2(1.0)))) {
        vec4 detail = texture2D(u_card, cardUV);
        float edgeOpacity = smoothstep(0.08, 0.30, detail.a);
        color += (detail.rgb - color * detail.a) * edgeOpacity;
      }
    }
    vec2 withinCard = abs(source - cardCenter);
    float cardFace = (1.0 - smoothstep(150.0, 157.0, withinCard.x))
      * (1.0 - smoothstep(253.0, 260.0, withinCard.y));
    float sweep = -340.0 + 680.0 * fract((u_time + 1.0) / 13.0);
    float glow = 1.0 - smoothstep(10.0, 66.0, abs(source.x - cardCenter.x + (source.y - cardCenter.y) * 0.26 - sweep));
    color += (1.0 - color) * vec3(1.0, 0.78, 0.45) * glow * cardFace * u_motion * 0.14;
    gl_FragColor = vec4(color, 1.0);
  }
`;

function makeMotionRenderer(canvas, image) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
  if (!gl) return null;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "a_position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  function createTexture(unit) {
    const texture = gl.createTexture();
    gl.activeTexture(unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  createTexture(gl.TEXTURE0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  createTexture(gl.TEXTURE1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

  gl.uniform1i(gl.getUniformLocation(program, "u_art"), 0);
  gl.uniform1i(gl.getUniformLocation(program, "u_card"), 1);
  const artWidth = image.naturalWidth;
  const artHeight = image.naturalHeight;
  gl.uniform2f(gl.getUniformLocation(program, "u_size"), artWidth, artHeight);
  const viewLocation = gl.getUniformLocation(program, "u_view");
  const cardRectLocation = gl.getUniformLocation(program, "u_cardRect");
  const hasCardLocation = gl.getUniformLocation(program, "u_hasCard");
  const timeLocation = gl.getUniformLocation(program, "u_time");
  const motionLocation = gl.getUniformLocation(program, "u_motion");
  const pointerLocation = gl.getUniformLocation(program, "u_pointer");

  const [maxWidth, maxHeight] = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
  const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);

  function resize({ width, height }, focus) {
    if (!width || !height) return;

    const pixelRatio = Math.min(
      window.devicePixelRatio || 1,
      Math.sqrt(maxCanvasPixels / (width * height)),
      maxWidth / width,
      maxHeight / height
    );
    const nextWidth = Math.max(1, Math.floor(width * pixelRatio));
    const nextHeight = Math.max(1, Math.floor(height * pixelRatio));
    if (canvas.width !== nextWidth) canvas.width = nextWidth;
    if (canvas.height !== nextHeight) canvas.height = nextHeight;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);

    const view = bannerView({ width, height }, artWidth, artHeight, focus);
    gl.uniform4f(viewLocation, view.left, view.top, view.width, view.height);
  }

  function setCard(card) {
    const width = card.naturalWidth;
    const height = card.naturalHeight;
    let textureSource = card;
    if (Math.max(width, height) > maxTextureSize) {
      const scale = maxTextureSize / Math.max(width, height);
      const reduced = document.createElement("canvas");
      reduced.width = Math.max(1, Math.round(width * scale));
      reduced.height = Math.max(1, Math.round(height * scale));
      const context = reduced.getContext("2d");
      if (!context) return;
      context.imageSmoothingQuality = "high";
      context.drawImage(card, 0, 0, reduced.width, reduced.height);
      textureSource = reduced;
    }

    gl.activeTexture(gl.TEXTURE1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textureSource);
    if (gl.getError() !== gl.NO_ERROR) return;

    const scaleX = cardPlacement.width / cardAlphaBounds.width;
    const scaleY = cardPlacement.height / cardAlphaBounds.height;
    gl.uniform4f(
      cardRectLocation,
      cardPlacement.left - cardAlphaBounds.left * scaleX,
      cardPlacement.top - cardAlphaBounds.top * scaleY,
      width * scaleX,
      height * scaleY
    );
    gl.uniform1i(hasCardLocation, 1);
  }

  function draw({ time, strength, x, y }) {
    gl.uniform1f(timeLocation, time);
    gl.uniform1f(motionLocation, strength);
    gl.uniform2f(pointerLocation, x, y);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  return { draw, resize, setCard };
}

async function startTeaser() {
  const banner = document.querySelector("#mainbanner");
  const poster = banner.parentElement;
  const image = banner.querySelector("img");
  const canvas = banner.querySelector("canvas");
  const portal = document.querySelector("#card-portal");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const pose = { time: 0, strength: 0, x: 0, y: 0 };
  const pointer = { x: 0, y: 0 };
  let renderer = null;
  let contextLost = false;
  let frame = null;
  let previous = null;

  function animate(now) {
    const dt = previous === null ? 0 : Math.min((now - previous) / 1000, 0.05);
    previous = now;
    pose.time += dt;
    pose.strength = Math.min(pose.time / 1.15, 1);
    const ease = 1 - Math.exp(-dt * 7);
    pose.x += (pointer.x - pose.x) * ease;
    pose.y += (pointer.y - pose.y) * ease;
    renderer.draw(pose);
    frame = requestAnimationFrame(animate);
  }

  function syncPlayback() {
    if (reducedMotion.matches || document.hidden || portal.disabled || contextLost) {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      previous = null;
    } else if (frame === null) {
      frame = requestAnimationFrame(animate);
    }
  }

  function redraw() {
    if (reducedMotion.matches) {
      renderer.draw({ time: 0, strength: 0, x: 0, y: 0 });
    } else {
      renderer.draw(pose);
    }
  }

  function fitBanner() {
    const bounds = banner.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const focus = parseFloat(getComputedStyle(banner).getPropertyValue("--banner-focus")) / 100;
    const view = bannerView(bounds, image.naturalWidth || image.width, image.naturalHeight || image.height, focus);
    const frame = poster.getBoundingClientRect();
    const edgeRoom = 11;
    const left = Math.max(0, (cardPlacement.left - edgeRoom - view.left) * view.scale);
    const top = Math.max(0, (cardPlacement.top - edgeRoom - view.top) * view.scale);
    const right = Math.min(bounds.width, (cardPlacement.left + cardPlacement.width + edgeRoom - view.left) * view.scale);
    const bottom = Math.min(bounds.height, (cardPlacement.top + cardPlacement.height + edgeRoom - view.top) * view.scale);
    portal.hidden = right <= left || bottom <= top;
    portal.style.left = `${bounds.left - frame.left + left}px`;
    portal.style.top = `${bounds.top - frame.top + top}px`;
    portal.style.width = `${Math.max(0, right - left)}px`;
    portal.style.height = `${Math.max(0, bottom - top)}px`;

    if (renderer && !contextLost) {
      renderer.resize(bounds, focus);
      redraw();
    }
  }

  const resizeObserver = new ResizeObserver(fitBanner);
  resizeObserver.observe(banner);
  window.addEventListener("resize", fitBanner);
  fitBanner();

  await image.decode();
  renderer = makeMotionRenderer(canvas, image);
  if (!renderer) return;

  function resetPointer() {
    pointer.x = 0;
    pointer.y = 0;
  }

  poster.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    const bounds = banner.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width * 2 - 1;
    const y = (event.clientY - bounds.top) / bounds.height * 2 - 1;
    if (Math.abs(x) > 1 || Math.abs(y) > 1) {
      resetPointer();
    } else {
      pointer.x = x;
      pointer.y = y;
    }
  });

  poster.addEventListener("pointerleave", resetPointer);

  reducedMotion.addEventListener("change", () => {
    if (contextLost) return;
    redraw();
    syncPlayback();
  });

  document.addEventListener("visibilitychange", syncPlayback);
  document.addEventListener("eschaton:viewchange", () => {
    resetPointer();
    fitBanner();
    syncPlayback();
  });
  canvas.addEventListener("webglcontextlost", () => {
    contextLost = true;
    canvas.hidden = true;
    syncPlayback();
  });

  fitBanner();
  canvas.hidden = false;
  syncPlayback();

  const card = new Image();
  card.fetchPriority = "low";
  card.src = "assets/card-back-upscaled.webp";
  window.cardInk?.prepare(card);
  try {
    await card.decode();
    if (!contextLost) {
      renderer.setCard(card);
      redraw();
    }
  } catch (error) {
    console.warn("The banner is using its embedded card artwork.", error);
  }
}

startTeaser().catch((error) => {
  console.warn("The banner is displayed with its original still image.", error);
});
