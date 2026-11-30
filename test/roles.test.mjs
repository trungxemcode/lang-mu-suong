import assert from "node:assert/strict";
import test from "node:test";
import { dealRoles, playNight, recordNight, nightPanel, factionOf, roleCard, restoreVillageSkills } from "../docs/roles.mjs";

test("Mad covers use active Light skills and preserve faction sizes", () => {
  const skills = ["doctor", "police", "investigator", "snitch"];
  for (let count = 5; count <= 16; count++) {
    const deck = dealRoles(count, skills);
    const dark = deck.filter(p => p.faction === "dark");
    const neutral = deck.filter(p => p.faction === "neutral");
    const special = deck.filter(p => p.faction === "light" && skills.includes(p.role));
    const covers = deck.filter(p => p.role === "mad").map(p => p.cover);
    assert.equal(deck.length, count);
    assert.equal(dark.length, count >= 15 ? 3 : count < 7 ? 1 : 2);
    assert.equal(neutral.length, count < 7 ? count - 5 : 2 - (count - dark.length) % 2);
    assert.equal(special.length, covers.length);
    assert.ok(covers.every(cover => special.some(p => p.role === cover)));
    assert.equal(special.length + covers.length + dark.length + neutral.length, count);
    assert.ok(neutral.every(p => ["serial", "thief", "sorcerer"].includes(p.role)));
    assert.ok(deck.every(p => !["village", "trapper", "provoker", "survivor", "haunter"].includes(p.role)));
    if (count === 12) assert.equal(covers.length, 4);
    if (count === 16) assert.equal(covers.length, 6);
    assert.ok(deck.filter(p => ["snitch", "doctor", "mad"].includes(p.role)).every(p => p.faction === "light"));
  }
  assert.throws(() => dealRoles(12, ["doctor", "doctor", "tracker", "police"]));
  assert.throws(() => dealRoles(12, ["doctor", "trapper", "tracker", "police"]));
  assert.deepEqual(restoreVillageSkills(["trapper", "snitch", "provoker", "doctor"]),
    ["snitch", "doctor", "police", "lookout"]);
});

