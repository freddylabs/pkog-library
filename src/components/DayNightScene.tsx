import React, { useCallback, useEffect, useRef } from 'react';

const CLIP_1080P =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/abdab52e-bb1b-477d-ae7c-26c5f8915433.mp4';
const CLIP_720P =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/15017aa7-135b-471f-a8a1-42a208bc61b2.mp4';
const POSTER_URL =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/af6deff1-d678-4dc6-ae24-2880b16cdb20.jpg';

const VW = 1920;
const VH = 1080;

// Clip timeline milestones (seconds)
const START_TIME = 0.6;
const IDLE_BARS_TIME = 2.3;
const DUSK_START = 2.7;
const NIGHT_FULL = 4.4;
const DOT_LAUNCH_TIME = 4.72;
const DOT_FLIGHT_MS = 780;

// CRT screen bounds in 1920x1080 reference space
const SCREEN_RECT = { x0: 806, y0: 505, x1: 1077, y1: 724 };
const DOT_ORIGIN = { x: 945, y: 594 };

interface Glint {
  nx: number;
  ny: number;
  size: number;
  phase: number;
  speed: number;
  minNight: number; // 0 = visible in day, >0 = fades in as night approaches
}

function createGlints(): Glint[] {
  // 22 curated sky glints (10 visible in daylight, rising to 22 as sky turns deep navy)
  const coords: Array<[number, number, number, number]> = [
    [0.08, 0.14, 4.2, 0.0],
    [0.19, 0.24, 3.6, 0.0],
    [0.31, 0.11, 5.0, 0.0],
    [0.44, 0.19, 3.4, 0.0],
    [0.57, 0.09, 4.6, 0.0],
    [0.68, 0.22, 3.8, 0.0],
    [0.77, 0.13, 4.4, 0.0],
    [0.86, 0.26, 3.5, 0.0],
    [0.26, 0.31, 3.2, 0.0],
    [0.63, 0.32, 3.6, 0.0],
    [0.13, 0.08, 3.8, 0.15],
    [0.37, 0.26, 3.0, 0.22],
    [0.49, 0.06, 4.2, 0.28],
    [0.52, 0.28, 2.8, 0.34],
    [0.72, 0.07, 4.8, 0.38],
    [0.81, 0.19, 3.2, 0.44],
    [0.92, 0.12, 4.0, 0.5],
    [0.05, 0.29, 3.1, 0.56],
    [0.22, 0.17, 2.9, 0.62],
    [0.41, 0.13, 3.5, 0.68],
    [0.89, 0.34, 3.0, 0.74],
    [0.15, 0.36, 2.7, 0.8],
  ];
  return coords.map(([nx, ny, size, minNight], i) => ({
    nx,
    ny,
    size,
    phase: i * 1.37,
    speed: 1.4 + (i % 5) * 0.32,
    minNight,
  }));
}

