import assert from "node:assert/strict";
import test from "node:test";
import { dealRoles, playNight, recordNight, nightPanel, factionOf, roleCard } from "../docs/roles.mjs";

test("random decks fit all room sizes and respect exclusive factions", () => {
  const styles = new Set();
  let crossFactionPolice = false;
  const originalDark = new Set(["cleaner", "blamer"]);
  const dual = new Set(["police", "lookout", "investigator", "trapper", "tracker", "provoker"]);
  for (let count = 5; count <= 16; count++) {
    for (let attempt = 0; attempt < 180; attempt++) {
      const deck = dealRoles(count);
      const dark = deck.filter(p => p.faction === "dark");
      const neutral = deck.filter(p => p.faction === "neutral");
      assert.equal(deck.length, count);
      assert.equal(dark.length, count < 8 ? 1 : count < 12 ? 2 : 3);
      assert.ok(dark.every(p => originalDark.has(p.role) || dual.has(p.role)));
      assert.ok(deck.filter(p => ["snitch", "doctor", "mad"].includes(p.role)).every(p => p.faction === "light"));
      assert.equal(deck.filter(p => p.role === "doctor").length, 1);
      assert.ok(neutral.length <= (count < 8 ? 0 : count < 13 ? 1 : 2));
      if (count === 16) {
        const originals = dark.filter(p => originalDark.has(p.role)).length;
        styles.add(originals === 0 ? "dual" : originals === dark.length ? "original" : "mixed");
      }
      crossFactionPolice ||= deck.some(p => p.role === "police" && p.faction === "light")
        && dark.some(p => p.role === "police");
    }
  }
  assert.equal(styles.size, 3);
  assert.ok(crossFactionPolice);
});

const person = (id, role, faction = "light") => ({ id, name: id, role, faction, alive: true });
const match = players => ({ players, phase: "night", round: 1, actions: {}, kills: {} });

test("both Police factions block with the same rule while dark casting is separate", () => {
  const light = person("light", "police");
  const dark = person("dark", "police", "dark");
  const target = person("target", "snitch");
  const witness = person("witness", "provoker");
  const other = person("other", "village");
  const room = match([light, dark, target, witness, other]);
  assert.equal(recordNight(room, light, "skill-target"), true);
  assert.equal(recordNight(room, dark, "skill-witness"), true);
  assert.equal(recordNight(room, dark, "kill-other"), true);
  assert.equal(recordNight(room, target, "skill-dark"), true);
  assert.equal(recordNight(room, witness, "skill-dark"), true);
  const log = [];
  playNight(room, x => log.push(x));
  assert.equal(target.uses, undefined);
  assert.equal(witness.uses, undefined);
  assert.equal(other.alive, false);
  assert.equal(log.some(x => x.includes("Người Chỉ Điểm")), false);
  room.round++;
  assert.equal(nightPanel(room, light).targets.includes(target.id), false);
  assert.equal(nightPanel(room, dark).targets.includes(witness.id), false);
});

test("team ties cause no kill and a Thief takes a vacant dark slot", () => {
  const darkA = person("darkA", "cleaner", "dark");
  const darkB = person("darkB", "blamer", "dark");
  const darkC = person("darkC", "police", "dark");
  const thief = person("thief", "thief", "neutral");
  const others = [person("a", "village"), person("b", "village")];
  const room = match([darkA, darkB, darkC, thief, ...others]);
  assert.ok(recordNight(room, darkA, "kill-a"));
  assert.ok(recordNight(room, darkB, "kill-b"));
  assert.ok(recordNight(room, thief, "skill-darkA"));
  playNight(room, () => {});
  assert.ok(others.every(p => p.alive));
  assert.equal(darkA.alive, false);
  assert.equal(thief.role, "cleaner");
  assert.equal(factionOf(thief), "dark");
  assert.equal(room.players.filter(p => p.alive && factionOf(p) === "dark").length, 3);
});

test("traps resolve before Police, and opposing reciprocal actions cancel", () => {
  const trap = person("trap", "trapper");
  const cop = person("cop", "police", "dark");
  const doctor = person("doctor", "doctor");
  const patient = person("patient", "village");
  const room = match([trap, cop, doctor, patient]);
  assert.ok(recordNight(room, trap, "skill-doctor"));
  assert.ok(recordNight(room, cop, "skill-doctor"));
  assert.ok(recordNight(room, cop, "kill-patient"));
  assert.ok(recordNight(room, doctor, "skill-patient"));
  playNight(room, () => {});
  assert.match(cop.intel[0], /bẫy/);
  assert.ok(patient.alive);
  const cross = match([person("trap", "trapper"), person("cop", "police"), person("other", "village")]);
  assert.ok(recordNight(cross, cross.players[0], "skill-cop"));
  assert.ok(recordNight(cross, cross.players[1], "skill-trap"));
  playNight(cross, () => {});
  assert.ok(cross.players.slice(0, 2).every(p => p.intel.some(line => line.includes("triệt tiêu"))));
});

