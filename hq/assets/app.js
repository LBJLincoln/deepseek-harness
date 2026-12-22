// The page: reads the public feed every 15 seconds and shows it. Every word and number on screen comes from the feed
// or is computed from it here. Feed text is only ever set as text, never as markup.
import { makeScene, tiltColour, lean, css } from "./scene.js";

const FEED = "https://cnaxcqiuwibsswfjjpko.supabase.co/functions/v1/feed/enterprise";
const EVERY = 15, OLD = 150, DAY = 86400; // seconds
const SECTIONS = ["results", "company", "talk", "top"]; // addresses that name a part of the page; every other one names a goal
const $ = id => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)"), night = matchMedia("(prefers-color-scheme: dark)");
const wide = matchMedia("(min-width: 1080px)"), FIRST = wide.matches ? 12 : 6; // messages shown before the reader asks for more
const state = { snap: null, seen: null, reach: null, goal: null, who: null, only: null, shown: FIRST, known: new Set(), fresh: false };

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
  fill(node, ...kids);
  return node;
}
/** Replaces what is in a node. Missing parts are left out, so that `false` or `null` never reaches the screen as a word. */
function fill(node, ...kids) { node.replaceChildren(...kids.flat().filter(k => k !== null && k !== undefined && k !== false && k !== "")); }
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
const slide = () => still.matches ? "auto" : "smooth";

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen", "Twenty"];
const count = (n, one, many = `${one}s`) => `${WORDS[n] ?? n.toLocaleString("en")} ${n === 1 ? one : many}`;
const plural = (n, one) => `${n.toLocaleString("en")} ${one}${n === 1 ? "" : "s"}`;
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
const date = at => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** Two numbers with as many decimals, at least `least`, as it takes to tell them apart. */
function apart(a, b, least) {
  let d = least;
  while (d < 11 && a !== b && a.toFixed(d) === b.toFixed(d)) d++;
  return [a.toFixed(d), b.toFixed(d)];
}

// Scores

const OWN = "Our target";
function digits(score) {
  const values = [score.start, score.now, ...post(score)].map(number).filter(v => v !== null), range = Math.max(...values) - Math.min(...values);
  if (values.every(Number.isInteger)) return 0;
  return values.length < 2 || !range ? 4 : Math.min(6, Math.max(2, Math.ceil(-Math.log10(range)) + 2));
}
/** A score as text, with as many decimals as it takes to see the race. */
const figure = (v, score) => [score.start, score.now].some(o => number(o) !== null) ? put(v, digits(score)) : v.toLocaleString("en", { maximumFractionDigits: 4 }); // one number alone keeps its own decimals
const put = (v, d) => v.toLocaleString("en", { minimumFractionDigits: d, maximumFractionDigits: d });
/** The line to reach: the rival, or our own target while the rival is unknown or no further than where we began. */
function post(score) {
  const lines = [[number(score.rival?.value), score.rival?.name ?? "Rival"], [number(score.target), OWN]].filter(([v]) => v !== null);
  return lines.find(([v]) => v !== number(score.start)) ?? lines[0] ?? [null, null];
}
/** How much of the distance from the start to the rival is covered: 0 at the start, 1 level with the rival. */
function way(score) {
  const start = number(score.start), now = number(score.now), [end] = post(score);
  return start === null || now === null || end === null || start === end ? null : (now - start) / (end - start);
}
const share = w => w < 0.001 ? "less than 0.1%" : w < 0.1 ? `${(w * 100).toFixed(1)}%` : `${Math.floor(w * 100 + 1e-9)}%`;
/** The rival's name inside a sentence: "Leader on Kaggle, Dec 21" becomes "the leader on Kaggle". */
function rival(name) {
  const bare = name.split(",")[0], low = bare[0].toLowerCase() + bare.slice(1);
  return /^(first|the) /.test(low) ? low : `the ${low}`;
}
/** The day a rival's score was read, for a sentence: he may have moved since. */
const read = name => { const day = name.split(",").slice(1).join(",").trim().replace(/^read /, ""); return /\d/.test(day) && day.length < 20 ? ` (${day})` : ""; };
/** The line to reach in a few words. Whoever leads is in first place. */
const mark = name => name === OWN ? "our target" : rival(name).replace(/^the (leader|top)\b.*/, "first place");
/** What a score means, in full sentences. */
function told(score) {
  const w = way(score), [end, name] = post(score), better = `${score.better === "lower" ? "Lower" : "Higher"} is better.`;
  if (w === null) return better;
  const whom = name === OWN ? `our target, ${figure(end, score)}` : rival(name) + read(name);
  return `${better} ${w > 1 ? `We are past ${whom}.` : w === 1 ? `We are level with ${whom}.` : w <= 0 ? `We have not come closer to ${whom} yet.`
    : name === OWN ? `We are ${share(w)} of the way to ${whom}.` : `We have closed ${share(w)} of the gap to ${whom}.`}`;
}
/** The same in a few words, for the row of goals. */
function brief(score) {
  const w = way(score), [, name] = post(score);
  if (w === null) return number(score.now) === null ? "no score yet" : "";
  const whom = mark(name);
  return w > 1 ? `past ${whom}` : w === 1 ? `level with ${whom}` : w <= 0 ? `no closer to ${whom} yet` : `${share(w)} closer to ${whom}`;
}

// The mark of who speaks. An agent is a tile in ink with its initial cut out, the referee a solid one, the human round and yellow.
// Colour is left to the tiles in the tray, where it means how far a square leans.

const CODE = ["referee", "treasury"];
function glyph(name, goal) {
  const agent = list(goal?.seats).some(s => s.name === name);
  return el("i", { class: `glyph ${name === "human" ? "human" : CODE.includes(name) ? "code" : agent ? "" : "guest"}`, "aria-hidden": true, "data-letter": agent ? name[0] : null });
}

// Feed

