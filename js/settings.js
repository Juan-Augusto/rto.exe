/* Player settings shared by index.html and house.html: difficulty, mute, reduced scares.
   Saved in localStorage ('rtoSettings'). In the house, changes are relayed to the PC iframe (index.html?embed=1)
   over postMessage as {rto:1, type:'settings', s}. difficulty null = never chosen (the house keeps its own flags). */
(function (root) {
  const KEY = 'rtoSettings';
  const DIFFICULTIES = ['easy', 'normal', 'hard'];
  const S = { difficulty: null, mute: false, reducedScares: false };
  try { const saved = JSON.parse(localStorage.getItem(KEY) || '{}'); if (saved && typeof saved === 'object') Object.assign(S, saved); } catch (e) {}
  if (DIFFICULTIES.indexOf(S.difficulty) < 0) S.difficulty = null;
  S.mute = !!S.mute;
  S.reducedScares = !!S.reducedScares;

  const listeners = [];
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  const api = {
    DIFFICULTIES,
    get() { return Object.assign({}, S); },
    // patch: any of difficulty / mute / reducedScares; unknown values are ignored
    set(patch) {
      Object.keys(patch || {}).forEach(k => {
        if (!(k in S)) return;
        if (k === 'difficulty') { if (DIFFICULTIES.indexOf(patch[k]) >= 0) S[k] = patch[k]; }
        else S[k] = !!patch[k];
      });
      save();
      const snap = api.get();
      listeners.forEach(f => f(snap));
    },
    onChange(f) { listeners.push(f); }
  };
  root.RTOSettings = api;
})(window);
