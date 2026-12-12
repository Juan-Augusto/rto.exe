'use strict';
/*
 * Bootstrap. Loaded last: every other file has defined its globals by now.
 * Wires up the DOM, starts the loops and shows the title card.
 */

/* the stalker silhouette wears the face (eyes come from faces.js) */
$('#stalker .fc').innerHTML = faceSVG();

/* pupils follow the pointer */
setInterval(lookAt, 80);

/* typing: each completed snippet ships a ticket */
$('#typed').addEventListener('input', () => {
  if (!S || S.paused || S.over) return;
  updateTarget();
  if ($('#typed').value === S.target) {
    gain(6);
    S.tickets++;
    newTarget();
  }
});

/* game loop + periodic re-render for the countdown labels */
requestAnimationFrame(frame);
setInterval(() => {
  if (S) render();
}, 250);

/* clicks: every button in the game carries data-act */
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const a = b.dataset.act;
  if (a === 'nextday') {
    nextDay();
    return;
  }
  if (a === 'start' || a === 'restart') {
    startGame();
    return;
  }
  act(a, b.dataset.arg, b.dataset.arg2);
});

/* the flashlight follows the pointer over the desk */
$('#desk').addEventListener('pointermove', e => {
  const r = $('#desk').getBoundingClientRect();
  $('#dark').style.setProperty('--mx', (e.clientX - r.left) + 'px');
  $('#dark').style.setProperty('--my', (e.clientY - r.top) + 'px');
});

/* title card: press Begin to start day 1 */
showCard('<h1>RETURN TO OFFICE</h1><h2>a home-office horror <small style="color:var(--dim);font-size:12px">MVP v0.1</small></h2><div class=mail>Subject: Mandatory In-Person Attendance\n\nYour contract protects you from termination if you refuse.\nIt does not mention what the company may send to your house.</div><ul><li><b>Productivity is your life.</b> Hit 0 and the demon takes you.</li><li>Earn it: type tickets (Code), answer pings (Slack), catch bugs (Review).</li><li>Escape: Docs tab → apply → recruiter screen → technical → offer → resign. Job hunting drains productivity faster.</li><li>The demon scares and distracts. Use the house on the right.</li><li>Survive 7 days. Land the job.</li></ul><button class=big data-act=start>Begin Day 1</button>');