function age() {
  if (!state.snap) return null;
  // Once the report has changed while the page is open, its age is counted here, so a wrong clock on this device does no harm.
  return Math.max(0, state.seen.moved ? (Date.now() - state.seen.when) / 1000 : ago(state.snap.at));
}
const old = () => Boolean(state.snap) && age() > OLD;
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
  const goals = list(s?.goals), asks = goals.flatMap(g => list(g.questions).map(q => ({ ...q, goal: g }))), closed = goals.filter(g => g.status === "proposed" && !list(g.questions).length);
  const working = goals.flatMap(g => list(g.seats)).filter(p => p.state === "working").length;
  const paused = s?.engine?.paused;
  let first, tail = null, under = [], mood = "good", halt = "";
  if (!s || (old() && state.reach === null)) { // nothing to show yet, or a kept report that is being checked
    mood = state.reach === false ? "bad" : "wait";
    first = state.reach === false ? "This page cannot reach its feed." : "Calling the agents.";
    if (state.reach === false) under = ["It tries again every 15 seconds. The agents may well be working; this page cannot see them."];
  } else if (old()) {
    mood = "bad"; first = `The last report is ${span(age())} old.`;
    under = [state.reach === false && "The feed does not answer.", `The agents may still be working. This is what they had done at ${clock(s.at)}.`];
  } else if (paused) {
    mood = "bad"; first = paused.until ? `The engine is paused until ${clock(paused.until)}.` : "The engine is paused."; under = [paused.why]; halt = "Paused";
  } else if (!s.engine?.running) {
    mood = "bad"; first = "The engine is stopped."; under = [`It last reported at ${clock(s.at)}.`]; halt = "Stopped";
  } else first = working ? `${count(working, "agent is", "agents are")} working.` : "No agent is working right now.";
  // What the human has to do: answer (the yellow block), open a goal, or nothing.
  if (!asks.length && (mood === "good" || (paused?.until && !old()))) tail = closed.length
    ? el("a", { href: `#${encodeURIComponent(closed[0].id)}` }, `${count(closed.length, "goal needs", "goals need")} the human's yes.`) : el("span", {}, "No questions for the human.");
  if (mood === "good") {
    const last = goals.flatMap(g => list(g.board)).map(m => m.at).sort().at(-1);
    under = [closed.length > 0 && !asks.length && "No open questions.", last && (ago(last) < 45 ? "Last message just now." : `Last message ${span(ago(last), true)} ago.`)];
  }
  const said = `${first} ${tail?.textContent ?? ""}`;
  if (say.dataset.say !== said) { say.dataset.say = said; fill(say, first, tail && " ", tail); }
  setText(sub, under.filter(Boolean).join(" "));
  document.body.dataset.mood = mood;
  setText($("pulse-text"), mood === "wait" ? "Connecting" : !s ? "No feed" : old() ? `${span(age(), true)} old` : state.reach === false ? "Reconnecting" : halt || "Live");
  setText($("pulse-age"), $("pulse-text").textContent === "Live" && age() >= 20 ? `, ${span(age(), true)} ago` : "");
  pulse.title = s ? `Last report: ${clock(s.at)}` : "";
  const ask = $("ask");
  ask.hidden = !asks.length;
  setText(ask.firstElementChild, `${count(asks.length, "question")} for the human.`);
  keep(ask.lastElementChild, asks, q => `${q.goal.id}-${q.id}`, question);
}
/** One question with the place to answer it. A question on a board is answered with the engine's command. */
function question(q) {
  const on = list(q.goal.board).find(m => m.id === q.id), text = on ? letter({ seat: on.seat, text: q.text }).body : q.text, command = `python3 engine/engine.py say ${q.goal.id} "Yes" --re ${q.id}`;
  return el("li", {}, words(text, 9), el("p", {}, on ? `${on.seat} asked ` : "Asked ", moment(q.at, false), `, for ${q.goal.title}.`),
    on ? el("div", { class: "answer" }, el("p", {}, `To answer ${on.seat}, run this in the enterprise folder of our machine, with your words between the quotes:`), el("code", {}, command), copier("Copy the command", command))
      : el("p", {}, "The human answers in the session that runs the company."));
}
/** A button that copies `text`. When copying is refused, it selects the text that stands before it. */
function copier(label, text, props = {}) {
  return el("button", { type: "button", class: "copy", ...props, onclick: async e => {
    const button = e.currentTarget, says = button.querySelector("span") ?? button;
    try { await navigator.clipboard.writeText(text); says.textContent = "Copied"; } catch { getSelection().selectAllChildren(button.querySelector("code") ?? button.previousElementSibling); says.textContent = "Selected"; }
  } }, label);
}

// Words of the agents

/** A paragraph that shows at most `lines` lines until it is opened. */
function words(text, lines, names = [], ids = null) {
  const p = el("p", { class: "words" }, rich(text, names, ids)), open = el("button", { type: "button", class: "more", hidden: true, "aria-expanded": "false" }, "Read all of it");
  p.style.setProperty("--lines", lines);
  open.addEventListener("click", () => { const now = p.classList.toggle("open"); open.textContent = now ? "Show less" : "Read all of it"; open.setAttribute("aria-expanded", now); });
  fits.observe(p);
  return el("div", {}, p, open);
}
const fits = new ResizeObserver(entries => entries.forEach(({ target: p }) => { if (p.isConnected && !p.classList.contains("open")) p.nextElementSibling.hidden = p.scrollHeight <= p.clientHeight + 2; }));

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

/** Agents sign and address their posts in the text ("finn to gita, bo: ..."); the page shows that above the words, which stay as they were written.
 *  A claim begins with the numbers it takes; the page puts them behind the words. */
function letter(m) {
  const whole = String(m.text ?? "").replaceAll(" -> ", " → "), [, taken, words] = (m.kind === "claim" && /^([\d,\s-]+): (\S[\s\S]*)$/.exec(whole)) || [], text = words ?? whole, sign = new RegExp(`^${m.seat.replace(/\W/g, "")}\\b(?: here)?(?: to ([^:.]{1,90}?))?[:.]\\s+`).exec(text);
  return { to: sign?.[1]?.trim() ?? null, body: (sign ? text.slice(sign[0].length) : text) + (taken ? ` (${taken.replace(/,\s*/g, ", ")})` : "") };
}

