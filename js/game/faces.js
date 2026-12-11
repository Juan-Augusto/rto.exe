'use strict';
/*
 * Visuals for scares: the uncanny face SVG, eyes in the dark, floating text,
 * the screen flash, and the ghostly "manager" message card.
 */

/* uncanny face: almost-human, asymmetric, eyes too wide, pinprick pupils, too many teeth */
function faceSVG() {
  return '<svg class="dface" viewBox="0 0 200 260" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="100" cy="132" rx="72" ry="104" fill="url(#dfSkin)"/>' +
    '<ellipse cx="62" cy="117" rx="25" ry="20" fill="#1a120c" opacity=".4"/><ellipse cx="140" cy="120" rx="27" ry="21" fill="#1a120c" opacity=".4"/>' +
    '<ellipse cx="62" cy="116" rx="21" ry="16" fill="#f3eee4"/><ellipse cx="140" cy="119" rx="23" ry="17" fill="#f3eee4"/>' +
    '<path d="M44 112l10 2M50 124l9-4M152 110l-9 4M156 124l-10-3M80 114l-8 1" stroke="#b04a4a" stroke-width=".8" opacity=".6" fill="none"/>' +
    '<circle class="pupil" cx="62" cy="116" r="4.2" fill="#000"/><circle class="pupil" cx="140" cy="119" r="4.6" fill="#000"/>' +
    '<ellipse class="lid l" cx="62" cy="116" rx="25" ry="20" fill="#d5c8b4"/><ellipse class="lid r" cx="140" cy="119" rx="27" ry="21" fill="#d2c4af"/>' +
    '<ellipse cx="96" cy="160" rx="2.2" ry="4" fill="#5a4c40" opacity=".8"/><ellipse cx="106" cy="160" rx="2.2" ry="4" fill="#5a4c40" opacity=".8"/>' +
    '<path d="M36 170Q30 190 44 204M166 168Q172 190 158 202" stroke="#6b5d52" stroke-width="1.5" fill="none" opacity=".7"/>' +
    '<g class="mouth"><g class="jaw"><path d="M42 178Q100 214 160 176Q100 252 42 178Z" fill="#1a0505"/>' +
    '<path d="M60 188Q100 217 146 186" stroke="#f4efe6" stroke-width="7" fill="none" stroke-dasharray="2.6 1.4"/>' +
    '<path d="M62 186Q100 236 144 185" stroke="#f4efe6" stroke-width="6" fill="none" stroke-dasharray="2.6 1.4"/></g></g></svg>';
}

/* pupils follow the pointer */
let MX = innerWidth / 2, MY = innerHeight / 2;
document.addEventListener('pointermove', e => {
  MX = e.clientX;
  MY = e.clientY;
});

function lookAt() {
  document.querySelectorAll('.dface').forEach(svg => {
    const r = svg.getBoundingClientRect();
    if (!r.width) return;
    const sc = r.width / 200;
    svg.querySelectorAll('.pupil').forEach(p => {
      const cx = r.left + (+p.getAttribute('cx')) * sc, cy = r.top + (+p.getAttribute('cy')) * sc;
      const dx = MX - cx, dy = MY - cy, d = Math.hypot(dx, dy) || 1, m = Math.min(7, d / 40);
      p.style.transform = 'translate(' + (dx / d * m) + 'px,' + (dy / d * m) + 'px)';
    });
  });
}

/* a face peeks in from the screen edge (replaces the eyes sometimes once aggression is high) */
function peek() {
  const d = document.createElement('div');
  d.className = 'peek';
  d.innerHTML = faceSVG();
  const r = $('#desk').getBoundingClientRect();
  d.style.left = Math.random() < .5 ? '-6px' : (r.width - 66) + 'px';
  d.style.top = rnd(120, Math.max(140, r.height - 160)) + 'px';
  $('#deskfx').appendChild(d);
  setTimeout(() => d.remove(), 3100);
}

/* a pair of red eyes in the dark */
function eyes() {
  if (aggr() > .5 && Math.random() < .35) {
    peek();
    return;
  }
  const d = document.createElement('div');
  d.className = 'eyes';
  const r = $('#desk').getBoundingClientRect();
  d.style.left = rnd(10, Math.max(20, r.width - 50)) + 'px';
  d.style.top = rnd(70, Math.max(90, r.height - 30)) + 'px';
  d.innerHTML = '<i></i><i></i>';
  $('#deskfx').appendChild(d);
  setTimeout(() => d.remove(), 3100);
}

function floatText(t) {
  const d = document.createElement('div');
  d.className = 'ftxt';
  d.textContent = t;
  const r = $('#desk').getBoundingClientRect();
  d.style.left = rnd(30, Math.max(60, r.width - 340)) + 'px';
  d.style.top = rnd(80, Math.max(100, r.height - 100)) + 'px';
  $('#deskfx').appendChild(d);
  setTimeout(() => d.remove(), 4000);
}

/* full-screen flash; g = show the face, loud = add noise */
function jumpscare(g, loud) {
  const f = $('#flash');
  f.innerHTML = g ? faceSVG() : '';
  f.className = 'show';
  if (loud) {
    noise(.45, .3);
    beep(40, .5, 'sawtooth', .15);
  }
  setTimeout(() => f.className = '', 380);
}

function shake() {
  const a = $('#app');
  a.classList.remove('shake');
  void a.offsetWidth;
  a.classList.add('shake');
  setTimeout(() => a.classList.remove('shake'), 450);
}

/* a face scare: clickable on the desk; clicking it banishes the scare */
function makeFace(sc) {
  const d = document.createElement('div');
  d.className = 'face';
  d.innerHTML = faceSVG();
  d.style.width = '150px';
  d.dataset.act = 'banish';
  d.dataset.arg = sc.id;
  const r = $('#desk').getBoundingClientRect();
  d.style.left = rnd(40, Math.max(60, r.width - 160)) + 'px';
  d.style.top = rnd(80, Math.max(100, r.height - 180)) + 'px';
  $('#deskfx').appendChild(d);
  sc.el = d;
}

/* a fake "manager" message: dismiss it or reply and lose productivity */
function makeFake(sc) {
  const d = document.createElement('div');
  d.className = 'fake';
  d.innerHTML = '<button class=x data-act=fakeno data-arg=' + sc.id + '>✕</button><b>💬 Manager (verified ✓)</b><p>"Hey! Quick thing — come in tomorrow 😊 we saved you a desk. Reply to confirm."</p><button data-act=fakereply data-arg=' + sc.id + '>Reply: confirm</button>';
  $('#deskfx').appendChild(d);
  sc.el = d;
}
