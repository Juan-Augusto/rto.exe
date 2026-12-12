'use strict';
/* DOM rendering: code target, header bars, tabs, slack, review, jobs, call panel, house panel. */

/* ---------- code view ---------- */

/* colour each character of the target: green = typed right, red = pending, black-on-red = wrong */
function updateTarget() {
  if (!S) return;
  const t = S.target, v = $('#typed').value;
  const glitch = S.scares.some(s => s.type === 'glitch');
  let n = 0;
  while (n < v.length && n < t.length && v[n] === t[n]) n++;
  let h = '';
  for (let i = 0; i < t.length; i++) {
    let ch = t[i];
    if (glitch && Math.random() < .18) ch = pick('█▓☠Ж҉ø§'.split(''));
    ch = ch.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    if (i < n) h += '<span class=g>' + ch + '</span>';
    else if (i === n && v.length > n) h += '<span class=b>' + ch + '</span>';
    else h += '<span class=r>' + ch + '</span>';
  }
  $('#target').innerHTML = h;
}

/* ---------- full render ---------- */

function render() {
  if (!S) return;
  const A = aggr();

  // header
  const h = 9 + Math.floor(S.t / DAY_LEN * 8);
  const m = Math.floor((S.t / DAY_LEN * 8 * 60) % 60);
  $('#day').textContent = 'Day ' + S.day + '/' + LAST_DAY + ' · ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  $('#pbar').style.width = clamp(S.P, 0, 100) + '%';
  $('#pval').textContent = Math.ceil(clamp(S.P, 0, 100));
  $('#ptrack').classList.toggle('low', S.P < 25);
  $('#abar').style.width = (A * 100) + '%';

  const act_ = S.leads.filter(l => ACTIVE.includes(l.stage));
  const best = ['offer', 'tech', 'techwait', 'screen', 'applied'].find(s => act_.some(l => l.stage === s));
  $('#offerStat').textContent = 'Pipeline: ' + act_.length + ' active' + (best ? ' · best: ' + STAGE[best][0] : '');

  // vignette + stalker
  $('#app').style.setProperty('--vo', (.12 + A * .35 + (S.scares.length * .1)).toFixed(2));
  $('#app').style.setProperty('--vig', (50 + S.scares.length * 40) + 'px');
  const prox = clamp(A * .6 + (1 - clamp(S.P, 0, 100) / 100) * .55 + S.scares.length * .08, 0, 1);
  const st = $('#stalker');
  st.style.opacity = (S.over || S.paused) ? 0 : (prox > .3 ? Math.min(.92, (prox - .3) * 1.5) : 0);
  st.style.left = (12 + prox * 38) + '%';
  st.style.transform = 'translateX(-50%) scale(' + (.55 + prox * .9).toFixed(2) + ')';
  const fo = (S.over || S.paused) ? 0 : clamp((prox - .45) * 2.2, 0, 1);
  $('#stalker .fc').style.opacity = fo;
  st.querySelectorAll('.e').forEach(e => e.style.opacity = 1 - fo);
  $('#app').classList.toggle('low', S.P < 30 && !S.over);
  drone(S.over || S.paused ? 0 : .015 + A * .05);
  $('#dark').classList.toggle('on', S.scares.some(s => s.type === 'lights'));

  // tabs
  const jobsBadge = act_.some(l => l.stage === 'screen' || l.stage === 'tech' || l.stage === 'offer') ? '<b class=badge>!</b>' : '';
  $('#tabs').innerHTML = [
    ['code', '💻 Code', ''],
    ['slack', '💬 Slack', S.pings.length ? '<b class=badge>' + S.pings.length + '</b>' : ''],
    ['review', '🔍 Review', ''],
    ['jobs', '📄 Docs (definitely work)', jobsBadge]
  ].map(t => '<button data-act=tab data-arg=' + t[0] + (S.tab === t[0] ? ' class=on' : '') + '>' + t[1] + t[2] + '</button>').join('');

  // slack
  $('#v-slack').innerHTML = '<h3>💬 Slack</h3>' + (S.pings.length
    ? S.pings.map(p => '<div class=ping><b>' + p.from + '</b><p>' + p.text + '</p><div class=ttl><i style="width:' + clamp((p.until - S.now) / p.ttl * 100, 0, 100) + '%"></i></div><div class=btns>' + p.opts.map(o => '<button data-act=slack data-arg=' + p.id + ' data-arg2=' + o.ok + '>' + o.t + '</button>').join('') + '</div></div>').join('')
    : '<div class=sub>No pings. Suspicious.</div>');

  // review
  const rv = S.review;
  $('#v-review').innerHTML = '<h3>🔍 Review PR #' + (400 + S.tickets) + '</h3><div class=sub>Click the buggy line. Wrong clicks cost productivity.</div><div class=code>' +
    rv.lines.map((l, i) => '<button data-act=review data-arg=' + i + '>' + l.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</button>').join('') +
    '</div>';

  // jobs
  let jh = '<h3>📄 Docs (definitely work)</h3><div class=sub>Applying only progresses while this tab is open. Productivity drains faster here. Boss may be watching.</div>';
  if (S.apply) jh += '<div>Tailoring cover letter for <b>' + S.apply.l.name + '</b>…</div><div class=prog><i style="width:' + S.apply.prog * 100 + '%"></i></div>';
  const full = act_.length >= 5;
  jh += '<h3 style="margin-top:6px">Open roles</h3>' + S.listings.map(l => '<div class=listing><div><b>' + l.name + '</b><br><span class=sub>' + l.role + ' · 100% remote · $' + l.pay + 'k</span></div><button data-act=apply data-arg=' + l.id + ((S.apply || full) ? ' disabled' : '') + '>Apply</button></div>').join('');
  jh += '<h3>Pipeline</h3>' + (S.leads.length
    ? S.leads.slice().reverse().map(l => {
      const st = STAGE[l.stage];
      let b = '';
      if (l.stage === 'screen' || l.stage === 'tech') b = '<button data-act=join data-arg=' + l.id + (S.call ? ' disabled' : '') + '>Join call (' + Math.max(0, Math.ceil(l.exp - S.now)) + 's)</button>';
      if (l.stage === 'offer') b = '<button data-act=accept data-arg=' + l.id + ' style="border-color:var(--ok);color:var(--ok)">Accept &amp; resign</button>';
      return '<div class=lead><div><b>' + l.name + '</b><br><span class="tag ' + st[1] + '">' + st[0] + '</span></div>' + b + '</div>';
    }).join('')
    : '<div class=sub>Nothing yet. Apply somewhere.</div>');
  $('#v-jobs').innerHTML = jh;

  // call overlay
  const cEl = $('#call');
  if (S.call) {
    const c = S.call, q = c.qs[c.i];
    cEl.hidden = false;
    cEl.innerHTML = '<div class=sub>' + (c.kind === 'screen' ? '📞 Recruiter screen' : '🧠 Technical') + ' · ' + c.l.name + ' · question ' + (c.i + 1) + '/' + c.qs.length + '</div><div class=q>' + q.q + '</div><div class=ttl style="width:min(560px,100%)"><i style="width:' + c.tleft / c.tmax * 100 + '%;background:var(--bad)"></i></div><div class=opts>' + q.opts.map((o, i) => '<button data-act=ans data-arg=' + i + '>' + o.t + '</button>').join('') + '</div>';
  } else {
    cEl.hidden = true;
  }

  // house panel: current scare prompts + defenses + demon log
  const ev = [];
  S.scares.forEach(s => {
    if (s.type === 'lights') ev.push('<button class=ev data-act=lamp>💡 Flip the lamp</button>');
    if (s.type === 'door') ev.push('<button class=ev data-act=door>🚪 Answer the door</button>');
    if (s.type === 'cat') ev.push('<button class=ev data-act=cat>🫖 Catch the mug!</button>');
    if (s.type === 'glitch') ev.push('<button class=ev data-act=exorcise>🔄 Restart the IDE</button>');
    if (s.type === 'whisper') ev.push('<div class="sub" style="color:var(--bad)">🗣 Whispers… (headphones!)</div>');
    if (s.type === 'face') ev.push('<div class="sub" style="color:var(--bad)">👹 FACE — click it!</div>');
    if (s.type === 'fake') ev.push('<div class="sub" style="color:var(--bad)">💬 Suspicious message. Dismiss it.</div>');
  });
  const hpOn = S.now < S.hpUntil, hpCD = Math.ceil(S.hpCD - S.now), sa = S.now < S.saltUntil;
  const cOn = coffeeOn(), crash = S.now < S.crashUntil && !cOn;
  const whisper = S.scares.some(s => s.type === 'whisper');
  $('#room').innerHTML = '<h4>🏠 Your house</h4>' +
    '<div>' + (ev.length ? ev.join('') : '<div class=sub>All quiet… for now.</div>') + '</div>' +
    '<h4>Defenses</h4>' +
    '<button data-act=salt' + (S.salt < 1 || sa ? ' disabled' : '') + '>🧂 Salt ring (' + S.salt + ') ' + (sa ? '· active ' + Math.ceil(S.saltUntil - S.now) + 's' : '· blocks scares 15s') + '</button>' +
    '<button data-act=duck' + (S.duckLeft < 1 || S.duckArmed ? ' disabled' : '') + '>🦆 Rubber duck ' + (S.duckArmed ? '· armed' : '(' + S.duckLeft + ') · absorbs 1 scare') + '</button>' +
    '<button data-act=coffee class="' + (cOn ? '' : '') + '"' + (S.now < S.crashUntil ? ' disabled' : '') + '>☕ Coffee ' + (cOn ? '· buzzing ' + Math.ceil(S.coffeeUntil - S.now) + 's' : crash ? '· crashing ' + Math.ceil(S.crashUntil - S.now) + 's' : '· gains ×1.4, then crash') + '</button>' +
    '<button data-act=hp' + (whisper && !hpOn ? ' class=glow' : '') + (S.now < S.hpCD ? ' disabled' : '') + '>🎧 Headphones ' + (hpOn ? '· on ' + Math.ceil(S.hpUntil - S.now) + 's' : hpCD > 0 ? '· cooldown ' + hpCD + 's' : '· block whispers 20s') + '</button>' +
    '<h4>Demon log</h4><div id=log>' + S.log.map(l => '<div>' + l.replace(/</g, '&lt;') + '</div>').join('') + '</div>';
}
