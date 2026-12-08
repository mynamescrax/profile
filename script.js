const songs = [
  'assets/nuts.mp3',
  'assets/blackbeatles.mp3',
  'assets/worldsafuck.mp3',
  'assets/священная-война.mp3',
  'assets/chiefkeef-idontlike.mp3',
  'assets/chiefkeef-saveme.mp3',
  'assets/laughin-to-the-bank.mp3',
  'assets/lilgodan-marceline.mp3',
  'assets/playboicarti-rip.mp3',
  'assets/trefuego-90mh.mp3',
  'assets/tatu-allthethings.mp3',
  'assets/teejayx6-darkweb.mp3'
];
let currentSongIndex = 0;

const ASSET_VERSION = '11';
// Album art and profile pictures change far more often than the audio, so they
// get their own version - bumping this doesn't re-download every song.
const ART_VERSION = '14';
// The background video is versioned separately too, so updating it doesn't
// invalidate every cached song.
const BG_VERSION = '10';
const SAVE_DATA = !!(navigator.connection && navigator.connection.saveData);
let allowPreload = false;

if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}
window.scrollTo(0, 0);

const nextAudio = new Audio();

function preloadNextSong() {
  if (!allowPreload) return;
  const next = songs[(currentSongIndex + 1) % songs.length];
  // Metadata only: a track can be 7 MB and the browser fetches the body when
  // playback actually starts.
  nextAudio.preload = 'metadata';
  nextAudio.src = next + '?v=' + ASSET_VERSION;
  nextAudio.load();
}

function safePlay(el) {
  el.play().catch(() => {});
}

function loadSong(index, autoPlay) {
  const music = document.getElementById('background-music');
  const art = document.querySelector('.player-art img');
  const song = songs[index];
  const source = music.querySelector('source');
  if (source) source.src = song + '?v=' + ASSET_VERSION;
  music.load();
  if (art) {
    art.style.visibility = '';
    art.onerror = () => { art.style.visibility = 'hidden'; };
    art.src = song.replace('.mp3', '.webp') + '?v=' + ART_VERSION;
  }
  if (autoPlay) music.addEventListener('canplay', () => safePlay(music), { once: true });
  preloadNextSong();
}

// One pick per page load, made while the start screen is still up, so the
// poster behind it is guaranteed to be the video that plays on click.
let chosenBackground = null;

function backgroundList() {
  return window.matchMedia('(max-width: 760px)').matches
    ? ['assets/background9-540.mp4', 'assets/background10-540.mp4', 'assets/background11-540.mp4']
    : ['assets/background9.mp4', 'assets/background10.mp4', 'assets/background11.mp4'];
}

// Mobile files carry a -540 suffix that their poster doesn't have.
function posterFor(file) {
  return file.replace('-540.mp4', '.mp4').replace('.mp4', '-poster.webp');
}

// How long the crossfade between two backgrounds lasts, and also how early it
// starts, so the fade is finished exactly as the outgoing clip runs out.
const BG_FADE_S = 0.9;

let bgEls = [];
let activeBg = null;
let bgIndex = 0;
let bgSwitching = false;
let bgStarted = false;

function playBg(el) {
  const p = el.play();
  if (p && p.catch) p.catch(() => {});
}

// Crossfade into the next background in the list, so all of them play in turn
// and the cycle repeats instead of one clip looping on its own.
function rotateBackground() {
  if (bgSwitching || !activeBg) return;
  bgSwitching = true;

  const list = backgroundList();
  bgIndex = (bgIndex + 1) % list.length;

  const outgoing = activeBg;
  const incoming = activeBg === bgEls[0] ? bgEls[1] : bgEls[0];
  incoming.src = list[bgIndex] + '?v=' + BG_VERSION;
  incoming.load();

  let swapped = false;
  const swap = () => {
    if (swapped) return;
    swapped = true;
    playBg(incoming);
    incoming.classList.add('is-active');
    outgoing.classList.remove('is-active');
    activeBg = incoming;
    setTimeout(() => {
      outgoing.pause();
      bgSwitching = false;
    }, BG_FADE_S * 1000);
  };

  if (incoming.readyState >= 3) swap();
  else incoming.addEventListener('canplay', swap, { once: true });
  // If the fetch stalls, don't freeze the rotation forever.
  setTimeout(swap, 6000);
}