function renderTalk(goal) {
  const board = list(goal.board).filter(m => m && typeof m.seat === "string").slice().sort((a, b) => b.id - a.id), names = list(goal.seats).map(s => s.name).filter(n => /^[a-z][\w-]*$/.test(n));
  const mine = state.only ? board.filter(m => m.seat === state.only) : board, shown = mine.slice(0, state.shown), ids = new Set(board.map(m => String(m.id)));
  $("talk").hidden = !board.length;
  $("quiet").hidden = Boolean(board.length);
  const note = $("talk-note"), key = `${goal.id} ${state.only} ${mine.length}`;
  if (note.dataset.key !== key) {
    note.dataset.key = key;
    fill(note, state.only ? [`Only ${state.only}. `, el("button", { type: "button", class: "more", onclick: () => { state.only = null; render(); } }, "Show everyone")] : "Newest first, in their own words.");
  }
  keep($("messages"), shown, m => `${goal.id}-${m.id}`, m => {
    const { to, body } = letter(m), fresh = state.fresh && !state.known.has(`${goal.id}-${m.id}`);
    const kind = m.seat === "human" ? "human" : CODE.includes(m.seat) ? "referee" : m.kind === "question" ? "question" : "post";
    return el("li", { class: `message ${kind}${fresh ? " fresh" : ""}`, id: `m-${goal.id}-${m.id}`, tabindex: -1 },
      el("header", {}, glyph(m.seat, goal), el("strong", {}, m.seat === "human" ? "the human" : m.seat), to && el("span", {}, `to ${to}`), m.kind === "claim" && el("span", {}, goal.picture ? "takes puzzles" : "takes work"), kind === "question" && el("span", {}, "asks the human"), moment(m.at)),
      words(body, 7, names.filter(n => n !== m.seat), ids));
  });
  const rest = mine.length - shown.length, more = $("earlier");
  more.hidden = rest <= 0;
  setText(more, `Show ${Math.min(rest, 20)} earlier messages`);
}
function jump(id) {
  const at = () => $(`m-${current().id}-${id}`);
  if (!at()) { state.only = null; state.shown = Infinity; render(); }
  at()?.scrollIntoView({ block: "center", behavior: slide() });
  at()?.focus({ preventScroll: true });
}

// People at the table

/** How long a job had run when the report was written. The page cannot know what happened since. */
const lasted = (job, short) => span((time(state.snap.at) - time(job.since)) / 1000, short);
const tallyOf = s => [number(s.accepted) !== null && plural(s.accepted, "result"), number(s.posts) !== null && plural(s.posts, "message")].filter(Boolean).join(", ");

function renderSeats(goal) {
  const seats = list(goal.seats), half = Math.ceil(seats.length / 2), jobs = new Map(), was = old();
  for (const j of list(state.snap.engine?.slots?.busy)) if (j.goal === goal.id && (!jobs.has(j.seat) || time(j.since) < time(jobs.get(j.seat).since))) jobs.set(j.seat, j); // the one that runs longest
  const last = list(goal.board).filter(m => seats.some(s => s.name === m.seat)).at(-1)?.seat ?? null;
  const chosen = seats.find(s => s.name === state.who) ?? seats.find(s => s.name === last) ?? seats[0];
  const make = s => el("button", { type: "button", class: "seat", onclick: () => choose(s.name) }, glyph(s.name, goal), el("strong", {}, s.name), el("span", { class: "when" }), el("span", { class: "did" }), el("span", { class: "job" }));
  const update = (node, s) => {
    const job = jobs.get(s.name), busy = s.state === "working", when = node.querySelector(".when");
    node.dataset.state = s.state;
    node.setAttribute("aria-pressed", String(state.who === s.name));
    node.classList.toggle("chosen", s === chosen);
    if (when.dataset.key !== `${s.state} ${s.since}`) { when.dataset.key = `${s.state} ${s.since}`; fill(when, !busy ? s.state : s.since ? moment(s.since) : "silent"); }
    setText(node.querySelector(".did"), tallyOf(s));
    setText(node.querySelector(".job"), job ? `${was ? "Was running" : "Running"} a job, ${lasted(job, true)}` : busy ? "" : s.state === "resting" ? "Resting" : "Stopped");
  };
  $("stage").style.setProperty("--n", half);
  for (const [box, some] of [[$("seats-a"), seats.slice(0, half)], [$("seats-b"), seats.slice(half)]]) keep(box, some, s => `${goal.id}-${s.name}`, make, update);
  renderVoice(goal, chosen, jobs.get(chosen?.name), was);
}
/** What the chosen agent said last, under the agents. It is updated in place, so that the reader keeps his place. */
function renderVoice(goal, s, job, was) {
  const box = $("voice");
  box.hidden = !s;
  if (!s) return;
  if (!box.firstChild) box.append(el("div"), el("p", { class: "facts" }, el("strong"), el("span"), el("time", { "data-ago": "long" }), el("span")), el("button", { type: "button", class: "more", onclick: () => { state.only = box.dataset.name; state.shown = FIRST; render(); $("talk").scrollIntoView({ behavior: slide() }); } }));
  const [said, facts, all] = box.children, [name, before, when, after] = facts.children;
  const full = list(goal.board).filter(m => m.seat === s.name && m.kind !== "question").at(-1), text = letter(full ?? { seat: s.name, text: s.doing }).body || "Nothing posted yet.", key = `${goal.id} ${s.name} ${text}`;
  if (box.dataset.key !== key) {
    const here = said.contains(document.activeElement);
    box.dataset.key = key; box.dataset.name = s.name;
    fill(said, words(text, 6));
    if (here) all.focus({ preventScroll: true });
  }
  setText(name, s.name);
  setText(before, ` ${was ? "was" : "is"} ${s.state}. ${s.since ? "Last spoke " : "Has not spoken yet."}`);
  when.hidden = !s.since;
  if (s.since) { when.dateTime = s.since; setText(when, sayAgo(s.since, false)); }
  setText(after, `${s.since ? ". " : " "}${tallyOf(s)}.${job ? ` ${was ? "Was running" : "Running"} a job for ${lasted(job)}.` : ""}`);
  all.hidden = !(s.posts > 0);
  setText(all, `Everything ${s.name} said`);
}
function choose(name) {
  const same = state.who === name;
  state.who = same ? null : name;
  if (wide.matches) { state.only = same ? null : name; state.shown = FIRST; }
  render();
  const first = wide.matches ? $("talk") : $("crew"), low = wide.matches ? Infinity : $("voice").getBoundingClientRect().bottom;
  if (first.getBoundingClientRect().top < 0 || (!wide.matches && low > innerHeight)) first.scrollIntoView({ behavior: slide() });
}

