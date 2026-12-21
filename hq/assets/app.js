// The page: reads the public feed every 15 seconds and shows it. Every word and number on screen comes from the feed
// or is computed from it here. Feed text is only ever set as text, never as markup.
import { makeScene, tiltColour, lean, css } from "./scene.js";

const FEED = "https://cnaxcqiuwibsswfjjpko.supabase.co/functions/v1/feed/enterprise";
const EVERY = 15, OLD = 150, DAY = 86400; // seconds
const $ = id => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)"), night = matchMedia("(prefers-color-scheme: dark)");
const wide = matchMedia("(min-width: 1080px)"), FIRST = wide.matches ? 12 : 6; // messages shown before the reader asks for more
const state = { snap: null, seen: null, reach: null, goal: location.hash.slice(1), who: null, only: null, shown: FIRST, known: new Set(), fresh: false };

// Small helpers

const store = {
  get(key) { try { return localStorage.getItem(`daliesk.${key}`); } catch { return null; } }, // storage can be blocked; the page works without it
  set(key, value) { try { localStorage.setItem(`daliesk.${key}`, value); } catch { /* storage is full or blocked: nothing is remembered */ } },
};
function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : v);
  }
  node.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
  return node;
}
/** Keeps one child per key, so that focus and opened texts survive an update. */
function keep(parent, items, key, make, update) {
  const old = new Map([...parent.children].map(c => [c.dataset.key, c]));
  items.forEach((item, i) => {
    const k = String(key(item));
    let node = old.get(k);
    if (!node) { node = make(item); node.dataset.key = k; }
    old.delete(k);
    update?.(node, item, i);
    if (parent.children[i] !== node) parent.insertBefore(node, parent.children[i] ?? null);
  });
  old.forEach(node => node.remove());
}
const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const list = v => Array.isArray(v) ? v : [];
const number = v => typeof v === "number" && Number.isFinite(v) ? v : null;
const time = at => { const t = Date.parse(at); return Number.isFinite(t) ? t : null; };

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const count = (n, one, many = `${one}s`) => `${WORDS[n] ?? n.toLocaleString("en")} ${n === 1 ? one : many}`;
function span(seconds, short = false) {
  const s = Math.max(0, seconds), [n, unit] = s < 60 ? [Math.round(s), "second"] : s < 3600 ? [Math.floor(s / 60), "minute"] : s < DAY ? [Math.floor(s / 3600), "hour"] : [Math.floor(s / DAY), "day"];
  return short ? `${n} ${{ second: "s", minute: "min", hour: "h", day: n === 1 ? "day" : "days" }[unit]}` : `${n} ${unit}${n === 1 ? "" : "s"}`;
}
const ago = at => (Date.now() - time(at)) / 1000;
const clock = at => {
  const d = new Date(at), day = d.toDateString() === new Date().toDateString();
  return d.toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", ...(day ? {} : { day: "numeric", month: "short" }) });
};
const moment = (at, short = true) => el("time", { datetime: at, "data-ago": short ? "short" : "long", title: clock(at) }, sayAgo(at, short));
const sayAgo = (at, short) => time(at) === null ? "" : ago(at) < 45 ? "just now" : `${span(ago(at), short)}${short ? "" : " ago"}`;

function digits(score) {
  const values = [score.start, score.now, ...post(score)].map(number).filter(v => v !== null), range = Math.max(...values) - Math.min(...values);
  if (values.every(Number.isInteger)) return 0;
  return values.length < 2 || !range ? 4 : Math.min(6, Math.max(2, Math.ceil(-Math.log10(range)) + 2));
}
/** A score as text, with as many decimals as it takes to see the race. */
const figure = (v, score) => [score.start, score.now].some(o => number(o) !== null) ? v.toFixed(digits(score)) : String(+v.toFixed(4)); // one number alone keeps its own decimals
/** The line to reach: the rival, or our own target while the rival is unknown or no further than where we began. */
function post(score) {
  const lines = [[number(score.rival?.value), score.rival?.name ?? "Rival"], [number(score.target), "Our target"]].filter(([v]) => v !== null);
  return lines.find(([v]) => v !== number(score.start)) ?? lines[0] ?? [null, null];
}
/** How much of the distance from the start to the rival is covered: 0 at the start, 1 level with the rival. */
function way(score) {
  const start = number(score.start), now = number(score.now), [end] = post(score);
  return start === null || now === null || end === null || start === end ? null : (now - start) / (end - start);
}
const share = w => w <= 0 ? "0%" : w < 0.1 ? `${(w * 100).toFixed(1)}%` : `${Math.floor(w * 100)}%`;

// The mark of a seat. An agent is a tile with its own lean, so it has its own colour; the human is round and yellow.

