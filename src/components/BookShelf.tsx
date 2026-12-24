import React, { useEffect, useRef, useState } from 'react';

const SHEETS = {
  covers: {
    url: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261029_010644_837e04ca-2418-45c1-b8e0-0233265c4cd5.png&w=1744&q=85',
    W: 1744,
    H: 2336,
  },
  spines: {
    url: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261029_010738_a3e47ead-18f2-4974-9468-06d16a25edc5.png&w=2688&q=85',
    W: 2688,
    H: 1152,
  },
  fix: {
    url: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261029_010831_3ebb874b-93dc-433e-87ed-6299aba720f0.png&w=1520&q=85',
    W: 1520,
    H: 2688,
  },
  fix2: {
    url: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261029_092020_f96bc094-db7b-46de-9298-074a24e0a3b8.png&w=1520&q=85',
    W: 1520,
    H: 2688,
  },
  cover_women: {
    url: '/assets/aistudio/image_1658ea44.png',
    W: 1280,
    H: 1792,
  },
  spine_women: {
    url: '/books/spine-women.png',
    W: 236,
    H: 1770,
  },
  cover_star: {
    url: '/assets/aistudio/image_9d8ba511.png',
    W: 1280,
    H: 1792,
  },
  spine_star: {
    url: '/books/spine-star.png',
    W: 224,
    H: 1770,
  },
  cover_numbers: {
    url: '/assets/aistudio/image_5e1a182f.png',
    W: 1280,
    H: 1792,
  },
  spine_numbers: {
    url: '/books/spine-numbers.png',
    W: 164,
    H: 1716,
  },
  cover_creatures: {
    url: '/assets/aistudio/image_1e5a1ed1.png',
    W: 1280,
    H: 1792,
  },
  spine_creatures: {
    url: '/books/spine-creatures.png',
    W: 166,
    H: 1656,
  },
} as const;

type SheetKey = keyof typeof SHEETS;
type CropRect = readonly [SheetKey, number, number, number, number];

interface ShelfVolume {
  id: string;
  title: string;
  romaji: string;
  year: string;
  genre: string;
  minutes: number;
  synopsis: string;
  spine: CropRect;
  cover: CropRect;
}