// The scene

let scene;
const dark = () => document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : night.matches;
function startScene(flat = false) {
  scene = makeScene($("view"), { flat });
  scene.theme(dark());
  if (!state.snap) scene.show({ tiles: [], w: 20, h: 20, pose: pose() }, false); // the empty tray, until the work arrives
  place();
}
function paintScale() {
  if (!$("scale").firstChild) $("scale").append(...Array.from({ length: 13 }, (_, i) => { const deg = 45 - i * 7.5, n = el("i"); n.dataset.deg = deg; n.style.setProperty("--lean", `${-deg}deg`); return n; }), el("span", {}, "45° left"), el("span", {}, "straight"), el("span", {}, "45° right"));
  $("scale").querySelectorAll("i").forEach(n => n.style.setProperty("--own", css(tiltColour(+n.dataset.deg, dark()))));
}

/** The picture for a goal. In a plain grid nothing leans and nothing is told, so the last good packing stays, or the one that came with the page. */
function shown(goal) {
  const p = goal.picture?.kind === "squares" ? goal.picture : null, key = `good.${goal.id}`;
  if (!p) return null;
  const squares = list(p.squares);
  if (squares.length && 4 * squares.filter(q => Math.abs(lean(q[2])) > 1).length >= squares.length) {
    if (shown.last?.n !== p.n || shown.last.side !== p.side) store.set(key, JSON.stringify(p));
    return shown.last = p;
  }
  if (!shown.last) try { shown.last = JSON.parse(store.get(key)); } catch { shown.last = null; } // a damaged copy is ignored
  if (!shown.last && !shown.asked) { shown.asked = true; import("./reserve.js").then(m => { shown.last ??= m.default; render(); }, () => { shown.asked = false; }); } // not loaded: asked again with the next report
  return shown.last;
}
function packing(picture) {
  const raw = list(picture.squares).filter(q => Array.isArray(q) && q.length >= 3 && q.every(v => number(v) !== null)).slice(0, 5000);
  const reach = raw.map(([x, y, deg]) => { const a = deg * Math.PI / 180, r = (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))) / 2; return [x - r, x + r, y - r, y + r]; });
  const edge = (i, f) => reach.reduce((m, r) => f(m, r[i]), f === Math.min ? Infinity : -Infinity);
  const [x0, x1, y0, y1] = [edge(0, Math.min), edge(1, Math.max), edge(2, Math.min), edge(3, Math.max)], side = Math.max(number(picture.side) ?? 0, x1 - x0, y1 - y0);
  return { tiles: raw.map(([x, y, deg]) => ({ x: x - (x0 + x1) / 2, y: y - (y0 + y1) / 2, deg })), w: side, h: side, pose: pose() };
}
const pose = () => wide.matches ? 0.4 : 0.3;

/** The honest picture of a goal that has a score and nothing else: a hundred places between where it started and its rival. */
function distance(goal, index) {
  const score = goal.score ?? {}, laid = Math.max(0, Math.min(120, Math.floor(way(score) * 100 + 1e-9)));
  const history = list(score.history), day = history.filter(([at]) => (time(state.snap.at) - time(at)) / 1000 > DAY).at(-1)?.[1] ?? number(score.start), then = way({ ...score, now: day }) ?? 0;
  const old = Math.max(0, Math.floor(then * 100)), spot = i => ({ x: i % 10 - 4.5, y: Math.floor(i / 10) - 5.4 + (i >= 100 ? 0.5 : 0) }), own = tiltColour([24, -24, 38, -14][index % 4], dark());
  return { w: 10.1, h: 11.9 + (laid > 100 ? 1.5 : 0), pose: 0.98, pale: true, bar: { y: 4.35 }, laid, fresh: Math.max(0, laid - old),
    tiles: Array.from({ length: laid }, (_, i) => ({ ...spot(i), deg: 0, colour: i >= old ? own : undefined })), sockets: Array.from({ length: Math.max(0, 100 - laid) }, (_, i) => spot(i + laid)) };
}