const LEANS = [-21, 24, -36, 13, 38, -13, -28, 18, 45, 30, -17, -41];
function glyph(name, goal) {
  const seats = list(goal?.seats).map(s => s.name), i = seats.indexOf(name), node = el("i", { class: "glyph", "aria-hidden": true });
  if (name === "human") node.classList.add("human");
  else if (name === "referee") node.classList.add("referee");
  else if (i < 0) node.classList.add("guest");
  else { node.style.setProperty("--lean", `${-LEANS[i % LEANS.length]}deg`); node.style.setProperty("--own", css(tiltColour(LEANS[i % LEANS.length]))); }
  return node;
}

// Feed

function age() {
  if (!state.snap) return null;
  // Once the report has changed while the page is open, its age is counted here, so a wrong clock on this device does no harm.
  return Math.max(0, state.seen.moved ? (Date.now() - state.seen.when) / 1000 : ago(state.snap.at));
}
function take(snap, live) {
  if (!snap || time(snap.at) === null || !Array.isArray(snap.goals)) throw new Error("not a report");
  if (state.seen?.at !== snap.at) state.seen = { at: snap.at, when: Date.now(), moved: Boolean(live && state.seen?.live) };
  if (live) state.seen.live = true;
  state.snap = snap;
}
async function pull() {
  clearTimeout(pull.timer);
  if (document.hidden) return;
  try {
    const reply = await fetch(FEED, { cache: "no-store", signal: AbortSignal.timeout(12000) });
    if (!reply.ok) throw new Error(`status ${reply.status}`);
    const text = await reply.text();
    take(JSON.parse(text), true);
    store.set("last", text);
    state.reach = true;
  } catch (error) { // no network, no answer in time, or not a report: the page says how old its last report is
    console.warn("feed:", error.message);
    state.reach = false;
  }
  clearTimeout(pull.timer);
  pull.timer = setTimeout(pull, EVERY * 1000); // before drawing, so that a report the page cannot draw does not end the polling
  render();
}

// Top: is it working, does it need the human

function renderNow() {
  const s = state.snap, say = $("say"), sub = $("sub"), pulse = $("pulse");
  const goals = list(s?.goals), asks = goals.flatMap(g => list(g.questions).map(q => ({ ...q, goal: g })));
  const working = goals.flatMap(g => list(g.seats)).filter(p => p.state === "working").length;
  const old = s && age() > OLD, paused = s?.engine?.paused;
  let first, tail = "", under = [], mood = "good", halt = "";
  if (!s || (old && state.reach === null)) { // nothing to show yet, or a kept report that is being checked
    mood = state.reach === false ? "bad" : "wait";
    first = state.reach === false ? "This page cannot reach its feed." : "Calling the agents.";
    if (state.reach === false) under = ["It tries again every 15 seconds. The agents may well be working; this page cannot see them."];
  } else if (old) {
    mood = "bad"; first = `This page is ${span(age())} old.`;
    under = [state.reach === false ? `The feed does not answer. Everything below is the last report, from ${clock(s.at)}.` : `The engine last reported at ${clock(s.at)}. Everything below is from then.`];
  } else if (paused) {
    mood = "bad"; first = paused.until ? `The engine is paused until ${clock(paused.until)}.` : "The engine is paused."; under = [paused.why]; halt = "Paused";
  } else if (!s.engine?.running) {
    mood = "bad"; first = "The engine is stopped."; under = [`It last reported at ${clock(s.at)}.`]; halt = "Stopped";
  } else first = working ? `${count(working, "agent is", "agents are")} working.` : "No agent is working right now.";
  if (s) {
    if (!asks.length && (mood === "good" || (paused?.until && !old))) tail = "Nothing needs a human.";
    if (!under.length && mood === "good") {
      const last = goals.flatMap(g => list(g.board)).map(m => m.at).sort().at(-1), slots = s.engine?.slots;
      if (last) under.push(ago(last) < 45 ? "The last message came just now." : `The last message came ${span(ago(last))} ago.`);
      if (slots?.total) under.push(`${list(slots.busy).length} of ${slots.total} computing slots are busy.`);
    }
  }
  if (say.dataset.say !== first + tail) { say.dataset.say = first + tail; say.replaceChildren(first, tail && " ", tail && el("span", {}, tail)); }
  setText(sub, under.filter(Boolean).join(" "));
  document.body.dataset.mood = mood;
  setText($("pulse-text"), mood === "wait" ? "Connecting" : !s ? "No feed" : old ? `${span(age(), true)} old` : state.reach === false ? "Reconnecting" : halt ? halt : age() < 20 ? "Live" : `Live, ${span(age(), true)} ago`);
  pulse.title = s ? `Last report: ${clock(s.at)}` : "";
  const ask = $("ask");
  ask.hidden = !asks.length;
  setText(ask.firstElementChild, `${count(asks.length, "question")} for the human.`);
  keep(ask.lastElementChild, asks, q => `${q.goal.id}-${q.id}`, q => {
    const from = list(q.goal.board).find(m => m.id === q.id)?.seat;
    return el("li", {}, words(q.text, 9), el("p", {}, `${from ? `${from} asked` : "Asked"} `, moment(q.at, false), ` for ${q.goal.title}. The answer goes on that goal's board.`));
  });
}

