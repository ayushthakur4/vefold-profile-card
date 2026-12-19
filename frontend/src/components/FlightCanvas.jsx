import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { apiUrl } from '../config/api';

const ASSETS = {
  img1: apiUrl('/Image%201.jpg'),
  img2: apiUrl('/Image%202.jpg'),
  img3: apiUrl('/Image%203.jpg'),
};

const VIDEO_ARRAY_LAYERS = 24;
const VIDEO_ARRAY_W = 1280;
const VIDEO_ARRAY_H = 672;

const VERT_SRC = `#version 300 es
  precision highp float;
  const vec2 POS[4] = vec2[4](
    vec2(-1.0, -1.0),
    vec2( 1.0, -1.0),
    vec2(-1.0,  1.0),
    vec2( 1.0,  1.0)
  );
  out vec2 vUv;
  void main() {
    vec2 p = POS[gl_VertexID];
    vUv = p * 0.5 + 0.5;
    vUv.y = 1.0 - vUv.y;
    gl_Position = vec4(p, 0.0, 1.0);
  }
`;

const FRAG_SRC = `#version 300 es
  precision highp float;
  precision highp sampler2DArray;

  in vec2 vUv;
  out vec4 outColor;

  uniform sampler2D uTex1;
  uniform sampler2D uTex2;
  uniform sampler2D uTex3;
  uniform sampler2DArray uVideoFrames;
  uniform sampler2DArray uDayVideoFrames;

  uniform float uProgress;
  uniform float uVelocity;
  uniform float uVideoReady;
  uniform float uDayVideoReady;
  uniform float uVideoLayers;
  uniform float uLightMode;
  uniform vec2 uResolution;
  uniform vec2 uTexAspect;
  uniform vec2 uVideoAspect;
  uniform vec2 uDayVideoAspect;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = rot * p * 2.03 + vec2(11.3, 7.1);
      amp *= 0.5;
    }
    return v;
  }

  float smoother(float edge0, float edge1, float x) {
    float t = clamp((x - edge0) / max(edge1 - edge0, 0.0001), 0.0, 1.0);
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  }

  vec2 rotate2D(vec2 p, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return mat2(c, -s, s, c) * p;
  }

  vec2 coverUVAspect(vec2 uv, float zoom, vec2 offset, vec2 pivot, vec2 texAspect) {
    float screenAspect = uResolution.x / max(uResolution.y, 1.0);
    float imgAspect = texAspect.x / max(texAspect.y, 0.001);

    vec2 scale = vec2(1.0);
    if (screenAspect > imgAspect) {
      scale.y = imgAspect / screenAspect;
    } else {
      scale.x = screenAspect / imgAspect;
    }

    vec2 centered = (uv - pivot) * scale;
    centered = centered / max(zoom, 0.001) + pivot + offset;
    return centered;
  }

  vec2 coverUV(vec2 uv, float zoom, vec2 offset, vec2 pivot) {
    return coverUVAspect(uv, zoom, offset, pivot, uTexAspect);
  }

  vec4 sampleClamped(sampler2D tex, vec2 uv) {
    vec2 clamped = clamp(uv, vec2(0.001), vec2(0.999));
    return texture(tex, clamped);
  }

  vec3 sampleArrayInterpolated(sampler2DArray texArr, vec2 uv, float progress, float span) {
    vec2 clamped = clamp(uv, vec2(0.001), vec2(0.999));
    float maxIdx = max(uVideoLayers - 1.0, 1.0);
    float fIdx = clamp(progress / max(span, 0.01), 0.0, 1.0) * maxIdx;
    float i0 = floor(fIdx);
    float i1 = min(i0 + 1.0, maxIdx);
    float frac = fIdx - i0;
    vec3 c0 = texture(texArr, vec3(clamped, i0)).rgb;
    vec3 c1 = texture(texArr, vec3(clamped, i1)).rgb;
    return mix(c0, c1, frac);
  }

  vec3 evalFlightScene(vec2 uv, float p) {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    float bankAngle = sin(smoother(0.12, 0.90, p) * 3.14159265) * 0.036;
    vec2 bankedUv = rotate2D(uv - vec2(0.5), bankAngle) + vec2(0.5);

    // Stage 1: Airplane window push-in (Night video + Image 1 vs Day video)
    float zoomT = smoother(0.0, 0.48, p);
    float cabinZoom = pow(5.0, zoomT);
    vec2 cabinDrift = vec2(sin(zoomT * 3.14159) * 0.012, -0.014 * zoomT);

    vec2 uvCabin = coverUV(bankedUv, cabinZoom, cabinDrift, vec2(0.5, 0.5));
    vec2 uvNightVid = coverUVAspect(bankedUv, cabinZoom, cabinDrift, vec2(0.5, 0.5), uVideoAspect);
    vec2 uvDayVid = coverUVAspect(bankedUv, cabinZoom, cabinDrift, vec2(0.5, 0.5), uDayVideoAspect);

    vec3 colImg1 = sampleClamped(uTex1, uvCabin).rgb;
    vec3 colVidNight = sampleArrayInterpolated(uVideoFrames, uvNightVid, p, 0.34);
    vec3 colVidDay = sampleArrayInterpolated(uDayVideoFrames, uvDayVid, p, 0.44);

    float nightVidBlend = uVideoReady * (1.0 - smoother(0.16, 0.34, p));
    vec3 colCabinNight = mix(colImg1, colVidNight, nightVidBlend);

    vec3 colCabinDayFallback = clamp(pow(colImg1, vec3(0.72)) * vec3(1.15, 1.24, 1.38) + vec3(0.08, 0.14, 0.22), 0.0, 1.0);
    vec3 colCabinDay = mix(colCabinDayFallback, colVidDay, uDayVideoReady);

    vec3 colCabin = mix(colCabinNight, colCabinDay, uLightMode);

    float wingDist = length((uvCabin - vec2(0.514, 0.506)) * vec2(1.9, 1.0));
    float strobe = pow(0.5 + 0.5 * sin(p * 34.0), 4.0) * (1.0 - smoother(0.24, 0.40, p));
    colCabin += vec3(0.75, 0.88, 1.0) * exp(-wingDist * 70.0) * strobe * 0.55 * (1.0 - uLightMode);

    // Stage 2: 3D multi-plane cloud passage
    float cloudPhase = smoother(0.18, 0.84, p);
    float persp = 1.0 + (bankedUv.y - 0.5) * 0.14 * cloudPhase;

    float zoomFar = mix(0.96, 1.48, cloudPhase);
    float zoomMid = mix(1.04, 2.05, cloudPhase);
    float zoomNear = mix(1.12, 2.75, cloudPhase);

    float sideSign = bankedUv.x - 0.5;
    vec2 partOffset = vec2(-sideSign * cloudPhase * 0.22, -cloudPhase * 0.08);

    vec2 uvCloudFar = coverUV(bankedUv, zoomFar, vec2(-cloudPhase * 0.04, cloudPhase * 0.02), vec2(0.5, 0.5));
    vec2 uvCloudMid = coverUV(bankedUv, zoomMid * persp, vec2(cloudPhase * 0.07, -cloudPhase * 0.03), vec2(0.5, 0.5));
    vec2 uvCloudNear = coverUV(bankedUv, zoomNear * persp, partOffset, vec2(0.5, 0.5));

    vec3 cFar = sampleClamped(uTex2, uvCloudFar).rgb;
    vec3 cMid = sampleClamped(uTex2, uvCloudMid).rgb;
    vec3 cNear = sampleClamped(uTex2, uvCloudNear).rgb;

    float wispNoise = fbm(bankedUv * 3.6 + vec2(cloudPhase * 1.1, -cloudPhase * 0.55));
    vec3 colClouds = mix(cFar, cMid, 0.45 + 0.15 * wispNoise);
    colClouds = mix(colClouds, cNear, 0.28 * smoother(0.25, 0.75, p) * (0.5 + 0.5 * wispNoise));

    float cloudLuma = dot(colClouds, vec3(0.299, 0.587, 0.114));
    colClouds += vec3(0.07, 0.13, 0.26) * smoother(0.26, 0.75, cloudLuma);

    // Crisp bright daylight sky/cloud grade for Light Mode
    vec3 colCloudsDay = clamp(pow(max(colClouds, vec3(0.001)), vec3(0.72)) * vec3(1.12, 1.24, 1.42) + vec3(0.14, 0.22, 0.34), 0.0, 1.0);
    colClouds = mix(colClouds, colCloudsDay, uLightMode);

    // Stage 3: Paris & Eiffel Tower
    float parisPhase = smoother(0.48, 1.00, p);
    vec2 parisUv = rotate2D(uv - vec2(0.5), bankAngle * (1.0 - parisPhase)) + vec2(0.5);
    float parisZoom = mix(0.92, 1.24, parisPhase);
    vec2 uvParis = coverUV(parisUv, parisZoom, vec2(0.0, 0.015 * (1.0 - parisPhase)), vec2(0.5, 0.46));
    vec3 colParis = sampleClamped(uTex3, uvParis).rgb;

    vec2 beaconDelta = (uvParis - vec2(0.496, 0.247)) * vec2(1.9, 1.0);
    float beaconDist = length(beaconDelta);
    float beamAngle = -0.22 + (parisPhase - 0.5) * 0.95;
    vec2 beamDir = vec2(cos(beamAngle), sin(beamAngle));
    float proj = dot(beaconDelta, beamDir);
    float posProj = max(proj, 0.0);
    float perp = length(beaconDelta - beamDir * posProj);
    float beamCone = smoothstep(0.0, 0.025, proj) * exp(-posProj * 3.4) * exp(-perp * (24.0 / (1.0 + posProj * 5.0)));

    float beaconPulse = 0.8 + 0.2 * sin(p * 26.0);
    colParis += vec3(0.84, 0.92, 1.0) * exp(-beaconDist * 24.0) * 0.30 * beaconPulse;
    colParis += vec3(0.65, 0.80, 1.0) * beamCone * 0.16 * parisPhase;

    float towerWarmth = smoothstep(0.28, 0.82, colParis.r - colParis.b * 0.55);
    colParis += vec3(0.16, 0.09, 0.02) * towerWarmth * (0.22 + 0.14 * sin(p * 18.0 + uv.y * 8.0));

    vec3 colParisDay = clamp(pow(max(colParis, vec3(0.001)), vec3(0.76)) * vec3(1.14, 1.22, 1.35) + vec3(0.10, 0.16, 0.26), 0.0, 1.0);
    colParis = mix(colParis, colParisDay, uLightMode);

    // Masked transitions (strictly zero early bleed)
    float radialDist = length((uv - vec2(0.5, 0.5)) * vec2(aspect, 1.0));
    float windowReveal = smoother(0.20, 0.48, p + (0.28 - radialDist) * 0.16) * smoother(0.16, 0.26, p);
    vec3 scene12 = mix(colCabin, colClouds, windowReveal);

    float glassPassage = max(0.0, sin(smoother(0.18, 0.46, p) * 3.14159265));
    vec3 mistTint = mix(vec3(0.12, 0.18, 0.32), vec3(0.45, 0.58, 0.78), uLightMode);
    scene12 += mistTint * pow(glassPassage, 1.7) * 0.36;

    float partField = fbm(bankedUv * 4.2 + vec2(0.0, -parisPhase * 0.45)) * 0.38 + cloudLuma * 0.30;
    float radialPart = 1.0 - smoother(0.0, 0.95, radialDist);
    float parisRevealThreshold = smoother(0.48, 0.86, p);
    float parisMask = smoother(
      0.0,
      0.46,
      parisRevealThreshold * 1.44 - (partField * 0.46 - radialPart * 0.24)
    ) * smoother(0.46, 0.56, p);

    vec3 col = mix(scene12, colParis, parisMask);

    float streakWindow = max(0.0, sin(smoother(0.14, 0.88, p) * 3.14159265));
    if (streakWindow > 0.01) {
      vec2 toCenter = (uv - vec2(0.5, 0.48)) * vec2(aspect, 1.0);
      float angle = atan(toCenter.y, toCenter.x);
      float dist = max(length(toCenter), 0.02);
      float raySeed = floor(angle * 36.0);
      float rayRand = hash21(vec2(raySeed, 7.3));
      float radialFlow = fract(log(dist) * 1.8 - p * (6.5 + rayRand * 4.0) + rayRand);
      float streak = smoothstep(0.75, 0.98, radialFlow) * smoothstep(0.10, 0.55, dist);
      float rayMask = smoothstep(0.55, 0.95, rayRand);
      vec3 streakColor = mix(vec3(0.55, 0.70, 0.95), vec3(0.88, 0.94, 1.0), uLightMode);
      col += streakColor * streak * rayMask * streakWindow * 0.14;
    }

    return col;
  }

  void main() {
    float p = clamp(uProgress, 0.0, 1.0);
    float speed = clamp(abs(uVelocity), 0.0, 2.5);

    vec3 finalColor;
    if (speed > 0.015) {
      vec2 dir = vUv - vec2(0.5, 0.48);
      float blurAmt = min(speed * 0.032, 0.028);
      vec3 acc = vec3(0.0);
      acc += evalFlightScene(vUv, p) * 0.34;
      acc += evalFlightScene(vUv - dir * blurAmt * 0.35, p) * 0.28;
      acc += evalFlightScene(vUv - dir * blurAmt * 0.70, p) * 0.22;
      acc += evalFlightScene(vUv - dir * blurAmt * 1.05, p) * 0.16;
      finalColor = acc;
    } else {
      finalColor = evalFlightScene(vUv, p);
    }

    float aspect = uResolution.x / max(uResolution.y, 1.0);
    float radialDist = length((vUv - vec2(0.5, 0.5)) * vec2(aspect, 1.0));
    float vigStrength = mix(0.08, 0.24, smoother(0.25, 0.85, p)) * (1.0 - 0.55 * uLightMode);
    float vig = smoother(1.18, 0.28, radialDist);
    finalColor *= mix(1.0 - vigStrength, 1.0, vig);

    float grain = (hash21(vUv * uResolution) - 0.5) * 0.011;
    finalColor = clamp(finalColor + grain, 0.0, 1.0);

    outColor = vec4(finalColor, 1.0);
  }
`;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