/** Whose packing it is: the first name in the line of credit, or "" when the line begins with something else. */
function maker(credit) {
  const name = String(credit ?? "").split(/\s*(?:[/;,(]| - )/)[0].trim();
  return !name || name.length > 28 || /^(see|this|the|world|contact)\b/i.test(name) ? "" : `, by ${name}${/;|derived from/.test(credit) ? " and others" : ""}`;
}
/** Our side for the packing that is shown, when it is smaller. */
function ours(goal, picture) {
  const sides = [picture.ours, ...list(goal.results).filter(r => parseInt(r.what, 10) === picture.n).map(r => r.now)].map(Number).filter(v => v > 0 && v < picture.side);
  return sides.length ? Math.min(...sides) : null;
}
/** Says, at the top edge of the tray, what lies in it and whose it is. */
function renderLabel(goal, picture, view) {
  if (!picture) {
    const whom = mark(post(goal.score)[1]), all = view.fresh === view.laid;
    fill($("label"), el("span", {}, `Each tile is one hundredth of the gap to ${whom}. ${view.laid > 100 ? `We are past ${whom}.` : !view.laid ? "None is laid yet." : `${count(view.laid, "is", "are")} laid${all ? ", all since yesterday" : ""}.`}${view.fresh && !all ? " The coloured ones came since yesterday." : ""}`));
    return;
  }
  const mine = ours(goal, picture), [theirs, us] = mine === null ? [] : apart(picture.side, mine, 4), by = maker(picture.credit), key = JSON.stringify([picture.n, theirs, us, goal.status]);
  if (renderLabel.key === key) return;
  renderLabel.key = key;
  fill($("label"), el("span", {}, el("b", {}, `Puzzle ${picture.n}.`), us ? ` The published packing${by}: side ${theirs}.` : ` The best published packing${by}.`),
    us ? el("span", {}, el("b", {}, `Ours: ${us}`), ", ", el("a", { href: "#results" }, "sealed"), ".") : goal.status === "active" && el("span", {}, "We are trying to beat it."));
}

function renderScene(goal, index) {
  const picture = shown(goal), waits = goal.picture && !picture, bare = !goal.picture && way(goal.score ?? {}) === null; // a goal without a score gets its case, not a tray
  $("stage").hidden = bare; $("key").hidden = !picture;
  $("stage").classList.toggle("places", !picture && !waits); $("stage").classList.toggle("lone", !list(goal.seats).length);
  if (bare || waits) return;
  const score = goal.score ?? {}, view = picture ? { laid: 0 } : distance(goal, index), key = picture ? `${picture.n} ${picture.side}` : `${view.laid} ${view.fresh}`;
  if (picture || renderScene.key !== `${goal.id} ${key} ${dark()}`) { if (!picture) renderLabel.key = null; renderLabel(goal, picture, view); }
  if (renderScene.key === `${goal.id} ${key} ${dark()}`) return;
  const moved = renderScene.key !== undefined, first = store.get(`picture.${goal.id}`) !== key, all = picture ? packing(picture) : view, tag = $("tag");
  renderScene.key = `${goal.id} ${key} ${dark()}`;
  store.set(`picture.${goal.id}`, key);
  // Tiles are laid in front of the reader only when the picture is new to them.
  scene.show(all, (moved || first) && !still.matches);
  place();
  tag.hidden = Boolean(picture) || view.laid > 100;
  if (picture) {
    fill($("plate"), "White squares stand straight. The colour of the others shows how far they lean. ", el("details", {}, el("summary", {}, "Credit"), ` ${picture.credit ?? ""}`));
    $("view").setAttribute("aria-label", `A tray of ${all.tiles.length} square tiles seen from above. ${all.tiles.filter(t => Math.abs(lean(t.deg)) > 0.5).length} of them lean. Arrow keys look around.`);
  } else {
    const [end, name] = post(score);
    fill(tag, el("b", {}, figure(end, score)), ` ${name}`);
    $("view").setAttribute("aria-label", `A tray with 100 places. ${view.laid} tiles are laid.`);
  }
}
function place() {
  const view = $("view").getBoundingClientRect(), tray = $("tray").getBoundingClientRect();
  if (!view.width || !tray.width || !scene) return; // the stage is hidden, or the window has no size for a moment
  scene.place([view.width, view.height], [tray.left - view.left, tray.top - view.top, tray.width, tray.height]);
  const tag = $("tag");
  if (scene.pale) { const [x, y] = scene.project([0, scene.h / 2 + scene.edge(), 0.6]); tag.style.left = `${x - (tray.left - view.left)}px`; tag.style.top = `${y - (tray.top - view.top)}px`; }
}

function hands() {
  const view = $("view"), chip = el("output", { class: "chip", hidden: true });
  view.after(chip);
  let grip = null, back = 0;
  const point = (e, on) => {
    const box = view.getBoundingClientRect(), i = on ? scene.pick(e.clientX - box.left, e.clientY - box.top) : -1, deg = i < 0 ? null : lean(scene.tiles[i].deg), show = deg !== null && !scene.pale;
    scene.raise(show ? i : -1);
    chip.hidden = !show;
    if (show) { chip.textContent = Math.abs(deg) < 0.005 ? "Straight" : `Leans ${Math.abs(deg).toFixed(1)}° ${deg > 0 ? "left" : "right"}`; chip.style.left = `${e.clientX - box.left + view.offsetLeft}px`; chip.style.top = `${e.clientY - box.top + view.offsetTop}px`; }
  };
  const turn = to => { scene.look(to); $("stage").classList.toggle("turning", to.some(v => Math.abs(v) > 0.01)); }; // the agents beside the tray make room
  const home = () => {
    const from = scene.turn, start = performance.now(), run = now => {
      const t = still.matches ? 1 : Math.min(1, (now - start) / 420), k = (1 - t) ** 3;
      turn([from[0] * k, from[1] * k]);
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
    turn([Math.max(-0.32, Math.min(0.32, -dx * 0.003)), Math.max(-0.4, Math.min(0.6, -dy * 0.003))]);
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
    turn([Math.max(-0.32, Math.min(0.32, scene.turn[0] + step[0])), Math.max(-0.4, Math.min(0.6, scene.turn[1] + step[1]))]);
  });
}

// The score: one number, and one line moving toward another

const svg = (tag, props, ...kids) => { const n = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(props)) n.setAttribute(k, v); n.append(...kids); return n; };
function renderScore(goal) {
  const box = $("score"), tally = $("tally"), score = goal.score ?? {}, [end, name] = post(score), now = number(score.now), d = digits(score);
  const points = list(score.history).map(([at, v]) => [time(at), number(v)]).filter(([t, v]) => t !== null && v !== null);
  tally.hidden = now === null;
  if (now !== null) {
    if (!tally.firstChild) tally.append(el("b"), el("span"));
    setText(tally.firstChild, put(now, d)); setText(tally.lastChild, `${score.label ?? "Score"}. ${told(score)}`);
  }
  box.hidden = !points.length || now === null || end === null;
  const W = Math.round(box.clientWidth);
  if (box.hidden || !W) return;
  const until = Math.max(time(state.snap.at), points.at(-1)[0] + 60000), t0 = points[0][0], key = JSON.stringify([goal.id, score, W]);
  if (renderScore.key === key && (until - renderScore.until) * 50 < until - t0) return; // time alone redraws it only once the line has grown by a fiftieth
  renderScore.key = key; renderScore.until = until;
  const had = box.contains(document.activeElement) ? renderScore.at : null;
  const H = 116, L = 2, R = 14, top = 24, bottom = H - 22, all = [...points.map(p => p[1]), end, now], lo = Math.min(...all), hi = Math.max(...all);
  const x = t => L + (t - t0) / (until - t0) * (W - L - R), y = v => hi === lo ? (top + bottom) / 2 : top + (hi - v) / (hi - lo) * (bottom - top);
  let path = `M${x(t0)} ${y(points[0][1])}`;
  points.slice(1).forEach(([t, v]) => { path += `H${x(t)}V${y(v)}`; });
  path += `V${y(now)}H${W - R}`;
  const under = y(end) > y(now), chart = svg("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", tabindex: 0, "aria-label": `${score.label}: started at ${put(points[0][1], d)}, now ${put(now, d)}. ${name}: ${put(end, d)}.` },
    svg("path", { class: "gap", d: `${path}V${y(end)}H${x(t0)}Z` }), svg("line", { class: "rival", x1: L, x2: W - R, y1: y(end), y2: y(end) }), svg("path", { class: "ours", d: path }), svg("circle", { class: "end", cx: W - R, cy: y(now), r: 5 }));
  const label = (tx, ty, anchor, text) => { const n = svg("text", { class: "name", x: tx, y: ty, "text-anchor": anchor }); n.textContent = text; chart.append(n); };
  label(L, y(end) + (under ? 16 : -9), "start", `${name}, ${put(end, d)}`);
  label(L, y(points[0][1]) + (under ? -9 : 16), "start", `Start, ${put(points[0][1], d)}`);
  label(W - R, y(now) + (under ? -11 : 18), "end", "now");
  const hair = svg("line", { class: "hair", y1: top - 8, y2: bottom + 8, x1: 0, x2: 0, visibility: "hidden" }), tip = el("output", { class: "chip", hidden: true });
  chart.append(hair);
  const at = i => { const [t, v] = points[i]; hair.setAttribute("x1", x(t)); hair.setAttribute("x2", x(t)); hair.setAttribute("visibility", "visible"); tip.hidden = false; fill(tip, el("b", {}, put(v, d)), ` at ${clock(t)}`); tip.style.left = `${Math.min(W - 60, Math.max(60, x(t)))}px`; tip.style.top = `${y(v)}px`; renderScore.at = i; };
  const off = () => { hair.setAttribute("visibility", "hidden"); tip.hidden = true; };
  chart.addEventListener("pointermove", e => { const px = (e.clientX - chart.getBoundingClientRect().left); at(points.reduce((b, p, i) => Math.abs(x(p[0]) - px) < Math.abs(x(points[b][0]) - px) ? i : b, 0)); });
  chart.addEventListener("pointerleave", off); chart.addEventListener("blur", off); chart.addEventListener("focus", () => at(points.length - 1));
  chart.addEventListener("keydown", e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); at(Math.max(0, Math.min(points.length - 1, renderScore.at + s))); } });
  fill(box, chart, tip);
  if (had !== null) { chart.focus({ preventScroll: true }); at(Math.min(had, points.length - 1)); } // a reader who was on the chart stays on it
}