// Words of the agents

/** A paragraph that shows at most `lines` lines until it is opened. */
function words(text, lines, names = [], ids = null) {
  const p = el("p", { class: "words" }, ...rich(text, names, ids)), open = el("button", { type: "button", class: "more", hidden: true, "aria-expanded": "false" }, "Read all of it");
  p.style.setProperty("--lines", lines);
  open.addEventListener("click", () => { const now = p.classList.toggle("open"); open.textContent = now ? "Show less" : "Read all of it"; open.setAttribute("aria-expanded", now); });
  fits.observe(p);
  return el("div", {}, p, open);
}
const fits = new ResizeObserver(entries => entries.forEach(({ target: p }) => { if (!p.classList.contains("open")) p.nextElementSibling.hidden = p.scrollHeight <= p.clientHeight + 2; }));

/** Marks names, message numbers and file names inside plain text. */
function rich(text, names, ids) {
  const out = [], find = new RegExp(String.raw`#(\d+)\b|((?:\./|shared/|seats/)[\w./-]*\w|\b[\w-]+\.(?:py|csv|md|json|cpp|rs)\b)${names.length ? `|\\b(${names.join("|")})\\b(?![-/]\\w)` : ""}`, "g");
  let from = 0;
  for (const m of text.matchAll(find)) {
    if (m[1] && !ids?.has(m[1])) continue;
    out.push(text.slice(from, m.index));
    out.push(m[1] ? el("button", { type: "button", class: "ref", onclick: () => jump(m[1]) }, m[0]) : m[2] ? el("code", {}, m[0]) : el("b", {}, m[0]));
    from = m.index + m[0].length;
  }
  out.push(text.slice(from));
  return out;
}

/** Agents sign and address their posts in the text ("finn to gita, bo: ..."); the page shows that above the words. */
function letter(m) {
  const text = String(m.text ?? "").replaceAll(" -> ", " → "), sign = new RegExp(`^${m.seat.replace(/\W/g, "")}\\b(?: here)?(?: to ([^:.]{1,90}?))?[:.]\\s+`).exec(text);
  let body = sign ? text.slice(sign[0].length) : text;
  if (/^[a-z]+(?:[ ,]|[.:] )/.test(body)) body = body[0].toUpperCase() + body.slice(1);
  return { to: sign?.[1]?.trim() ?? null, body };
}

function renderTalk(goal) {
  const board = list(goal.board).filter(m => m && typeof m.seat === "string").slice().sort((a, b) => b.id - a.id), names = list(goal.seats).map(s => s.name).filter(n => /^[a-z][\w-]*$/.test(n));
  const mine = state.only ? board.filter(m => m.seat === state.only) : board, shown = mine.slice(0, state.shown), ids = new Set(board.map(m => String(m.id)));
  $("talk").hidden = !board.length;
  $("quiet").hidden = Boolean(board.length);
  const note = $("talk-note"), key = `${goal.id} ${state.only} ${mine.length}`;
  if (note.dataset.key !== key) {
    note.dataset.key = key;
    note.replaceChildren(...(state.only ? [`Only ${state.only}. `, el("button", { type: "button", class: "more", onclick: () => { state.only = null; render(); } }, "Show everyone")] : ["Newest first, in their own words."]));
  }
  keep($("messages"), shown, m => `${goal.id}-${m.id}`, m => {
    const { to, body } = letter(m), fresh = state.fresh && !state.known.has(`${goal.id}-${m.id}`);
    const kind = m.seat === "human" ? "human" : m.seat === "referee" ? "referee" : m.kind === "question" ? "question" : "post";
    return el("li", { class: `message ${kind}${fresh ? " fresh" : ""}`, id: `m-${goal.id}-${m.id}`, tabindex: -1 },
      el("header", {}, glyph(m.seat, goal), el("strong", {}, m.seat === "human" ? "the human" : m.seat), to && el("span", {}, `to ${to}`), m.kind === "claim" && el("span", {}, "takes puzzles"), kind === "question" && el("span", {}, "asks the human"), moment(m.at)),
      words(body, 7, names.filter(n => n !== m.seat), ids));
  });
  const rest = mine.length - shown.length, more = $("earlier");
  more.hidden = rest <= 0;
  setText(more, `Show ${Math.min(rest, 20)} earlier messages`);
}
function jump(id) {
  const at = () => $(`m-${current().id}-${id}`);
  if (!at()) { state.only = null; state.shown = Infinity; render(); }
  at()?.scrollIntoView({ block: "center", behavior: still.matches ? "auto" : "smooth" });
  at()?.focus({ preventScroll: true });
}

// People at the table