function waitForVideoMetadata(vid, timeoutMs = 4500) {
  return new Promise((resolve) => {
    if (vid.readyState >= 1 && vid.duration > 0) {
      resolve(true);
      return;
    }
    let settled = false;
    const done = (ok) => {
      if (settled) return;
      settled = true;
      vid.removeEventListener('loadeddata', onReady);
      vid.removeEventListener('loadedmetadata', onReady);
      vid.removeEventListener('error', onErr);
      resolve(ok);
    };
    const onReady = () => done(true);
    const onErr = () => done(false);
    vid.addEventListener('loadeddata', onReady);
    vid.addEventListener('loadedmetadata', onReady);
    vid.addEventListener('error', onErr);
    vid.load();
    setTimeout(() => done(vid.readyState >= 1 && vid.duration > 0), timeoutMs);
  });
}

function seekVideoOnce(vid, timeSec, timeoutMs = 1500) {
  return new Promise((resolve) => {
    if (Math.abs(vid.currentTime - timeSec) < 0.01 && vid.readyState >= 2) {
      resolve(true);
      return;
    }
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      vid.removeEventListener('seeked', onSeeked);
      vid.removeEventListener('error', onErr);
      resolve(ok);
    };
    const timer = setTimeout(() => finish(vid.readyState >= 2), timeoutMs);
    const onSeeked = () => finish(true);
    const onErr = () => finish(false);
    vid.addEventListener('seeked', onSeeked);
    vid.addEventListener('error', onErr);
    vid.currentTime = timeSec;
  });
}

