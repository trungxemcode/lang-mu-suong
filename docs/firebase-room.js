import { firebaseConfig } from "./firebase-config.js";

const sdkVersion = "12.4.0";
const moduleUrl = name => "https://www.gstatic.com/firebasejs/" + sdkVersion + "/firebase-" + name + ".js";
const validCode = /^[A-HJ-NP-Z2-9]{6}$/;
const absenceLimit = 3_600_000;
let modules;
let currentClient;

function normalizeGame(game) {
  if (game === "liars") return "liars";
  if (game === "uno") return "uno";
  if (game === "monopoly") return "monopoly";
  if (game === "ludo") return "ludo";
  return "feign";
}

function loadEngine(gameType = "feign") {
  const g = normalizeGame(gameType);
  if (g === "liars") return import("./liars-game.mjs?v=liars-3");
  if (g === "uno") return import("./uno-game.mjs?v=uno-1");
  if (g === "monopoly") return import("./monopoly-game.mjs?v=mono-2");
  if (g === "ludo") return import("./ludo-game.mjs?v=ludo-2");
  return import("./game.mjs?v=feign-13");
}

async function loadFirebase() {
  const [{ initializeApp, getApps }, authModule, dbModule] = await Promise.all([
    import(moduleUrl("app")), import(moduleUrl("auth")), import(moduleUrl("database"))
  ]);
  const app = getApps()[0] ?? initializeApp(firebaseConfig);
  const auth = authModule.getAuth(app);
  await auth.authStateReady();
  return { auth, authModule, dbModule, db: dbModule.getDatabase(app) };
}

function ready() {
  modules ??= loadFirebase().catch(error => { modules = undefined; throw error; });
  return modules;
}

export function prepare() { ready().catch(() => {}); }

const adminEmailKey = "lang-mu-suong-admin-email";

export async function sendAdminLink(email, url) {
  const { auth, authModule } = await ready();
  await authModule.sendSignInLinkToEmail(auth, email, { url, handleCodeInApp: true });
  try { localStorage.setItem(adminEmailKey, email); } catch {}
}

export async function isAdminLink(url) {
  const { auth, authModule } = await ready();
  return authModule.isSignInWithEmailLink(auth, url);
}

export async function connect(emailLink = "", email = "") {
  const { auth, authModule, dbModule, db } = await ready();
  let user;
  if (emailLink) {
    let saved;
    try { saved = localStorage.getItem(adminEmailKey); } catch {}
    const address = email || saved;
    if (!address) {
      throw Object.assign(new Error("Nhập lại email admin để xác nhận đăng nhập."), { needsEmail: true });
    }
    user = (await authModule.signInWithEmailLink(auth, address, emailLink)).user;
    try { localStorage.removeItem(adminEmailKey); } catch {}
  } else {
    user = auth.currentUser ?? (await authModule.signInAnonymously(auth)).user;
  }
  if (currentClient?.uid !== user.uid || emailLink) {
    let admin = false;
    if (!user.isAnonymous) {
      try { admin = (await dbModule.get(dbModule.ref(db, "adminAccess"))).exists(); } catch {}
    }
    currentClient = makeClient(dbModule, db, user.uid, admin);
  }
  if (emailLink && !currentClient.admin) throw new Error("Email này chưa có quyền admin.");
  return currentClient;
}

function hex(bytes) { return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join(""); }

async function passwordProof(password, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const hash = await crypto.subtle.deriveBits({
    name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: 210_000
  }, key, 256);
  return hex(new Uint8Array(hash));
}

