const themeButton = document.querySelector('#tema');
const systemLight = matchMedia('(prefers-color-scheme: light)');
function renderTheme() {
  const current = preferredTheme || (systemLight.matches ? 'light' : 'dark');
  document.documentElement.dataset.theme = current;
  const label = current === 'dark' ? 'Activar tema claro' : 'Activar tema oscuro';
  themeButton.title = label;
  themeButton.setAttribute('aria-label', label);
  document.querySelector('meta[name="theme-color"]').content = current === 'dark' ? '#0a100e' : '#ffffff';
}
themeButton.addEventListener('click', () => {
  preferredTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('wildisol-theme', preferredTheme); } catch {}
  renderTheme();
});
systemLight.addEventListener('change', renderTheme);
renderTheme();

const menu = document.querySelector('#menu');
const nav = document.querySelector('#links');
const header = document.querySelector('header');
const form = document.querySelector('form');
const navLinks = [...nav.querySelectorAll('a'), header.querySelector('.cta')];
const sections = [...document.querySelectorAll('main section[id]')];

function toggleMenu(open) {
  nav.classList.toggle('visible', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  menu.textContent = open ? '×' : '☰';
}

menu.addEventListener('click', () => toggleMenu(!nav.classList.contains('visible')));
navLinks.forEach(link => link.addEventListener('click', () => toggleMenu(false)));
document.addEventListener('click', event => {
  if (!header.contains(event.target)) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('visible')) {
    toggleMenu(false);
    menu.focus();
  }
});
window.matchMedia('(max-width: 1140px)').addEventListener('change', () => toggleMenu(false));

function updateNavigation() {
  header.classList.toggle('scrolled', window.scrollY > 30);
  const scrollRange = document.documentElement.scrollHeight - window.innerHeight;
  const progress = scrollRange > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollRange)) : 0;
  header.style.setProperty('--reading-progress', String(progress));
  const marker = header.getBoundingClientRect().bottom + 60;
  let active = sections[0];
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= marker) active = section;
  }
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4) {
    active = sections[sections.length - 1];
  }
  for (const link of navLinks) {
    if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

let scrollPending = false;
function scheduleNavigation() {
  if (scrollPending) return;
  scrollPending = true;
  requestAnimationFrame(() => {
    updateNavigation();
    scrollPending = false;
  });
}
window.addEventListener('scroll', scheduleNavigation, { passive: true });
window.addEventListener('resize', scheduleNavigation);
updateNavigation();

const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
if ('IntersectionObserver' in window) {
  const revealTargets = document.querySelectorAll(
    '.intro, .sectores, .sector-cabecera > div, .sector-cabecera > p, .galeria, .sector-temas, #contacto > div, #contacto form'
  );
  const revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const element = entry.target;
      if (entry.isIntersecting) {
        element.classList.add('in-view');
      } else {
        // Reset only once the element has left the viewport. The next entry
        // begins from the edge it exited, whether scrolling up or down.
        const exitedAbove = entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0);
        element.classList.toggle('from-above', exitedAbove);
        element.classList.remove('in-view');
      }
    }
  }, { threshold: 0 });

  function configureReveals() {
    revealObserver.disconnect();
    for (const element of revealTargets) {
      element.classList.remove('reveal', 'in-view', 'from-above');
      if (motion.matches) continue;
      const rect = element.getBoundingClientRect();
      element.classList.add('reveal');
      element.classList.toggle('from-above', rect.bottom <= 0);
      element.classList.toggle('in-view', rect.bottom > 0 && rect.top < window.innerHeight);
      revealObserver.observe(element);
    }
  }

  configureReveals();
  motion.addEventListener('change', configureReveals);
}

