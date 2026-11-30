import assert from "node:assert/strict";
import test from "node:test";
import { dealRoles, playNight, recordNight, nightPanel, factionOf } from "../docs/roles.mjs";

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
  assert.equal(log.some(x => x.includes("Snitch")), false);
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
