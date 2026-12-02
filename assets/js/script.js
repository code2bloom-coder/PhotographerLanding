/* =========================================================
   עטי גלזר · התנהגות הדף
   ========================================================= */

/* ההודעות מהטופס נשלחות למייל דרך Web3Forms (האתר סטטי ואין לו שרת משלו).
   מפתח הגישה מיועד להופיע בקוד האתר ואינו סוד. הוא קובע לאיזה מייל ההודעות מגיעות */
const EMAIL = '0527157876eti@gmail.com';
const PHONE = '052-715-7876';
/* ראשית שולחים ל-Worker שלנו (Cloudflare + Resend). אם זה נכשל, מנסים את Web3Forms, ואחריו מציעים מייל ידני */
const CONTACT_URL = 'https://ati-contact.codebloom.co.il';
const SEND_URL = 'https://api.web3forms.com/submit';
const ACCESS_KEY = '7e4798fe-26a7-462d-bbd2-ef2518a77941';

/* תקציר הקליפ שנבנה, מצורף להודעה */
let clipSummary = '';

/* יוצרת אלמנט. טקסט מקובץ התוכן נכנס תמיד כטקסט ולא כ-HTML */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function art(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 200 200');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', `#art-${name}`);
  svg.append(use);
  return svg;
}

/* כשאין עדיין תמונות אמיתיות, הקיר מציג ציורים */
const WALL_PLACEHOLDERS = [
  { art: 'bouquet', bg: '#EBD3C9' },
  { art: 'camera', bg: '#DDD3E2' },
  { art: 'candles', bg: '#3F6F6B' },
  { art: 'bloom', bg: '#F0DFBC' },
  { art: 'film', bg: '#D3DDCB' },
  { art: 'envelope', bg: '#8E4A5E' },
  { art: 'bloom', bg: '#D58F7A' },
  { art: 'bouquet', bg: '#F7F0E6' },
];

document.addEventListener('DOMContentLoaded', () => {
  initTypeLinks();
  initHeader();
  initMarquee();
  initShutter();
  initTimecode();
  initClipBuilder();
  initContactForm();
  initLightbox();
  initDock();
  document.getElementById('year').textContent = new Date().getFullYear();

  // התוכן הניתן לעריכה נטען בנפרד, כדי ששאר הדף לא יחכה לו
  loadSiteContent().then((content) => {
    renderHeroMedia(content.hero, content.gallery);
    renderWall(content.gallery);
    renderReel(content.clips);
    renderAbout(content.about);
    renderTestimonials(content.testimonials);
    initReveal();
  });
});

