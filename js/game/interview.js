'use strict';
/* Interview calls: recruiter screen (3 questions, need 2 right) and technical (4 questions, need 3). */

function startCall(id) {
  const l = S.leads.find(x => x.id === id);
  if (!l || S.call) return;
  const kind = l.stage === 'screen' ? 'screen' : 'tech';
  const bank = kind === 'screen' ? QS_SCREEN : QS_TECH, n = kind === 'screen' ? 3 : 4;
  const qs = shuffle(bank).slice(0, n).map(q => ({
    q: q.q,
    opts: shuffle(q.o.map((t, i) => ({ t, ok: i === 0 })))
  }));
  const tmax = kind === 'screen' ? 10 : 12;
  S.call = { l, kind, qs, i: 0, right: 0, tleft: tmax, tmax };
  log((kind === 'screen' ? '📞 Recruiter screen' : '🧠 Technical interview') + ' with ' + l.name + '. Do not blink.');
}

/* idx < 0 means the timer ran out */
function answer(idx) {
  const c = S.call;
  if (!c) return;
  const q = c.qs[c.i];
  if (idx >= 0 && q.opts[idx].ok) {
    c.right++;
    toast('Good answer', 'good');
  } else {
    toast(idx < 0 ? 'Time!' : 'Bad answer', 'bad');
  }
  c.i++;
  c.tleft = c.tmax;
  if (c.i >= c.qs.length) {
    const need = c.kind === 'screen' ? 2 : 3, pass = c.right >= need;
    S.call = null;
    if (pass) {
      if (c.kind === 'screen') {
        c.l.stage = 'techwait';
        c.l.at = S.now + rnd(6, 11);
        log('✅ ' + c.l.name + ': passed screen. They will schedule a technical.');
      } else {
        c.l.stage = 'offer';
        log('🎉 ' + c.l.name + ' sends an OFFER!');
        beep(880, .3, 'sine');
      }
    } else {
      c.l.stage = 'failed';
      log('❌ ' + c.l.name + ': "We went with another candidate."');
    }
  }
}