const VOLUMES: ShelfVolume[] = [
  {
    id: 'valley',
    title: 'The Silent Valley',
    romaji: 'SHIZUKANA TANI',
    year: '1958',
    genre: 'Drama',
    minutes: 104,
    synopsis:
      'A schoolteacher returns to the mountain village that exiled her father, and finds the valley has kept every one of its secrets.',
    spine: ['spines', 266, 31, 189, 1089],
    cover: ['covers', 497, 72, 344, 659],
  },
  {
    id: 'bluehour',
    title: 'The Blue Hour',
    romaji: 'AO NO TOKI',
    year: '1962',
    genre: 'Romance',
    minutes: 97,
    synopsis:
      'Over one long evening in a harbour town, a widow and a stranger trade small lies until the light runs out.',
    spine: ['spines', 492, 31, 189, 1089],
    cover: ['covers', 914, 72, 342, 659],
  },
  {
    id: 'river',
    title: 'River of Salt',
    romaji: 'SHIO NO KAWA',
    year: '1964',
    genre: 'Drama',
    minutes: 121,
    synopsis:
      'Two brothers drag a salt barge downriver to a city that no longer wants anything they carry.',
    spine: ['fix', 197, 54, 324, 2566],
    cover: ['covers', 1332, 72, 344, 659],
  },
  {
    id: 'summer',
    title: 'The Last Summer',
    romaji: 'SAIGO NO NATSU',
    year: '1966',
    genre: 'Drama',
    minutes: 109,
    synopsis:
      'The summer before the dam floods their village, three friends set fire to everything they cannot take with them.',
    spine: ['spines', 937, 31, 188, 1089],
    cover: ['covers', 74, 813, 344, 676],
  },
  {
    id: 'numbers',
    title: 'The Book of Numbers',
    romaji: 'PST KELVIN OFFEH-GYIMAH',
    year: '2026',
    genre: 'PKOG Library',
    minutes: 101,
    synopsis:
      'A journey through sacred pattern, order, and revelation illuminated across ancient desert camps.',
    spine: ['spine_numbers', 0, 0, 164, 1716],
    cover: ['cover_numbers', 0, 0, 1280, 1792],
  },
  {
    id: 'women',
    title: 'Women and the Work of the Ministry',
    romaji: 'PST KELVIN OFFEH-GYIMAH',
    year: '2026',
    genre: 'PKOG Library',
    minutes: 112,
    synopsis:
      'A reflection on calling, devotion, and the enduring work of women in the ministry.',
    spine: ['spine_women', 0, 0, 236, 1770],
    cover: ['cover_women', 0, 0, 1280, 1792],
  },
  {
    id: 'star',
    title: 'The Star of Bethlehem',
    romaji: 'PST KELVIN OFFEH-GYIMAH',
    year: '2026',
    genre: 'PKOG Library',
    minutes: 96,
    synopsis:
      'A celestial study of light, promise, and the guiding star over Bethlehem.',
    spine: ['spine_star', 0, 0, 224, 1770],
    cover: ['cover_star', 0, 0, 1280, 1792],
  },
  {
    id: 'creatures',
    title: 'Living Creatures',
    romaji: 'PST KELVIN OFFEH-GYIMAH',
    year: '2026',
    genre: 'PKOG Library',
    minutes: 118,
    synopsis:
      'An exploration of creation, wonder, and living beauty across the natural world.',
    spine: ['spine_creatures', 0, 0, 166, 1656],
    cover: ['cover_creatures', 0, 0, 1280, 1792],
  },
  {
    id: 'storm',
    title: 'Light in the Storm',
    romaji: 'ARASHI NO HI',
    year: '1978',
    genre: 'Drama',
    minutes: 127,
    synopsis:
      'A lighthouse keeper and his son wait out a three-day storm with a shipwrecked sailor who will not give his name.',
    spine: ['fix2', 808, 15, 347, 2656],
    cover: ['covers', 74, 1571, 345, 681],
  },
  {
    id: 'tide',
    title: 'The Long Tide',
    romaji: 'NAGAI SHIO',
    year: '1981',
    genre: 'Drama',
    minutes: 99,
    synopsis:
      "A fisherman's wife counts the tides on the harbour wall while her husband's boat fails to come home.",
    spine: ['spines', 2012, 31, 188, 1089],
    cover: ['covers', 496, 1577, 343, 678],
  },
  {
    id: 'war',
    title: 'A Quiet War',
    romaji: 'SHIZUKANA SENSO',
    year: '1985',
    genre: 'Comedy',
    minutes: 103,
    synopsis:
      'Two neighbours fight a silent war over a garden wall for thirty years, and neither will say how it began.',
    spine: ['spines', 2236, 31, 189, 1089],
    cover: ['covers', 913, 1579, 343, 676],
  },
  {
    id: 'door',
    title: 'Red Door',
    romaji: 'AKAI TOBIRA',
    year: '1989',
    genre: 'Thriller',
    minutes: 114,
    synopsis:
      'A projectionist follows a reel of unknown film through the corridors of a cinema on its final night.',
    spine: ['spines', 2462, 31, 188, 1089],
    cover: ['covers', 1331, 1579, 344, 677],
  },
];

const COUNT = VOLUMES.length;
const COPIES = 6; // Duplicate volumes as needed so wide screens stay richly filled as the lady slides right
const TOTAL = COUNT * COPIES;
const START_INDEX = 5 + COUNT * 2; // Noon in Ashes in middle copy
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

// Exact measured left-edge alpha bounds (0..1) of the lady in v4 reader-transparent.webm (y = 30%..100%)
const LADY_LEFT_SAMPLES = [
  0.0, 0.0, 0.0, 0.025, 0.05, 0.087, 0.119, 0.163,
  0.194, 0.231, 0.281, 0.325, 0.375, 0.412, 0.438, 0.475,
];