function renderSeats(goal) {
  const seats = list(goal.seats), half = Math.ceil(seats.length / 2), jobs = new Map(list(state.snap.engine?.slots?.busy).filter(j => j.goal === goal.id).map(j => [j.seat, j]));
  const last = list(goal.board).filter(m => seats.some(s => s.name === m.seat)).at(-1)?.seat ?? null;
  const chosen = seats.find(s => s.name === state.who) ?? seats.find(s => s.name === last) ?? seats[0];
  const make = s => el("button", { type: "button", class: "seat", onclick: () => choose(s.name) }, glyph(s.name, goal), el("strong", {}, s.name), el("span", { class: "when" }), el("span", { class: "doing" }), el("span", { class: "job" }));
  const update = (node, s) => {
    const at = s.since, job = jobs.get(s.name), state_ = s.state === "working" ? "" : s.state;
    node.dataset.state = s.state;
    node.setAttribute("aria-pressed", String(state.who === s.name));
    node.classList.toggle("chosen", s === chosen);
    node.querySelector(".when").replaceChildren(state_ || (at ? moment(at) : "not yet heard"));
    setText(node.querySelector(".doing"), letter({ seat: s.name, text: s.doing }).body);
    setText(node.querySelector(".job"), job ? `Running a job, ${span(ago(job.since), true)}` : "");
    node.title = s.doing ?? "";
  };
  $("seats-a").style.setProperty("--n", half); $("seats-b").style.setProperty("--n", seats.length - half || 1);
  keep($("seats-a"), seats.slice(0, half), s => `${goal.id}-${s.name}`, make, update);
  keep($("seats-b"), seats.slice(half), s => `${goal.id}-${s.name}`, make, update);
  $("stage").classList.toggle("empty", !seats.length);
  const voice = $("voice");
  voice.hidden = !chosen;
  if (chosen) {
    const job = jobs.get(chosen.name), said = chosen.since ? ["Last spoke ", moment(chosen.since, false), "."] : ["Has not spoken yet."];
    voice.replaceChildren(el("p", { class: "words" }, letter({ seat: chosen.name, text: chosen.doing }).body || "Nothing posted yet."),
      el("p", { class: "facts" }, el("strong", {}, chosen.name), ` is ${chosen.state}. `, ...said, job ? ` Running a job for ${span(ago(job.since))}.` : "",
        chosen.posts > 0 && el("button", { type: "button", class: "more", onclick: () => { state.only = chosen.name; state.shown = FIRST; render(); $("talk").scrollIntoView({ behavior: still.matches ? "auto" : "smooth" }); } }, `Everything ${chosen.name} said`)));
  }
}
function choose(name) {
  const same = state.who === name;
  state.who = same ? null : name;
  if (wide.matches) { state.only = same ? null : name; state.shown = FIRST; }
  render();
}

// The scene

let scene;
const dark = () => document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : night.matches;
function startScene(flat = false) {
  scene = makeScene($("view"), { flat });
  scene.theme(dark());
  $("scale").replaceChildren(...Array.from({ length: 13 }, (_, i) => { const deg = 42 - i * 7, n = el("i"); n.dataset.deg = deg; n.style.setProperty("--lean", `${-deg}deg`); return n; }));
  paintScale();
}
const paintScale = () => document.querySelectorAll("#scale i").forEach(n => n.style.setProperty("--own", css(tiltColour(+n.dataset.deg, dark()))));

function packing(picture) {
  const raw = list(picture.squares).filter(q => Array.isArray(q) && q.length >= 3 && q.every(v => number(v) !== null)).slice(0, 5000);
  const reach = raw.map(([x, y, deg]) => { const a = deg * Math.PI / 180, r = (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))) / 2; return [x - r, x + r, y - r, y + r]; });
  const edge = (i, f) => reach.reduce((m, r) => f(m, r[i]), f === Math.min ? Infinity : -Infinity);
  const [x0, x1, y0, y1] = [edge(0, Math.min), edge(1, Math.max), edge(2, Math.min), edge(3, Math.max)], side = Math.max(number(picture.side) ?? 0, x1 - x0, y1 - y0);
  return { tiles: raw.map(([x, y, deg]) => ({ x: x - (x0 + x1) / 2, y: y - (y0 + y1) / 2, deg })), w: side, h: side, pose: wide.matches ? 0.4 : 0.3 };
}

/** The honest picture of a goal that has none: a hundred places between where it started and its rival. */
function distance(goal, index) {
  const score = goal.score ?? {}, done = way(score), laid = Math.max(0, Math.min(120, Math.floor((done ?? 0) * 100 + 1e-9)));
  const history = list(score.history), day = history.filter(([at]) => (time(state.snap.at) - time(at)) / 1000 > DAY).at(-1)?.[1] ?? number(score.start), then = done === null ? 0 : way({ ...score, now: day }) ?? 0;
  const spot = i => ({ x: i % 10 - 4.5, y: Math.floor(i / 10) - 5.4 + (i >= 100 ? 0.5 : 0) }), own = tiltColour([24, -24, 38, -14][index % 4], dark());
  return { w: 10.1, h: 11.9 + (laid > 100 ? 1.5 : 0), pose: 0.98, pale: true, bar: post(score)[0] === null ? null : { y: 4.35 }, laid,
    tiles: Array.from({ length: laid }, (_, i) => ({ ...spot(i), deg: 0, colour: i >= Math.floor(then * 100) ? own : undefined })), sockets: Array.from({ length: Math.max(0, 100 - laid) }, (_, i) => spot(i + laid)) };
}