export const FlightCanvas = forwardRef(function FlightCanvas({ theme, onReady }, ref) {
  const canvasRef = useRef(null);
  const nightVideoRef = useRef(null);
  const dayVideoRef = useRef(null);

  const engineRef = useRef({
    gl: null,
    program: null,
    textures: null,
    uniforms: null,
    videoArrayReady: false,
    dayVideoArrayReady: false,
    videoAspect: { w: 6400, h: 3360 },
    dayVideoAspect: { w: 6400, h: 3360 },
    lightMode: theme === 'light' ? 1.0 : 0.0,
    targetLightMode: theme === 'light' ? 1.0 : 0.0,
    lastProgress: 0,
    lastVelocity: 0,
  });

  const draw = () => {
    const canvas = canvasRef.current;
    const eng = engineRef.current;
    if (!canvas || !eng.gl || !eng.program) return;

    const { gl, program, uniforms } = eng;
    gl.useProgram(program);
    gl.uniform1f(uniforms.uProgress, eng.lastProgress);
    gl.uniform1f(uniforms.uVelocity, eng.lastVelocity);
    gl.uniform1f(uniforms.uVideoReady, eng.videoArrayReady ? 1.0 : 0.0);
    gl.uniform1f(uniforms.uDayVideoReady, eng.dayVideoArrayReady ? 1.0 : 0.0);
    gl.uniform1f(uniforms.uVideoLayers, VIDEO_ARRAY_LAYERS);
    gl.uniform1f(uniforms.uLightMode, eng.lightMode);
    gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uVideoAspect, eng.videoAspect.w, eng.videoAspect.h);
    gl.uniform2f(uniforms.uDayVideoAspect, eng.dayVideoAspect.w, eng.dayVideoAspect.h);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  useImperativeHandle(ref, () => ({
    renderFrame(progress, velocity) {
      engineRef.current.lastProgress = progress;
      engineRef.current.lastVelocity = velocity;
      draw();
    },
  }));

  // Smoothly cross-fade between Night (Dark Mode) and Day (Light Mode)
  useEffect(() => {
    const target = theme === 'light' ? 1.0 : 0.0;
    engineRef.current.targetLightMode = target;

    let raf = null;
    let prevTs = null;
    const animateTheme = (now) => {
      if (prevTs === null) prevTs = now;
      const dt = Math.min((now - prevTs) / 1000, 0.05);
      prevTs = now;

      const eng = engineRef.current;
      const diff = eng.targetLightMode - eng.lightMode;
      if (Math.abs(diff) > 0.002) {
        eng.lightMode += diff * (1.0 - Math.exp(-10.0 * dt));
        draw();
        raf = requestAnimationFrame(animateTheme);
      } else {
        eng.lightMode = eng.targetLightMode;
        draw();
      }
    };

    raf = requestAnimationFrame(animateTheme);
    return () => {
      if (raf !== null) cancelAnimationFrame(raf);
    };
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    const nightVideo = nightVideoRef.current;
    const dayVideo = dayVideoRef.current;
    if (!canvas) return undefined;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(window.innerWidth * dpr));
      const h = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        if (engineRef.current.gl) {
          engineRef.current.gl.viewport(0, 0, w, h);
        }
      }
      draw();
    };

    resize();
    window.addEventListener('resize', resize);

    async function cacheVideoIntoArray(gl, vid, texArray, texUnit, aspectKey, readyKey) {
      if (!vid) return;
      const ok = await waitForVideoMetadata(vid);
      if (!ok || cancelled) return;
      vid.pause();

      if (vid.videoWidth > 0 && vid.videoHeight > 0) {
        engineRef.current[aspectKey] = { w: vid.videoWidth, h: vid.videoHeight };
      }

      const scratch = document.createElement('canvas');
      scratch.width = VIDEO_ARRAY_W;
      scratch.height = VIDEO_ARRAY_H;
      const ctx = scratch.getContext('2d');
      if (!ctx) return;

      const maxTime = Math.max(0.1, vid.duration - 0.08);
      for (let i = 0; i < VIDEO_ARRAY_LAYERS; i++) {
        if (cancelled) return;
        const t = (i / (VIDEO_ARRAY_LAYERS - 1)) * maxTime;
        const seekOk = await seekVideoOnce(vid, t);
        if (!seekOk || cancelled) return;
        ctx.drawImage(vid, 0, 0, VIDEO_ARRAY_W, VIDEO_ARRAY_H);
        gl.activeTexture(texUnit);
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, texArray);
        gl.texSubImage3D(
          gl.TEXTURE_2D_ARRAY,
          0,
          0,
          0,
          i,
          VIDEO_ARRAY_W,
          VIDEO_ARRAY_H,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          scratch
        );
      }

      engineRef.current[readyKey] = true;
      draw();
    }

    async function init() {
      const [img1, img2, img3] = await Promise.all([
        loadImage(ASSETS.img1),
        loadImage(ASSETS.img2),
        loadImage(ASSETS.img3),
      ]);
      if (cancelled) return;

      const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        powerPreference: 'high-performance',
      });
      if (!gl) {
        onReady?.();
        return;
      }

      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(s));
        }
        return s;
      };

      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const program = gl.createProgram();
      gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT_SRC));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program));
      }
      gl.useProgram(program);

      const maxTex = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096, 4096);
      const uploadTex = async (img) => {
        const scale = Math.min(1, maxTex / Math.max(img.naturalWidth, img.naturalHeight));
        const tw = Math.max(1, Math.round(img.naturalWidth * scale));
        const th = Math.max(1, Math.round(img.naturalHeight * scale));
        const src =
          typeof createImageBitmap === 'function'
            ? await createImageBitmap(img, { resizeWidth: tw, resizeHeight: th, resizeQuality: 'high' })
            : img;
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (src !== img && typeof src.close === 'function') src.close();
        return tex;
      };

      const makeArrayTex = () => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
        gl.texStorage3D(
          gl.TEXTURE_2D_ARRAY,
          1,
          gl.RGBA8,
          VIDEO_ARRAY_W,
          VIDEO_ARRAY_H,
          VIDEO_ARRAY_LAYERS
        );
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return tex;
      };

      const [t1, t2, t3] = await Promise.all([uploadTex(img1), uploadTex(img2), uploadTex(img3)]);
      if (cancelled) return;

      const videoArray = makeArrayTex();
      const dayVideoArray = makeArrayTex();

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t1);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, t2);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, t3);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, videoArray);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, dayVideoArray);

      gl.uniform1i(gl.getUniformLocation(program, 'uTex1'), 0);
      gl.uniform1i(gl.getUniformLocation(program, 'uTex2'), 1);
      gl.uniform1i(gl.getUniformLocation(program, 'uTex3'), 2);
      gl.uniform1i(gl.getUniformLocation(program, 'uVideoFrames'), 3);
      gl.uniform1i(gl.getUniformLocation(program, 'uDayVideoFrames'), 4);
      gl.uniform2f(gl.getUniformLocation(program, 'uTexAspect'), img1.naturalWidth, img1.naturalHeight);

      engineRef.current.gl = gl;
      engineRef.current.program = program;
      engineRef.current.textures = { t1, t2, t3, videoArray, dayVideoArray };
      engineRef.current.uniforms = {
        uProgress: gl.getUniformLocation(program, 'uProgress'),
        uVelocity: gl.getUniformLocation(program, 'uVelocity'),
        uVideoReady: gl.getUniformLocation(program, 'uVideoReady'),
        uDayVideoReady: gl.getUniformLocation(program, 'uDayVideoReady'),
        uVideoLayers: gl.getUniformLocation(program, 'uVideoLayers'),
        uLightMode: gl.getUniformLocation(program, 'uLightMode'),
        uResolution: gl.getUniformLocation(program, 'uResolution'),
        uVideoAspect: gl.getUniformLocation(program, 'uVideoAspect'),
        uDayVideoAspect: gl.getUniformLocation(program, 'uDayVideoAspect'),
      };

      draw();
      onReady?.();

      // Cache both night & day plane window videos in parallel
      await Promise.all([
        cacheVideoIntoArray(gl, nightVideo, videoArray, gl.TEXTURE3, 'videoAspect', 'videoArrayReady'),
        cacheVideoIntoArray(gl, dayVideo, dayVideoArray, gl.TEXTURE4, 'dayVideoAspect', 'dayVideoArrayReady'),
      ]);
    }

    init().catch((err) => {
      console.error(err);
      onReady?.();
    });

    return () => {
      cancelled = true;
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="flight-canvas" />
      <video
        ref={nightVideoRef}
        src={apiUrl('/Plane%20window.mp4')}
        muted
        playsInline
        preload="auto"
        crossOrigin="anonymous"
        hidden
      />
      <video
        ref={dayVideoRef}
        src={apiUrl('/plane%20window%20day.mp4')}
        muted
        playsInline
        preload="auto"
        crossOrigin="anonymous"
        hidden
      />
    </>
  );
});
