import { connect } from "./firebase-room.js";
const $ = id => document.getElementById(id);
const params = new URL(location.href).searchParams;
const storeKey = "lang-mu-suong-session";
const home = new URL("./", location.href);
let session = readSession();
let state;
let stopListening;
let client;
let busy = false;
let generation = 0;
let receivedAt;
let lastRender = {};

function readSession() {
  try { return JSON.parse(localStorage.getItem(storeKey)); } catch { return null; }
}

function keepSession(value) {
  session = value;
  try {
    if (value) localStorage.setItem(storeKey, JSON.stringify(value));
    else localStorage.removeItem(storeKey);
  } catch {}
}

function button(label, action, pressed) {
  const node = document.createElement("button");
  node.type = "button";
  node.textContent = label;
  if (typeof pressed === "boolean") node.setAttribute("aria-pressed", pressed);
  node.addEventListener("click", action);
  return node;
}

function item(text) {
  const li = document.createElement("li");
  li.textContent = text;
  return li;
}

function update(key, value, render) {
  const hash = JSON.stringify(value);
  if (lastRender[key] !== hash) {
    lastRender[key] = hash;
    render();
  }
}

const phases = {
  lobby: ["Ph�ng ch?", "G?i ma ho?c l?i m?i cho b?n b�. Ch? ph�ng c� th? b?t d?u khi d? 5 ngu?i."],
  night: ["D�m xu?ng", "C�c vai c� nang l?c s? ch?n m?c ti�u b� m?t."],
  discussion: ["Tr?i s�ng", "D?c nh?t ky r?i c�ng trao d?i manh m?i tru?c khi b? phi?u."],
  vote: ["B? phi?u", "Ch?n ngu?i b?n nghi ng? ho?c b? qua. H�a phi?u th� m?i ngu?i ? l?i."],
  finished: ["K?t th�c", ""]
};