// The goal in words, the results, the money

const given = v => v !== null && v !== undefined && v !== "";
const pair = ([label, value, ...more], kind) => el("div", { class: kind }, el("dt", {}, label), el("dd", {}, String(value)), more.filter(given).map(m => el("dd", { class: "more-on" }, m)));
/** A fact is large when the feed marks it, and set as running text when it is long. */
const factPair = f => pair([f.label, f.value], f.lead === true ? "fact lead" : String(f.value).length > 44 ? "fact long" : "fact");
function ends(goal) {
  if (time(goal.deadline) === null) return ["No deadline"];
  const left = (time(goal.deadline) - Date.now()) / 1000;
  return [left < 0 ? "Ended" : `In ${span(left)}`, date(goal.deadline)];
}

function renderGoal(goal) {
  setText($("line"), goal.line ?? "");
  setText($("goal-title"), goal.title ?? "");
  const score = goal.score ?? {}, bare = !goal.picture && way(score) === null, quiet = !list(goal.board).length, facts = list(goal.facts).filter(f => f && given(f.value) && !(bare && goal.status === "paused" && f.label === "Now")), history = list(score.history);
  const key = JSON.stringify([goal.id, goal.why, goal.money, ends(goal), goal.judge, goal.status, score, facts, quiet]);
  if (renderGoal.key === key) return;
  renderGoal.key = key;
  // Without a conversation the facts take its place beside the work. Without a score the case for the goal takes the place of the work.
  fill($("quiet-facts"), quiet ? facts.map(factPair) : []);
  $("quiet-title").hidden = $("quiet-facts").hidden = !facts.length;
  $("about-goal").hidden = bare; $("case").hidden = !bare;
  if (bare) { fill($("case"), makeCase(goal)); return; }
  fill($("facts"), [["Why it matters", goal.why], ["At stake", goal.money], ["Ends", ends(goal).join(", on ")], ["Who decides", goal.judge]].filter(([, v]) => given(v)).map(r => pair(r)), quiet ? [] : facts.map(factPair),
    history.length > 0 && el("div", { class: "every" }, el("dt", {}, "Every score"), el("dd", {}, el("details", {}, el("summary", {}, count(history.length, "score")), el("table", {}, el("tbody", {}, history.slice().reverse().map(([at, v]) => el("tr", {}, el("td", {}, clock(at)), el("td", {}, number(v) === null ? "" : put(v, digits(score) && Math.max(4, digits(score))))))))))));
}
/** What a goal waits for, in the words of its own fact "Now". */
const reason = goal => list(goal.facts).find(f => f?.label === "Now")?.value ?? null;
function makeCase(goal) {
  const score = goal.score ?? {}, [end, name] = post(score), cut = /^(.+?)(?:: |\. |; |$)(.*)$/s.exec(goal.money ?? "") ?? [];
  const prize = /^none$/i.test(cut[1] ?? "") ? "No prize money" : cut[1], scale = `${score.label ?? "Score"}, ${score.better === "lower" ? "lower" : "higher"} is better.`;
  return [
    goal.status === "proposed" ? el("div", { class: "yes" }, el("h3", {}, "This goal needs the human's yes."), el("p", {}, "The human opens it by saying so in the session that runs the company. Then its judge gets a last check, and agents take their seats."))
      : el("div", { class: "yes calm" }, el("h3", {}, { paused: "This goal is paused.", won: "This goal is won.", retired: "This goal is closed." }[goal.status] ?? "This goal has no score yet."), given(reason(goal)) && goal.status === "paused" && el("p", {}, `${reason(goal).replace(/^Paused: /, "")}.`.replace(/^./, c => c.toUpperCase()).replace(/\.\.$/, "."))),
    el("dl", {}, given(prize) && pair(["What can be won", prize, cut[2].replace(/^[a-z]/, c => c.toUpperCase())], "prize"), pair(["When it ends", ...ends(goal)]),
      pair([name === OWN ? "The score to reach" : "The score to beat", end === null ? "Not known yet" : figure(end, score), name === OWN ? `Our target. ${scale}` : `${name ? `${name}. ` : ""}${scale}`]),
      given(goal.judge) && pair(["Who decides", goal.judge], "text"), given(goal.why) && pair(["Why it matters", goal.why], "text"))];
}

