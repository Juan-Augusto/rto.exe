/* Pause overlay (Esc) shared by index.html and house.html: Resume, Difficulty, Mute, Reduced scares.
   Reads and writes RTOSettings (js/settings.js). The owning page decides what Resume does and when to open it. */
(function (root) {
  const CSS = '#rto-pause{position:fixed;inset:0;z-index:150;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(5,6,9,.85);font:14px/1.45 ui-monospace,Consolas,Menlo,monospace;color:#d7deea}' +
    '#rto-pause[hidden]{display:none}' +
    '#rto-pause .rp-card{width:320px;max-width:100%;background:#151922;border:1px solid #2a3245;border-radius:10px;padding:22px 24px;box-shadow:0 10px 40px #000}' +
    '#rto-pause h2{margin:0 0 14px;letter-spacing:3px;color:#60a5fa;font-size:18px}' +
    '#rto-pause button{font:inherit;color:inherit;background:#1c2230;border:1px solid #2a3245;border-radius:6px;padding:6px 12px;cursor:pointer}' +
    '#rto-pause button:hover{border-color:#60a5fa}' +
    '#rto-pause button[aria-pressed=true]{background:#60a5fa;color:#000;border-color:#60a5fa}' +
    '#rto-pause .rp-main{width:100%;padding:10px;font-weight:700;margin-bottom:12px}' +
    '#rto-pause .rp-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid #2a3245}' +
    '#rto-pause .rp-seg{display:flex;gap:4px}' +
    '#rto-pause .rp-hint{margin:14px 0 0;color:#7d8aa3;font-size:12px}';

  function build() {
    if (!document.getElementById('rto-pause-css')) {
      const st = document.createElement('style'); st.id = 'rto-pause-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    const el = document.createElement('div');
    el.id = 'rto-pause'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Paused');
    el.innerHTML = '<div class="rp-card"><h2>PAUSED</h2>' +
      '<button class="rp-main" data-rp="resume">Resume</button>' +
      '<div class="rp-row"><span>Difficulty</span><span class="rp-seg">' +
        root.RTOSettings.DIFFICULTIES.map(d => '<button data-rp-diff="' + d + '">' + d + '</button>').join('') + '</span></div>' +
      '<div class="rp-row"><span>Mute</span><button data-rp="mute">Off</button></div>' +
      '<div class="rp-row"><span>Reduced scares</span><button data-rp="reduced">Off</button></div>' +
      '<p class="rp-hint">Esc resumes. Settings are saved in this browser.</p></div>';
    document.body.appendChild(el);
    return el;
  }

  root.RTOPause = {
    // onResume(): called when the player picks Resume; the page does the actual unpausing
    create(opts) {
      const el = build();
      const set = root.RTOSettings;
      function sync(s) {
        s = s || set.get();
        const diff = s.difficulty || 'normal';
        el.querySelectorAll('[data-rp-diff]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.rpDiff === diff)));
        const mute = el.querySelector('[data-rp="mute"]'), red = el.querySelector('[data-rp="reduced"]');
        mute.textContent = s.mute ? 'On' : 'Off'; mute.setAttribute('aria-pressed', String(!!s.mute));
        red.textContent = s.reducedScares ? 'On' : 'Off'; red.setAttribute('aria-pressed', String(!!s.reducedScares));
      }
      el.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.rp === 'resume') { if (opts && opts.onResume) opts.onResume(); return; }
        if (b.dataset.rpDiff) return set.set({ difficulty: b.dataset.rpDiff });
        if (b.dataset.rp === 'mute') return set.set({ mute: !set.get().mute });
        if (b.dataset.rp === 'reduced') return set.set({ reducedScares: !set.get().reducedScares });
      });
      set.onChange(sync);
      sync();
      return {
        el,
        open() { sync(); el.hidden = false; const r = el.querySelector('[data-rp="resume"]'); if (r) r.focus({ preventScroll: true }); },
        close() { el.hidden = true; },
        isOpen() { return !el.hidden; }
      };
    }
  };
})(window);
