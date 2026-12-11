'use strict';
/* End cards: death, escape (offer accepted), end of the week, and the overnight day change. */

function showCard(html) {
  const o = $('#overlay');
  o.innerHTML = '<div class=card>' + html + '</div>';
  o.hidden = false;
}

function lose() {
  S.over = true;
  clearFx();
  beep(55, 1.2);
  showCard('<h1>YOU DIED</h1><h2>Productivity: 0</h2><p>' + pick(DEATHS) + '</p><p class=sub>Day ' + S.day + ' · ' + S.tickets + ' lines shipped</p><button class="big" data-act=restart>Try again</button>');
}

function win() {
  S.over = true;
  clearFx();
  beep(880, .5, 'sine');
  if (EMBED) {
    // inside house.html the win goes to the 3D page via post(); the card only offers "close the laptop"
    showCard('<h1 style="color:var(--ok)">OFFER ACCEPTED</h1><h2>Resignation sent.</h2><p>You email HR: "Effective immediately. Remote. Per my last email."</p><p>The contract is void. The lights in the house start to flicker. Something just noticed.</p><p class=sub>Day ' + S.day + '</p><button class="big" data-act=won style="background:var(--ok);border-color:var(--ok);color:#000">Close the laptop</button>');
    return;
  }
  showCard('<h1 style="color:var(--ok)">YOU ESCAPED</h1><h2>Offer accepted. Resignation sent.</h2><p>You email HR: "Effective immediately. Remote. Per my last email."</p><p>The demon\'s contract is void. It slumps, takes off its lanyard, and quietly applies to Globex Remote. Survived in ' + S.day + ' day' + (S.day > 1 ? 's' : '') + '.</p><p class=sub>Epilogue: your new company\'s all-hands starts with "we are excited to announce... a summoning"</p><button class="big" data-act=restart style="background:var(--ok);border-color:var(--ok);color:#000">Play again</button>');
}

/* end of a day: either the week is over, or show the HR mail and the next-day button */
function endDay() {
  S.paused = true;
  clearFx();
  if (S.day >= LAST_DAY) {
    S.over = true;
    showCard('<h1>MONDAY</h1><h2>RTO takes effect.</h2><p>You survived the week but never found a new job. You show up to the office. Your desk is waiting. The demon is wearing a name badge. Your new manager.</p><p class=sub>Ending: "Per Our Policy"</p><button class="big" data-act=restart>Try again</button>');
    return;
  }
  const mail = HR[Math.min(S.day - 1, HR.length - 1)];
  showCard('<h2>🌙 Day ' + S.day + ' survived</h2><div class=mail>' + mail.replace(/</g, '&lt;') + '</div><ul><li>+20 productivity (sleep, sort of)</li><li>+1 salt</li><li>Rubber duck refilled</li><li>Demon rage rises</li></ul><button class=big data-act=nextday>Day ' + (S.day + 1) + '</button>');
}

/* start the next day: partial recovery, consumables reset, cooldowns cleared */
function nextDay() {
  S.day++;
  S.t = 0;
  S.P = Math.min(100, S.P + 20);
  S.salt++;
  S.duckLeft = 1;
  S.duckArmed = false;
  S.coffeeUntil = S.crashUntil = S.hpUntil = S.hpCD = S.saltUntil = 0;
  S.nextScare = 10;
  S.nextPing = 3;
  S.pings = [];
  log('☀ Day ' + S.day + '. The demon cracked its knuckles overnight.');
  $('#overlay').hidden = true;
  S.paused = false;
  dirty = true;
  render();
  if (S.tab === 'code') $('#typed').focus();
}