function renderScene(goal, index) {
  const picture = goal.picture?.kind === "squares" ? goal.picture : null, score = goal.score ?? {}, [end, name] = post(score);
  const key = picture ? `${picture.n} ${picture.side}` : `${Math.floor((way(score) ?? 0) * 100)}`;
  $("scale").hidden = !picture;
  if (renderScene.key === `${goal.id} ${key} ${dark()}`) return;
  const moved = renderScene.key !== undefined, first = store.get(`picture.${goal.id}`) !== key;
  renderScene.key = `${goal.id} ${key} ${dark()}`;
  store.set(`picture.${goal.id}`, key);
  const view = picture ? packing(picture) : distance(goal, index), tag = $("tag"), plate = $("plate");
  // Tiles are laid in front of the reader only when the picture is new to them.
  scene.show(view, (moved || first) && !still.matches);
  place();
  tag.hidden = Boolean(picture) || end === null || view.laid > 100;
  if (picture) {
    plate.replaceChildren(`${(picture.n ?? view.tiles.length).toLocaleString("en")} unit squares in a square of side ${(number(picture.side) ?? view.w).toFixed(4)}. White ones stand straight; the colour of the others shows how far they lean. This is the best packing anyone has published. Ours stay sealed until we release them. `,
      el("details", {}, el("summary", {}, "Credit"), String(picture.credit ?? "")));
    $("view").setAttribute("aria-label", `A tray of ${view.tiles.length} square tiles seen from above. ${view.tiles.filter(t => Math.abs(lean(t.deg)) > 0.5).length} of them lean. Arrow keys look around.`);
  } else {
    const value = end === null ? null : figure(end, score);
    tag.replaceChildren(el("b", {}, value ?? ""), ` ${name}`);
    plate.textContent = way(score) === null ? (goal.status === "proposed" ? "This goal is not open yet. Nobody works on it." : "No score yet. The first one lays the first tile.")
      : view.laid > 100 ? "Past the line. Each tile is one hundredth of the way there from where we started." : `Each tile is one hundredth of the way from where we started to the line. ${count(view.laid, "tile is", "tiles are")} laid.`;
    $("view").setAttribute("aria-label", `A tray with 100 places. ${view.laid} tiles are laid.`);
  }
}
function place() {
  const view = $("view").getBoundingClientRect(), tray = $("tray").getBoundingClientRect();
  if (!view.width || !scene) return;
  scene.place([view.width, view.height], [tray.left - view.left, tray.top - view.top, tray.width, tray.height]);
  const tag = $("tag");
  if (scene.pale) { const [x, y] = scene.project([0, scene.h / 2 + scene.edge(), scene.flat ? 0 : 0.6]); tag.style.left = `${x - (tray.left - view.left)}px`; tag.style.top = `${y - (tray.top - view.top)}px`; }
}

function hands() {
  const view = $("view"), chip = el("output", { class: "chip", hidden: true });
  view.after(chip);
  let grip = null, back = 0;
  const point = (e, on) => {
    const box = view.getBoundingClientRect(), i = on ? scene.pick(e.clientX - box.left, e.clientY - box.top) : -1, deg = i < 0 ? null : lean(scene.tiles[i].deg), show = deg !== null && !scene.pale;
    scene.raise(show ? i : -1);
    chip.hidden = !show;
    if (show) { chip.textContent = Math.abs(deg) < 0.005 ? "Straight" : `Leans ${Math.abs(deg).toFixed(1)}°`; chip.style.left = `${e.clientX - box.left + view.offsetLeft}px`; chip.style.top = `${e.clientY - box.top + view.offsetTop}px`; }
  };
  const home = () => {
    const from = scene.turn, start = performance.now(), run = now => {
      const t = still.matches ? 1 : Math.min(1, (now - start) / 420), k = (1 - t) ** 3;
      scene.look([from[0] * k, from[1] * k]);
      if (t < 1) back = requestAnimationFrame(run);
    };
    cancelAnimationFrame(back); back = requestAnimationFrame(run);
  };
  view.addEventListener("pointerdown", e => { cancelAnimationFrame(back); grip = { x: e.clientX, y: e.clientY, moved: false }; view.setPointerCapture(e.pointerId); });
  view.addEventListener("pointermove", e => {
    if (!grip) { if (e.pointerType === "mouse") point(e, true); return; }
    const dx = e.clientX - grip.x, dy = e.clientY - grip.y;
    if (!grip.moved && Math.hypot(dx, dy) < 5) return;
    grip.moved = true; point(e, false);
    scene.look([Math.max(-0.32, Math.min(0.32, -dx * 0.003)), Math.max(-0.4, Math.min(0.6, -dy * 0.003))]);
  });
  view.addEventListener("pointerup", e => { if (grip && !grip.moved) point(e, true); else home(); grip = null; });
  view.addEventListener("pointercancel", () => { grip = null; home(); });
  view.addEventListener("pointerleave", e => { if (!grip) point(e, false); });
  view.addEventListener("blur", () => { if (scene.turn.some(Boolean)) home(); });
  view.addEventListener("keydown", e => {
    const step = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
    if (e.key === "Escape") home();
    if (!step) return;
    e.preventDefault(); cancelAnimationFrame(back);
    scene.look([Math.max(-0.32, Math.min(0.32, scene.turn[0] + step[0])), Math.max(-0.4, Math.min(0.6, scene.turn[1] + step[1]))]);
  });
}

