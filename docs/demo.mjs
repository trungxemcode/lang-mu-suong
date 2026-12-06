import { createRoom, nextRoom, playerRoomView } from "./game.mjs?v=feign-13";
import { factionOf, nightPanel, selectVillageSkills } from "./roles.mjs?v=feign-13";

const host = "demo-player";
const names = [
  "An", "Bích", "Chi", "Dũng", "Giang", "Hà", "Khôi", "Lan",
  "Minh", "Ngọc", "Phúc", "Quân", "Thảo", "Uyên", "Vũ"
];
const timings = { night: 25, discussion: 20, replay: 9 };
const pick = values => values[Math.floor(Math.random() * values.length)];
const clampCount = n => Math.max(5, Math.min(16, Number.isFinite(Number(n)) ? Math.round(Number(n)) : 12));

export function createDemo(onState, options = {}) {
  const opts = typeof options === "function" ? { clock: options, startInLobby: false } : options;
  const clock = opts.clock ?? Date.now;
  let offset = 0;
  let targetCount = clampCount(opts.playerCount ?? 12);
  let preferredRole = opts.preferredRole ?? "random";
  const now = () => clock() + offset;
  let record = createRoom("DEMO", host, opts.playerName || "Bạn", now(), "", "", timings, opts.skills);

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

  function syncBots(count = targetCount) {
    targetCount = clampCount(count);
    if (record.core.phase !== "lobby") return;
    const desiredBots = targetCount - 1;
    const currentBots = record.core.players.filter(p => p.id !== host && !p.left);
    const currentIds = new Set(currentBots.map(p => p.id));
    const commands = [];
    for (let i = 0; i < desiredBots; i++) {
      const id = "bot-" + i;
      if (!currentIds.has(id)) commands.push([id, "join", { name: names[i], proof: "" }]);
    }
    for (const bot of currentBots) {
      const idx = Number(bot.id.replace("bot-", ""));
      if (!Number.isInteger(idx) || idx >= desiredBots) commands.push([bot.id, "leave", {}]);
    }
    if (commands.length) tick(now(), commands);
  }

  function applyPreferredRole() {
    if (!preferredRole || preferredRole === "random") return;
    const players = record.core.players;
    const current = players.find(p => p.id === host);
    const match = players.find(p => p.role === preferredRole);
    if (match && current && match !== current) {
      for (const field of ["role", "faction", "cover"]) {
        const temp = current[field];
        if (match[field] === undefined) delete current[field];
        else current[field] = match[field];
        if (temp === undefined) delete match[field];
        else match[field] = temp;
      }
    }
  }

  function startMatch() {
    tick(now(), [[host, "start", {}]]);
    applyPreferredRole();
  }

  function botCommands() {
    const { round, phase, players, actions, kills, votes } = record.core;
    const living = players.filter(p => p.alive && !p.left);
    const bots = living.filter(p => p.id !== host);
    const night = phase === "night";
    const orders = [];
    const darkBots = bots.filter(bot => factionOf(bot) === "dark");
    const attackCount = darkBots.length ? 1 : 0;
    const attackers = night ? darkBots.filter(bot => !kills[bot.id]).slice(0, attackCount) : [];
    const hostVote = votes[host];
    const focusSuspect = !night
      ? (hostVote && hostVote !== "skip" && living.some(p => p.id === hostVote)
        ? hostVote
        : pick(living.filter(p => p.id !== host))?.id)
      : undefined;
    for (const bot of bots) {
      const candidates = living.filter(p => p.id !== bot.id && (round !== 1 || p.id !== host));
      if (!night) {
        if (!votes[bot.id]) {
          let choice;
          const roll = Math.random();
          if (focusSuspect && focusSuspect !== bot.id && roll < 0.62) {
            choice = focusSuspect;
          } else if (roll < 0.77) {
            choice = pick(candidates)?.id ?? "skip";
          } else {
            choice = "skip";
          }
          orders.push([bot.id, "vote", { round, target: choice }]);
        }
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

  syncBots(targetCount);
  if (opts.startInLobby === false) startMatch();
  const timer = setInterval(() => {
    if (record.core.deadline && now() >= record.core.deadline) step();
  }, 150);

  return {
    render,
    step,
    setPlayerCount(count) {
      syncBots(count);
      render();
    },
    setSkills(skills) {
      if (record.core.phase !== "lobby") return;
      record.core.villageSkills = selectVillageSkills(skills);
      render();
    },
    setPreferredRole(role) {
      preferredRole = role || "random";
    },
    getMeta() {
      return {
        preferredRole,
        skills: [...(record.core.villageSkills ?? [])],
        playerCount: record.core.players.filter(p => !p.left).length
      };
    },
    send(action, data = {}) {
      if (action === "start") {
        startMatch();
      } else if (action === "reset") {
        tick(now(), [[host, "reset", {}]]);
        syncBots(targetCount);
      } else if (action === "kick") {
        tick(now(), [[host, "kick", data]]);
        targetCount = Math.max(5, record.core.players.filter(p => !p.left).length);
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
