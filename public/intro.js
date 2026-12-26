/* Opening film: plays once per visit, with sound where the browser allows it. Add ?intro to the address to see it again. */
(() => {
  const root = document.documentElement;
  const box = document.getElementById('intro');
  const again = new URLSearchParams(location.search).has('intro');
  let seen = false;
  try { seen = !!sessionStorage.getItem('pkog-intro'); } catch (e) {}
  if (!box || (!again && (seen || matchMedia('(prefers-reduced-motion: reduce)').matches))) { if (box) box.remove(); return; }

  const film = box.querySelector('video');
  const line = box.querySelector('.intro-line');
  const skip = box.querySelector('.intro-skip');
  const sound = box.querySelector('.intro-sound');
  const label = sound.querySelector('span');
  const upright = matchMedia('(orientation: portrait)');
  const TAIL = 1.4; /* the films hold their closing picture this long while the music fades */
  let done = false, timer, at = 0, tries = 0;

  const showSound = () => {
    sound.classList.toggle('is-muted', film.muted);
    label.textContent = film.muted ? 'Tap for sound' : 'Sound on';
    sound.setAttribute('aria-pressed', String(!film.muted));
  };

  /* Sound first; if the browser refuses until the visitor taps, play silently and offer it */
  const play = () => film.play().catch((e) => {
    if (done || e.name !== 'NotAllowedError') return;
    if (film.muted) return close();
    film.muted = true;
    showSound();
    return play();
  });

  /* Upright screens get the tall film, wide screens the wide one; turning the screen keeps the place */
  const load = () => {
    at = film.currentTime || at;
    box.classList.toggle('is-tall', upright.matches);
    film.src = upright.matches ? '/pkog-opening-tall.mp4' : '/pkog-opening-wide.mp4';
    if (at) film.addEventListener('loadedmetadata', () => { film.currentTime = at; }, { once: true });
    play();
  };

  /* The picture on screen splits down the middle and slides apart, uncovering the site */
  const openDoors = () => {
    for (const side of ['left', 'right']) {
      const door = document.createElement('div');
      const view = document.createElement('div');
      door.className = 'intro-door is-' + side;
      view.className = 'intro-view';
      if (film.videoWidth && box.classList.contains('is-playing')) {
        const still = document.createElement('canvas');
        still.className = 'intro-film';
        still.width = film.videoWidth;
        still.height = film.videoHeight;
        still.getContext('2d').drawImage(film, 0, 0);
        view.append(still);
      }
      door.append(view);
      box.append(door);
    }
    box.classList.add('is-leaving');
    box.offsetWidth; /* settle the closed doors before moving them */
    box.classList.add('is-open');
  };

  const close = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    try { sessionStorage.setItem('pkog-intro', '1'); } catch (e) {}
    upright.removeEventListener('change', load);
    removeEventListener('keydown', onKey, true);
    for (const el of document.body.children) if (el !== box) el.inert = false;
    openDoors();
    setTimeout(() => {
      root.classList.remove('intro-hold');
      dispatchEvent(new Event('introdone'));
    }, 500);
    const from = film.volume, t0 = performance.now();
    const fade = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / 1400);
      film.volume = from * (1 - k);
      if (k < 1) return;
      clearInterval(fade);
      film.pause();
      film.removeAttribute('src');
      film.load();
      root.classList.remove('intro-on');
      box.remove();
    }, 40);
  };

  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  };

  root.classList.add('intro-on', 'intro-hold');
  document.addEventListener('DOMContentLoaded', () => {
    if (done) return;
    for (const el of document.body.children) if (el !== box) el.inert = true;
  });

  /* Never keep anyone waiting: no picture after 8 seconds means straight to the site */
  timer = setTimeout(close, 8000);
  film.addEventListener('playing', () => { clearTimeout(timer); box.classList.add('is-playing'); });
  film.addEventListener('timeupdate', () => { at = film.currentTime || at; if (!film.duration) return; const end = film.duration - TAIL; line.style.transform = `scaleX(${Math.min(1, film.currentTime / end)})`; if (film.currentTime >= end) close(); });
  film.addEventListener('ended', close);
  /* A dropped connection gets two more tries, carrying on from the same spot */
  film.addEventListener('error', () => {
    if (done || !film.getAttribute('src')) return;
    if (++tries > 2) return close();
    setTimeout(() => { if (!done) load(); }, 400 * tries);
  });

  skip.addEventListener('click', close);
  /* The first tap anywhere turns the sound on; after that only the button changes it */
  box.addEventListener('click', (e) => {
    if (done || skip.contains(e.target)) return;
    if (!film.muted && !sound.contains(e.target)) return;
    film.muted = !film.muted;
    showSound();
    if (film.paused) play();
  });
  addEventListener('keydown', onKey, true);
  upright.addEventListener('change', load);

  showSound();
  load();
  skip.focus({ preventScroll: true });
})();