// The score: one line moving toward another

const svg = (tag, props, ...kids) => { const n = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(props)) n.setAttribute(k, v); n.append(...kids); return n; };
function renderScore(goal) {
  const box = $("score"), score = goal.score ?? {}, [end, rival] = post(score), now = number(score.now), d = digits(score), w = way(score);
  const points = list(score.history).map(([at, v]) => [time(at), number(v)]).filter(([t, v]) => t !== null && v !== null), width = Math.round(box.clientWidth), key = JSON.stringify([goal.id, score, width, state.snap.at.slice(0, 16)]);
  if (renderScore.key === key || !width) return;
  renderScore.key = key;
  const caption = el("figcaption", {}, el("b", {}, now === null ? "No score yet" : now.toFixed(d)),
    el("span", {}, now === null ? (end === null ? "" : `${rival}: ${figure(end, score)}. ${score.better === "lower" ? "Lower" : "Higher"} is better.`)
      : `${score.label ?? "Score"}, ${score.better === "lower" ? "lower" : "higher"} is better. ${w === null ? "" : w >= 1 ? "We are past the line." : `${share(w)} of the way to the line.`}`));
  box.hidden = goal.status === "proposed" && now === null;
  if (points.length === 0 || now === null || end === null) { box.replaceChildren(caption); return; }
  const aside = width > 620, W = aside ? width - 250 : width, H = 116, L = 2, R = 14, top = 24, bottom = H - 22, until = Math.max(time(state.snap.at), points.at(-1)[0] + 60000);
  const all = [...points.map(p => p[1]), end, now], lo = Math.min(...all), hi = Math.max(...all), t0 = points[0][0];
  const x = t => L + (t - t0) / (until - t0) * (W - L - R), y = v => hi === lo ? (top + bottom) / 2 : top + (hi - v) / (hi - lo) * (bottom - top);
  let path = `M${x(t0)} ${y(points[0][1])}`;
  points.slice(1).forEach(([t, v]) => { path += `H${x(t)}V${y(v)}`; });
  path += `V${y(now)}H${W - R}`;
  const under = y(end) > y(now), chart = svg("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", tabindex: 0, "aria-label": `${score.label}: started at ${points[0][1].toFixed(d)}, now ${now.toFixed(d)}. ${rival}: ${end.toFixed(d)}.` },
    svg("path", { class: "gap", d: `${path}V${y(end)}H${x(t0)}Z` }), svg("line", { class: "rival", x1: L, x2: W - R, y1: y(end), y2: y(end) }), svg("path", { class: "ours", d: path }), svg("circle", { class: "end", cx: W - R, cy: y(now), r: 5 }));
  const label = (cls, tx, ty, anchor, text) => { const n = svg("text", { class: cls, x: tx, y: ty, "text-anchor": anchor }); n.textContent = text; chart.append(n); };
  label("name", L, y(end) + (under ? 16 : -9), "start", `${rival}, ${end.toFixed(d)}`);
  label("name", L, y(points[0][1]) + (under ? -9 : 16), "start", `Start, ${points[0][1].toFixed(d)}`);
  label("name", W - R, y(now) + (under ? -11 : 18), "end", "now");
  const hair = svg("line", { class: "hair", y1: top - 8, y2: bottom + 8, x1: 0, x2: 0, visibility: "hidden" }), tip = el("output", { class: "chip", hidden: true });
  chart.append(hair);
  const at = i => { const [t, v] = points[i]; hair.setAttribute("x1", x(t)); hair.setAttribute("x2", x(t)); hair.setAttribute("visibility", "visible"); tip.hidden = false; tip.replaceChildren(el("b", {}, v.toFixed(d)), ` at ${clock(t)}`); tip.style.left = `${Math.min(W - 60, Math.max(60, x(t)))}px`; tip.style.top = `${y(v)}px`; at.i = i; };
  const off = () => { hair.setAttribute("visibility", "hidden"); tip.hidden = true; };
  chart.addEventListener("pointermove", e => { const px = (e.clientX - chart.getBoundingClientRect().left); at(points.reduce((b, p, i) => Math.abs(x(p[0]) - px) < Math.abs(x(points[b][0]) - px) ? i : b, 0)); });
  chart.addEventListener("pointerleave", off); chart.addEventListener("blur", off); chart.addEventListener("focus", () => at(points.length - 1));
  chart.addEventListener("keydown", e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); at(Math.max(0, Math.min(points.length - 1, at.i + s))); } });
  box.replaceChildren(caption, el("div", { class: "chart" }, chart, tip));
}