const OF_SQUARES = /^\d+ squares$/;
/** What a result is worth, in one sentence or two, never more than the numbers show. A side is a record only when it beats every reported one by 0.0001. */
function worth(r) {
  const now = Number(r.now), reported = Number(r.reported);
  if (!OF_SQUARES.test(r.what)) return [{ record: "Better than anyone has reported.", "beats-published": "Better than every public one.", improvement: "Better than our last." }[r.level] ?? r.level];
  if (r.level === "record") return ["Smaller than any side ever reported."];
  if (r.level === "improvement") return ["Smaller than our last."];
  if (r.level !== "beats-published") return [r.level];
  return ["Smaller than any packing you can download.", " ", el("span", {}, !(reported > 0) ? "Not a record." : now > reported ? `A rival reports ${apart(now, reported, 5)[1]}.` : "Level with the best side reported, so not a record yet.")];
}
/** From the old value to the new one. */
function step(r) {
  const was = Number(r.was), now = Number(r.now), full = `${r.was} → ${r.now}`;
  if (!(was > 0 && now > 0 && now <= was) || !OF_SQUARES.test(r.what)) return el("p", { class: "change" }, given(r.was) && `${r.was} → `, el("b", {}, r.now)); // the first result has nothing before it
  if (now === was) return el("p", { class: "change", title: `In full: ${full}` }, "Side ", el("b", {}, now.toFixed(5)), ", shorter by less than 0.000001"); // the difference lies behind the decimals that the feed gives
  const [a, b] = apart(was, now, 5);
  return el("p", { class: "change", title: `In full: ${full}` }, el("span", {}, "Side ", a, " → ", el("b", {}, b), ","), " ", el("span", {}, "shorter by ", (was - now).toFixed(Math.max(4, -Math.floor(Math.log10(was - now))))));
}
function renderResults() {
  const all = state.snap.goals.flatMap(g => list(g.results).map(r => ({ ...r, goal: g }))).sort((a, b) => String(b.at).localeCompare(String(a.at))), box = $("sealed"), key = JSON.stringify(all.map(r => [r.at, r.what, r.sha256, r.level, r.reported]));
  if (renderResults.key === key) return;
  renderResults.key = key;
  if (!all.length) { fill(box, el("p", { class: "empty" }, "None yet. The first result will appear here as soon as the checker accepts it.")); return; }
  const many = new Set(all.map(r => r.goal.id)).size > 1; // then each row says for which goal it is
  const row = r => el("li", { "data-level": r.level }, el("h3", {}, r.what), step(r), el("p", { class: "level" }, worth(r)),
    el("p", { class: "by" }, `${r.seat}, `, moment(r.at, false), many && `, for ${r.goal.title}`), r.sha256 ? proof(r.sha256) : el("p", { class: "proof" }, "Replaced by a later result"));
  const day = state.snap.goals.map(g => time(g.compared)).filter(t => t !== null).at(-1), open = 8, items = all.map(row), rest = items.slice(open), ol = el("ol", {}, items.slice(0, open));
  fill(box, all.some(r => OF_SQUARES.test(r.what)) && el("p", { class: "how" }, `Each number is the side of the square that holds them all. Smaller is better.${day ? ` We compare with the packings and sides that were public on ${date(day).replaceAll(" ", "\u00a0")}.` : ""}`), ol,
    rest.length > 0 && el("button", { type: "button", class: "more", onclick: e => { ol.append(...rest); rest[0].tabIndex = -1; rest[0].focus({ preventScroll: true }); e.target.remove(); } }, `Show ${rest.length} more`));
}
const proof = hash => el("p", { class: "proof" }, copier([el("small", {}, "SHA-256"), el("code", {}, hash), el("span", {}, "Copy")], hash, { class: null, "aria-label": `Copy the SHA-256 fingerprint ${hash}` }));