function bgTick(el) {
  if (bgSwitching || el !== activeBg) return;
  const d = el.duration;
  if (!isFinite(d) || d <= 0) return;
  if (d - el.currentTime <= BG_FADE_S) rotateBackground();
}

function startBackground() {
  if (bgStarted || !bgEls.length) return;
  bgStarted = true;

  const list = backgroundList();
  if (!chosenBackground) chosenBackground = pickBackground();
  bgIndex = Math.max(0, list.indexOf(chosenBackground));

  activeBg = bgEls[0];
  activeBg.src = list[bgIndex] + '?v=' + BG_VERSION;
  activeBg.classList.add('is-active');
  activeBg.load();
  playBg(activeBg);
}

function pickBackground() {
  const options = backgroundList();
  return options[Math.floor(Math.random() * options.length)];
}

function initMedia() {
  const backgroundMusic = document.getElementById('background-music');
  bgEls = [document.getElementById('background'), document.getElementById('background-next')].filter(Boolean);
  if (!backgroundMusic || !bgEls.length) {
    console.error("Media elements not found");
    return;
  }

  const profilePics = [
    'assets/profile2.gif',
    'assets/profile4.gif',
    'assets/profile3.gif',
    'assets/profile5.webp',
    'assets/profile6.webp'
  ];
  const profileImg = document.querySelector('.profile-picture');
  if (profileImg) {
    profileImg.src = profilePics[Math.floor(Math.random() * profilePics.length)] + '?v=' + ART_VERSION;
  }

  // Pick the track now, but don't download a byte of it until the user unlocks
  // the page - audio can't play before that click anyway.
  currentSongIndex = Math.floor(Math.random() * songs.length);

  backgroundMusic.volume = 0.3;

  // The video is muted, so it can autoplay behind the start screen without a
  // gesture. Settle the pick first so the poster matches if playback is held.
  chosenBackground = pickBackground();
  bgEls[0].poster = posterFor(chosenBackground) + '?v=' + BG_VERSION;
  bgEls.forEach((el) => {
    el.muted = true;
    el.addEventListener('timeupdate', () => bgTick(el));
  });

  // Data-saver visitors keep the still poster until they click.
  if (!SAVE_DATA) startBackground();
}

function startMedia() {
  const backgroundMusic = document.getElementById('background-music');

  startBackground();

  loadSong(currentSongIndex, true);

  backgroundMusic.addEventListener('playing', () => {
    if (SAVE_DATA) return;
    allowPreload = true;
    preloadNextSong();
  }, { once: true });
}

const ICON_SOUND = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"></path>';
const ICON_MUTED = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"></path>';

// GSAP is self-hosted, but the page must still work if either file fails to
// load: nothing below may touch gsap without checking this first.
const HAS_GSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
if (HAS_GSAP) gsap.registerPlugin(ScrollTrigger);

