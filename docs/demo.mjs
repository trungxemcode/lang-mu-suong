import { createRoom, nextRoom, playerRoomView } from "./game.mjs?v=dark-actions-1";
import { factionOf, nightPanel } from "./roles.mjs?v=dark-actions-1";

const host = "demo-player";
const names = ["An", "Bích", "Chi", "Dũng", "Giang", "Hà", "Khôi", "Lan", "Minh", "Ngọc", "Phúc"];
const timings = { night: 25, discussion: 15, replay: 6.5 };
const pick = values => values[Math.floor(Math.random() * values.length)];

export function createDemo(onState, clock = Date.now) {
  let offset = 0;
  const now = () => clock() + offset;
  let record = createRoom("DEMO", host, "Bạn", now(), "", "", timings);
  function render() {
    const player = record.core.players.find(p => p.id === host);
    onState(playerRoomView(record.core, player, now()));
  }

  function tick(at, pending = []) {
    record.presence.lastSeen = at;
    record.commands = Object.fromEntries(pending.map(([id, action, data]) => [
      id, { id: crypto.randomUUID(), action, ...data, sent: at }
    ]));
    const updated = nextRoom(record, at);
    if (updated) record = updated;
    else delete record.commands;
    return Boolean(updated);
  }

  function seed() {
    tick(now(), names.map((name, i) => ["bot-" + i, "join", { name, proof: "" }]));
  }

  function start() {
    tick(now(), [[host, "start", {}]]);
    const players = record.core.players;
    const current = players.find(p => p.id === host);
    const doctor = players.find(p => p.role === "doctor");
    if (doctor && current !== doctor) {
      for (const field of ["role", "faction", "cover"]) {
        [current[field], doctor[field]] = [doctor[field], current[field]];
      }
    }
  }

  function botCommands() {
    const { round, phase, players, actions, kills, votes } = record.core;
    const living = players.filter(p => p.alive && !p.left);
    const bots = living.filter(p => p.id !== host);
    const night = phase === "night";
    const orders = [];
    const darkBots = bots.filter(bot => factionOf(bot) === "dark");
    const attackCount = round === 1 || darkBots.length === 1 ? 1 : pick([1, 2]);
    const attackers = night ? darkBots.filter(bot => !kills[bot.id]).slice(0, attackCount) : [];
    for (const bot of bots) {
      const candidates = living.filter(p => p.id !== bot.id && (round !== 1 || p.id !== host));
      if (!night) {
        if (!votes[bot.id]) orders.push([bot.id, "vote", { round, target: pick(candidates)?.id ?? "skip" }]);
        continue;
      }
      const options = nightPanel(record.core, bot);
      if (options?.skill && !actions[bot.id] && (options.canCombine || !attackers.includes(bot))) {
        const protectedGuide = round === 1 && bot.role === "police"
          ? living.find(p => p.role === "lookout" && p.faction === "light")?.id : undefined;
        const target = round === 1 && bot.role === "lookout" && options.targets.includes(host)
          ? host : pick(options.targets.filter(id => round !== 1 || (id !== host && id !== protectedGuide))) ?? "skip";
        const guess = target !== "skip" && options.guesses?.length ? "--role-" + pick(options.guesses).id : "";
        orders.push([bot.id, "night", { round, target: "skill-" + target + guess }]);
      }
    }
    const targets = living.filter(p => factionOf(p) !== "dark" && (round !== 1 || p.id !== host));
    const strikes = attackers.map(bot => {
      const target = targets.splice(Math.floor(Math.random() * targets.length), 1)[0];
      return [bot.id, "night", { round, target: "kill-" + (target?.id ?? "skip") }];
    });
    return { orders, strikes };
  }

  function step() {
    const { phase, deadline } = record.core;
    if (!deadline) return;
    const at = deadline - 1;
    if (phase === "night" || phase === "vote") {
      const { orders, strikes } = botCommands();
      if (orders.length) tick(at, orders);
      if (strikes.length && record.core.phase === phase) tick(at, strikes);
    }
    offset = Math.max(offset, deadline - clock());
    if (record.core.phase === phase) tick(now());
    render();
  }

  seed();
  start();
  const timer = setInterval(() => {
    if (record.core.deadline && now() >= record.core.deadline) step();
  }, 150);
  return {
    render,
    step,
    send(action, data) {
      if (action === "reset") {
        tick(now(), [[host, "reset", {}]]);
        start();
      } else {
        if (record.core.deadline && now() >= record.core.deadline) step();
        tick(now(), [[host, action, data]]);
        const receipt = record.private[host]?.receipt;
        if (receipt && !receipt.ok) throw new Error(receipt.error);
      }
      render();
    },
    stop() { clearInterval(timer); }
  };
}