function renderMoney() {
  const t = state.snap.treasury ?? {}, usd = v => `$${v.toLocaleString("en", { maximumFractionDigits: v < 100 && v % 1 ? 2 : 0 })}`, won = number(t.won) ?? 0, spent = number(t.today?.usd), limit = number(t.limits?.usdPerDay), sessions = number(t.today?.sessions);
  setText($("money"), [won > 0 ? `We have won ${usd(won)} so far, and put ${usd(number(t.reinvested) ?? 0)} of it back into the work.` : "We have won nothing yet. Every dollar we win goes back into the work.",
    sessions ? `Today the agents ran ${count(sessions, "session").toLowerCase()}${spent !== null ? `, worth about ${usd(spent)} at list prices` : ""}.` : "", limit ? `The limit is ${usd(limit)} a day.` : ""].filter(Boolean).join(" "));
}

// Goals

const current = () => state.snap.goals.find(g => g.id === state.goal) ?? state.snap.goals.find(g => g.status === "active") ?? state.snap.goals[0];
function pick(id) {
  if (state.goal !== id) { state.goal = id; state.who = state.only = null; state.shown = FIRST; }
  store.set("goal", id);
  render();
}
/** The second line of a goal's tab: what it needs or who is on it, then how far it is. */
function standing(g) {
  const busy = list(g.seats).filter(s => s.state === "working").length;
  if (g.status === "proposed" && !list(g.questions).length) return "Needs the human's yes";
  const now = list(g.questions).length ? "Needs an answer" : g.status === "paused" ? (reason(g) ?? "Paused").split(",")[0] : { won: "Won", retired: "Closed" }[g.status] ?? (busy ? `${busy} ${old() ? "were working" : "working"}` : "No agent on it now");
  return [now, g.status === "active" && brief(g.score ?? {})].filter(Boolean).join(", ");
}
function renderGoals(goal) {
  const goals = state.snap.goals, go = (id, focus) => { history.replaceState(null, "", `#${encodeURIComponent(id)}`); pick(id); if (focus) $(`goal-${id}`)?.focus(); };
  keep($("goals"), goals, g => g.id, g => el("button", { type: "button", role: "tab", id: `goal-${g.id}`, "aria-controls": "table", onclick: () => go(g.id),
    onkeydown: e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { const all = state.snap.goals, i = all.findIndex(o => o.id === g.id); go(all[(i + s + all.length) % all.length].id, true); } } }, el("strong"), el("span")),
  (node, g) => {
    node.setAttribute("aria-selected", String(g === goal)); node.tabIndex = g === goal ? 0 : -1;
    node.classList.toggle("asks", list(g.questions).length > 0);
    setText(node.firstChild, g.title ?? g.id);
    setText(node.lastChild, standing(g));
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
  const s = state.snap, waiting = !s && state.reach === null;
  render.old = old();
  $("live").hidden = !waiting && !s?.goals.length;
  $("live").classList.toggle("waiting", waiting);
  $("results").hidden = $("company").hidden = waiting;
  if (s?.goals.length) {
    const goal = current(), was = render.score;
    renderGoals(goal); renderTalk(goal);
    for (const g of s.goals) for (const m of list(g.board)) state.known.add(`${g.id}-${m.id}`); // only what comes after this is new
    renderSeats(goal); renderGoal(goal); renderScene(goal, s.goals.indexOf(goal)); renderScore(goal);
    render.score = [goal.id, number(goal.score?.now)];
    if (was && was[0] === goal.id && was[1] !== render.score[1] && !still.matches && !$("stage").hidden) scene.ripple(); // the score moved while the reader was watching
    state.fresh = true;
  }
  if (s) { renderResults(); renderMoney(); setText($("stamp"), `Last report ${clock(s.at)}`); }
  if (!waiting && !render.arrived) { render.arrived = true; if (SECTIONS.includes(address())) visit(address(), "auto"); }
}

// Addresses: a goal by its name, or a part of the page

function address() { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ""; } } // a broken address opens the first goal
function visit(id, behavior = slide()) {
  if (id === "top") scrollTo({ top: 0, behavior }); else $(id).scrollIntoView({ behavior });
  $(id).focus({ preventScroll: true });
}
document.addEventListener("click", e => {
  const id = e.target.closest?.('a[href^="#"]')?.hash.slice(1);
  if (!SECTIONS.includes(id) || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); visit(id); // the address keeps the goal that is open
});
addEventListener("hashchange", () => { if (state.snap?.goals.some(g => g.id === address())) pick(address()); else if (SECTIONS.includes(address())) visit(address()); });

// Start

function theme() {
  $("theme").textContent = dark() ? "Switch to light" : "Switch to dark";
  scene.theme(dark()); paintScale(); renderScene.key = undefined;
  render();
}
const chosen = store.get("theme");
if (chosen === "dark" || chosen === "light") document.documentElement.dataset.theme = chosen;
$("theme").addEventListener("click", () => { document.documentElement.dataset.theme = dark() ? "light" : "dark"; store.set("theme", document.documentElement.dataset.theme); theme(); });
night.addEventListener("change", theme);
$("goals").addEventListener("scroll", fade, { passive: true });
addEventListener("resize", fade);
$("earlier").addEventListener("click", () => { state.shown += 20; render(); });
$("view").addEventListener("flat", () => { startScene(true); renderScene.key = undefined; render(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) { state.reach = null; pull(); } });
setInterval(() => {
  if (document.hidden || !state.snap) return;
  if (render.old !== old()) render(); else renderNow();
  document.querySelectorAll("[data-ago]").forEach(n => setText(n, sayAgo(n.dateTime, n.dataset.ago === "short")));
}, 5000);

state.goal = SECTIONS.includes(address()) ? store.get("goal") : address();
try { const last = store.get("last"); if (last) take(JSON.parse(last), false); } catch { state.snap = null; } // a damaged copy is ignored; the feed brings a new one
startScene(); hands();
new ResizeObserver(() => { place(); if (state.snap?.goals.length) renderScore(current()); }).observe($("stage"));
new ResizeObserver(([e]) => e.target.style.setProperty("--desk", `${Math.ceil(e.target.offsetHeight)}px`)).observe($("desk"));
theme();
pull();
document.fonts?.addEventListener("loadingdone", showTab); // the names change width when the typeface arrives