document.querySelectorAll('.galeria').forEach(gallery => {
  const images = [...gallery.querySelectorAll('img')];
  const counter = gallery.querySelector('.contador');
  const caption = gallery.querySelector('.leyenda');
  const frame = gallery.querySelector('.marco');
  const rotation = gallery.querySelector('.rotacion');
  const [, previous, next] = gallery.querySelectorAll('button');
  const interval = 7000;
  let index = 0;
  let requestedIndex = 0;
  let requestId = 0;
  let timer = null;
  let animation = null;
  let visible = false;
  let hovering = false;
  let loading = false;
  let autoEnabled = !motion.matches;
  let rotationIntent = null;

  function updateCaption() {
    caption.textContent = images[index].alt;
    counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(images.length).padStart(2, '0')}`;
    gallery.style.setProperty('--slide-progress', String((index + 1) / images.length));
  }

  function canRotate() {
    return autoEnabled && visible && !hovering && !document.hidden;
  }

  function scheduleRotation() {
    clearTimeout(timer);
    timer = null;
    if (canRotate() && !loading) {
      timer = setTimeout(() => change(1, true), interval);
    }
  }

  function setAuto(enabled) {
    autoEnabled = enabled;
    rotation.setAttribute('aria-label', enabled ? 'Pausar galer\u00eda autom\u00e1tica' : 'Reproducir galer\u00eda autom\u00e1ticamente');
    rotation.querySelector('span').textContent = enabled ? '\u2161' : '\u25b6';
    counter.setAttribute('aria-live', enabled ? 'off' : 'polite');
    scheduleRotation();
  }

  function clearTransition() {
    const previousAnimation = animation;
    animation = null;
    if (previousAnimation) previousAnimation.cancel();
    images.forEach((image, position) => {
      image.hidden = position !== index;
      image.style.zIndex = '';
      image.removeAttribute('aria-hidden');
    });
  }

  function showImage(target) {
    if (target === index) return;
    clearTransition();
    const outgoing = images[index];
    const incoming = images[target];
    index = target;
    incoming.hidden = false;
    if (motion.matches || typeof incoming.animate !== 'function') {
      outgoing.hidden = true;
      return;
    }
    outgoing.setAttribute('aria-hidden', 'true');
    outgoing.style.zIndex = '0';
    incoming.style.zIndex = '1';
    const transition = incoming.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 1150,
      easing: 'cubic-bezier(.25,.46,.45,.94)',
      fill: 'both'
    });
    animation = transition;
    transition.finished.then(() => {
      if (animation === transition) clearTransition();
    }, () => {});
  }

  async function change(step, automatic = false) {
    if (automatic && !canRotate()) return;
    if (!automatic) setAuto(false);
    clearTimeout(timer);
    requestedIndex = (requestedIndex + step + images.length) % images.length;
    const id = ++requestId;
    const target = requestedIndex;
    const image = images[target];
    loading = true;
    image.loading = 'eager';
    frame.setAttribute('aria-busy', 'true');
    try {
      await image.decode();
      if (id !== requestId) return;
      if (!automatic || canRotate()) {
        showImage(target);
        updateCaption();
      } else {
        requestedIndex = index;
      }
    } catch (error) {
      if (id !== requestId) return;
      requestedIndex = index;
      if (!automatic) caption.textContent = 'No se pudo cargar la imagen. Intenta de nuevo.';
    } finally {
      if (id === requestId) {
        loading = false;
        frame.removeAttribute('aria-busy');
        scheduleRotation();
      }
    }
  }

  rotation.hidden = false;
  updateCaption();
  setAuto(autoEnabled);
  rotation.addEventListener('pointerdown', () => { rotationIntent = !autoEnabled; });
  rotation.addEventListener('pointercancel', () => { rotationIntent = null; });
  rotation.addEventListener('click', event => {
    const enabled = event.detail > 0 && rotationIntent !== null ? rotationIntent : !autoEnabled;
    rotationIntent = null;
    setAuto(enabled);
  });
  gallery.addEventListener('focusin', () => setAuto(false));
  gallery.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') {
      hovering = true;
      scheduleRotation();
    }
  });
  gallery.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') {
      hovering = false;
      scheduleRotation();
    }
  });
  document.addEventListener('visibilitychange', scheduleRotation);
  motion.addEventListener('change', event => {
    if (event.matches) {
      setAuto(false);
      clearTransition();
    }
  });

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting && entries[0].intersectionRatio >= 0.25;
      scheduleRotation();
    }, { threshold: 0.25 });
    observer.observe(gallery);
  } else {
    const checkVisibility = () => {
      const rect = gallery.getBoundingClientRect();
      const nowVisible = rect.bottom > 0 && rect.top < window.innerHeight;
      if (visible !== nowVisible) {
        visible = nowVisible;
        scheduleRotation();
      }
    };
    window.addEventListener('scroll', checkVisibility, { passive: true });
    window.addEventListener('resize', checkVisibility);
    checkVisibility();
  }

  previous.addEventListener('click', () => change(-1));
  next.addEventListener('click', () => change(1));
  gallery.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      change(event.key === 'ArrowRight' ? 1 : -1);
    }
  });

  let start = null;
  gallery.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  gallery.addEventListener('touchcancel', () => { start = null; }, { passive: true });
  gallery.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) change(dx < 0 ? 1 : -1);
  }, { passive: true });
});

document.querySelectorAll('[data-sector]').forEach(link => {
  link.addEventListener('click', () => { form.elements.sector.value = link.dataset.sector; });
});
form.addEventListener('submit', event => {
  event.preventDefault();
  const { nombre, sector, mensaje } = Object.fromEntries(new FormData(form));
  location.href = document.querySelector('#correo').href + '?subject=' + encodeURIComponent('Consulta sobre ' + sector)
    + '&body=' + encodeURIComponent(nombre + '\n' + sector + '\n' + mensaje);
});

// Los nueve fondos del cliente ya incluyen su propia firma.
function iniciarPortada() {
  const panel = document.querySelector('.paisaje');
  const original = panel.querySelector('.fondo');
  const firma = panel.querySelector('.firma');
  const controles = document.querySelector('.carrusel');
  const [anterior, siguiente, pausa] = controles.querySelectorAll('button');
  const fondos = [original, ...[4,2,5,7,3,6,1,8,9].map(numero => {
    const foto = new Image();
    foto.className = 'fondo';
    foto.alt = '';
    foto.dataset.src = 'assets/images/portada-' + numero + '.jpeg';
    return foto;
  })];
  let actual = 0, automatico = !motion.matches, visible = true, ocupado = false, timer;
  function programar() {
    clearTimeout(timer);
    if (automatico && visible && !document.hidden && !ocupado)
      timer = setTimeout(() => cambiar(1), 7000);
  }
  function reproducir(valor) {
    automatico = valor;
    pausa.classList.toggle('detenido', !valor);
    pausa.textContent = valor ? 'Ⅱ' : '▶';
    pausa.setAttribute('aria-label', valor ? 'Pausar fondos' : 'Reproducir fondos');
    programar();
  }
  async function cambiar(paso) {
    if (ocupado) return;
    ocupado = true;
    const destino = (actual + paso + fondos.length) % fondos.length;
    const foto = fondos[destino];
    try {
      if (!foto.src) foto.src = foto.dataset.src;
      await foto.decode();
      panel.insertBefore(foto, firma);
      firma.hidden = destino !== 0;
      if (!motion.matches && foto.animate) {
        await foto.animate([{opacity:0},{opacity:1}], {duration:800}).finished;
      }
      fondos[actual].remove();
      actual = destino;
    } catch {
      foto.remove();
      firma.hidden = actual !== 0;
      reproducir(false);
    } finally {
      ocupado = false;
      programar();
    }
  }
  anterior.onclick = () => { reproducir(false); cambiar(-1); };
  siguiente.onclick = () => { reproducir(false); cambiar(1); };
  pausa.onclick = () => reproducir(!automatico);
  motion.addEventListener('change', () => reproducir(!motion.matches));
  document.addEventListener('visibilitychange', programar);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      programar();
    }).observe(panel);
  }
  reproducir(automatico);
}
iniciarPortada();