// The goal in words, the results, the money

function renderGoal(goal) {
  setText($("line"), goal.line ?? "");
  setText($("goal-title"), goal.title ?? "");
  const score = goal.score ?? {}, left = time(goal.deadline) === null ? null : (time(goal.deadline) - Date.now()) / 1000, d = digits(score);
  const rows = [["Why it matters", goal.why], ["At stake", goal.money], ["Ends", left === null ? null : left < 0 ? `Ended ${clock(goal.deadline)}` : `In ${span(left)}, on ${new Date(goal.deadline).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}`],
    ["Who decides", goal.judge]], facts = list(goal.facts).map(f => [f.label, f.value, true]), given = r => r[1] !== null && r[1] !== undefined && r[1] !== "", quiet = !list(goal.board).length;
  const history = list(score.history), key = JSON.stringify([goal.id, rows, facts, quiet, history]);
  if (renderGoal.key === key) return;
  renderGoal.key = key;
  const size = v => String(v).length <= 16 ? "fact" : String(v).length <= 44 ? "fact mid" : null;
  const pair = ([k, v, fact]) => el("div", { class: fact ? size(v) : null }, el("dt", {}, k), el("dd", {}, String(v)));
  // Without a conversation the facts take its place beside the work.
  $("quiet-facts").replaceChildren(...(quiet ? facts.filter(given).map(pair) : []));
  $("facts").replaceChildren(...[...rows, ...(quiet ? [] : facts)].filter(given).map(pair),
    history.length > 0 && el("div", { class: "every" }, el("dt", {}, "Every score"), el("dd", {}, el("details", {}, el("summary", {}, count(history.length, "score")), el("table", {}, el("tbody", {}, ...history.slice().reverse().map(([at, v]) => el("tr", {}, el("td", {}, clock(at)), el("td", {}, number(v)?.toFixed(Math.max(4, d)) ?? "")))))))));
}

const LEVEL = { record: "A new record", "beats-published": "Better than anything published", improvement: "Better than we had" };
function renderResults() {
  const all = state.snap.goals.flatMap(g => list(g.results).map(r => ({ ...r, goal: g }))).sort((a, b) => String(b.at).localeCompare(String(a.at))), box = $("sealed"), key = JSON.stringify(all.map(r => [r.at, r.what, r.sha256, r.level]));
  if (renderResults.key === key) { return; }
  renderResults.key = key;
  if (!all.length) { box.replaceChildren(el("p", { class: "empty" }, "None yet. The first result will appear here as soon as the checker accepts it.")); return; }
  const row = r => el("li", { "data-level": r.level }, el("h3", {}, r.what), el("p", { class: "change" }, el("span", {}, r.was), " → ", el("b", {}, r.now)), el("p", { class: "level" }, LEVEL[r.level] ?? r.level),
    el("p", { class: "by" }, `${r.seat}, `, moment(r.at, false)), r.sha256 ? proof(r.sha256) : el("p", { class: "proof" }, "Replaced by a later result"));
  const open = 8, items = all.map(row), rest = items.slice(open), ol = el("ol", {}, ...items.slice(0, open));
  box.replaceChildren(ol, ...(rest.length ? [el("button", { type: "button", class: "more", onclick: e => { ol.append(...rest); e.target.remove(); } }, `Show ${rest.length} more`)] : []));
}
function proof(hash) {
  const said = el("span", {}, "Copy"), code = el("code", {}, hash);
  return el("p", { class: "proof" }, el("button", { type: "button", "aria-label": `Copy the SHA-256 fingerprint ${hash}`, onclick: async () => {
    try { await navigator.clipboard.writeText(hash); said.textContent = "Copied"; } catch { getSelection().selectAllChildren(code); said.textContent = "Selected"; } // copying was refused: the text is selected instead
  } }, el("small", {}, "SHA-256"), code, said));
}

function renderMoney() {
  const t = state.snap.treasury ?? {}, usd = v => `$${v.toLocaleString("en", { maximumFractionDigits: v < 100 && v % 1 ? 2 : 0 })}`, won = number(t.won) ?? 0, spent = number(t.today?.usd), limit = number(t.limits?.usdPerDay), sessions = number(t.today?.sessions);
  setText($("money"), [won > 0 ? `We have won ${usd(won)} so far, and put ${usd(number(t.reinvested) ?? 0)} of it back into the work.` : "We have won nothing yet. Every dollar we win goes back into the work.",
    sessions ? `Today the agents ran ${count(sessions, "session").toLowerCase()}${spent !== null ? `, worth about ${usd(spent)} at list prices` : ""}.` : "", limit ? `The limit is ${usd(limit)} a day.` : ""].filter(Boolean).join(" "));
}

// Goals

