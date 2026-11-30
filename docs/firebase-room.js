import { firebaseConfig } from "./firebase-config.js";

const firebaseVersion = "12.4.0";
const moduleUrl = name => "https://www.gstatic.com/firebasejs/" + firebaseVersion + "/firebase-" + name + ".js";
const validCode = /^[A-HJ-NP-Z2-9]{6}$/;
let opening;

export function connect() {
  opening ??= initialize().catch(error => {
    opening = undefined;
    if (error.code === "auth/operation-not-allowed") {
      throw new Error("Firebase chưa bật phương thức đăng nhập ẩn danh.");
    }
    throw error;
  });
  return opening;
}

async function initialize() {
  if (![firebaseConfig.apiKey, firebaseConfig.projectId, firebaseConfig.databaseURL].every(Boolean)) {
    throw new Error("Game chưa được kết nối Firebase. Cần cấu hình Firebase của dự án trước khi tạo phòng.");
  }
  const [{ initializeApp, getApps }, authModule, dbModule] = await Promise.all([
    import(moduleUrl("app")), import(moduleUrl("auth")), import(moduleUrl("database"))
  ]);
  const app = getApps()[0] ?? initializeApp(firebaseConfig);
  const auth = authModule.getAuth(app);
  await auth.authStateReady();
  const user = auth.currentUser ?? (await authModule.signInAnonymously(auth)).user;
  return makeClient(dbModule, dbModule.getDatabase(app), user.uid);
}

function makeClient(sdk, db, uid) {
  const { ref, get, set, remove, onValue, onDisconnect, runTransaction, serverTimestamp } = sdk;
  const path = (code, tail = "") => ref(db, "rooms/" + code + tail);
  const privatePath = "/private/" + uid;
  let offset = 0;
  let connected = false;
  onValue(ref(db, ".info/serverTimeOffset"), snap => { offset = snap.val() || 0; });
  onValue(ref(db, ".info/connected"), snap => { connected = snap.val() === true; });
  const now = () => Date.now() + offset;

  async function getMeta(code) {
    if (!validCode.test(code)) throw new Error("Nhập mã phòng gồm 6 ký tự hợp lệ.");
    const meta = (await get(path(code, "/meta"))).val();
    if (meta?.expires > now()) return meta;
    if (meta) remove(path(code)).catch(() => {});
    throw Object.assign(new Error("Phòng đã đóng hoặc mã phòng không tồn tại."), { closed: true });
  }

  function awaitReceipt(code, id, write) {
    return new Promise((resolve, reject) => {
      let unsubscribe = () => {};
      const finish = callback => value => {
        clearTimeout(timer);
        unsubscribe();
        callback(value);
      };
      const fail = finish(reject);
      const timer = setTimeout(() => fail(new Error("Chủ phòng chưa phản hồi. Hãy nhờ chủ phòng mở lại tab game rồi thử lại.")), 12_000);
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
    const command = { ...data, id, action, sent: serverTimestamp() };
    return awaitReceipt(code, id, set(path(code, "/commands/" + uid), command));
  }

  async function enter(mode, code, name) {
    if (mode === "create") {
      const { createRoom, makeCode } = await import("./game.mjs?v=2");
      const newCode = makeCode();
      await set(path(newCode), createRoom(newCode, uid, name, now()));
      return { code: newCode, owner: true };
    }
    const meta = await getMeta(code);
    const owner = meta.owner === uid;
    const personal = (await get(path(code, privatePath + "/view"))).val();
    if (!personal) {
      if (mode === "resume") throw Object.assign(new Error("Phiên chơi đã đóng. Hãy vào lại bằng mã phòng."), { closed: true });
      await send(code, "join", { name });
    }
    return { code, owner };
  }

  async function listen(session, callbacks) {
    const { code, owner } = session;
    const unsubscribe = [];
    let disposed = false;
    let meta;
    let live = false;
    let publicState;
    let personal;
    let expiryTimer;
    const render = () => {
      if (!disposed && publicState && personal && publicState.revision === personal.revision) {
        const allies = new Set(personal.allies ?? []);
        callbacks.state({
          ...publicState, now: now(), events: publicState.events ?? [], couriers: publicState.couriers ?? [],
          messages: publicState.messages ?? [], players: (publicState.players ?? []).map(p => ({ ...p, ally: allies.has(p.id) })),
          me: { ...personal, intel: personal.intel ?? [] }
        });
      }
    };
    const observe = (tail, handle) => {
      unsubscribe.push(onValue(path(code, tail), snap => {
        if (!disposed) handle(snap.val());
      }, () => {
        if (!disposed) callbacks.connection("Đang chờ đồng bộ dữ liệu phòng…");
      }));
    };
    const report = () => callbacks.connection(owner
      ? (connected ? "" : "Đang kết nối lại với Firebase…")
      : (live && connected ? "" : "Đang chờ chủ phòng mở lại tab game…"));

    if (owner) unsubscribe.push(await coordinate(code, callbacks));
    observe("/meta", value => {
      meta = value;
      clearTimeout(expiryTimer);
      if (!meta) {
        callbacks.closed("Phòng đã đóng.");
        return;
      }
      expiryTimer = setTimeout(() => {
        if (meta.expires > now()) return;
        remove(path(code)).catch(() => {});
        callbacks.closed("Phòng đã hết hạn.");
      }, Math.max(50, meta.expires - now() + 100));
    });
    observe("/online", value => { live = value === true; report(); });
    observe("/public", value => { publicState = value; render(); });
    observe(privatePath + "/view", value => { personal = value; render(); });
    unsubscribe.push(onValue(ref(db, ".info/connected"), report));
    return () => {
      disposed = true;
      clearTimeout(expiryTimer);
      unsubscribe.forEach(stop => stop());
    };
  }

  async function coordinate(code, callbacks) {
    const { nextRoom } = await import("./game.mjs?v=2");
    const roomRef = path(code);
    const onlineRef = path(code, "/online");
    let disposed = false;
    let timer;
    let working = false;
    let latest;

    function schedule() {
      clearTimeout(timer);
      if (disposed || working || !connected || !latest?.meta) return;
      const command = Object.keys(latest.commands ?? {}).length > 0;
      const due = Math.min(latest.meta.expires, latest.core.deadline ?? Infinity);
      if (command || due <= now()) {
        working = true;
        runTransaction(roomRef, record => record ? nextRoom(record, now()) : undefined,
          { applyLocally: false }).then(result => {
          latest = result.snapshot.val();
        }).catch(() => {
          callbacks.connection("Chủ phòng đang kết nối lại với Firebase…");
        }).finally(() => {
          working = false;
          if (!disposed) timer = setTimeout(schedule, 250);
        });
      } else {
        timer = setTimeout(schedule, Math.max(50, due - now() + 25));
      }
    }

    const stopRoom = onValue(roomRef, snap => { latest = snap.val(); schedule(); });
    const stopConnection = onValue(ref(db, ".info/connected"), async snap => {
      if (disposed || snap.val() !== true) return;
      try {
        await onDisconnect(onlineRef).set(false);
        if (!disposed) await set(onlineRef, true);
        schedule();
      } catch {
        if (!disposed && latest?.meta) callbacks.connection("Chưa xác nhận được kết nối của chủ phòng.");
      }
    });
    return () => {
      disposed = true;
      clearTimeout(timer);
      stopRoom();
      stopConnection();
    };
  }

  return {
    enter, listen, send,
    leave: session => session.owner ? remove(path(session.code)) : send(session.code, "leave")
  };
}