function getVideoRect(cw: number, ch: number, isMobile: boolean) {
  if (isMobile) {
    const rw = cw * 1.7;
    const rh = rw * (VH / VW);
    const ox = (cw - rw) / 2;
    const oy = ch - rh;
    return { ox, oy, rw, rh, scale: rw / VW };
  }
  const scale = Math.max(cw / VW, ch / VH);
  const rw = VW * scale;
  const rh = VH * scale;
  const ox = (cw - rw) / 2;
  const oy = ch - rh; // object-position: center bottom
  return { ox, oy, rw, rh, scale };
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = `rgba(255, 252, 240, ${alpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export interface DayNightSceneProps {
  /** Whether the scene is currently switched to night (offline) */
  isNight: boolean;
  /** Incrementing trigger incremented every time user toggles */
  toggleSignal: number;
  /** Ref to the power-o SVG icon element so the flying dot lands dead-center inside it */
  powerTargetRef: React.RefObject<SVGSVGElement | null>;
  /** Called right after the flying light dot lands on the power-o */
  onDotLanded: () => void;
  /** Called once switch-off or switch-on completes and toggle is unlocked */
  onTransitionDone: (isNowNight: boolean) => void;
  /** Called with normalized 0..1 night progress for subtle lighting sync on foreground */
  onNightProgress?: (progress: number) => void;
}

export default function DayNightScene({
  isNight,
  toggleSignal,
  powerTargetRef,
  onDotLanded,
  onTransitionDone,
  onNightProgress,
}: DayNightSceneProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const skyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const modeRef = useRef<'arriving' | 'online' | 'switching-off' | 'offline' | 'switching-on'>(
    'arriving'
  );
  const lastSignalRef = useRef(0);
  const dotAnimRef = useRef<{
    active: boolean;
    startedAt: number;
    sx: number;
    sy: number;
    tx: number;
    ty: number;
    cx: number;
    cy: number;
  }>({
    active: false,
    startedAt: 0,
    sx: 0,
    sy: 0,
    tx: 0,
    ty: 0,
    cx: 0,
    cy: 0,
  });
  const dotLaunchedForCycleRef = useRef(false);
  const nightProgressRef = useRef(0);
  const glintsRef = useRef<Glint[]>(createGlints());
  const callbacksRef = useRef({ onDotLanded, onTransitionDone, onNightProgress });
  callbacksRef.current = { onDotLanded, onTransitionDone, onNightProgress };

  const reducedMotionRef = useRef(false);
  const isNightRef = useRef(isNight);
  isNightRef.current = isNight;

  const launchDot = useCallback(() => {
    const cw = window.innerWidth;
    const ch = window.innerHeight;
    const isMobile = cw <= 760;
    const rect = getVideoRect(cw, ch, isMobile);

    const sx = rect.ox + DOT_ORIGIN.x * rect.scale;
    const sy = rect.oy + DOT_ORIGIN.y * rect.scale;

    let tx = cw - 190;
    let ty = 36;
    const targetEl = powerTargetRef.current;
    if (targetEl) {
      const tr = targetEl.getBoundingClientRect();
      if (tr.width > 0 && tr.height > 0) {
        tx = tr.left + tr.width * 0.5;
        ty = tr.top + tr.height * 0.5;
      }
    }

    // Arc gracefully upward and slightly toward center-top
    const cx = sx + (tx - sx) * 0.28 - 42;
    const cy = Math.min(sy, ty) - Math.max(40, Math.abs(sy - ty) * 0.25);

    dotAnimRef.current = {
      active: true,
      startedAt: performance.now(),
      sx,
      sy,
      tx,
      ty,
      cx,
      cy,
    };
  }, [powerTargetRef]);

  const beginPlayTo = useCallback((fromTime: number) => {
    const v = videoRef.current;
    if (!v) return;
    try {
      v.currentTime = fromTime;
    } catch {
      // ignore if metadata not yet ready
    }
    const p = v.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Autoplay might be blocked briefly; user interaction will resume
      });
    }
  }, []);

  // Choose 720p source on viewports <= 900px, 1080p on larger screens
  const pickSource = useCallback(() => {
    return window.innerWidth <= 900 ? CLIP_720P : CLIP_1080P;
  }, []);

  // Handle mount + arrival switch-on playback
  useEffect(() => {
    reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const v = videoRef.current;
    if (!v) return;

    if (reducedMotionRef.current) {
      modeRef.current = 'online';
      return;
    }

    const desired = pickSource();
    if (!v.getAttribute('src')) {
      v.setAttribute('src', desired);
      v.load();
    }

    const onLoaded = () => {
      if (modeRef.current === 'arriving') {
        beginPlayTo(START_TIME);
      }
    };

    const onEnded = () => {
      if (modeRef.current === 'switching-off') {
        modeRef.current = 'offline';
        // Ensure dot launches even if playback jumped over 4.72s on slow frame
        if (!dotLaunchedForCycleRef.current) {
          dotLaunchedForCycleRef.current = true;
          launchDot();
        }
        callbacksRef.current.onTransitionDone(true);
      }
    };

    v.addEventListener('loadeddata', onLoaded);
    v.addEventListener('ended', onEnded);

    if (v.readyState >= 2 && modeRef.current === 'arriving') {
      beginPlayTo(START_TIME);
    }

    return () => {
      v.removeEventListener('loadeddata', onLoaded);
      v.removeEventListener('ended', onEnded);
    };
  }, [beginPlayTo, launchDot, pickSource]);

  // Trigger day <-> night transitions when parent increments toggleSignal
  useEffect(() => {
    if (toggleSignal === 0 || toggleSignal === lastSignalRef.current) return;
    lastSignalRef.current = toggleSignal;

    const v = videoRef.current;
    if (!v || reducedMotionRef.current) {
      modeRef.current = isNight ? 'offline' : 'online';
      nightProgressRef.current = isNight ? 1 : 0;
      callbacksRef.current.onNightProgress?.(nightProgressRef.current);
      if (isNight) callbacksRef.current.onDotLanded();
      callbacksRef.current.onTransitionDone(isNight);
      return;
    }

    if (isNight) {
      // Transition: online (day) -> offline (night)
      modeRef.current = 'switching-off';
      dotLaunchedForCycleRef.current = false;
      beginPlayTo(IDLE_BARS_TIME);
    } else {
      // Transition: offline (night) -> online (day)
      modeRef.current = 'switching-on';
      dotAnimRef.current.active = false;
      dotLaunchedForCycleRef.current = false;
      beginPlayTo(START_TIME);
    }
  }, [toggleSignal, isNight, beginPlayTo]);

  // Main render loop: clip milestones, CRT scanline shimmer, twinkling sky glints, flying dot, mobile blurred sky
  useEffect(() => {
    let rafId = 0;

    const resizeCanvases = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = window.innerWidth;
      const ch = window.innerHeight;

      const ov = overlayCanvasRef.current;
      if (ov) {
        if (ov.width !== Math.round(cw * dpr) || ov.height !== Math.round(ch * dpr)) {
          ov.width = Math.round(cw * dpr);
          ov.height = Math.round(ch * dpr);
          ov.style.width = `${cw}px`;
          ov.style.height = `${ch}px`;
        }
      }

      const sk = skyCanvasRef.current;
      if (sk) {
        if (sk.width !== Math.round(cw) || sk.height !== Math.round(ch)) {
          sk.width = Math.round(cw);
          sk.height = Math.round(ch);
        }
      }
    };

    resizeCanvases();
    window.addEventListener('resize', resizeCanvases);

    const tick = (now: number) => {
      const cw = window.innerWidth;
      const ch = window.innerHeight;
      const isMobile = cw <= 760;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const v = videoRef.current;
      const t = v ? v.currentTime || 0 : 0;

      // Drive exact clip timeline stop & launch points
      if (v && !reducedMotionRef.current) {
        if (modeRef.current === 'arriving' || modeRef.current === 'switching-on') {
          if (t >= IDLE_BARS_TIME) {
            v.pause();
            try {
              v.currentTime = IDLE_BARS_TIME;
            } catch {
              // ignore
            }
            const wasSwitch = modeRef.current === 'switching-on';
            modeRef.current = 'online';
            if (wasSwitch) {
              callbacksRef.current.onTransitionDone(false);
            }
          }
        } else if (modeRef.current === 'switching-off') {
          if (!dotLaunchedForCycleRef.current && t >= DOT_LAUNCH_TIME) {
            dotLaunchedForCycleRef.current = true;
            launchDot();
          }
          if (v.ended || (v.duration && t >= v.duration - 0.03)) {
            modeRef.current = 'offline';
            if (!dotLaunchedForCycleRef.current) {
              dotLaunchedForCycleRef.current = true;
              launchDot();
            }
            callbacksRef.current.onTransitionDone(true);
          }
        }
      }

      // Compute normalized night progress from clip time
      let targetNight = 0;
      if (reducedMotionRef.current) {
        targetNight = isNightRef.current ? 1 : 0;
      } else if (modeRef.current === 'offline') {
        targetNight = 1;
      } else if (modeRef.current === 'switching-off') {
        targetNight = clamp01((t - DUSK_START) / (NIGHT_FULL - DUSK_START));
      } else {
        targetNight = 0;
      }
      if (Math.abs(targetNight - nightProgressRef.current) > 0.005) {
        nightProgressRef.current = targetNight;
        callbacksRef.current.onNightProgress?.(targetNight);
      }

      // Mobile blurred sky canvas (<= 760px): stretches & blurs top rows of the clip to track day -> night
      const sk = skyCanvasRef.current;
      if (isMobile && sk && v && v.readyState >= 2) {
        const sctx = sk.getContext('2d');
        if (sctx) {
          sctx.save();
          sctx.filter = 'blur(18px)';
          const sw = v.videoWidth || 1280;
          const sh = Math.max(24, Math.round((v.videoHeight || 720) * 0.16));
          sctx.drawImage(v, 0, 0, sw, sh, -28, -28, sk.width + 56, sk.height + 56);
          sctx.restore();
        }
      }

      // Overlay canvas (CRT scanline + sky glints + flying light dot)
      const ov = overlayCanvasRef.current;
      if (ov) {
        const ctx = ov.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, cw, ch);

          if (!reducedMotionRef.current) {
            const rect = getVideoRect(cw, ch, isMobile);
            const night = nightProgressRef.current;

            // 1. Twinkling four-point star glints in the sky
            const sec = now * 0.001;
            const skyBottom = isMobile ? rect.oy + 380 * rect.scale : ch * 0.44;
            for (const g of glintsRef.current) {
              const visibility =
                g.minNight === 0 ? 1 : clamp01((night - g.minNight) / 0.25);
              if (visibility <= 0.01) continue;
              const twinkle = 0.5 + 0.5 * Math.sin(sec * g.speed + g.phase);
              const baseAlpha = g.minNight === 0 ? 0.3 + night * 0.55 : 0.78;
              const alpha = baseAlpha * visibility * (0.28 + 0.72 * twinkle);
              const gx = g.nx * cw;
              const gy = g.ny * skyBottom;
              const r = g.size * (0.75 + 0.35 * twinkle);
              drawFourPointStar(ctx, gx, gy, r, alpha);
            }

            // 2. CRT scanline sweep when color bars are active
            const showBars =
              modeRef.current === 'online' ||
              (modeRef.current === 'switching-off' && t < 4.46);
            if (showBars) {
              const sx = rect.ox + SCREEN_RECT.x0 * rect.scale;
              const sy = rect.oy + SCREEN_RECT.y0 * rect.scale;
              const sw = (SCREEN_RECT.x1 - SCREEN_RECT.x0) * rect.scale;
              const sh = (SCREEN_RECT.y1 - SCREEN_RECT.y0) * rect.scale;

              ctx.save();
              ctx.beginPath();
              ctx.roundRect(sx, sy, sw, sh, Math.max(4, 12 * rect.scale));
              ctx.clip();

              const period = 1.8;
              const sweepProgress = (sec % period) / period;
              const bandH = Math.max(26, 52 * rect.scale);
              const bandY = sy - bandH + sweepProgress * (sh + bandH * 2);
              const flicker = 0.85 + 0.15 * Math.sin(sec * 37) * Math.cos(sec * 19);
              const grad = ctx.createLinearGradient(0, bandY, 0, bandY + bandH);
              grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
              grad.addColorStop(0.5, `rgba(255, 255, 255, ${(0.1 * flicker).toFixed(3)})`);
              grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
              ctx.fillStyle = grad;
              ctx.fillRect(sx, bandY, sw, bandH);

              // Subtle faint flicker wash over the glass
              ctx.fillStyle = `rgba(255, 255, 255, ${(0.015 * (0.5 + 0.5 * Math.sin(sec * 53))).toFixed(3)})`;
              ctx.fillRect(sx, sy, sw, sh);
              ctx.restore();
            }

            // 3. Flying glowing point of light from CRT collapse into power-o button
            const da = dotAnimRef.current;
            if (da.active) {
              const pRaw = (now - da.startedAt) / DOT_FLIGHT_MS;
              if (pRaw >= 1) {
                da.active = false;
                callbacksRef.current.onDotLanded();
              } else {
                const u = easeInOutCubic(clamp01(pRaw));
                const inv = 1 - u;
                const x = inv * inv * da.sx + 2 * inv * u * da.cx + u * u * da.tx;
                const y = inv * inv * da.sy + 2 * inv * u * da.cy + u * u * da.ty;

                // Core grows smoothly mid-flight then shrinks cleanly into the power-o
                const envelope = Math.sin(u * Math.PI);
                const coreR = 2.8 + envelope * 3.8;
                const haloR = coreR * 6;

                const bloom = ctx.createRadialGradient(x, y, 0, x, y, haloR);
                bloom.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
                bloom.addColorStop(0.18, 'rgba(235, 245, 255, 0.65)');
                bloom.addColorStop(0.45, 'rgba(180, 215, 255, 0.22)');
                bloom.addColorStop(1, 'rgba(140, 190, 255, 0)');
                ctx.fillStyle = bloom;
                ctx.beginPath();
                ctx.arc(x, y, haloR, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(x, y, coreR, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvases);
    };
  }, [launchDot]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#162033]"
      aria-hidden="true"
    >
      {/* Mobile blurred sky canvas behind top text so sky seamlessly matches day -> night */}
      <canvas
        ref={skyCanvasRef}
        className="absolute inset-0 block h-full w-full md:hidden"
        style={{ display: 'block' }}
      />

      {/* Full-bleed locked-off cinematic day/night vintage computer scene */}
      <video
        ref={videoRef}
        poster={POSTER_URL}
        muted
        playsInline
        preload="auto"
        className="scene-video absolute bottom-0 left-1/2 -translate-x-1/2 md:inset-0 md:left-0 md:h-full md:w-full md:translate-x-0 md:object-cover md:object-bottom"
      />

      {/* Top soft dark wash (top ~38%) for crisp white/gold navigation & sky text contrast */}
      <div
        className="absolute inset-x-0 top-0 h-[44%]"
        style={{
          background:
            'linear-gradient(180deg, rgba(10, 16, 28, 0.56) 0%, rgba(10, 16, 28, 0.28) 54%, rgba(10, 16, 28, 0) 100%)',
        }}
      />

      {/* Gentle bottom atmospheric wash so BookShelf captions remain legible on both bright grass and night */}
      <div
        className="absolute inset-x-0 bottom-0 h-[34%]"
        style={{
          background:
            'linear-gradient(0deg, rgba(10, 14, 18, 0.58) 0%, rgba(10, 14, 18, 0.24) 55%, rgba(10, 14, 18, 0) 100%)',
        }}
      />

      {/* Subtle night vignette layer matching reduced-motion fallback when offline */}
      <div
        className="absolute inset-0 bg-[#0b1224] transition-opacity duration-[1400ms] ease-in-out"
        style={{ opacity: isNight ? 0.14 : 0 }}
      />

      {/* Interactive overlay canvas: CRT scanline band, twinkling star glints, flying light dot */}
      <canvas
        ref={overlayCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
    </div>
  );
}

export interface PowerToggleButtonProps {
  isNight: boolean;
  disabled?: boolean;
  onClick: () => void;
  iconRef: React.RefObject<SVGSVGElement | null>;
  haloRef: React.RefObject<HTMLSpanElement | null>;
  className?: string;
}

export function PowerToggleButton({
  isNight,
  disabled = false,
  onClick,
  iconRef,
  haloRef,
  className = '',
}: PowerToggleButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={isNight}
      aria-label={isNight ? 'Switch scene to day' : 'Switch scene to night'}
      title={isNight ? 'Switch back to day' : 'Switch to night'}
      className={`power-btn glass-nav-cta group inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-semibold text-white transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-wait disabled:opacity-75 ${className}`}
    >
      <span className="relative flex h-[22px] w-[18px] items-center justify-center">
        {/* Blurred white halo ring driven by --lit variable when the flying light dot lands */}
        <span
          ref={haloRef}
          className="power-halo pointer-events-none absolute inset-[-7px] rounded-full"
          aria-hidden="true"
        />
        <svg
          ref={iconRef}
          viewBox="0 0 50 62"
          fill="none"
          stroke="currentColor"
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="power-o-svg relative h-[20px] w-[17px] text-[#f7d882] transition-all duration-200 group-hover:text-white group-active:scale-[0.94]"
          aria-hidden="true"
        >
          <path d="M14.2 22.6 A19 19 0 1 0 35.8 22.6" />
          <path d="M25 6.5 V33" />
        </svg>
      </span>
      <span className="drop-shadow-[0_1px_2px_rgba(12,16,24,0.55)]">
        {isNight ? 'Night' : 'Day'}
      </span>
    </button>
  );
}