const current = () => state.snap.goals.find(g => g.id === state.goal) ?? state.snap.goals.find(g => g.status === "active") ?? state.snap.goals[0];
function renderGoals(goal) {
  const pick = (id, focus) => {
    state.goal = id; state.who = state.only = null; state.shown = FIRST;
    history.replaceState(null, "", `#${encodeURIComponent(id)}`);
    render();
    if (focus) $(`goal-${id}`)?.focus();
  };
  const goals = state.snap.goals;
  keep($("goals"), goals, g => g.id, g => el("button", { type: "button", role: "tab", id: `goal-${g.id}`, "aria-controls": "table", onclick: () => pick(g.id),
    onkeydown: e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { const all = state.snap.goals, i = all.findIndex(o => o.id === g.id); pick(all[(i + s + all.length) % all.length].id, true); } } }, el("strong"), el("span")),
  (node, g) => {
    const on = g === goal, busy = list(g.seats).filter(s => s.state === "working").length, w = way(g.score ?? {});
    node.setAttribute("aria-selected", String(on)); node.tabIndex = on ? 0 : -1;
    node.classList.toggle("asks", list(g.questions).length > 0);
    setText(node.firstChild, g.title ?? g.id);
    setText(node.lastChild, [list(g.questions).length ? "Needs an answer" : g.status !== "active" ? { paused: "Paused", won: "Won", retired: "Closed", proposed: "Proposed" }[g.status] ?? g.status : busy ? `${busy} working` : null, g.status === "proposed" ? null : w === null ? "no score yet" : w >= 1 ? "past the line" : `${share(w)} of the way`].filter(Boolean).join(", "));
  });
  if (renderGoals.on !== goal.id) { renderGoals.on = goal.id; $("table").setAttribute("aria-labelledby", `goal-${goal.id}`); showTab(); }
}
function showTab() {
  const row = $("goals"), tab = row.querySelector('[aria-selected="true"]');
  if (tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  fade();
}
/** Fades the side of the row of goals where more of them are. */
function fade() {
  const row = $("goals"), rest = row.scrollWidth - row.clientWidth;
  row.classList.toggle("more-left", row.scrollLeft > 4);
  row.classList.toggle("more-right", row.scrollLeft < rest - 4);
}

function render() {
  renderNow();
  const s = state.snap;
  $("live").hidden = !s?.goals.length;
  if (!s) return;
  if (s.goals.length) {
    const goal = current(), was = render.score;
    if (!scene) { startScene(); hands(); new ResizeObserver(() => { place(); renderScore(current()); }).observe($("stage"));
      new ResizeObserver(([e]) => e.target.style.setProperty("--desk", `${Math.ceil(e.target.offsetHeight)}px`)).observe($("desk")); }
    renderGoals(goal); renderTalk(goal);
    for (const g of s.goals) for (const m of list(g.board)) state.known.add(`${g.id}-${m.id}`); // only what comes after this is new
    renderSeats(goal); renderGoal(goal); renderScene(goal, s.goals.indexOf(goal)); renderScore(goal);
    render.score = [goal.id, number(goal.score?.now)];
    if (was && was[0] === goal.id && was[1] !== render.score[1] && !still.matches) scene.ripple(); // the score moved while the reader was watching
    state.fresh = true;
  }
  renderResults(); renderMoney();
  setText($("stamp"), `Last report ${clock(s.at)}`);
}

// Start

function theme() {
  $("theme").textContent = dark() ? "Switch to light" : "Switch to dark";
  scene?.theme(dark()); paintScale(); renderScene.key = undefined;
  if (state.snap) render();
}
const chosen = store.get("theme");
if (chosen === "dark" || chosen === "light") document.documentElement.dataset.theme = chosen;
$("theme").addEventListener("click", () => { document.documentElement.dataset.theme = dark() ? "light" : "dark"; store.set("theme", document.documentElement.dataset.theme); theme(); });
night.addEventListener("change", theme);
$("goals").addEventListener("scroll", fade, { passive: true });
addEventListener("resize", fade);
$("earlier").addEventListener("click", () => { state.shown += 20; render(); });
$("view").addEventListener("lost", () => { startScene(true); renderScene.key = undefined; render(); });
addEventListener("hashchange", () => { const id = decodeURIComponent(location.hash.slice(1)); if (state.snap?.goals.some(g => g.id === id)) { state.goal = id; render(); } });
document.addEventListener("visibilitychange", () => { if (!document.hidden) { state.reach = null; pull(); } });
setInterval(() => {
  if (document.hidden || !state.snap) return;
  renderNow();
  document.querySelectorAll("[data-ago]").forEach(n => setText(n, sayAgo(n.dateTime, n.dataset.ago === "short")));
}, 5000);

try { const last = store.get("last"); if (last) take(JSON.parse(last), false); } catch { state.snap = null; } // a damaged copy is ignored; the feed brings a new one
theme();
render();
pull();
document.fonts?.addEventListener("loadingdone", showTab); // the names change width when the typeface arrives