/* ---------------- תוכן (נערך דרך /admin) ---------------- */
async function loadSiteContent() {
  const empty = { hero: {}, gallery: [], clips: [], about: {}, testimonials: [] };
  try {
    const res = await fetch('content/site-content.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('site-content.json not found');
    const data = await res.json();
    const list = (v) => (Array.isArray(v) ? v : []);
    return {
      hero: data.hero || {},
      gallery: list(data.gallery),
      clips: list(data.clips),
      about: data.about || {},
      testimonials: list(data.testimonials),
    };
  } catch (err) {
    return empty;
  }
}

function renderHeroMedia(hero, gallery) {
  const wrap = document.getElementById('hero-media');
  const all = gallery.filter((item) => item && item.image);
  // תמונות שסומנו "לא להציג בראש הדף" נשארות רק בקיר התמונות
  const chosen = all.filter((item) => !item.skipHero);
  const photos = chosen.length ? chosen : all;
  if (hero.video) {
    const video = el('video', { src: hero.video, autoplay: true, muted: true, loop: true, playsInline: true });
    if (hero.image) video.poster = hero.image;
    wrap.replaceChildren(video);
  } else if (photos.length) {
    wrap.classList.add('has-media');
    startHeroSlideshow(wrap, photos);
    return;
  } else if (hero.image) {
    wrap.replaceChildren(el('img', { src: hero.image, alt: 'תמונה שצילמה עטי' }));
  } else {
    return;
  }
  wrap.classList.add('has-media');
}

function renderWall(gallery) {
  const wall = document.getElementById('wall');
  const photos = gallery.filter((item) => item && item.image);
  const items = photos.length ? photos : WALL_PLACEHOLDERS;
  const tilts = [-3, 2, -1.5, 3, 1.5, -2.5, 2.5, -1];
  const tapes = ['#D9A441', '#A996BE', '#C0614A', '#A9BDA0'];

  wall.replaceChildren(...items.map((item, i) => {
    const label = item.caption || '';
    let pic;
    if (item.image) {
      const img = el('img', { src: item.image, alt: label || 'תמונה שצילמה עטי', loading: 'lazy' });
      if (item.focus) img.style.objectPosition = item.focus;
      pic = el('button', { type: 'button', className: 'polaroid-pic' }, img);
      pic.setAttribute('aria-label', `הגדלת תמונה ${label}`.trim());
    } else {
      pic = el('div', { className: 'polaroid-pic' }, art(item.art));
      pic.style.setProperty('--bg', item.bg);
    }
    const caption = item.image ? label : 'בקרוב';
    const figure = el('figure', { className: 'polaroid' }, pic, el('figcaption', { textContent: caption }));
    figure.style.setProperty('--tilt', `${tilts[i % tilts.length]}deg`);
    figure.style.setProperty('--tape', tapes[i % tapes.length]);
    return figure;
  }));
}

/* מקבלת קישור יוטיוב / וימאו / קובץ וידאו */
function renderReel(clips) {
  const nodes = clips.map((clip) => {
    const url = (clip && (clip.url || clip.file)) || '';
    if (!url) return null;
    const youtube = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})/);
    const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    let player;
    if (youtube || vimeo) {
      const src = youtube
        ? `https://www.youtube-nocookie.com/embed/${youtube[1]}?rel=0`
        : `https://player.vimeo.com/video/${vimeo[1]}`;
      player = el('iframe', { src, title: clip.title || 'קליפ', loading: 'lazy', allowFullscreen: true });
    } else {
      player = el('video', { src: url, controls: true, preload: 'metadata', playsInline: true });
    }
    const item = el('div', { className: 'reel-item' }, player);
    if (clip.title) item.append(el('p', { textContent: clip.title }));
    return item;
  }).filter(Boolean);

  if (!nodes.length) return;
  document.getElementById('reel-grid').replaceChildren(...nodes);
  document.getElementById('reel').hidden = false;
}

function renderAbout(about) {
  if (!about.photo) return;
  document.getElementById('about-photo').replaceChildren(el('img', { src: about.photo, alt: 'עטי גלזר', loading: 'lazy' }));
}

function renderTestimonials(testimonials) {
  const real = testimonials.filter((t) => t && t.quote);
  if (!real.length) return;
  document.getElementById('quote-grid').replaceChildren(...real.map((t) =>
    el('figure', { className: 'quote' },
      el('blockquote', { textContent: t.quote }),
      el('figcaption', { textContent: t.name || '' }, el('span', { textContent: t.role || '' })))));
  document.getElementById('testimonials').hidden = false;
}

/* ---------------- קישורים לטופס: בוחרים מראש את סוג הצילום ---------------- */
function initTypeLinks() {
  const select = document.querySelector('#contact-form [name="type"]');
  document.querySelectorAll('a[data-type]').forEach((a) => {
    a.addEventListener('click', () => {
      select.value = a.dataset.type;
      select.dispatchEvent(new Event('change'));
    });
  });
}