document.addEventListener('DOMContentLoaded', () => {
  initMedia();
  const startScreen = document.getElementById('start-screen');
  const startText = document.getElementById('start-text');
  const profileName = document.getElementById('profile-name');
  const profileBio = document.getElementById('profile-bio');
  const visitorCount = document.getElementById('visitor-count');
  const backgroundMusic = document.getElementById('background-music');
  const volumeIcon = document.getElementById('volume-icon');
  const volumeSlider = document.getElementById('volume-slider');
  const transparencySlider = document.getElementById('transparency-slider');
  const glitchOverlay = document.querySelector('.glitch-overlay');
  const profileBlock = document.getElementById('profile-block');
  const profilePicture = document.querySelector('.profile-picture');
  const profileContainer = document.querySelector('.profile-container');
  const socialIcons = document.querySelectorAll('.social-icon');

  const musicPlayerEl = document.getElementById('music-player');
  const topControlsEl = document.querySelector('.top-controls');
  const contentWrapper = document.getElementById('content-wrapper');
  const profileOutline = document.getElementById('profile-outline');

  function makeKeyboardButton(el, label) {
    if (!el) return;
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', label);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }
    });
  }

  makeKeyboardButton(profilePicture, 'Replay orbit animation');

  const startMessage = "Click here to see me bbg 😘😘";
  let startTextContent = '';
  let startIndex = 0;
  let startCursorVisible = true;
  let startBlink;

  function typeWriterStart() {
    if (startIndex < startMessage.length) {
      startTextContent = startMessage.slice(0, startIndex + 1);
      startIndex++;
      startText.textContent = startTextContent + (startCursorVisible ? '|' : ' ');
      setTimeout(typeWriterStart, 100);
      return;
    }
    startText.textContent = startTextContent + '|';
  }

  startBlink = setInterval(() => {
    if (startIndex < startMessage.length) {
      startCursorVisible = !startCursorVisible;
      startText.textContent = startTextContent + (startCursorVisible ? '|' : ' ');
    }
  }, 500);


  async function initializeVisitorCounter() {
    try {
      const res = await fetch('/api/views', { method: 'POST' });
      const data = await res.json();
      visitorCount.textContent = Number(data.count).toLocaleString();
    } catch {
      visitorCount.textContent = '?';
    }
  }

  const DISCORD_USER_ID = '469883682153299976';
  const STATUS_LABELS = { online: 'Online', idle: 'Idle', dnd: 'Do Not Disturb', offline: 'Offline' };
  const ACTIVITY_PREFIXES = ['Playing', 'Streaming', 'Listening to', 'Watching', '', 'Competing in'];

  async function fetchDiscordStatus() {
    try {
      const res = await fetch(`https://api.lanyard.rest/v1/users/${DISCORD_USER_ID}`);
      const { success, data } = await res.json();
      if (!success || !data) return;

      const dot = document.getElementById('status-dot');
      const text = document.getElementById('status-text');
      const { discord_status, activities, spotify } = data;

      dot.className = `status-dot ${discord_status}`;

      let label = STATUS_LABELS[discord_status] || 'Offline';
      const activity = activities ? activities.find(a => a.type !== 4) : null;
      if (spotify) {
        label += ` · Listening to ${spotify.song} by ${spotify.artist}`;
      } else if (activity) {
        const prefix = ACTIVITY_PREFIXES[activity.type] || '';
        label += ` · ${prefix ? prefix + ' ' : ''}${activity.name}`;
      }

      text.textContent = label;
    } catch {
      // silently fail — Lanyard might be unreachable
    }
  }

  fetchDiscordStatus();
  setInterval(fetchDiscordStatus, 30000);

  initializeVisitorCounter();


  function debounce(fn, ms) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), ms);
    };
  }

  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function startOutlineSync() {
    profileOutline.style.opacity = '1';
    const outlineRect = profileOutline.querySelector('rect');
    const bw = 1.5;
    const SEGMENT_LENGTH = 80;
    let perimeter = 0;

    function positionOutline() {
      const w = profileBlock.offsetWidth + bw * 2;
      const h = profileBlock.offsetHeight + bw * 2;
      profileOutline.style.top = (profileBlock.offsetTop - bw) + 'px';
      profileOutline.style.left = (profileBlock.offsetLeft - bw) + 'px';
      profileOutline.setAttribute('width', w);
      profileOutline.setAttribute('height', h);
      outlineRect.setAttribute('x', bw);
      outlineRect.setAttribute('y', bw);
      outlineRect.setAttribute('width', w - bw * 2);
      outlineRect.setAttribute('height', h - bw * 2);
      perimeter = outlineRect.getTotalLength();
      outlineRect.style.strokeDasharray = SEGMENT_LENGTH + ' ' + (perimeter - SEGMENT_LENGTH);
    }

    positionOutline();
    window.addEventListener('resize', debounce(positionOutline, 150));

    if (REDUCED_MOTION) return;

    let offset = 0;
    function frame() {
      offset -= 1.5;
      if (offset < -perimeter) offset += perimeter;
      outlineRect.style.strokeDashoffset = offset;
      requestAnimationFrame(frame);
    }
    frame();
  }

  function initScrollAnimations() {
    if (REDUCED_MOTION || !HAS_GSAP) return;
    const hero = document.querySelector('.container');
    const scrollIndicator = document.querySelector('.scroll-indicator');
    const heading = document.querySelector('.section-heading');

    gsap.to(scrollIndicator, {
      opacity: 0,
      y: -30,
      ease: 'none',
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: '20% top',
        scrub: true
      }
    });

    gsap.fromTo(contentWrapper,
      { y: 0, scale: 1, opacity: 1 },
      {
        y: 60,
        scale: 0.85,
        opacity: 0.3,
        ease: 'none',
        scrollTrigger: {
          trigger: hero,
          start: 'top top',
          end: 'bottom top',
          scrub: true
        }
      }
    );

    gsap.from(heading, {
      y: 40,
      opacity: 0,
      duration: 0.9,
      ease: 'power3.out',
      scrollTrigger: { trigger: heading, start: 'top 90%' }
    });

    gsap.utils.toArray('.project-card').forEach((card, i) => {
      gsap.from(card, {
        y: 20,
        opacity: 0,
        duration: 0.7,
        ease: 'power2.out',
        delay: i * 0.08,
        scrollTrigger: { trigger: '.projects-grid', start: 'top 80%', toggleActions: 'play none none reverse' }
      });
    });

    ScrollTrigger.refresh();
  }

  let unlocked = false;

  function unlockPage() {
    if (unlocked) return;
    unlocked = true;
    startScreen.classList.add('hidden');
    document.body.style.overflowY = 'auto';
    startMedia();
    backgroundMusic.muted = false;
    safePlay(backgroundMusic);
    clearInterval(startBlink);
    startOutlineSync();
    initScrollAnimations();
    // Centering lives in CSS (translate), not in the transform GSAP writes:
    // a competing tween must never be able to move the panel off-centre.
    if (!HAS_GSAP) {
      contentWrapper.style.opacity = '1';
    } else if (REDUCED_MOTION) {
      gsap.set(contentWrapper, { opacity: 1, y: 0 });
    } else {
      gsap.fromTo(contentWrapper,
        { opacity: 0, y: -50 },
        { opacity: 1, y: 0, duration: 1, ease: 'power2.out' }
      );
    }
    transparencySlider.dispatchEvent(new Event('input'));
    typeWriterName();
    typeWriterBio();
    setInterval(() => {
      nameCursorVisible = !nameCursorVisible;
      profileName.textContent = nameText + (nameCursorVisible ? '|' : ' ');
    }, 500);
    setInterval(() => {
      bioCursorVisible = !bioCursorVisible;
      profileBio.textContent = bioText + (bioCursorVisible ? '|' : ' ');
    }, 500);
  }

  startScreen.addEventListener('click', unlockPage);
  startScreen.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      unlockPage();
    }
  });


  const name = "crax";
  let nameText = '';
  let nameIndex = 0;
  let isNameDeleting = false;
  let nameCursorVisible = true;

  function typeWriterName() {
    if (!isNameDeleting && nameIndex < name.length) {
      nameText = name.slice(0, nameIndex + 1);
      nameIndex++;
    } else if (isNameDeleting && nameIndex > 0) {
      nameText = name.slice(0, nameIndex - 1);
      nameIndex--;
    } else if (nameIndex === name.length) {
      isNameDeleting = true;
      setTimeout(typeWriterName, 10000);
      return;
    } else if (nameIndex === 0) {
      isNameDeleting = false;
    }
    profileName.textContent = nameText + (nameCursorVisible ? '|' : ' ');
    if (!REDUCED_MOTION && Math.random() < 0.1) {
      profileName.classList.add('glitch');
      setTimeout(() => profileName.classList.remove('glitch'), 200);
    }
    setTimeout(typeWriterName, isNameDeleting ? 150 : 300);
  }

  const bioMessages = [
  "n1 skid oat",
  "\"Hello, World!\"",
  "top paster",
  "\"larp larp larp sahur\"",
  "\"works fine for me\"",
  "git clone",
  "\"ill fix it later\"",
  ];
  let bioText = '';
  let bioIndex = 0;
  let bioMessageIndex = 0;
  let isBioDeleting = false;
  let bioCursorVisible = true;

  function typeWriterBio() {
    if (!isBioDeleting && bioIndex < bioMessages[bioMessageIndex].length) {
      bioText = bioMessages[bioMessageIndex].slice(0, bioIndex + 1);
      bioIndex++;
    } else if (isBioDeleting && bioIndex > 0) {
      bioText = bioMessages[bioMessageIndex].slice(0, bioIndex - 1);
      bioIndex--;
    } else if (bioIndex === bioMessages[bioMessageIndex].length) {
      isBioDeleting = true;
      setTimeout(typeWriterBio, 2000);
      return;
    } else if (bioIndex === 0 && isBioDeleting) {
      isBioDeleting = false;
      bioMessageIndex = (bioMessageIndex + 1) % bioMessages.length;
    }
    profileBio.textContent = bioText + (bioCursorVisible ? '|' : ' ');
    if (!REDUCED_MOTION && Math.random() < 0.1) {
      profileBio.classList.add('glitch');
      setTimeout(() => profileBio.classList.remove('glitch'), 200);
    }
    setTimeout(typeWriterBio, isBioDeleting ? 75 : 150);
  }

  let currentAudio = backgroundMusic;
  let isMuted = false;

  volumeIcon.addEventListener('click', () => {
    isMuted = !isMuted;
    currentAudio.muted = isMuted;
    volumeIcon.innerHTML = isMuted ? ICON_MUTED : ICON_SOUND;
  });

  volumeSlider.addEventListener('input', () => {
    currentAudio.volume = volumeSlider.value;
    volumeSlider.setAttribute('aria-valuenow', volumeSlider.value);
    isMuted = false;
    currentAudio.muted = false;
    volumeIcon.innerHTML = ICON_SOUND;
  });


  transparencySlider.addEventListener('input', () => {
    const opacity = transparencySlider.value;
    transparencySlider.setAttribute('aria-valuenow', opacity);
    if (opacity == 0) {
      profileBlock.style.background = 'rgba(0, 0, 0, 0)';
      profileBlock.style.borderColor = 'transparent';
      profileBlock.style.backdropFilter = 'none';
      musicPlayerEl.style.background = 'rgba(0, 0, 0, 0)';
      musicPlayerEl.style.borderColor = 'transparent';
      musicPlayerEl.style.backdropFilter = 'none';
      topControlsEl.style.background = 'rgba(0, 0, 0, 0)';
      topControlsEl.style.backdropFilter = 'none';
      profileBlock.style.pointerEvents = 'auto';
      socialIcons.forEach(icon => {
        icon.style.pointerEvents = 'auto';
        icon.style.opacity = '1';
      });
      profilePicture.style.pointerEvents = 'auto';
      profilePicture.style.opacity = '1';
      profileName.style.opacity = '1';
      profileBio.style.opacity = '1';
      visitorCount.style.opacity = '1';
    } else {
      profileBlock.style.background = `rgba(0, 0, 0, ${opacity})`;
      profileBlock.style.borderColor = '';
      profileBlock.style.backdropFilter = `blur(${10 * opacity}px)`;
      musicPlayerEl.style.background = `rgba(0, 0, 0, ${opacity})`;
      musicPlayerEl.style.borderColor = `rgba(255, 255, 255, ${0.2 * opacity})`;
      musicPlayerEl.style.backdropFilter = `blur(${10 * opacity}px)`;
      topControlsEl.style.background = `rgba(0, 0, 0, ${opacity})`;
      topControlsEl.style.backdropFilter = `blur(${10 * opacity}px)`;
      profileBlock.style.pointerEvents = 'auto';
      socialIcons.forEach(icon => {
        icon.style.pointerEvents = 'auto';
        icon.style.opacity = '1';
      });
      profilePicture.style.pointerEvents = 'auto';
      profilePicture.style.opacity = '1';
      profileName.style.opacity = '1';
      profileBio.style.opacity = '1';
      visitorCount.style.opacity = '1';
    }
  });


  function handleTilt(e, element) {
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;
    let clientX, clientY;

    if (e.type === 'touchmove') {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const mouseX = clientX - centerX;
    const mouseY = clientY - centerY;

    const maxTilt = 15;
    const tiltX = (mouseY / (window.innerHeight / 2)) * maxTilt;
    const tiltY = -(mouseX / (window.innerWidth / 2)) * maxTilt;

    gsap.to(element, {
      rotationX: tiltX,
      rotationY: tiltY,
      duration: 0.3,
      ease: 'power2.out',
      transformPerspective: 1000,
      overwrite: 'auto'
    });
  }

  if (!REDUCED_MOTION && HAS_GSAP) {
    contentWrapper.addEventListener('mousemove', (e) => handleTilt(e, contentWrapper));
    contentWrapper.addEventListener('touchmove', (e) => {
      handleTilt(e, contentWrapper);
    });

    contentWrapper.addEventListener('mouseleave', () => {
      gsap.to(contentWrapper, {
        rotationX: 0,
        rotationY: 0,
        duration: 0.5,
        ease: 'power2.out',
        overwrite: 'auto'
      });
    });
    contentWrapper.addEventListener('touchend', () => {
      gsap.to(contentWrapper, {
        rotationX: 0,
        rotationY: 0,
        duration: 0.5,
        ease: 'power2.out',
        overwrite: 'auto'
      });
    });
  }


  profilePicture.addEventListener('mouseenter', () => {
    glitchOverlay.style.opacity = '1';
    setTimeout(() => {
      glitchOverlay.style.opacity = '0';
    }, 500);
  });


  function roundedRectPath(host) {
    const inset = 2;
    const w = host.offsetWidth + inset * 2;
    const h = host.offsetHeight + inset * 2;
    const cs = getComputedStyle(host);
    let rx, ry;
    if (cs.borderRadius.includes('%')) {
      const p = parseFloat(cs.borderRadius) / 100;
      rx = w * p;
      ry = h * p;
    } else {
      const r = parseFloat(cs.borderRadius) || 0;
      rx = ry = Math.min(r, Math.min(w, h) / 2);
    }
    const pts = [];
    const arc = (cx, cy, a0, a1) => {
      for (let k = 0; k <= 6; k++) {
        const a = a0 + (a1 - a0) * k / 6;
        pts.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
      }
    };
    arc(rx, ry, Math.PI, Math.PI * 1.5);
    pts.push({ x: w - rx, y: 0 });
    arc(w - rx, ry, -Math.PI / 2, 0);
    pts.push({ x: w, y: h - ry });
    arc(w - rx, h - ry, 0, Math.PI / 2);
    pts.push({ x: rx, y: h });
    arc(rx, h - ry, Math.PI / 2, Math.PI);
    pts.push({ x: 0, y: ry });
    return pts;
  }

  function buildOrbit(ring, duration, repeat) {
    if (ring._tl) ring._tl.kill();
    const line = ring.querySelector('.orbit-line');
    const raw = roundedRectPath(ring.parentElement);
    const pts = [];
    for (let i = 0; i < raw.length; i++) {
      const p = raw[i];
      const prev = pts.length ? pts[pts.length - 1] : raw[raw.length - 1];
      if (Math.hypot(p.x - prev.x, p.y - prev.y) > 0.5) pts.push(p);
    }
    const n = pts.length;
    const dirs = [];
    const lens = [];
    let total = 0;
    for (let j = 0; j < n; j++) {
      const a = pts[j];
      const b = pts[(j + 1) % n];
      const L = Math.hypot(b.x - a.x, b.y - a.y);
      lens.push(L);
      total += L;
      dirs.push(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI);
    }
    const arrivalAngle = (j) => {
      const d1 = dirs[j];
      const d2 = dirs[(j + 1) % n];
      let diff = d2 - d1;
      while (diff > 180) diff -= 360;
      while (diff < -180) diff += 360;
      return d1 + diff / 2;
    };
    let startAngle = arrivalAngle(n - 1);
    const speed = total / duration;
    gsap.set(line, { x: pts[0].x, y: pts[0].y, rotation: startAngle });
    const tl = gsap.timeline({
      repeat: repeat,
      onComplete: repeat === 0 ? () => buildOrbit(ring, 3, -1) : null,
      defaults: { ease: 'none' }
    });
    for (let j = 0; j < n; j++) {
      const b = pts[(j + 1) % n];
      tl.to(line, {
        x: b.x,
        y: b.y,
        rotation: arrivalAngle(j),
        duration: Math.max(lens[j], 0.0001) / speed
      }, j === 0 ? 0 : '>');
    }
    ring._tl = tl;
  }

  function snapSpin(ring) {
    if (REDUCED_MOTION || !HAS_GSAP || !ring) return;
    buildOrbit(ring, 0.5, 0);
  }

  function buildAllOrbits() {
    document.querySelectorAll('.orbit-ring').forEach(ring => buildOrbit(ring, ring.closest('#music-player') ? 6 : 3, -1));
  }

  if (!REDUCED_MOTION && HAS_GSAP) {
    buildAllOrbits();
    window.addEventListener('resize', debounce(buildAllOrbits, 150));
  }

  profilePicture.addEventListener('click', () => {
    snapSpin(profileContainer.querySelector('.orbit-ring'));
  });


  const musicProgress = document.getElementById('music-progress');
  const currentTimeEl = document.getElementById('current-time');
  const totalTimeEl = document.getElementById('total-time');
  const playPauseBtn = document.getElementById('play-pause-btn');
  const prevBtn = document.getElementById('prev-btn');
  const nextBtn = document.getElementById('next-btn');

  function formatTime(s) {
    if (!isFinite(s) || s < 0) return '0:00';
    const m = Math.floor(s / 60);
    return m + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  }

  function updateProgressFill() {
    const pct = (backgroundMusic.currentTime / (backgroundMusic.duration || 1)) * 100;
    musicProgress.style.background = `linear-gradient(to right, rgba(255,255,255,0.9) ${pct}%, rgba(255,255,255,0.25) ${pct}%)`;
  }

    backgroundMusic.addEventListener('loadedmetadata', () => {
        totalTimeEl.textContent = formatTime(backgroundMusic.duration);
        musicProgress.max = backgroundMusic.duration;
        musicProgress.setAttribute('aria-valuemax', backgroundMusic.duration);
        musicProgress.setAttribute('aria-valuemin', '0');
    });

  backgroundMusic.addEventListener('timeupdate', () => {
    if (!musicProgress._seeking) {
      currentTimeEl.textContent = formatTime(backgroundMusic.currentTime);
      musicProgress.value = backgroundMusic.currentTime;
      musicProgress.setAttribute('aria-valuenow', backgroundMusic.currentTime);
      updateProgressFill();
    }
  });

  let _seekFromTime = 0;
  let _seekIsDragging = false;
  let _seekMouseDownX = 0;
  let _seekClickTarget = null;

  function _applyProgressFill(val) {
    const pct = (val / (backgroundMusic.duration || 1)) * 100;
    musicProgress.style.background = `linear-gradient(to right, rgba(255,255,255,0.9) ${pct}%, rgba(255,255,255,0.25) ${pct}%)`;
  }

  musicProgress.addEventListener('mousedown', (e) => {
    musicProgress._seeking = true;
    _seekIsDragging = false;
    _seekMouseDownX = e.clientX;
    _seekFromTime = backgroundMusic.currentTime;
    _seekClickTarget = null;
  });
  musicProgress.addEventListener('mousemove', (e) => {
    if (musicProgress._seeking && !_seekIsDragging && Math.abs(e.clientX - _seekMouseDownX) > 4) {
      _seekIsDragging = true;
      if (_seekClickTarget !== null) {
        musicProgress.value = _seekClickTarget;
        currentTimeEl.textContent = formatTime(_seekClickTarget);
        _applyProgressFill(_seekClickTarget);
      }
    }
  });
  musicProgress.addEventListener('touchstart', () => {
    musicProgress._seeking = true;
    _seekIsDragging = true;
    _seekFromTime = backgroundMusic.currentTime;
    _seekClickTarget = null;
  });
  musicProgress.addEventListener('touchmove', (e) => {
    _seekIsDragging = true;
  });

  musicProgress.addEventListener('input', () => {
    const val = Number(musicProgress.value);
    if (_seekIsDragging) {
      currentTimeEl.textContent = formatTime(val);
      _applyProgressFill(val);
    } else {
      _seekClickTarget = val;
      musicProgress.value = _seekFromTime;
    }
  });

  musicProgress.addEventListener('change', () => {
    const targetTime = (!_seekIsDragging && _seekClickTarget !== null)
      ? _seekClickTarget
      : Number(musicProgress.value);
    backgroundMusic.currentTime = targetTime;
    musicProgress.setAttribute('aria-valuenow', targetTime);

    if (!_seekIsDragging && _seekClickTarget !== null && HAS_GSAP) {
      const anim = { time: _seekFromTime };
      gsap.to(anim, {
        time: targetTime,
        duration: 0.35,
        ease: 'power2.inOut',
        onUpdate: () => {
          musicProgress.value = anim.time;
          currentTimeEl.textContent = formatTime(anim.time);
          _applyProgressFill(anim.time);
        },
        onComplete: () => {
          musicProgress.value = targetTime;
          updateProgressFill();
          musicProgress._seeking = false;
          _seekIsDragging = false;
          _seekClickTarget = null;
        }
      });
    } else {
      if (!_seekIsDragging && _seekClickTarget !== null) {
        musicProgress.value = targetTime;
        currentTimeEl.textContent = formatTime(targetTime);
        updateProgressFill();
      }
      musicProgress._seeking = false;
      _seekIsDragging = false;
      _seekClickTarget = null;
    }
  });

  backgroundMusic.addEventListener('play', () => {
    playPauseBtn.innerHTML = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>';
  });

  backgroundMusic.addEventListener('pause', () => {
    playPauseBtn.innerHTML = '<path d="M8 5v14l11-7z"/>';
  });

  playPauseBtn.addEventListener('click', () => {
    if (backgroundMusic.paused) {
      safePlay(backgroundMusic);
    } else {
      backgroundMusic.pause();
    }
  });

  function prevSong() {
    currentSongIndex = (currentSongIndex - 1 + songs.length) % songs.length;
    loadSong(currentSongIndex, !backgroundMusic.paused);
  }

  function nextSong(autoPlay = !backgroundMusic.paused) {
    currentSongIndex = (currentSongIndex + 1) % songs.length;
    loadSong(currentSongIndex, autoPlay);
  }

  prevBtn.addEventListener('click', prevSong);
  nextBtn.addEventListener('click', () => nextSong());
  backgroundMusic.addEventListener('ended', () => nextSong(true));

  makeKeyboardButton(volumeIcon, 'Toggle mute');
  makeKeyboardButton(playPauseBtn, 'Play or pause');
  makeKeyboardButton(prevBtn, 'Previous track');
  makeKeyboardButton(nextBtn, 'Next track');

  typeWriterStart();
});