function makeClient(sdk, db, uid, admin) {
  const { ref, get, set, remove, onValue, onDisconnect, runTransaction, serverTimestamp } = sdk;
  const path = (code, tail = "") => ref(db, "roomsV2/" + code + tail);
  const privatePath = "/private/" + uid;
  let offset = 0;
  let connected = false;
  onValue(ref(db, ".info/serverTimeOffset"), snap => { offset = snap.val() || 0; });
  onValue(ref(db, ".info/connected"), snap => { connected = snap.val() === true; });
  const now = () => Date.now() + offset;
  const closed = () => Object.assign(new Error("Phòng đã đóng hoặc mã phòng không tồn tại."), { closed: true });

  function awaitReceipt(code, id, write) {
    return new Promise((resolve, reject) => {
      let unsubscribe = () => {};
      const finish = callback => value => {
        clearTimeout(timer);
        unsubscribe();
        callback(value);
      };
      const fail = finish(reject);
      const timer = setTimeout(() => fail(new Error("Admin chưa phản hồi. Hãy chờ admin mở lại phòng rồi thử lại.")), 12_000);
      unsubscribe = onValue(path(code, privatePath + "/receipt"), snap => {
        const receipt = snap.val();
        if (receipt?.id !== id) return;
        if (receipt.ok) finish(resolve)(receipt);
        else fail(new Error(receipt.error));
      }, fail);
      write.catch(fail);
    });
  }

  function send(code, action, data = {}) {
    if (!connected) return Promise.reject(new Error("Đang kết nối Firebase. Hãy thử lại sau vài giây."));
    const id = crypto.randomUUID();
    return awaitReceipt(code, id, set(path(code, "/commands/" + uid), {
      ...data, id, action, sent: serverTimestamp()
    }));
  }

  async function enter(mode, code, name, password, timings, skills, options = {}) {
    const gameType = normalizeGame(options.game);
    if (mode === "create") {
      if (!admin) throw new Error("Chỉ admin có quyền tạo phòng.");
      if (password.length < 6) throw new Error("Mật khẩu phòng cần ít nhất 6 ký tự.");
      const { createRoom, makeCode } = await loadEngine(gameType);
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      const proof = await passwordProof(password, salt);
      const newCode = makeCode();
      const record = createRoom(newCode, uid, name, now(), salt, proof, timings, skills);
      record.presence = { lastSeen: serverTimestamp(), online: true };
      await set(path(newCode), record);
      return { code: newCode, owner: true, game: gameType };
    }
    if (!validCode.test(code)) throw new Error("Nhập mã phòng gồm 6 ký tự hợp lệ.");
    const [meta, presence, personal] = await Promise.all(
      ["/meta", "/presence", privatePath].map(tail => get(path(code, tail)).then(snap => snap.val()))
    );
    if (!meta || !presence || presence.lastSeen + absenceLimit <= now()) {
      if (meta && presence) remove(path(code)).catch(() => {});
      throw closed();
    }
    const roomGame = normalizeGame(meta.game);
    if (roomGame !== gameType) {
      throw Object.assign(new Error("Phòng này thuộc trò chơi khác."), { redirectGame: roomGame, code });
    }
    const owner = admin && meta.owner === uid;
    if (personal?.kicked) throw Object.assign(new Error("Bạn đã bị admin mời ra khỏi phòng."), { closed: true });
    if (mode === "resume" && !personal?.view) throw Object.assign(new Error("Phiên đã kết thúc. Hãy nhập lại mật khẩu để vào phòng."), { closed: true });
    if (mode === "join" && !owner) {
      if (!password) throw new Error("Hãy nhập mật khẩu phòng.");
      const proof = await passwordProof(password, meta.salt);
      try { await send(code, "join", { name, proof }); }
      catch (error) {
        if (/permission_denied/i.test(error.code || error.message)) throw new Error("Sai mật khẩu hoặc phòng đã đóng.");
        throw error;
      }
    }
    return { code, owner, game: roomGame };
  }

  async function listen(session, callbacks) {
    const { code, owner } = session;
    const gameType = normalizeGame(session.game);
    const unsubscribe = [];
    let disposed = false;
    let lastPresence;
    let publicState;
    let personal;
    let expiryTimer;
    let joined = false;
    const render = () => {
      if (!disposed && publicState && personal && publicState.revision === personal.revision) {
        if (gameType === "ludo" || publicState.game === "ludo") {
          callbacks.state({
            ...publicState,
            now: now(),
            events: publicState.events ?? [],
            messages: publicState.messages ?? [],
            players: publicState.players ?? [],
            recentFx: publicState.recentFx ?? [],
            me: {
              ...personal,
              tokens: personal.tokens ?? [-1, -1, -1, -1],
              legalMoves: (personal.legalMoves ?? []).map(m => ({ ...m, captures: m.captures ?? [] })),
              blockedMoves: personal.blockedMoves ?? []
            }
          });
          return;
        }
        if (gameType === "monopoly" || publicState.game === "monopoly") {
          callbacks.state({
            ...publicState,
            now: now(),
            events: publicState.events ?? [],
            messages: publicState.messages ?? [],
            players: publicState.players ?? [],
            board: publicState.board ?? [],
            recentFx: publicState.recentFx ?? [],
            me: {
              ...personal,
              buyOptions: personal.buyOptions ?? [],
              upgradeOptions: personal.upgradeOptions ?? [],
              ownedTiles: personal.ownedTiles ?? []
            }
          });
          return;
        }
        if (gameType === "uno" || publicState.game === "uno") {
          callbacks.state({
            ...publicState,
            now: now(),
            events: publicState.events ?? [],
            messages: publicState.messages ?? [],
            players: publicState.players ?? [],
            recentDiscard: publicState.recentDiscard ?? [],
            me: {
              ...personal,
              hand: personal.hand ?? [],
              playableIds: personal.playableIds ?? []
            }
          });
          return;
        }
        if (gameType === "liars" || publicState.game === "liars") {
          callbacks.state({
            ...publicState,
            now: now(),
            events: publicState.events ?? [],
            messages: publicState.messages ?? [],
            players: publicState.players ?? [],
            me: {
              ...personal,
              hand: personal.hand ?? [],
              dice: personal.dice ?? []
            }
          });
          return;
        }
        const allies = new Set(personal.allies ?? []);
        callbacks.state({
          ...publicState, now: now(), events: publicState.events ?? [], couriers: publicState.couriers ?? [],
          publicLog: publicState.publicLog ?? [],
          messages: publicState.messages ?? [], players: (publicState.players ?? []).map(p => ({ ...p, ally: allies.has(p.id) })),
          me: { ...personal, intel: personal.intel ?? [], privateLog: personal.privateLog ?? [] }
        });
      }
    };
    const observe = (tail, handle) => {
      unsubscribe.push(onValue(path(code, tail), snap => { if (!disposed) handle(snap.val()); }, () => {
        if (!disposed) callbacks.connection("Đang chờ đồng bộ dữ liệu phòng.");
      }));
    };
    const report = () => callbacks.connection(connected
      ? (!owner && !lastPresence?.online ? "Admin đang vắng mặt. Phòng sẽ đóng sau 1 giờ vắng mặt." : "")
      : "Đang kết nối lại với Firebase.");

    if (owner) unsubscribe.push(await coordinate(code, callbacks, gameType));
    observe("/meta", value => { if (!value) callbacks.closed("Phòng đã đóng."); });
    observe("/presence", value => {
      lastPresence = value;
      clearTimeout(expiryTimer);
      report();
      if (!value) { callbacks.closed("Phòng đã đóng."); return; }
      expiryTimer = setTimeout(() => {
        if (value.lastSeen + absenceLimit > now()) return;
        remove(path(code)).catch(() => {});
        callbacks.closed("Phòng đã đóng do admin vắng mặt quá 1 giờ.");
      }, Math.max(50, value.lastSeen + absenceLimit - now() + 120));
    });
    observe("/public", value => { publicState = value; render(); });
    observe(privatePath, value => {
      if (value?.kicked) { callbacks.closed("Bạn đã bị admin mời ra khỏi phòng."); return; }
      personal = value?.view;
      if (joined && !personal) { callbacks.closed("Bạn đã rời phòng."); return; }
      joined ||= !!personal;
      render();
    });
    unsubscribe.push(onValue(ref(db, ".info/connected"), report));
    return () => {
      disposed = true;
      clearTimeout(expiryTimer);
      unsubscribe.forEach(stop => stop());
    };
  }

  async function coordinate(code, callbacks, gameType = "feign") {
    const { nextRoom } = await loadEngine(gameType);
    const roomRef = path(code);
    const presenceRef = path(code, "/presence");
    let disposed = false;
    let timer;
    let heartbeat;
    let working = false;
    let latest;

    function schedule() {
      clearTimeout(timer);
      if (disposed || working || !connected || !latest?.meta || !latest.presence) return;
      const command = Object.keys(latest.commands ?? {}).length > 0;
      const due = Math.min(latest.presence.lastSeen + absenceLimit, latest.core.deadline ?? Infinity);
      if (command || due <= now()) {
        working = true;
        runTransaction(roomRef, record => record ? nextRoom(record, now()) : undefined, { applyLocally: false })
          .then(result => { latest = result.snapshot.val(); })
          .catch(() => { callbacks.connection("Admin đang kết nối lại với Firebase."); })
          .finally(() => { working = false; if (!disposed) timer = setTimeout(schedule, 250); });
      } else {
        timer = setTimeout(schedule, Math.max(50, due - now() + 25));
      }
    }

    const beat = () => {
      if (!disposed && connected) return set(presenceRef, { lastSeen: serverTimestamp(), online: true });
    };
    const stopRoom = onValue(roomRef, snap => { latest = snap.val(); schedule(); });
    const stopConnection = onValue(ref(db, ".info/connected"), async snap => {
      clearInterval(heartbeat);
      if (disposed || snap.val() !== true) return;
      try {
        await onDisconnect(presenceRef).set({ lastSeen: serverTimestamp(), online: false });
        if (disposed) return;
        await beat();
        if (!disposed) heartbeat = setInterval(() => beat()?.catch(() => {}), 30_000);
        schedule();
      } catch {
        if (!disposed && latest?.meta) callbacks.connection("Chưa xác nhận được kết nối của admin.");
      }
    });
    return () => {
      disposed = true;
      clearTimeout(timer);
      clearInterval(heartbeat);
      stopRoom();
      stopConnection();
      onDisconnect(presenceRef).cancel().catch(() => {});
      if (connected && latest?.meta) {
        set(presenceRef, { lastSeen: serverTimestamp(), online: false }).catch(() => {});
      }
    };
  }

  return {
    uid, admin, enter, listen, send,
    leave: session => session.owner ? Promise.resolve() : send(session.code, "leave"),
    close: session => remove(path(session.code))
  };
}