/* ---------------- Header + תפריט ---------------- */
function initHeader() {
  const header = document.getElementById('header');
  const burger = document.getElementById('burger');
  const nav = document.getElementById('nav');

  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 30);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    header.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'סגירת תפריט' : 'פתיחת תפריט');
  };
  burger.addEventListener('click', () => setOpen(burger.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
}

/* משכפלת את תוכן הסרט כדי שהגלילה תהיה רציפה */
function initMarquee() {
  document.querySelectorAll('[data-marquee]').forEach((track) => {
    const original = [...track.children];
    // ארבעה עותקים: חצי המסלול (שני עותקים) רחב גם ממסך גדול
    for (let i = 0; i < 3; i++) original.forEach((n) => track.append(n.cloneNode(true)));
  });
}

/* ---------------- כפתור הצילום בראש הדף ---------------- */
/* כשיש תמונות אמיתיות, הן עוברות במסך והמצלמה מצלמת אותן אחת אחת */
const heroCam = { slides: [], flash: () => {}, addSnap: () => {}, shoot: () => {} };

function initShutter() {
  const shots = [
    { art: 'bouquet', bg: '#EBD3C9', caption: 'איזה זר!' },
    { art: 'candles', bg: '#3F6F6B', caption: 'אור' },
    { art: 'bloom', bg: '#F0DFBC', caption: 'פורח' },
    { art: 'envelope', bg: '#8E4A5E', caption: 'ברכה מאמא' },
    { art: 'camera', bg: '#DDD3E2', caption: 'תחייכי...' },
  ];
  const snaps = document.getElementById('snaps');
  const flash = document.getElementById('flash');
  const button = document.getElementById('shutter');
  let count = 0;

  heroCam.flash = () => {
    flash.classList.remove('go');
    button.classList.remove('press');
    void flash.offsetWidth;
    flash.classList.add('go');
    button.classList.add('press');
  };

  heroCam.addSnap = (picture, caption) => {
    const snap = el('div', { className: 'snap' }, picture, el('p', { textContent: caption }));
    snap.style.rotate = `${[-8, 6, -3, 9, -5][count % 5]}deg`;
    snaps.append(snap);
    if (snaps.children.length > 4) snaps.firstElementChild.remove();
    count++;
  };

  button.addEventListener('click', () => {
    if (heroCam.slides.length) {
      heroCam.shoot();
      return;
    }
    heroCam.flash();
    const shot = shots[count % shots.length];
    const picture = art(shot.art);
    picture.style.setProperty('--bg', shot.bg);
    heroCam.addSnap(picture, shot.caption);
  });
}

function startHeroSlideshow(wrap, photos) {
  const slides = photos.map((photo) => {
    const img = el('img', { src: photo.image, alt: 'תמונה שצילמה עטי', className: 'slide', draggable: false });
    if (photo.focus) img.style.objectPosition = photo.focus;
    return img;
  });
  wrap.replaceChildren(...slides);
  slides[0].classList.add('on');
  document.getElementById('screen-credit').hidden = false;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index = 0;
  let timer = 0;

  const schedule = () => {
    clearTimeout(timer);
    if (reduceMotion || slides.length < 2) return;
    // לא מצלמים כשהלשונית ברקע
    timer = setTimeout(() => (document.hidden ? schedule() : heroCam.shoot()), 3400);
  };
  const next = () => {
    slides[index].classList.remove('on');
    index = (index + 1) % slides.length;
    slides[index].classList.add('on');
    schedule();
  };

  heroCam.slides = slides;
  heroCam.shoot = () => {
    clearTimeout(timer);
    heroCam.flash();
    const current = slides[index];
    const picture = el('img', { src: current.src, alt: '' });
    picture.style.objectPosition = current.style.objectPosition;
    heroCam.addSnap(picture, 'צילום: עטי');
    timer = setTimeout(next, 900);
  };
  schedule();
}

function initTimecode() {
  const node = document.getElementById('timecode');
  const start = Date.now();
  const pad = (n) => String(n).padStart(2, '0');
  setInterval(() => {
    const s = Math.floor((Date.now() - start) / 1000);
    node.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  }, 1000);
}

/* ---------------- בונות את הקליפ ---------------- */
function initClipBuilder() {
  const chips = [...document.querySelectorAll('#scene-chips .chip')];
  const strip = document.getElementById('film-strip');
  const counter = document.getElementById('film-count');
  const send = document.getElementById('clip-send');
  const attached = document.getElementById('clip-attached');
  const attachedText = document.getElementById('clip-attached-text');
  const formDate = document.querySelector('#contact-form [name="date"]');
  const formType = document.querySelector('#contact-form [name="type"]');
  const nameField = document.getElementById('girl-name');
  const dateField = document.getElementById('girl-date');
  const colors = ['#E2B96A', '#E6BFB2', '#BCCDB4', '#BCAACD'];
  const chosen = []; // לפי סדר הבחירה, כמו בקליפ

  let vibeTouched = false;

  /* הקליפ מצורף להודעה רק אחרי שנבחר או מולא משהו */
  const updateSummary = () => {
    const lines = [];
    const girl = nameField.value.trim();
    const date = dateField.value.trim();
    if (chosen.length || girl || date || vibeTouched) {
      if (girl) lines.push(`כלת השמחה: ${girl}`);
      if (date) lines.push(`תאריך: ${date}`);
      lines.push(`אווירה: ${document.querySelector('input[name="vibe"]:checked').value}`);
      if (chosen.length) lines.push('הרגעים שחשובים לנו:', ...chosen.map((c, i) => `${i + 1}. ${c}`));
    }
    clipSummary = lines.join('\n');
    attachedText.textContent = clipSummary;
    attached.hidden = !clipSummary || formType.value !== 'קליפ בת מצווה';
  };

  formType.addEventListener('change', updateSummary);
  send.addEventListener('click', () => {
    updateSummary(); // סוג הפנייה כבר עודכן ל"קליפ בת מצווה"
    if (!formDate.value) formDate.value = dateField.value.trim();
  });

  const renderStrip = (newest) => {
    const frames = chosen.map((scene, i) => {
      const frame = el('div', { className: 'frame', textContent: scene }, el('small', { textContent: i + 1 }));
      frame.style.setProperty('--c', colors[i % colors.length]);
      if (scene !== newest) frame.style.animation = 'none';
      return frame;
    });
    for (let i = frames.length; i < 6; i++) {
      frames.push(el('div', { className: 'frame is-empty', textContent: i === 0 ? 'כאן יתחיל הסרט' : '' }));
    }
    strip.replaceChildren(...frames);

    if (newest && strip.scrollWidth > strip.clientWidth) {
      const target = strip.children[chosen.indexOf(newest)];
      const delta = target.getBoundingClientRect().left - strip.getBoundingClientRect().left;
      strip.scrollBy({ left: delta - 20, behavior: 'smooth' });
    }

    counter.textContent = !chosen.length ? ''
      : chosen.length === 1 ? 'סצנה אחת על הסרט'
      : `${chosen.length} סצנות על הסרט${chosen.length >= 6 ? '. איזה קליפ!' : ''}`;
  };

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const scene = chip.textContent.trim();
      const on = chip.getAttribute('aria-pressed') !== 'true';
      chip.setAttribute('aria-pressed', String(on));
      if (on) chosen.push(scene); else chosen.splice(chosen.indexOf(scene), 1);
      renderStrip(on ? scene : null);
      updateSummary();
    });
  });

  [nameField, dateField].forEach((f) => f.addEventListener('input', updateSummary));
  document.querySelectorAll('input[name="vibe"]').forEach((r) => r.addEventListener('change', () => {
    vibeTouched = true;
    updateSummary();
  }));

  renderStrip(null);
  updateSummary();
}