function clock() {
  if (!state?.deadline) { $("clock").textContent = ""; return; }
  const seconds = Math.max(0, Math.ceil((state.deadline - state.now - (performance.now() - receivedAt)) / 1000));
  $("clock").textContent = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function draw(next) {
  state = next;
  receivedAt = performance.now();
  $("landing").hidden = true;
  $("room").hidden = false;
  $("room-code").textContent = next.code;
  $("round").textContent = next.round > 0 ? "VONG " + next.round : "CH? NGU?I CHOI";
  const [title, hint] = phases[next.phase];
  $("phase-title").textContent = title;
  $("phase-hint").textContent = next.winner ?
    (next.winner === "H�a" ? "V�n d?u h�a." : "Phe " + next.winner + " th?ng!") +
      (next.couriers.length ? " C�ng th?ng: " + next.couriers.join(", ") + "." : "") :
    next.deadline && !next.me.alive ? "B?n da b? lo?i v� c� th? theo doi ph?n c�n l?i." : hint;
  clock();
  const host = next.host === next.me.id;
  const lobby = next.phase === "lobby";
  const hostAction = $("host-action");
  hostAction.hidden = !(host && (lobby || next.phase === "finished"));
  hostAction.disabled = busy || (lobby && next.players.length < next.min);
  hostAction.textContent = lobby ? "B?t d?u v�n" : "M? v�n m?i";
  $("roster-title").textContent = "Ngu?i choi � " + next.players.length + "/" + next.max;
  update("roster", [next.players, next.phase, next.host, next.me.id], () => {
    $("roster").replaceChildren(...next.players.map(p => {
      const li = document.createElement("li");
      if (!p.alive) li.className = "out";
      const avatar = document.createElement("span");
      avatar.className = "avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = Array.from(p.name)[0].toUpperCase();
      const text = document.createElement("div");
      text.textContent = p.name;
      const meta = [p.id === next.me.id && "B?n", p.id === next.host && "Ch? ph�ng",
        !p.alive && "Da lo?i", p.role, p.ally && !p.role && "D?ng d?i"].filter(Boolean);
      if (meta.length) {
        const small = document.createElement("small");
        small.textContent = meta.join(" � ");
        text.append(small);
      }
      li.append(avatar, text);
      return li;
    }));
  });
  const targets = next.players.filter(p => p.alive &&
    (p.id !== next.me.id || next.me.selfTarget) && (!p.ally || next.phase !== "night"));
  update("actions", [next.me.canAct, next.me.selected, next.phase, next.round, targets], () => {
    const options = next.me.canAct ? [...targets, { id: "skip", name: "B? qua" }] : [];
    $("actions").replaceChildren(...options.map(p => button(p.name,
      () => command(next.phase, { target: p.id, round: next.round }), p.id === next.me.selected)));
  });
  $("role-panel").hidden = !next.me.role;
  if (next.me.role) {
    $("role-title").textContent = next.me.role[0] + " � " + next.me.role[1];
    $("role-info").textContent = next.me.role[2];
  }
  update("intel", next.me.intel, () => $("intel").replaceChildren(...next.me.intel.map(item)));
  update("events", next.events, () => $("events").replaceChildren(...(next.events.length ? next.events : ["S? ki?n trong v�n s? hi?n t?i d�y."]).slice().reverse().map(item)));
  update("messages", next.messages, () => {
    const list = $("messages");
    const atBottom = list.scrollHeight - list.clientHeight - list.scrollTop < 28;
    list.replaceChildren(...(next.messages.length ? next.messages.map(msg => {
      const li = item(" " + msg.text);
      const name = document.createElement("strong");
      name.textContent = msg.name + " �";
      li.prepend(name);
      return li;
    }) : [item("Chua c� tin nh?n.")]));
    if (atBottom) list.scrollTop = list.scrollHeight;
  });
  $("chat").hidden = !next.me.canChat;
  $("chat-hint").hidden = next.me.canChat;
  $("chat-hint").textContent = next.me.alive ? "Tr� chuy?n m? l?i v�o ban ng�y." : "Ngu?i b? lo?i c� th? theo doi cu?c tr� chuy?n.";
}


function showLanding(note = "") {
  generation++;
  stopListening?.();
  stopListening = undefined;
  keepSession(null);
  state = undefined;
  lastRender = {};
  $("chat-text").value = "";
  $("room-error").textContent = "";
  $("connection").textContent = "";
  $("room").hidden = true;
  $("landing").hidden = false;
  $("entry-error").textContent = note;
  history.replaceState(null, "", home);
}

async function openRoom(mode, code, name) {
  busy = true;
  const epoch = ++generation;
  try {
    client ??= await connect();
    const identity = await client.enter(mode, code, name);
    if (generation !== epoch) return;
    const current = { ...identity, name };
    keepSession(current);
    const url = new URL(home);
    url.searchParams.set("room", current.code);
    history.replaceState(null, "", url);
    stopListening?.();
    stopListening = await client.listen(current, {
      state: next => {
        if (generation !== epoch) return;
        draw(next);
      },
      connection: message => {
        if (generation === epoch) $("connection").textContent = message;
      },
      closed: note => {
        if (generation === epoch) showLanding(note);
      }
    });
    if (generation !== epoch) {
      stopListening?.();
      stopListening = undefined;
    }
  } finally {
    busy = false;
    if (state) $("host-action").disabled = state.phase === "lobby" && state.players.length < state.min;
  }
}

async function command(action, data = {}) {
  if (busy || !session) return false;
  busy = true;
  const notice = $("room-error");
  notice.textContent = "";
  try {
    if (action === "leave") {
      await client.leave(session);
      showLanding();
    } else {
      await client.send(session.code, action, data);
    }
    return true;
  } catch (error) {
    notice.textContent = error.message || "K?t n?i b? gi�n do?n.";
    return false;
  } finally {
    busy = false;
    if (state) $("host-action").disabled = state.phase === "lobby" && state.players.length < state.min;
  }
}

$("entry").addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  const code = $("code").value.trim().toUpperCase();
  const name = $("name").value.trim();
  const mode = event.submitter?.value ?? (code ? "join" : "create");
  const notice = $("entry-error");
  if (mode === "join" && !/^[A-HJ-NP-Z2-9]{6}$/.test(code)) {
    notice.textContent = "Nh?p ma ph�ng g?m 6 ky t?.";
    $("code").focus();
    return;
  }
  const buttons = [...event.currentTarget.querySelectorAll("button")];
  buttons.forEach(b => { b.disabled = true; });
  notice.textContent = "Dang k?t n?i.";
  try {
    await openRoom(mode, code, name);
    notice.textContent = "";
  } catch (error) {
    notice.textContent = error.message || "K?t n?i b? gi�n do?n.";
  } finally {
    buttons.forEach(b => { b.disabled = false; });
  }
});

$("host-action").addEventListener("click", () => command(state.phase === "lobby" ? "start" : "reset"));
$("leave").addEventListener("click", () => {
  if (session.owner && !confirm("D�ng ph�ng cho t?t c? ngu?i choi?")) return;
  if (!session.owner && state.deadline && !confirm("R?i v�n dang di?n ra?")) return;
  command("leave");
});
$("invite").addEventListener("click", async () => {
  const url = new URL(home);
  url.searchParams.set("room", state.code);
  try {
    await navigator.clipboard.writeText(url.href);
    $("invite").textContent = "Da sao ch�p";
    setTimeout(() => { $("invite").textContent = "Sao ch�p l?i m?i"; }, 1600);
  } catch {
    window.prompt("Sao ch�p du?ng d?n m?i", url.href);
  }
});
$("chat").addEventListener("submit", async event => {
  event.preventDefault();
  const input = $("chat-text");
  const sent = input.value.trim();
  if (sent && await command("chat", { text: sent }) && input.value.trim() === sent) input.value = "";
});
document.addEventListener("visibilitychange", clock);
setInterval(clock, 500);

const invite = params.get("room")?.toUpperCase();
if (invite) {
  $("code").value = invite;
  $("entry").querySelector("button[value=join]").classList.add("primary");
  $("entry").querySelector("button[value=create]").classList.remove("primary");
}
if (session?.name) $("name").value = session.name;
if (session?.code && (!invite || invite === session.code)) {
  $("entry-error").textContent = "Dang k?t n?i l?i v?i ph�ng.";
  openRoom("resume", session.code, session.name).then(() => {
    $("entry-error").textContent = "";
  }).catch(error => {
    if (error.closed) showLanding(error.message);
    else $("entry-error").textContent = error.message;
  });
}
