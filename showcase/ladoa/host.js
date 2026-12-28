// Tauri host bridge. The shell calls __ladoaPtr(x, y) with the real cursor each frame and
// __ladoaHost(msg) with messages from the sidekick's brain (the gg-agent sidecar).
// The page answers through set_hot (click-through; set_hit_rects on Linux), set_typing (keyboard focus) and sidecar_send.
// A no-op outside Tauri.
(() => {
  const invoke = window.__TAURI__?.core?.invoke;
  if (!invoke) return;
  const send = (msg) => invoke('sidecar_send', { msg }).catch(() => {});
  const marks = { private: false, company: false }; // the marks under the orb (features 23 and 44)
  const typing = (on) => invoke('set_typing', { on }).catch(() => {});
  // Drawings (ink.js) talk to the sidecar (started, waits done, buttons, closed cards) and arm the shell's click watch.
  if (Ladoa.ink) { Ladoa.ink.send = send; Ladoa.ink.invoke = (cmd, args) => invoke(cmd, args).catch(() => {}); }
  window.__ladoaClick = (x, y) => Ladoa.ink?.click(x, y);

  // Local-only build: a change (the Dock moved, another screen) starts the frame loop again if it was stopped, so a
  // Sidekick resting at home moves to where home is now (core.js, agent.js).
  let safeWas = '';
  window.__ladoaSafe = (s) => { Ladoa.measure?.row('safe', +s?.top || 0, +s?.left || 0, +s?.bottom || 0, +s?.right || 0, +s?.ox || 0, +s?.oy || 0); Ladoa.setSafe?.(s); const now = JSON.stringify(s ?? null); if (now !== safeWas) { safeWas = now; Ladoa.wake?.(); } };
  // macOS: the voice helper can draw the cursor-form sidekick while it just follows the cursor (agent.js nativeStep,
  // voice/buddy.swift). Not available (helper not running, Linux): the page keeps drawing it.
  let buddyOff = /Mac/.test(navigator.platform) ? 0 : Infinity;
  const buddyGone = (ms) => { buddyOff = performance.now() + ms; Ladoa.buddy.onEvent?.({ state: 'gone' }); };
  Ladoa.buddy = {
    onEvent: null,
    available: () => performance.now() > buddyOff,
    show: (msg) => invoke('buddy', { msg: { ...msg, on: true } }).then((ok) => { if (!ok) buddyGone(10000); }, () => buddyGone(60000)),
    hide: () => invoke('buddy', { msg: { on: false } }).catch(() => {}),
  };
  window.__ladoaBuddy = (m) => { Ladoa.wake?.(); Ladoa.buddy.onEvent?.(m); };
  // handsBusy: Ladoa is acting in another app (it may take the real cursor), so clicks always go through.
  let hot = null, cursor = null, handsBusy = false;
  // Linux ("x11" or "wayland", set by the shell): clicks are let through by region instead (below).
  const LINUX = !!window.LADOA_LINUX;
  const setHot = (h) => { if (!LINUX && h !== hot) { hot = h; invoke('set_hot', { hot: h }).catch(() => { hot = null; }); } };
  window.__ladoaPtr = (x, y, t) => {
    if (!window.Ladoa?.ptr) return;
    cursor = [x, y];
    Ladoa.ink?.ptr(x, y);
    Ladoa.askBar?.ptr(x, y);
    const h = Ladoa.ptr(x, y, t);
    setHot(h && !handsBusy);
  };

  // Linux: click-through by region. On Wayland the cursor can't be followed over other apps, so instead of flipping
  // the whole window as the cursor comes and goes, the page says which rectangles take clicks (the Ladoa, its
  // bubbles, cards and buttons) and the shell makes them the window's input shape. X11 sessions work the same way.
  if (LINUX) {
    let sent = '', sentAt = 0;
    setInterval(() => {
      if (!window.Ladoa?.hitTest) return;
      const rects = [];
      const grown = (r) => rects.push(Math.floor(r[0]) - 8, Math.floor(r[1]) - 8, Math.ceil(r[2]) + 16, Math.ceil(r[3]) + 16);
      for (const r of Ladoa.inkRects?.() ?? []) grown(r);
      const card = Ladoa.panelRect?.();
      if (card) grown(card);
      const sendCard = Ladoa.sendCardRect?.();
      if (sendCard) grown(sendCard);
      const bar = Ladoa.askBarRect?.();
      if (bar) grown(bar);
      // Sampled a little past the canvas: hit areas can reach beyond what's drawn.
      const box = Ladoa.hitBox();
      if (box) rects.push(...Ladoa.hitRects(Ladoa.hitTest, [box[0] - 48, box[1] - 48, box[2] + 96, box[3] + 96]));
      const key = rects.join(','), now = performance.now();
      // Sent when it changes, and again every couple of seconds in case the window's shape was reset under it.
      if (key === sent && now - sentAt < 2000) return;
      sent = key; sentAt = now;
      invoke('set_hit_rects', { rects }).catch(() => { sent = ''; });
    }, 120);
  }

  let agent = null;
  const getAgent = () => (agent ??= Ladoa.tiles?.find((t) => t.creature?.agent)?.creature.agent ?? null);
  // Feature 21: the orb itself (orb.js), for what it shows that isn't a bubble: the microphone open, pi working, the day.
  const orb = () => Ladoa.tiles?.find((t) => t.creature?.agent)?.creature ?? null;

  // ---------- typing: an input bubble, or the field beside the cursor ----------
  // The bubble (API keys, Allow/Decline, the area follow-up): a real (invisible) input collects keys, so paste, IME
  // and key repeat all just work. Type to ask (m.bar) shows its own field beside the cursor instead (ask-bar.js).
  const field = document.createElement('input');
  Object.assign(field.style, { position: 'fixed', left: '0', top: '0', width: '1px', height: '1px', opacity: '0', pointerEvents: 'none' });
  field.setAttribute('aria-label', 'Message for Ladoa');
  field.autocomplete = 'off'; field.spellcheck = false;
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(field));
  if (document.body) document.body.appendChild(field);

  let ask = null;
  // MINI-1, M2 (the owner, 2026-12-20): a question is never answered by another one arriving. The one open is put
  // aside, unanswered, and shown again when the newer one closes. more: how many questions wait in the sidecar.
  const aside = [];
  let more = 0;
  const moreLine = () => (more === 1 ? 'One more question is waiting.' : more > 1 ? `${more} more questions are waiting.` : '');
  const showMore = () => {
    if (!ask?.choices) return;
    const line = moreLine();
    if (ask.h.waiting) ask.h.waiting(line);
    else ask.h.placeholder?.(line ? `${ask.text}\n${line}` : ask.text);
  };
  const bar = Ladoa.askBar;
  const focusField = () => { typing(true); setTimeout(() => (ask?.bar ? bar.focus() : field.focus()), 30); ask?.h.focus(true); };
  // Enter sends and Esc closes, in the bubble's hidden input and in the field (where Shift+Enter adds a line).
  const askKey = (e, text, lines = false) => {
    if (e.key === 'Enter' && !e.isComposing && !(lines && e.shiftKey)) { e.preventDefault(); finishAsk(text); }
    else if (e.key === 'Escape') { e.preventDefault(); finishAsk(null); }
  };
  // BROKEN M68 (the owner, 2026-12-27): a click or key already on its way when a question comes never answers it. Nothing
  // counts in its first half second, by the time the press was made, and each press left out starts the half second
  // again, so what he was typing elsewhere runs out first. A key held down never counts.
  const EARLY_MS = 500;
  let pointer = null; // the press under way: when it was made. None when a button is pressed without one (VoiceOver).
  const madeAt = (e) => { const t = performance.now(), s = Number(e?.timeStamp); return s > 0 && s < t ? s : t; };
  addEventListener('pointerdown', (e) => { pointer = { at: madeAt(e) }; }, true);
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { const p = pointer; setTimeout(() => { if (pointer === p) pointer = null; }, 50); }, true);
  const early = (at, again = true) => {
    if (at - ask.quiet >= EARLY_MS) return false;
    if (again) ask.quiet = performance.now();
    return true;
  };
  const clicked = (text) => { if (ask && !early(pointer?.at ?? performance.now())) finishAsk(text); };
  const finishAsk = (text) => {
    if (!ask) return;
    const { id, h, label } = ask;
    ask = null;
    if (label != null) field.setAttribute('aria-label', label);
    field.blur(); field.value = '';
    typing(false);
    h.close();
    if (id) send({ type: 'answer', id, text });
    if (aside.length && !ask) openAsk({ ...aside.pop(), ack: false });
  };
  const putAside = () => {
    const { h, label, m } = ask;
    ask = null;
    if (label != null) field.setAttribute('aria-label', label);
    field.blur(); field.value = '';
    h.close();
    if (m?.id != null) aside.push(m);
  };
  const openAsk = (m) => {
    const a = getAgent();
    if (!a) return;
    if (ask) putAside();
    if (m.bar && bar && !m.mask && !m.choices) {
      // What it's saying stays up while you type: only what's sent interrupts it.
      ask = { m, id: m.id, bar: true, h: { close: () => bar.close(), focus() {} }, choices: null, sel: -1, label: null };
      bar.open({
        placeholder: m.prompt || m.placeholder || '', label: field.getAttribute('aria-label'), cursor,
        onKey: (e) => askKey(e, bar.value, true), onPress: focusField, onLeft: () => finishAsk(null),
      });
      focusField();
      return;
    }
    endTalk();
    field.value = '';
    field.type = m.mask ? 'password' : 'text';
    // The question goes in the placeholder, so the bubble reads "Paste your API key…" until you type.
    const question = m.prompt || m.placeholder || '';
    // A yes/no: Allow answers yes, any other button no. The field only takes keys then (Y, N, Tab, arrows, Enter).
    const choices = Array.isArray(m.choices) && m.choices.length ? m.choices.map(String) : null;
    // Local-only build: a question between two things (m.second): the second button answers with that, not with a no.
    // Feature 25: a check-in's third button (m.third) answers with that.
    const second = choices && typeof m.second === 'string' && m.second ? m.second : null;
    const third = second && typeof m.third === 'string' && m.third ? m.third : null;
    // Local-only build (the owner, 2026-11-29): a fourth (m.fourth), for "which one?" with three titles and "None of these".
    const fourth = third && typeof m.fourth === 'string' && m.fourth ? m.fourth : null;
    const pick = (i) => (i === 0 ? 'yes' : i === 1 && second ? second : i === 2 && third ? third : i === 3 && fourth ? fourth : null);
    // Feature 21, part b: pi's Send bubble in the artboard's layout (send-card.js); the same answers and keys.
    const sendCard = choices && m.send && typeof m.send === 'object' && Ladoa.sendCard ? m.send : null;
    const autoFrom = performance.now(), autoMs = sendCard ? Math.max(0, Number(sendCard.auto) || 0) * 1000 : 0;
    const timer = () => (autoMs ? { auto: true, total: autoMs, left: autoMs - (performance.now() - autoFrom) } : answerWin ? { total: answerWin.total, left: answerWin.end - performance.now() } : null);
    const h = sendCard
      ? Ladoa.sendCard.open(sendCard, { labels: choices, onChoose: (i) => clicked(pick(i)), timer, near: near() })
      : a.prompt({ placeholder: question, mask: m.mask, onPress: focusField, choices, onChoose: (i) => clicked(pick(i)) });
    const mine = ask = { m, id: m.id, h, card: !!sendCard, choices, sel: -1, label: null, pick, second, text: question, quiet: performance.now() };
    requestAnimationFrame(() => { mine.quiet = Math.max(mine.quiet, performance.now()); }); // from when it is drawn
    showMore();
    if (m.ack) requestAnimationFrame(() => send({ type: 'ask_shown', id: m.id })); // round 3, item 2: drawn, before its question is said
    if (choices) { ask.label = field.getAttribute('aria-label'); field.setAttribute('aria-label', second ? `${question} Press Tab to choose and Enter to confirm, or N for neither.` : `${question} Press Y to allow or N to decline.`); }
    focusField();
  };
  // The bubble draws the caret where the field has it, so moving back to fix a word shows where typing goes.
  const syncField = () => ask && !ask.bar && !ask.choices && ask.h.set(field.value, field.selectionDirection === 'backward' ? field.selectionStart : field.selectionEnd);
  field.addEventListener('input', syncField);
  field.addEventListener('select', syncField);
  field.addEventListener('keyup', syncField);
  field.addEventListener('keydown', (e) => {
    if (!ask || ask.bar) return;
    if (ask.choices) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
      e.preventDefault();
      if (e.repeat || early(madeAt(e))) return;
      const n = ask.choices.length, key = e.key.toLowerCase();
      if (key === 'y' && !ask.second) finishAsk('yes');
      else if (key === 'n' || key === 'escape') finishAsk(null);
      else if (key === 'tab' || key === 'arrowright' || key === 'arrowleft') {
        const back = key === 'arrowleft' || (key === 'tab' && e.shiftKey);
        ask.sel = ask.sel < 0 ? (back ? n - 1 : 0) : (ask.sel + (back ? n - 1 : 1)) % n;
        ask.h.select(ask.sel);
      } else if ((key === 'enter' || key === ' ') && ask.sel >= 0) finishAsk(ask.pick(ask.sel));
      return;
    }
    if ((e.key === 'Enter' || e.key === 'Escape') && (e.repeat || early(madeAt(e), false))) { e.preventDefault(); return; }
    setTimeout(syncField, 0); // arrows, Home and End move the caret without an input event
    askKey(e, field.value);
  });
  field.addEventListener('blur', () => ask?.h.focus(false));

  // ---------- agent events -> body language ----------
  let speech = null, thought = null, nextMood = null, listen = null, heard = null, responding = false;
  // waveTurn: a spoken question whose "thinking" shows as dots beside the cursor (macOS), so the Sidekick
  // shows no thought cloud of its own. research: this turn's answer broke down into points, so it goes on the card.
  let hearing = false; // a voice take is open (the mic is on), so Esc can cancel it
  let waveTurn = false, research = false, heardText = false, spoken = '', fromWeb = false;
  // An answer that turns into points (or cites sources) reads better on the card than in a bubble.
  const LISTY = /\n\s*(?:[-*•]|\d+[.)])\s+\S|\n\s*sources?\s*:/i;
  const panel = () => {
    const p = Ladoa.panel;
    if (p && !p.onLink) p.onLink = (url) => send({ type: 'open_link', url });
    return p;
  };
  // The card opens just past the cursor and the Sidekick beside it.
  const near = () => (cursor ? { cursor, buddy: getAgent()?.pos } : null);
  const webStatus = (anim) => (anim.variant === 'fetch' && anim.detail ? `Reading ${anim.detail}` : 'Searching the web');
  const jobs = [];
  let current = null;
  const MOODS = { hype: 'happy', wave: 'happy', upset: 'annoyed', remind: 'concerned', motivate: 'determined' };
  const endTalk = () => { speech?.end(); thought?.end(); speech = thought = null; };
  // Auto-listen: a spoken question answered with a question. Once the bubble has typed it out and the voice has said
  // it, and a short pause, the mic opens hands-free. Anything the user does first drops it.
  let autoListen = null;
  const dropAutoListen = () => { if (autoListen) { clearInterval(autoListen.t); autoListen = null; } };
  function waitThenListen(l) {
    dropAutoListen();
    const t0 = Date.now(), me = { quietAt: 0 };
    me.t = setInterval(() => {
      if (autoListen !== me) return;
      if (Date.now() - t0 > 90_000 || ask) return dropAutoListen();
      const done = !getAgent()?.typing() && (Ladoa.voiceOut ? Ladoa.voiceOut.finished(l.speech) : true);
      if (!done) { me.quietAt = 0; return; }
      me.quietAt ||= Date.now();
      if (Date.now() - me.quietAt < 400) return;
      dropAutoListen();
      send({ type: 'auto_listen', turn: l.turn });
    }, 100);
    autoListen = me;
  }

  async function playTools() {
    if (current) return;
    while (jobs.length) {
      // Falling behind (lots of quick parallel calls): skip ones that already finished.
      while (jobs.length > 2 && jobs[0].result !== undefined) jobs.shift();
      const job = jobs.shift(), a = getAgent();
      if (!a) break;
      current = job;
      job.h = a.tool(job.anim.tool, { variant: job.anim.variant, label: job.anim.label, detail: job.anim.detail, live: true, rect: job.target, rectName: job.targetName });
      if (job.image) job.h.state.image = job.image;
      if (job.result !== undefined) job.h.done(!job.result);
      await job.h.closed;
      current = null;
    }
  }
  const settle = (id, isError) => {
    const job = current?.id === id ? current : jobs.find((j) => j.id === id);
    if (!job) return;
    job.result = isError;
    job.h?.done(!isError);
  };

  // While a drawing plays, the rest of the answer (its last line, the end of the turn) waits for it, so the reply's
  // bubble doesn't ride along on the drawing cursor. Drawings themselves, and a new request or an error, never wait.
  let deferred = null;
  const PASS = new Set(['draw', 'ink_clear', 'ink_stale', 'start', 'error', 'tool_target', 'tool_image']);
  function onAgent(e) {
    if (e.type === 'start' || e.type === 'error') flushDeferred();
    if (deferred && !PASS.has(e.type)) { deferred.push(e); return; }
    if (!PASS.has(e.type) && ['text', 'done', 'emote', 'trail'].includes(e.type) && Ladoa.ink?.playing) {
      deferred = [e];
      // Never held for good, even if a drawing gets stuck.
      Promise.race([Ladoa.ink.whenIdle(), new Promise((r) => setTimeout(r, 150_000))]).then(flushDeferred);
      return;
    }
    agentEvent(e);
  }
  function flushDeferred() { const q = deferred; deferred = null; for (const e of q ?? []) agentEvent(e); }
  function agentEvent(e) {
    const a = getAgent();
    if (!a) return;
    switch (e.type) {
      case 'start':
        dropAutoListen();
        // A new request: no tool of an earlier one is still running, whatever was missed (a cut-off call). Its tag
        // ends instead of staying up, with this request's tags queued behind it.
        for (const j of [current, ...jobs]) if (j && j.result === undefined) { j.result = false; j.h?.done(true); }
        // Nor is it still working in another app, even if that work's end was missed.
        a.hand?.end();
        responding = true;
        heard = null;
        research = false; fromWeb = false; spoken = '';
        if (!listen?.open && !waveTurn) thought = a.think('', { stream: true });
        break;
      case 'thinking':
        if (speech || listen?.open || waveTurn || research) break;
        if (!thought) thought = a.think('', { stream: true, quiet: true });
        thought.append(e.text);
        break;
      case 'text': {
        if (listen?.open) break;
        if (research) {
          if (research === 'looking') { research = 'writing'; panel()?.status('Writing it up'); }
          panel()?.append(e.text);
          break;
        }
        if (speech && LISTY.test(spoken + e.text)) {
          // Move what's been said so far onto the card and carry on there.
          const so = (spoken + e.text).replace(/^\s+/, '');
          speech.end(); a.hush(); speech = null; spoken = '';
          research = 'writing';
          panel()?.open({ status: 'Writing it up', near: near() }).append(so);
          break;
        }
        let text = e.text;
        if (!speech) {
          // A fresh bubble never starts with the space that joins a follow-up turn.
          text = text.replace(/^\s+/, '');
          if (!text) break;
          // say() morphs an open thought cloud into the speech bubble, so drop the thought handle.
          thought = null;
          speech = a.say('', { stream: true, mood: nextMood });
          nextMood = null;
        }
        speech.append(text);
        spoken += text;
        break;
      }
      case 'tool':
        if (listen?.open) break;
        // Tools with nothing to show (listing commitments) don't interrupt the bubble.
        if (!e.anim) break;
        endTalk();
        // The web: just the task tag ("searching the web"), and the answer is said in the bubble. The card is for an
        // answer that breaks down into points (LISTY), not every lookup; one already open this turn says what it checks.
        if (e.anim.tool === 'web') {
          fromWeb = true;
          if (research) { research = 'looking'; panel()?.status(webStatus(e.anim)); break; }
        }
        jobs.push({ id: e.id, anim: e.anim }); playTools();
        break;
      case 'tool_end':
        settle(e.id, e.isError);
        break;
      // A drawing's next segment (beats with their places already on screen), or clearing what's drawn.
      case 'draw':
        endTalk();
        Ladoa.ink?.play(e);
        break;
      case 'ink_clear': Ladoa.ink?.clear(e); break;
      case 'ink_stale': Ladoa.ink?.stale(); break;
      case 'tool_target': {
        // The real window being captured, in global screen points → this overlay's coordinates.
        const job = current?.id === e.id ? current : jobs.find((j) => j.id === e.id);
        if (!job || !e.window?.bounds) break;
        const [x, y, w, h] = e.window.bounds, o = Ladoa.origin ?? { x: 0, y: 0 };
        const rect = [x - o.x, y - o.y, x - o.x + w, y - o.y + h];
        job.target = rect; job.targetName = e.window.app;
        job.h?.target(rect, e.window.app);
        break;
      }
      case 'tool_image': {
        // The shot it actually took: the screenshot prints it into its frame and onto the photo it carries back.
        const job = current?.id === e.id ? current : jobs.find((j) => j.id === e.id);
        if (!job || !e.src) break;
        const img = new Image();
        img.onload = () => { job.image = img; if (job.h?.state) job.h.state.image = img; };
        img.src = e.src;
        break;
      }
      // The parts of a "do this, then that" request, ticking off.
      case 'trail': a.cards?.trail(e); break;
      case 'emote':
        nextMood = MOODS[e.action] ?? null;
        break;
      case 'done':
        responding = false;
        if (research) panel()?.end(fromWeb ? 'From the web' : 'Answer');
        research = waveTurn = false;
        endTalk();
        if (e.listen) waitThenListen(e.listen);
        break;
      case 'error':
        dropAutoListen();
        responding = false;
        if (research) panel()?.fail(e.message);
        research = waveTurn = false;
        endTalk();
        for (const j of [current, ...jobs]) if (j && j.result === undefined) settle(j.id, true);
        a.say(e.message, { mood: 'concerned' });
        break;
    }
  }

  let answerWin = null; // the last answer window the sidecar asked for (feature 21)
  // ---------- voice (⌃⌥) ----------
  function onVoice(m) {
    const a = getAgent();
    if (!a) return;
    if ((m.type === 'state' && m.state !== 'listening') || m.type === 'final') hearing = false;
    if (m.type === 'state' && m.state === 'listening') {
      hearing = true;
      dropAutoListen();
      // Local-only build: a bubble with buttons (pi's Send bubble, a yes/no question) stays open while you talk, so
      // a spoken answer can settle it. It stays on screen as it is: the character doesn't step away and no
      // listening bubble takes its place, and clicking a button still works.
      // An answer window reopened after a phrase (m.again) is the same listening: no second sound.
      // Feature 21: opened by an answer window, the ring drains with the time left; by a clap or the talk keys
      // (no window, or a key press that took the window over), it is a full ring.
      orb()?.setHearing?.(true, m.window != null && answerWin?.id === m.window ? answerWin : null);
      if (ask?.choices) return;
      // The owner, 2026-11-28 20:17: the reply that asked him a question stays as it is while he answers (keep).
      if (a.keptOpen) return;
      if (ask) finishAsk(null);
      endTalk();
      heard = null;
      panel()?.close();
      // macOS: the listening shows as voice bars beside the cursor, so the sidekick steps away until it answers.
      if (m.wave) {
        waveTurn = true;
        thought?.end(); thought = null;
        if (a.visible) a.hide();
        return;
      }
      listen = a.listen({ placeholder: m.mode === 'handsfree' ? 'Listening… tap again to send' : 'Listening…' });
    } else if (m.type === 'partial') listen?.set(m.text);
    else if (m.type === 'level') { listen?.level(m.v); orb()?.setLevel?.(m.v); }
    else if (m.type === 'state' && m.state === 'processing') listen?.processing();
    else if (m.type === 'final') {
      heardText = true;
      // Keep what was heard on screen until the agent starts thinking.
      if (listen) { listen.set(m.text).processing(); heard = listen; listen = null; }
      orb()?.setHearing?.(false);
    } else if (m.type === 'state' && m.state === 'idle') {
      // Nothing was heard (or it was cancelled): no answer is coming for that talk.
      if (m.cancelled || !heardText) waveTurn = false;
      heardText = false;
      orb()?.setHearing?.(false);
      listen?.close(); listen = null;
      if (heard) { const h = heard; setTimeout(() => { if (heard === h) { h.close(); heard = null; } }, 4000); }
    }
  }

  // Moved to the screen the cursor is on: drop the sidekick from its old spot and hold messages until
  // the page has its new size and the cursor's new position, so it appears right beside the cursor.
  // MINI-1, BROKEN M10 (the owner, 2026-12-21): a question is never answered by the move; it is put aside, unanswered,
  // and shown again once the move is over, before the messages held meanwhile.
  let held = null;
  const flush = () => {
    if (!held) return;
    const q = held.q; clearTimeout(held.t); held = null;
    dispatchEvent(new Event('resize')); // the screen's scale may differ even when its size doesn't
    if (aside.length && !ask && getAgent()) openAsk({ ...aside.pop(), ack: false });
    for (const m of q) window.__ladoaHost(m);
  };
  window.__ladoaMoved = () => {
    dropAutoListen();
    const a = getAgent();
    if (ask) { putAside(); typing(false); }
    endTalk(); listen?.close(); listen = null;
    if (a?.visible) a.hide({ instant: true });
    if (held) return;
    held = { q: [], t: setTimeout(flush, 300) };
    addEventListener('resize', () => requestAnimationFrame(() => requestAnimationFrame(flush)), { once: true });
  };

  window.__ladoaHost = (m) => {
    Ladoa.wake?.(); // the frame loop naps while the sidekick is hidden
    if (typeof m?.kind === 'string') Ladoa.measure?.row('msg', m.kind); // Local-only build (feature 24, fix 6): its kind only
    // Local-only build: a mark asks when everything said so far has finished playing. The player answers once its last
    // sample has sounded (voice-out.js); the sidecar opens the microphone only on that answer, never on a guess.
    if (m.kind === 'speech' && m.mark && !Ladoa.voiceOut) { send({ type: 'speech_mark', mark: m.mark }); return; }
    if (m.kind === 'speech') { if (Ladoa.voiceOut && !Ladoa.voiceOut.onFirst) Ladoa.voiceOut.onFirst = () => send({ type: 'speech_first' }); /* feature 23: its first sound played */ if (Ladoa.voiceOut && !Ladoa.voiceOut.onMark) Ladoa.voiceOut.onMark = (mark, cut) => send({ type: 'speech_mark', mark, ...(cut ? { cut: true } : {}) }); Ladoa.voiceOut?.handle(m); return; } // plays on, even while it changes screens
    if (m.kind === 'stand') { standDown(m); return; } // Local-only build (feature 33): at once, even while it changes screens
    if (m.kind === 'queue') { for (const t of Ladoa.tiles ?? []) t.creature.setQueued?.(m.n); Ladoa.wake?.(); return; } // feature 31: the quiet queue's count
    if (m.kind === 'private' || m.kind === 'company') { // feature 23: private mode's mark; feature 44: company's, beside it
      marks[m.kind] = !!m.on;
      const mark = [marks.private && 'private', marks.company && 'company'].filter(Boolean).join(' · ');
      for (const t of Ladoa.tiles ?? []) t.creature.setMark?.(mark);
      Ladoa.wake?.(); return;
    }
    if (held) { held.q.push(m); return; }
    // Feature 21: the orb's size on screen in points (orb.size), pi working, and the working day with today's blocks.
    if (m.kind === 'orb') { orb()?.setSize?.(m.size); return; }
    if (m.kind === 'pi') { orb()?.setPi?.(m.on); return; }
    if (m.kind === 'dial') { orb()?.setDial?.(m); return; }
    // An answer window the sidecar has asked the microphone for (its id, the seconds it has left, its whole length):
    // the listening ring drains with the time left when that window's listening starts (onVoice).
    if (m.kind === 'keep') { getAgent()?.keepAsked?.(!!m.on); Ladoa.ink?.keepAsked?.(!!m.on); return; } // the owner, 2026-11-28 20:17: a card he was asked about stays
    if (m.kind === 'answer_window') { answerWin = { id: m.id, end: performance.now() + Math.max(0, Number(m.seconds) || 0) * 1000, total: Math.max(0, Number(m.total) || 0) * 1000 }; return; }
    // Local-only build: where it rests in its default and small sizes (the "home" setting; home.js, agent.js).
    if (m.kind === 'home') { getAgent()?.setHome?.(m.home); return; }
    if (!getAgent()) return;
    if (m.kind === 'hands') {
      // on/off: it is acting in another app. In between: where each step lands (global screen points) and when a
      // step takes the real cursor; the Sidekick hops there in its cursor form instead of chasing the cursor.
      const hand = getAgent().hand;
      if (m.step) {
        const [x, y, w, h] = m.step.bounds, o = Ladoa.origin ?? { x: 0, y: 0 }, px = x + w / 2 - o.x, py = y + h / 2 - o.y;
        // A spot on another display isn't this overlay's to show.
        if (px >= 0 && py >= 0 && px <= innerWidth && py <= innerHeight) { hand?.begin(); hand?.at(px, py); }
      } else if (m.borrow) hand?.begin();
      else { handsBusy = !!m.on; if (handsBusy) setHot(false); else hand?.end(); }
      return;
    }
    // Local-only build (feature 24, fix 6): this page replaces one that was at rest: no entrance, no greeting.
    if (m.kind === 'settle') { getAgent().settle?.({ spin: m.spin, hold: m.hold }); return; }
    if (m.kind === 'intro') { getAgent().intro(m.x, m.text); return; }
    if (m.kind === 'esc') { onEsc(); return; }
    if (m.kind === 'summon') {
      // ⌃⌥S toggles; the menu's Show Sidekick only ever shows.
      // BROKEN M76: a question in its bubble is closed as Esc closes it, never hidden while still open. The next one put
      // aside is shown then, so it isn't sent away.
      const a = getAgent();
      if (!m.show && a.visible && ask && !ask.bar && !ask.card) { if (early(performance.now())) return; finishAsk(null); if (ask) return; }
      if (m.show || !a.visible) a.show({ summoned: true });
      else a.hide({ dismiss: true }); // Local-only build: the key still sends it away, also from its home
      return;
    }
    if (m.kind === 'say') { if (!ask || ask.bar) getAgent().say(m.text, { mood: m.mood ?? null, tag: m.tag ?? null }); } // the field leaves the bubble free; feature 23: the local model's bubbles carry the tag "local"
    else if (m.kind === 'ask') openAsk(m);
    // Local-only build: the open question's text with its last line changed (Heard "…"). On screen only.
    else if (m.kind === 'ask_text') { if (ask && !ask.bar && ask.choices) { ask.text = m.text; ask.h.placeholder?.(m.text, m.heard); showMore(); } }
    else if (m.kind === 'ask_more') { more = Math.max(0, Number(m.n) || 0); showMore(); }
    else if (m.kind === 'cancel_ask') { const i = aside.findIndex((x) => x.id === m.id); if (i >= 0) aside.splice(i, 1); if (ask?.id === m.id) { ask.id = null; finishAsk(null); } }
    else if (m.kind === 'asker_gone') { aside.length = 0; more = 0; answerWin = null; if (ask) { ask.id = null; finishAsk(null); } } // BROKEN M76: from the shell, the sidecar that asked has stopped
    else if (m.kind === 'agent') onAgent(m.e);
    else if (m.kind === 'voice') onVoice(m);
    else if (m.kind === 'list') Ladoa.ink?.reminders(m);
    else if (m.kind === 'found') Ladoa.ink?.found(m); // feature 40: the card of found files
  };

  // ---------- local-only build (feature 33): stand down ----------
  // From the shell (the shortcut, the phrase) and from the sidecar. clear: what plays stops and what is on screen goes,
  // now: speech, a listening or heard bubble, the reply, a question (closed without an answer: the sidecar keeps what
  // must be kept), the card, the drawings and the list, the field. The character rests at home (hidden, it stays
  // hidden), in its stood-down look (10-dither.js) until on is false; a new page is told again by the sidecar.
  let stood = false;
  function standDown(m) {
    stood = !!m.on;
    for (const t of Ladoa.tiles ?? []) t.creature.setStood?.(stood);
    Ladoa.wake?.();
    if (!stood || !m.clear) return;
    dropAutoListen();
    Ladoa.voiceOut?.stop();
    aside.length = 0; more = 0; // the questions waiting are closed with it (answers.mjs)
    if (ask) { ask.id = null; finishAsk(null); }
    hearing = false; waveTurn = false; heardText = false; responding = false; deferred = null;
    endTalk(); listen?.close(); listen = null; heard?.close(); heard = null;
    // Round 4, E6 (BROKEN 21): nothing is left looking like listening. The orb's listening ring and its level go,
    // the answer window the sidecar asked for is forgotten (its ring would drain on after the microphone closed),
    // and anything held while the page moved screens is dropped instead of being played out after this.
    orb()?.setHearing?.(false);
    orb()?.setLevel?.(0);
    answerWin = null;
    if (held) { clearTimeout(held.t); held = null; }
    Ladoa.askBar?.close?.();
    for (const j of [current, ...jobs]) if (j && j.result === undefined) { j.result = false; j.h?.done(true); }
    jobs.length = 0;
    Ladoa.panel?.close();
    if (Ladoa.ink?.busy || Ladoa.ink?.reminding) { Ladoa.ink.clear({ all: true }); send({ type: 'ink_cleared' }); }
    const a = getAgent();
    if (!a) return;
    a.hush(); a.hand?.end();
    if (a.visible) a.hide();
  }
  Ladoa.stood = () => stood;

  // ---------- Esc ----------
  // While it's on screen, Esc stops an answer (and the voice), or sends it away when it's idle. The shell holds a
  // global Esc only meanwhile (other apps don't get Esc while it does), so this overlay says when it's up.
  // A drawing counts while it plays and while its marks are still on the screen (frames, loops: Esc is their only
  // way out once the Ladoa has gone). Cards left on screen have their own close button and don't hold Esc. The
  // reminders card does while it shows (it goes by itself in a few seconds).
  // A voice turn counts too: on macOS the sidekick steps away while the mic is on and until the answer shows.
  // Local-only build: resting at its home with nothing to say or do doesn't count, or Esc would be held all day.
  const up = () => !!((getAgent()?.visible && !getAgent()?.resting) || ask || Ladoa.panel?.isOpen || Ladoa.ink?.playing || Ladoa.ink?.loose || Ladoa.ink?.reminding || hearing || waveTurn || Ladoa.voiceOut?.playing());
  function onEsc() {
    dropAutoListen();
    const a = getAgent();
    if (!a || !up()) return;
    const soon = ask && !ask.bar && early(performance.now()); // BROKEN M68: on its way before the question: it stops what was going on, and the question stays
    if (ask && !soon) { finishAsk(null); return; }
    if (hearing) { hearing = false; send({ type: 'listen_cancel' }); return; }
    if (responding || Ladoa.voiceOut?.playing()) { send({ type: 'menu', id: 'stop' }); Ladoa.voiceOut?.stop(); return; }
    if (soon) return;
    // A drawing on screen: Esc takes it all away (and the sidecar forgets its parts).
    if (Ladoa.ink?.busy) { Ladoa.ink.clear({ all: true }); send({ type: 'ink_cleared' }); return; }
    if (Ladoa.panel?.isOpen) Ladoa.panel.close();
    endTalk(); listen?.close(); listen = null;
    if (a.visible) a.hide();
  }
  let escUp = null;
  // Local-only build (feature 24, fix 6): whether the page is at rest, said to the sidecar when it changes. At rest:
  // the character still on its home spot (not where it was dragged), nothing on screen (bubble, card, drawing, the
  // list, the field), nothing being played or heard, and nothing waiting in the page to be shown. Only then may the
  // sidecar have the page rebuilt (rebuild.mjs); keep is what the new page takes over (JARVIS's globe as it stands).
  let restWas = false;
  const atRest = () => {
    const a = getAgent();
    return !!(a?.atHome && Ladoa.rested?.() && !up() && !ask && !listen && !heard && !speech && !thought && !responding && !held && !deferred && !jobs.length && !current && !autoListen && !Ladoa.ink?.busy && !Ladoa.askBar?.isOpen);
  };
  setInterval(() => {
    const on = up();
    if (on !== escUp) { escUp = on; invoke('esc_watch', { on }).catch(() => { escUp = null; }); }
    const rest = atRest();
    if (rest !== restWas) { restWas = rest; send(rest ? { type: 'page_rest', on: true, keep: getAgent().keep } : { type: 'page_rest', on: false }); }
  }, 150);

  // Local-only build (feature 24, fix 6): the page tells the shell once it has drawn the character, and where (CSS px):
  // the first frame that painted it on screen, two display frames on, so it has been put on screen. During a rebuild
  // the shell closes the old windows then; otherwise it notes nothing. Measuring (measure.js) goes to the sidecar.
  if (Ladoa.measure) Ladoa.measure.send = send;
  window.__ladoaMeasure = (ms) => Ladoa.measure?.start(ms);
  let drawnAt = null;
  (Ladoa.frameHooks ??= []).push((f) => {
    if (drawnAt || !f.drew || !f.at || !['shown', 'in'].includes(f.presence)) return;
    drawnAt = f.at.slice();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      Ladoa.measure?.row('drawn', drawnAt[0], drawnAt[1]);
      invoke('page_drawn', { x: drawnAt[0], y: drawnAt[1] }).catch(() => {});
    }));
  });

  // Start hidden in auto mode and tell the brain we're listening. It replies with the sound setting,
  // and a greeting wave unless the setup guide is about to open.
  const ready = () => {
    const a = getAgent();
    if (!a) return setTimeout(ready, 150);
    a.setAuto(true);
    a.hide({ instant: true });
    send({ type: 'ui_ready' });
  };
  ready();
})();