/* ---------------- טופס יצירת קשר: שליחה למייל ---------------- */
function initContactForm() {
  const form = document.getElementById('contact-form');
  const error = document.getElementById('form-error');
  const success = document.getElementById('form-success');
  const button = document.getElementById('form-submit');
  const buttonLabel = button.querySelector('span');
  const field = (name) => form.elements.namedItem(name);
  const value = (name) => field(name).value.trim();

  const checks = [
    ['name', (v) => v.length > 0, 'חסר רק השם שלך :)'],
    ['phone', (v) => /^(0|972)\d{8,9}$/.test(v.replace(/\D/g, '')), 'צריך מספר טלפון תקין, כדי שאוכל לחזור אלייך'],
    ['email', (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'נראה שיש טעות בכתובת המייל'],
  ];

  form.addEventListener('input', (e) => {
    e.target.removeAttribute('aria-invalid');
    error.textContent = '';
    success.hidden = true;
  });

  /* אם השליחה נכשלה (למשל בגלל חסימת סינון), מציעים מייל מוכן וטלפון */
  const showFallback = (subject, body) => {
    const mail = el('a', {
      href: `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
      textContent: 'לשליחה מתוכנת המייל',
    });
    error.replaceChildren('השליחה מהאתר לא הצליחה. ', mail, ` או להתקשר: ${PHONE}`);
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled) return;

    for (const [name, isValid, message] of checks) {
      if (!isValid(value(name))) {
        error.textContent = message;
        field(name).setAttribute('aria-invalid', 'true');
        field(name).focus();
        return;
      }
    }

    const subject = `פנייה מהאתר: ${value('type')} - ${value('name')}`;
    const details = {
      'שם': value('name'),
      'טלפון': value('phone'),
      'במה מדובר': value('type'),
    };
    if (value('date')) details['תאריך'] = value('date');
    if (value('message')) details['הודעה'] = value('message');
    if (clipSummary && value('type') === 'קליפ בת מצווה') details['הקליפ שנבנה באתר'] = clipSummary;

    const botcheck = field('botcheck').checked;
    const email = value('email'); // כך "השב" במייל חוזר לשולחת
    const attempts = [
      { url: CONTACT_URL, body: { subject, email, botcheck, fields: details } },
      { url: SEND_URL, body: { access_key: ACCESS_KEY, subject, from_name: 'האתר של עטי גלזר', botcheck, ...details, ...(email ? { email } : {}) } },
    ];

    error.textContent = '';
    success.hidden = true;
    button.disabled = true;
    buttonLabel.textContent = 'שולחת...';

    const post = async ({ url, body }) => {
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), 15000);
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(body),
          signal: abort.signal,
        });
        const answer = await res.json();
        return res.ok && answer.success === true;
      } catch (err) {
        return false;
      } finally {
        clearTimeout(timer);
      }
    };

    let sent = false;
    for (const attempt of attempts) {
      if (await post(attempt)) { sent = true; break; }
    }

    if (sent) {
      form.reset();
      field('type').dispatchEvent(new Event('change')); // מסנכרן את תצוגת הקליפ המצורף
      success.hidden = false;
    } else {
      showFallback(subject, Object.entries(details).map(([k, v]) => `${k}: ${v}`).join('\n'));
    }
    button.disabled = false;
    buttonLabel.textContent = 'לשליחה לעטי';
  });
}

/* ---------------- הגדלת תמונה ---------------- */
function initLightbox() {
  const box = document.getElementById('lightbox');
  const big = box.querySelector('img');
  document.getElementById('wall').addEventListener('click', (e) => {
    const img = e.target.closest('button.polaroid-pic')?.querySelector('img');
    if (!img) return;
    big.src = img.src;
    big.alt = img.alt;
    box.showModal();
  });
  box.addEventListener('click', (e) => {
    if (e.target === box || e.target.closest('.lightbox-close')) box.close();
  });
}

/* מסתירה את הסרגל התחתון כשמגיעים לאזור יצירת הקשר, כדי לא לכסות את הטופס */
function initDock() {
  const dock = document.querySelector('.dock');
  if (!('IntersectionObserver' in window)) return;
  const visible = new Set();
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => (entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target)));
    dock.classList.toggle('is-hidden', visible.size > 0);
  });
  observer.observe(document.querySelector('.hero-actions'));
  observer.observe(document.getElementById('contact'));
  observer.observe(document.querySelector('.footer'));
}

function initReveal() {
  const items = document.querySelectorAll('[data-reveal]');
  if (!('IntersectionObserver' in window)) {
    items.forEach((n) => n.classList.add('is-in'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.08 });
  items.forEach((n) => observer.observe(n));
}