function sampleLadyLeft(progress: number): number {
  const clamped = Math.max(0, Math.min(1, progress));
  const scaled = clamped * (LADY_LEFT_SAMPLES.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const a = LADY_LEFT_SAMPLES[idx];
  const b = LADY_LEFT_SAMPLES[Math.min(LADY_LEFT_SAMPLES.length - 1, idx + 1)];
  return a + (b - a) * frac;
}

function cropStyle(rect: CropRect): React.CSSProperties {
  const [sheetKey, x, y, w, h] = rect;
  const sheet = SHEETS[sheetKey];
  if (sheet.W === w && sheet.H === h) {
    return {
      backgroundImage: `url(${sheet.url})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    };
  }
  const posX = sheet.W === w ? 50 : (x / (sheet.W - w)) * 100;
  const posY = sheet.H === h ? 50 : (y / (sheet.H - h)) * 100;
  return {
    backgroundImage: `url(${sheet.url})`,
    backgroundSize: `${(sheet.W / w) * 100}% ${(sheet.H / h) * 100}%`,
    backgroundPosition: `${posX}% ${posY}%`,
    backgroundRepeat: 'no-repeat',
  };
}

function smoothstep(x: number) {
  return x * x * (3 - 2 * x);
}

function stepB(r: number) {
  if (Math.abs(r) < 1) {
    return (r + Math.sin(Math.PI * r) / Math.PI) / 2;
  }
  return r < 0 ? -0.5 : 0.5;
}

function mod(n: number, m: number) {
  return ((n % m) + m) % m;
}

function runMaskSwap(container: HTMLElement | null, text: string, dir: number, reduced: boolean) {
  if (!container) return;
  const next = document.createElement('span');
  next.textContent = text;
  next.style.display = 'block';

  if (reduced) {
    container.innerHTML = '';
    container.appendChild(next);
    return;
  }

  const prevChildren = Array.from(container.children) as HTMLElement[];
  const d = dir === 0 ? 1 : dir;

  prevChildren.forEach((child) => {
    if (child.dataset.leaving === '1') return;
    child.dataset.leaving = '1';
    const cs = getComputedStyle(child);
    const currentTransform = cs.transform === 'none' ? 'translateY(0%)' : cs.transform;
    child.style.position = 'absolute';
    child.style.left = '0';
    child.style.right = '0';
    child.style.top = '0';
    const anim = child.animate(
      [
        { transform: currentTransform },
        { transform: `translateY(${-d * 105}%)` },
      ],
      { duration: 560, easing: EASE, fill: 'both' }
    );
    anim.onfinish = () => child.remove();
  });

  container.appendChild(next);
  next.animate(
    [
      { transform: `translateY(${d * 105}%)` },
      { transform: 'translateY(0%)' },
    ],
    { duration: 560, easing: EASE, fill: 'both' }
  );
}

interface BookShelfProps {
  /** Normalized 0..1 progress from video position */
  revealProgressRef: React.MutableRefObject<number>;
  /** Reference to the mouse-scrubbed character video element for exact live edge tracking */
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** Smooth fade navigation to the full lined-up books & year timeline page (/bookshelf.html) */
  onOpenArchive: () => void;
  /** Ambient night progress (0 = day, 1 = night) for subtle lighting sync */
  isNight?: boolean;
}

export default function BookShelf({
  revealProgressRef,
  videoRef,
  onOpenArchive,
  isNight = false,
}: BookShelfProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageOriginRef = useRef<HTMLDivElement | null>(null);
  const tapeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const spineRefs = useRef<(HTMLDivElement | null)[]>([]);
  const coverRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pageTopRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pageBotRefs = useRef<(HTMLDivElement | null)[]>([]);

  const capTitleRef = useRef<HTMLDivElement | null>(null);
  const capSubRef = useRef<HTMLDivElement | null>(null);
  const capYearRef = useRef<HTMLDivElement | null>(null);

  const stateRef = useRef({
    s: START_INDEX,
    T: START_INDEX,
    hover: -1,
    lifts: new Array(TOTAL).fill(0),
    mx: 0,
    my: 0,
    tiltX: 0,
    tiltY: 0,
    dragging: false,
    dragMoved: false,
    dragStartX: 0,
    dragStartT: START_INDEX,
    downV: -1,
    pointerId: -1,
    wheelTimer: 0,
    activeIdx: 5,
    reveal: 0,
    H: 238,
    ws: (238 * 142) / 840,
    d: (238 * 474) / 900,
    gap: 238 * 0.028,
    cx: 215,
    shelfWidth: 1200,
    leftSpines: 3,
    rightSpines: 24,
  });

  const [dims, setDims] = useState({
    H: 238,
    ws: (238 * 142) / 840,
    d: (238 * 474) / 900,
    gap: 238 * 0.028,
    cx: 215,
    shelfWidth: 1200,
    leftSpines: 3,
    rightSpines: 24,
  });

  // Preload all 4 Higgsfield sprite sheets once on mount
  useEffect(() => {
    Object.values(SHEETS).forEach((s) => {
      const img = new Image();
      img.src = s.url;
    });
  }, []);

  // Initialize caption text cleanly once on mount
  useEffect(() => {
    const initial = VOLUMES[5];
    if (capTitleRef.current) {
      capTitleRef.current.innerHTML = `<span style="display:block">${initial.title}</span>`;
    }
    if (capSubRef.current) {
      capSubRef.current.innerHTML = `<span style="display:block">${initial.romaji} · ${initial.genre}</span>`;
    }
    if (capYearRef.current) {
      capYearRef.current.innerHTML = `<span style="display:block">${initial.year}</span>`;
    }
  }, []);

  // Responsive box sizing: generous bold books with duplicated volumes filling the full available span
  useEffect(() => {
    const updateDims = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const leftSpines = vw < 640 ? 2 : vw < 1180 ? 2 : 3;

      const H =
        vw < 640
          ? Math.round(Math.max(134, Math.min(182, vh * 0.24)))
          : vw < 1180
          ? Math.round(Math.max(190, Math.min(234, vh * 0.30)))
          : Math.round(Math.max(216, Math.min(294, vh * 0.34)));

      const ws = H * 0.16;
      const d = H * 0.714; // Exact match to uploaded 1280x1792 covers
      const gap = H * 0.028;
      const extraStep = (d - ws + 1.6 * gap) * 0.5;

      const cx = Math.round(leftSpines * (ws + gap) + extraStep + ws / 2 + H * 0.02);
      const shelfWidth = Math.max(420, Math.round(vw - (vw < 640 ? 32 : 64)));
      const rightSpines = Math.min(
        Math.floor(TOTAL / 2) - 1,
        Math.max(10, Math.ceil((shelfWidth - cx) / Math.max(1, ws + gap)) + 3)
      );

      stateRef.current.H = H;
      stateRef.current.ws = ws;
      stateRef.current.d = d;
      stateRef.current.gap = gap;
      stateRef.current.cx = cx;
      stateRef.current.shelfWidth = shelfWidth;
      stateRef.current.leftSpines = leftSpines;
      stateRef.current.rightSpines = rightSpines;

      setDims({ H, ws, d, gap, cx, shelfWidth, leftSpines, rightSpines });
    };
    updateDims();
    window.addEventListener('resize', updateDims);
    return () => window.removeEventListener('resize', updateDims);
  }, []);

  // Global mouse tracking for subtle active cover tilt
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      stateRef.current.mx = e.clientX;
      stateRef.current.my = e.clientY;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement === document.body) {
        if (e.key === 'ArrowLeft') {
          stateRef.current.T = Math.round(stateRef.current.T) - 1;
        } else if (e.key === 'ArrowRight') {
          stateRef.current.T = Math.round(stateRef.current.T) + 1;
        } else if (e.key === 'Enter') {
          onOpenArchive();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onOpenArchive]);

  // Main 60fps loop: zero books behind the lady on desktop; duplicated books smoothly reveal up to her live edge
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const st = stateRef.current;

      // Read live video progress directly so the book boundary stays locked to her actual frame
      const video = videoRef.current;
      let rawProgress = revealProgressRef.current;
      if (video && video.duration && !Number.isNaN(video.duration)) {
        rawProgress = Math.max(0, Math.min(1, video.currentTime / video.duration));
      }
      const revealEase = reduced ? 1 : 1 - Math.exp(-14 * dt);
      st.reveal += (rawProgress - st.reveal) * revealEase;

      const k = reduced ? 1 : st.dragging ? 18 : 5.2;
      const factor = reduced ? 1 : 1 - Math.exp(-k * dt);
      st.s += (st.T - st.s) * factor;
      if (Math.abs(st.T - st.s) < 1e-4) st.s = st.T;

      if (Math.abs(st.s - START_INDEX) > COUNT * 4) {
        const shift = Math.round((st.s - START_INDEX) / COUNT) * COUNT;
        st.s -= shift;
        st.T -= shift;
      }

      const nextActive = mod(Math.round(st.s), COUNT);
      if (nextActive !== st.activeIdx) {
        const dir = Math.sign(st.T - st.s) || 1;
        st.activeIdx = nextActive;
        const vol = VOLUMES[nextActive];
        runMaskSwap(capTitleRef.current, vol.title, dir, reduced);
        runMaskSwap(capSubRef.current, `${vol.romaji} · ${vol.genre}`, dir, reduced);
        runMaskSwap(capYearRef.current, vol.year, dir, reduced);
      }

      const origin = stageOriginRef.current;
      const originRect = origin ? origin.getBoundingClientRect() : null;

      let targetTiltX = 0;
      let targetTiltY = -10; // Calm, upright resting turn showing crisp white right-edge pages without skew
      if (originRect) {
        const dx = st.mx - originRect.left;
        const dy = st.my - originRect.top;
        const onCover =
          Math.abs(dx) < st.d * 0.68 &&
          Math.abs(dy) < st.H * 0.56 &&
          Math.abs(st.T - st.s) < 0.35;
        if (onCover) {
          // Hover LEFT half -> reveal Spine on LEFT; hover RIGHT half -> reveal layered white Pages on RIGHT
          targetTiltY = -(dx / (st.d * 0.58)) * 24;
          targetTiltX = (dy / (st.H * 0.55)) * 7;
        } else {
          targetTiltY = -10 - (dx / Math.max(1, window.innerWidth)) * 8;
          targetTiltX = 0;
        }
      }
      const tiltEase = reduced ? 1 : 1 - Math.exp(-7 * dt);
      st.tiltX += (targetTiltX - st.tiltX) * tiltEase;
      st.tiltY += (targetTiltY - st.tiltY) * tiltEase;

      const isDesktop = window.innerWidth >= 768;
      let ladyLeftX = window.innerWidth + 200;
      if (isDesktop && video) {
        const vr = video.getBoundingClientRect();
        if (vr.width > 0) {
          ladyLeftX = vr.left + sampleLadyLeft(st.reveal) * vr.width - 18;
        }
      }
      const vpEl = viewportRef.current;
      if (vpEl) {
        if (isDesktop) {
          const vpRect = vpEl.getBoundingClientRect();
          const clipRight = Math.max(0, Math.ceil(vpRect.right - ladyLeftX));
          vpEl.style.clipPath = `inset(-120px ${clipRight}px -120px -120px)`;
        } else {
          vpEl.style.clipPath = 'none';
        }
      }
      const originScreenX = originRect ? originRect.left : 0;

      const { H, ws, d, gap, leftSpines, rightSpines } = st;
      const liftEase = reduced ? 1 : 1 - Math.exp(-12 * dt);
      const fadeSpan = Math.max(18, (ws + gap) * 0.72);

      for (let v = 0; v < TOTAL; v++) {
        const el = tapeRefs.current[v];
        const sp = spineRefs.current[v];
        const cv = coverRefs.current[v];
        const pg = pageRefs.current[v];
        const pt = pageTopRefs.current[v];
        const pb = pageBotRefs.current[v];
        if (!el || !sp || !cv) continue;

        const r = mod(v - st.s + TOTAL / 2, TOTAL) - TOTAL / 2;

        if (r < -leftSpines - 0.15 || r > rightSpines + 0.15) {
          el.style.visibility = 'hidden';
          el.style.pointerEvents = 'none';
          continue;
        }

        const x = r * (ws + gap) + (d - ws + 1.6 * gap) * stepB(r);
        const o = smoothstep(Math.max(0, 1 - Math.abs(r)));

        const isHovered = st.hover === v;
        const wantLift = isHovered && Math.abs(r) > 0.45 ? 1 : 0;
        st.lifts[v] += (wantLift - st.lifts[v]) * liftEase;
        const lift = st.lifts[v];

        // Always peek toward the front cover on hover (never expose the back of a book)
        const hoverPeek = isHovered && Math.abs(r) > 0.45 ? -20 * lift : 0;

        // Angle spines toward the camera with a slight front-cover bias so the back cover is never visible
        const tz = o * 0.14 * H + lift * 0.08 * H;
        const ty = -o * 0.015 * H - lift * 0.07 * H;
        const camAngle = (Math.atan2(x, 2200 - tz) * 180) / Math.PI;
        const spineYaw = -camAngle - 0.5;
        const rotY = spineYaw * (1 - o) + (-90 + st.tiltY) * o + hoverPeek;
        const rotX = st.tiltX * o;
        const rotZ = 0;

        // Perspective-accurate right edge + shadow allowance (matched to 2200px studio lens)
        const spineFrontZ = tz + (d / 2) * (1 - o);
        const perspScale = 2200 / Math.max(400, 2200 - spineFrontZ);
        const effHalfW = (ws * (1 - o) + (d + ws * 0.35) * o) * 0.5;
        const shadowPad = o > 0.1 ? 18 : 8;
        const bookRightScreenX = originScreenX + (x + effHalfW) * perspScale + shadowPad;

        if (isDesktop && bookRightScreenX > ladyLeftX) {
          el.style.visibility = 'hidden';
          el.style.pointerEvents = 'none';
          continue;
        }

        const edgeFade = isDesktop
          ? Math.max(0, Math.min(1, (ladyLeftX - bookRightScreenX) / fadeSpan))
          : 1;

        el.style.visibility = 'visible';
        el.style.pointerEvents = edgeFade > 0.25 ? 'auto' : 'none';

        el.style.transform = `translate3d(${x.toFixed(2)}px, ${ty.toFixed(2)}px, ${tz.toFixed(2)}px) rotateZ(${rotZ.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
        el.style.zIndex = String(Math.round(100 - Math.abs(r) * 4 + lift * 16));

        sp.style.visibility = 'visible';
        cv.style.visibility = 'visible';
        sp.style.opacity = edgeFade.toFixed(3);
        cv.style.opacity = edgeFade.toFixed(3);

        if (pg) {
          pg.style.visibility = 'visible';
          pg.style.opacity = edgeFade.toFixed(3);
        }
        // Only reveal top/bottom paper edges when actively tilted so upright books have razor-crisp tops
        if (pt) {
          pt.style.visibility = rotX < -1.2 ? 'visible' : 'hidden';
          pt.style.opacity = edgeFade.toFixed(3);
        }
        if (pb) {
          pb.style.visibility = rotX > 1.2 ? 'visible' : 'hidden';
          pb.style.opacity = edgeFade.toFixed(3);
        }

        sp.style.setProperty('--shade', (o * 0.2).toFixed(3));
        cv.style.setProperty('--shade', ((1 - o) * 0.24).toFixed(3));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [revealProgressRef, videoRef]);

  const step = (delta: number) => {
    stateRef.current.T = Math.round(stateRef.current.T) + delta;
  };

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = stateRef.current;
    const targetTape = (e.target as HTMLElement).closest('[data-tape-v]') as HTMLElement | null;
    st.downV = targetTape ? Number(targetTape.dataset.tapeV) : -1;
    st.dragging = true;
    st.dragMoved = false;
    st.dragStartX = e.clientX;
    st.dragStartT = st.T;
    st.pointerId = e.pointerId;
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = stateRef.current;
    if (!st.dragging) return;
    const dx = e.clientX - st.dragStartX;
    if (!st.dragMoved && Math.abs(dx) > 6) {
      st.dragMoved = true;
      try {
        e.currentTarget.setPointerCapture(st.pointerId);
      } catch {
        // ignore if pointer already released
      }
    }
    if (st.dragMoved) {
      st.T = st.dragStartT - dx / (st.ws + st.gap);
    }
  };

  const handleViewportPointerUp = () => {
    const st = stateRef.current;
    if (!st.dragging) return;
    const wasMoved = st.dragMoved;
    const clickedV = st.downV;
    st.dragging = false;
    st.dragMoved = false;
    st.downV = -1;

    if (wasMoved) {
      st.T = Math.round(st.T);
      return;
    }

    // Clicking ANY visible book opens the full lined-up archive timeline page (/bookshelf.html)
    if (clickedV >= 0) {
      const clickedEl = tapeRefs.current[clickedV];
      if (!clickedEl || clickedEl.style.visibility === 'hidden') return;
      onOpenArchive();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const st = stateRef.current;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 1) return;
    st.T += (delta / (st.ws + st.gap)) * 0.35;
    window.clearTimeout(st.wheelTimer);
    st.wheelTimer = window.setTimeout(() => {
      st.T = Math.round(st.T);
    }, 160);
  };

  const captionWidth = Math.max(320, Math.round(dims.d + 2 * (dims.ws + dims.gap) + 120));

  return (
    <>
      <div className="flex w-full flex-col items-start">
        {/* Dynamic 3D Shelf: fills space with duplicated volumes and stops cleanly before the lady */}
        <div
          ref={viewportRef}
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={handleViewportPointerUp}
          onPointerCancel={handleViewportPointerUp}
          onWheel={handleWheel}
          aria-label="Featured library shelf"
          className="relative select-none transition-[filter] duration-[1200ms] ease-in-out"
          style={{
            width: `${dims.shelfWidth}px`,
            height: `${dims.H + 42}px`,
            perspective: '2200px',
            perspectiveOrigin: `${dims.cx}px 50%`,
            touchAction: 'pan-y',
            filter: isNight
              ? 'brightness(0.84) contrast(1.05) saturate(0.92)'
              : 'brightness(1) contrast(1) saturate(1)',
          }}
        >
          <div
            ref={stageOriginRef}
            className="absolute top-1/2 h-0 w-0"
            style={{
              left: `${dims.cx}px`,
              transformStyle: 'preserve-3d',
            }}
          >
            {Array.from({ length: TOTAL }).map((_, v) => {
              const vol = VOLUMES[v % COUNT];
              return (
                <div
                  key={v}
                  data-tape-v={v}
                  ref={(el) => {
                    tapeRefs.current[v] = el;
                  }}
                  onPointerEnter={() => {
                    stateRef.current.hover = v;
                  }}
                  onPointerLeave={() => {
                    if (stateRef.current.hover === v) stateRef.current.hover = -1;
                  }}
                  className="absolute left-0 top-0 h-0 w-0 cursor-pointer"
                  style={{
                    transformStyle: 'preserve-3d',
                    willChange: 'transform',
                  }}
                >
                  {/* Spine face */}
                  <div
                    ref={(el) => {
                      spineRefs.current[v] = el;
                    }}
                    className="shelf-face absolute rounded-[3px]"
                    style={{
                      width: `${dims.ws}px`,
                      height: `${dims.H}px`,
                      top: `${-dims.H / 2}px`,
                      left: `${-dims.ws / 2}px`,
                      transform: `translateZ(${dims.d / 2}px)`,
                      backfaceVisibility: 'hidden',
                      boxShadow: '0 10px 14px -10px rgba(42, 26, 16, 0.38)',
                      ...cropStyle(vol.spine),
                    }}
                  />
                  {/* Cover face with subtle hardcover spine hinge shading */}
                  <div
                    ref={(el) => {
                      coverRefs.current[v] = el;
                    }}
                    className="shelf-face absolute rounded-[2px]"
                    style={{
                      width: `${dims.d}px`,
                      height: `${dims.H}px`,
                      top: `${-dims.H / 2}px`,
                      left: `${-dims.d / 2}px`,
                      transform: `rotateY(90deg) translateZ(${dims.ws / 2}px)`,
                      backfaceVisibility: 'hidden',
                      boxShadow:
                        'inset 10px 0 18px -10px rgba(0, 0, 0, 0.42), 0 18px 26px -16px rgba(42, 26, 16, 0.46)',
                      ...cropStyle(vol.cover),
                    }}
                  />
                  {/* Fore-edge stacked white pages (opposite the spine, RIGHT side when open) */}
                  <div
                    ref={(el) => {
                      pageRefs.current[v] = el;
                    }}
                    className="book-pages absolute rounded-[1px]"
                    style={{
                      width: `${dims.ws}px`,
                      height: `${Math.max(20, dims.H - 4)}px`,
                      top: `${-(dims.H - 4) / 2}px`,
                      left: `${-dims.ws / 2}px`,
                      transform: `rotateY(180deg) translateZ(${dims.d / 2 - 2}px)`,
                      backfaceVisibility: 'hidden',
                    }}
                  />
                  {/* Top stacked pages (recessed, only visible when tilted) */}
                  <div
                    ref={(el) => {
                      pageTopRefs.current[v] = el;
                    }}
                    className="book-pages-h absolute"
                    style={{
                      width: `${dims.ws}px`,
                      height: `${Math.max(10, dims.d - 4)}px`,
                      top: `${-(dims.d - 4) / 2}px`,
                      left: `${-dims.ws / 2}px`,
                      transform: `rotateX(90deg) translateZ(${dims.H / 2 - 2}px)`,
                      backfaceVisibility: 'hidden',
                      visibility: 'hidden',
                    }}
                  />
                  {/* Bottom stacked pages (recessed, only visible when tilted) */}
                  <div
                    ref={(el) => {
                      pageBotRefs.current[v] = el;
                    }}
                    className="book-pages-h absolute"
                    style={{
                      width: `${dims.ws}px`,
                      height: `${Math.max(10, dims.d - 4)}px`,
                      top: `${-(dims.d - 4) / 2}px`,
                      left: `${-dims.ws / 2}px`,
                      transform: `rotateX(-90deg) translateZ(${dims.H / 2 - 2}px)`,
                      backfaceVisibility: 'hidden',
                      visibility: 'hidden',
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Stylish Masked Slide Caption + Always-Visible Prev/Next Arrows (never hidden behind the lady) */}
        <div
          className="mt-2 flex w-full items-center justify-center gap-3 sm:gap-4"
          style={{
            maxWidth: `${Math.min(dims.shelfWidth, captionWidth + 112)}px`,
            marginLeft:
              typeof window !== 'undefined' && window.innerWidth >= 640
                ? `${Math.max(0, dims.cx - (captionWidth + 112) / 2)}px`
                : undefined,
          }}
        >
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous volume"
            className="glass-nav-cta z-20 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-white transition-all duration-200 hover:bg-white hover:text-[#161412] sm:h-10 sm:w-10"
          >
            <svg width="16" height="9" viewBox="0 0 18 10" fill="none" aria-hidden="true">
              <path
                d="M5 1L1 5L5 9M1 5H17"
                stroke="currentColor"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <div
            className="pointer-events-none flex min-w-0 flex-1 flex-col items-center gap-[4px] text-center"
            style={{ maxWidth: `${captionWidth}px` }}
            aria-live="polite"
          >
            <div
              ref={capTitleRef}
              className="relative w-full overflow-hidden text-white"
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: 'clamp(17px, 1.75vw, 25px)',
                lineHeight: 1.16,
                letterSpacing: '-0.01em',
                height: '1.22em',
                whiteSpace: 'nowrap',
                textShadow: '0 2px 10px rgba(8, 12, 20, 0.72)',
              }}
            />
            <div
              ref={capSubRef}
              className="lbl-ui relative w-full overflow-hidden text-[#f7d882]"
              style={{
                height: '1.2em',
                textShadow: '0 1px 6px rgba(8, 12, 20, 0.78)',
              }}
            />
            <div
              ref={capYearRef}
              className="relative w-full overflow-hidden text-white/85"
              style={{
                fontFamily: 'var(--font-label)',
                fontSize: '12px',
                fontWeight: 500,
                letterSpacing: '0.09em',
                height: '1.2em',
                textShadow: '0 1px 6px rgba(8, 12, 20, 0.75)',
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next volume"
            className="glass-nav-cta z-20 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-white transition-all duration-200 hover:bg-white hover:text-[#161412] sm:h-10 sm:w-10"
          >
            <svg width="16" height="9" viewBox="0 0 18 10" fill="none" aria-hidden="true">
              <path
                d="M13 1L17 5L13 9M17 5H1"
                stroke="currentColor"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </>
  );
}