test("Mad covers are drawn independently and can duplicate Police", t => {
  const draws = [1, 1, 0, 2];
  t.mock.method(crypto, "getRandomValues", values => values.fill(draws.shift() ?? 0));
  const deck = dealRoles(12);
  assert.equal(deck.filter(p => p.role === "police" && p.faction === "light").length, 1);
  assert.equal(deck.filter(p => p.role === "mad" && p.cover === "police").length, 2);
  assert.deepEqual(deck.filter(p => p.role === "mad").map(p => p.cover).sort(),
    ["doctor", "lookout", "police", "police"]);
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

test("two dark attacks resolve independently and Thief takes a vacant dark slot", () => {
  const darkA = person("darkA", "cleaner", "dark");
  const darkB = person("darkB", "blamer", "dark");
  const darkC = person("darkC", "police", "dark");
  const thief = person("thief", "thief", "neutral");
  const others = [person("a", "village"), person("b", "village")];
  const room = match([darkA, darkB, darkC, thief, ...others]);
  assert.ok(recordNight(room, darkA, "skill-a"));
  assert.ok(recordNight(room, darkA, "kill-a"));
  assert.equal(room.actions[darkA.id], undefined);
  assert.ok(recordNight(room, darkB, "kill-b"));
  assert.equal(nightPanel(room, darkC).canChooseKill, false);
  assert.equal(recordNight(room, darkC, "kill-a"), false);
  assert.ok(recordNight(room, darkC, "skill-a"));
  assert.ok(recordNight(room, thief, "skill-darkA"));
  playNight(room, () => {});
  assert.ok(others.every(p => !p.alive));
  assert.equal(others[0].hiddenRole, false);
  assert.ok(darkC.lastPoliceTarget === others[0].id);
  assert.equal(darkA.alive, false);
  assert.equal(thief.role, "cleaner");
  assert.equal(factionOf(thief), "dark");
  assert.equal(room.players.filter(p => p.alive && factionOf(p) === "dark").length, 3);
});

test("a door lock cancels the trap and its visit even on reciprocal targets", () => {
  const trap = person("trap", "trapper");
  const cop = person("cop", "police", "dark");
  const patient = person("patient", "village");
  const room = match([trap, cop, patient]);
  assert.ok(recordNight(room, trap, "skill-cop"));
  assert.ok(recordNight(room, cop, "skill-trap"));
  assert.ok(recordNight(room, cop, "kill-patient"));
  const effects = [];
  playNight(room, () => {}, (id, event) => effects.push({ id, ...event }));
  assert.deepEqual(effects.filter(e => e.id === trap.id).map(e => e.kind), ["visitor", "blocked"]);
  assert.equal(effects.some(e => e.kind === "trapper" || e.kind === "caught"), false);
  assert.equal(effects.some(e => e.kind === "police" && e.wave === 0), true);
  assert.equal(patient.alive, false);
});

test("an officer already locked cannot lock another door or join the dark strike", () => {
  const light = person("light", "police");
  const dark = person("dark", "police", "dark");
  const thief = person("thief", "thief", "neutral");
  const patient = person("patient", "village");
  const room = match([dark, thief, patient, light]);
  assert.ok(recordNight(room, light, "skill-dark"));
  assert.ok(recordNight(room, dark, "skill-thief"));
  assert.ok(recordNight(room, dark, "kill-patient"));
  assert.ok(recordNight(room, thief, "skill-patient"));
  const effects = [];
  playNight(room, () => {}, (id, event) => effects.push({ id, ...event }));
  assert.equal(effects.some(e => e.id === dark.id && e.kind === "police"), false);
  assert.equal(effects.some(e => e.id === dark.id && e.kind === "approach"), false);
  assert.equal(thief.role, "village");
  assert.equal(patient.alive, false);
});

test("with two shadows switching to a skill releases the attack slot", () => {
  const first = person("first", "cleaner", "dark");
  const second = person("second", "blamer", "dark");
  const target = person("target", "doctor");
  const room = match([first, second, target]);
  assert.ok(recordNight(room, first, "kill-target"));
  assert.ok(recordNight(room, first, "skill-target"));
  assert.equal(room.kills[first.id], undefined);
  assert.ok(recordNight(room, second, "kill-target"));
  assert.equal(nightPanel(room, first).strikeCount, 1);
  playNight(room, () => {});
  assert.equal(target.alive, false);
  assert.equal(target.hiddenRole, true);
});

test("a lone shadow can use a skill and kill, counting as one guest", () => {
  const actor = person("actor", "cleaner", "dark");
  const patient = person("patient", "village");
  const room = match([actor, patient]);
  assert.ok(recordNight(room, actor, "skill-patient"));
  assert.ok(recordNight(room, actor, "kill-patient"));
  const effects = [];
  playNight(room, () => {}, (id, event) => effects.push({ id, ...event }));
  assert.equal(effects.filter(e => e.id === patient.id && e.kind === "visitor").length, 1);
  assert.equal(patient.hiddenRole, true);
});

test("Tracker can follow Mad while its visits stay hidden", () => {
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
  assert.equal(effects.filter(e => e.kind === "visitor" && e.id === target.id).length, 1);
  assert.ok(lookout.intel.some(line => line.includes(lookout.name)));
});

test("Mad tracking generates private random clues even for a player who stayed home", t => {
  let random = 1;
  t.mock.method(crypto, "getRandomValues", values => values.fill(random));
  const mad = { ...person("mad", "mad"), cover: "tracker" };
  const realTracker = person("tracker", "tracker");
  const target = person("target", "doctor");
  const room = match([mad, realTracker, target]);
  assert.ok(recordNight(room, mad, "skill-target"));
  assert.ok(recordNight(room, realTracker, "skill-target"));
  const effects = [];
  playNight(room, () => {}, (id, event) => effects.push({ id, ...event }));
  assert.match(realTracker.intel.at(-1), /Không thấy dấu/);
  assert.doesNotMatch(mad.intel.at(-1), /Không thấy dấu/);
  assert.equal(effects.filter(e => e.kind === "trail" && e.id === mad.id).length, 2);
  assert.equal(effects.some(e => e.kind === "trail" && e.id !== mad.id), false);

  random = 0;
  room.round++;
  playNight(room, () => {});
  assert.match(mad.intel.at(-1), /Không thấy dấu/);
});

test("Mad Doctor and Snitch results never protect a target or reveal roles publicly", t => {
  t.mock.method(crypto, "getRandomValues", values => values.fill(0));
  const doctor = { ...person("fake-doctor", "mad"), cover: "doctor" };
  const snitch = { ...person("fake-snitch", "mad"), cover: "snitch" };
  const dark = person("dark", "blamer", "dark");
  const target = person("target", "police");
  const room = match([doctor, snitch, dark, target]);
  assert.ok(recordNight(room, doctor, "skill-target"));
  assert.ok(recordNight(room, snitch, "skill-target"));
  assert.ok(recordNight(room, dark, "kill-target"));
  const effects = [];
  playNight(room, () => {}, (id, event) => effects.push({ id, ...event }));
  assert.equal(target.alive, false);
  assert.match(doctor.intel.at(-1), /được bảo vệ thành công/);
  assert.ok(effects.some(e => e.kind === "heal" && e.id === doctor.id));
  assert.ok(effects.some(e => e.kind === "snitch" && e.id === snitch.id));
  assert.equal(room.morning.some(e => e.kind === "heal" || e.kind === "snitch"), false);
});

test("stationary lightning pierces protection and the second miss eliminates Sorcerer", () => {
  const wizard = person("wizard", "sorcerer", "neutral");
  const doctor = person("doctor", "doctor");
  const target = person("target", "village");
  const room = match([wizard, doctor, target]);
  assert.ok(recordNight(room, wizard, "skill-target--role-village"));
  assert.ok(recordNight(room, doctor, "skill-target"));
  const effects = [];
  playNight(room, () => {}, (id, event) => effects.push({ id, ...event }));
  assert.equal(target.alive, false);
  assert.ok(effects.some(e => e.kind === "sorcerer" && e.wave === 1));
  const wrong = person("wizard", "sorcerer", "neutral");
  const safe = person("safe", "tracker");
  const misses = match([wrong, safe]);
  assert.equal(nightPanel(misses, wrong).guesses.some(guess => guess.id === "survivor"), false);
  assert.ok(recordNight(misses, wrong, "skill-safe--role-doctor"));
  playNight(misses, () => {});
  assert.equal(wrong.misses, 1);
  assert.equal(wrong.alive, true);
  assert.equal(safe.alive, true);
  misses.round++;
  assert.ok(recordNight(misses, wrong, "skill-safe--role-doctor"));
  playNight(misses, () => {});
  assert.equal(wrong.misses, 2);
  assert.equal(wrong.alive, false);
  assert.equal(safe.alive, true);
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
test("a successful strike separates approach, attacker confirmation and private visit and victim cues", () => {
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
  const visit = effects.find(e => e.id === target.id && e.kind === "visitor");
  assert.deepEqual(visit, { id: target.id, wave: visit.wave, kind: "visitor", target: target.id });
  assert.equal(effects.find(e => e.id === target.id && e.kind === "strike").from, undefined);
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