test("Tracker can follow Mad while Lookout and visitors do not expose the path", () => {
  const mad = { ...person("mad", "mad"), cover: "investigator" };
  const tracker = person("track", "tracker");
  const lookout = person("look", "lookout");
  const target = person("target", "village");
  const room = match([mad, tracker, lookout, target]);
  assert.ok(recordNight(room, mad, "skill-target"));
  assert.ok(recordNight(room, tracker, "skill-mad"));
  assert.ok(recordNight(room, lookout, "skill-target"));
  const effects = [];
  playNight(room, () => {}, (id, event) => effects.push({ id, ...event }));
  assert.ok(effects.some(e => e.id === tracker.id && e.kind === "trail" && e.from === mad.id && e.target === target.id));
  assert.ok(effects.some(e => e.id === lookout.id && e.kind === "lookout" && e.count === 1));
  assert.ok(effects.filter(e => e.kind === "visitor").every(e => !e.from));
});

test("stationary lightning pierces protection and the third miss eliminates Sorcerer", () => {
  const wizard = person("wizard", "sorcerer", "neutral");
  const doctor = person("doctor", "doctor");
  const target = person("target", "village");
  const room = match([wizard, doctor, target]);
  assert.ok(recordNight(room, wizard, "skill-target--role-village"));
  assert.ok(recordNight(room, doctor, "skill-target"));
  const effects = [];
  playNight(room, () => {}, (id, event) => effects.push({ id, ...event }));
  assert.equal(target.alive, false);
  assert.ok(effects.some(e => e.kind === "sorcerer" && e.wave === 0));
  const misses = match([{ ...person("wizard", "sorcerer", "neutral"), misses: 2 }, person("safe", "village")]);
  assert.ok(recordNight(misses, misses.players[0], "skill-safe--role-doctor"));
  playNight(misses, () => {});
  assert.equal(misses.players[0].alive, false);
});

test("role cards use Vietnamese, describe faction-specific goals and preserve a Mad cover", () => {
  const [name, faction, mission, goal] = roleCard({ role: "doctor", faction: "light" });
  assert.equal(name, "Thầy Thuốc");
  assert.equal(faction, "Ánh Sáng");
  assert.match(mission, /chọn một người khác/);
  assert.match(goal, /loại Bóng Tối/);
  assert.match(roleCard({ role: "police", faction: "dark" })[2], /chat mật/);
  assert.match(roleCard({ role: "haunter", faction: "neutral" })[3], /bỏ phiếu loại/);
  assert.deepEqual(roleCard({ role: "mad", cover: "doctor", faction: "light" }),
    roleCard({ role: "doctor", faction: "light" }));
});
test("a successful strike separates approach, attacker confirmation and anonymous victim cues", () => {
  const attacker = person("attacker", "shade", "dark");
  const target = person("target", "village");
  const witness = person("witness", "village");
  const room = match([attacker, target, witness]);
  assert.ok(recordNight(room, attacker, "kill-target"));
  const effects = [];
  playNight(room, () => {}, (id, event) => effects.push({ id, ...event }));
  assert.ok(effects.some(e => e.id === attacker.id && e.kind === "approach" && e.from === attacker.id));
  assert.ok(effects.some(e => e.id === attacker.id && e.kind === "strike-landed" && e.target === target.id));
  assert.deepEqual(effects.filter(e => e.id === target.id).map(e => e.kind), ["visitor", "strike"]);
  assert.ok(effects.filter(e => e.id === target.id).every(e => !e.from));
  assert.equal(effects.some(e => e.id === witness.id), false);
  assert.ok(room.morning.every(e => !e.from && e.kind !== "strike-landed"));
});

test("a shielded target never sends a successful hit cue", () => {
  const attacker = person("attacker", "shade", "dark");
  const target = person("target", "village");
  const doctor = person("doctor", "doctor");
  const room = match([attacker, target, doctor]);
  assert.ok(recordNight(room, attacker, "kill-target"));
  assert.ok(recordNight(room, doctor, "skill-target"));
  const effects = [];
  playNight(room, () => {}, (id, event) => effects.push({ id, ...event }));
  assert.equal(target.alive, true);
  assert.ok(effects.some(e => e.id === attacker.id && e.kind === "heal"));
  assert.equal(effects.some(e => ["strike-landed", "strike"].includes(e.kind)), false);
});
