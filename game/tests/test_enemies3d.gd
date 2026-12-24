# Author: Karl Bien Madrid
extends TestCase
## The 3D run's foes: every new kind spawns, attacks, dies and dissolves;
## splitters split, bombers burst, guards block from the front, healers heal,
## burrowers hide; champions roll affixes with a label; bosses change phase
## at half health; waves follow themes; every boss telegraph is long enough.

const SCENE := "res://prototype3d/proto_room.tscn"
const NEW_KINDS := ["tiyanak", "kabayo", "liyab", "bungisngis", "mambabarang", "nuno"]


func _start_3d(kind := "fight", act := 0) -> Node:
	Run3D.start("kapre", "")
	Run3D.room_kind = kind
	Run3D.reward = "ginto"
	Run3D.twist = ""
	Run3D.act = act
	var room: Node = load(SCENE).instantiate()
	tree.root.add_child(room)
	_room = room
	await wait_frames(2)
	room.to_spawn = 0
	room.hero.max_health = 1_000_000
	room.hero.health = 1_000_000
	room.hero.attack_damage = 0.0
	return room


func _end(room: Node) -> void:
	room.queue_free()
	await wait_frames(2)


func test_every_new_kind_spawns_attacks_dies_and_dissolves() -> void:
	for kind in NEW_KINDS:
		var room := await _start_3d("fight", 2)
		var foe: Corrupted3D = room.spawn_enemy(kind, false, room.hero.global_position + Vector3(4, 0, 0))
		check(foe != null, "%s spawned" % kind)
		var seen := {}
		var start_hp: float = room.hero.health
		for i in 60 * 9:
			await wait_frames(1)
			if not is_instance_valid(foe) or foe.dead:
				break
			seen[foe._state] = true
			# Keep the hero still next to it, so it gets to attack.
			room.hero.health = maxf(room.hero.health, 900_000.0)
		var attacked: bool = room.hero.health < start_hp or seen.has("windup") or seen.has("charge") or seen.has("fuse") or seen.has("pop_wind") or seen.has("cast") or seen.has("channel")
		check(attacked, "%s attacked (states %s)" % [kind, seen.keys()])
		if is_instance_valid(foe) and not foe.dead:
			foe._state = "chase"
			foe.take_hit(1e6, Vector3.ZERO)
		check(not room.enemies.has(foe), "%s left the list when slain" % kind)
		await wait_seconds(2.0)
		check(not is_instance_valid(foe), "%s dissolved" % kind)
		await _end(room)


func test_tiyanak_splits_in_two() -> void:
	var room := await _start_3d()
	var foe: Corrupted3D = room.spawn_enemy("tiyanak")
	await wait_seconds(3.5)
	room.damage_enemy(foe, 1000.0, Vector3.ZERO, "main")
	check(foe.dead, "tiyanak slain (state %s, room %s)" % [foe._state, room.state])
	var little: Array = room.enemies.filter(func(e: Corrupted3D) -> bool: return e.kind == "tiyanak_spawn")
	check_eq(little.size(), 2, "two little tiyanak")
	check(little.all(func(e: Corrupted3D) -> bool: return e.targetable()), "split-offs fight at once")
	await _end(room)


func test_cleared_room_does_not_split() -> void:
	var room := await _start_3d()
	var foe: Corrupted3D = room.spawn_enemy("tiyanak")
	await wait_seconds(3.5)
	foe.take_hit(99999, Vector3.ZERO)
	check(room.enemies.is_empty(), "no split-offs when the room clears everything")
	await _end(room)


func test_liyab_bursts_and_hurts_foes_nearby() -> void:
	var room := await _start_3d()
	room.hero.max_health = 1000.0
	room.hero.health = 1000.0
	var bomber: Corrupted3D = room.spawn_enemy("liyab", false, room.hero.global_position + Vector3(1.2, 0, 0))
	var bystander: Corrupted3D = room.spawn_enemy("minion", false, room.hero.global_position + Vector3(1.5, 0, 1.0))
	var seen_fuse := false
	for i in 60 * 5:
		await wait_frames(1)
		if bomber._state == "fuse":
			seen_fuse = true
			check(bomber._wind >= Corrupted3D.MIN_TELEGRAPH, "the fuse lasts long enough to step away")
		if bomber.dead:
			break
	check(seen_fuse, "the liyab lit its fuse (a crimson ring)")
	check(bomber.dead, "the liyab burst")
	check(room.hero.health < 1000.0, "standing in the ring hurts")
	check(not is_instance_valid(bystander) or bystander.dead or bystander.health < bystander.max_health, "the burst hurts other foes too")
	await _end(room)


func test_bungisngis_blocks_from_the_front_only() -> void:
	var room := await _start_3d()
	var guard: Corrupted3D = room.spawn_enemy("bungisngis", false, room.hero.global_position + Vector3(0, 0, -5))
	await wait_seconds(2.5)
	guard._state = "chase"
	guard.model.rotation.y = atan2(room.hero.global_position.x - guard.global_position.x, room.hero.global_position.z - guard.global_position.z)
	check_eq(guard.guard_mult(), 0.25, "facing the hero, the shield blocks")
	guard.model.rotation.y += PI
	check_eq(guard.guard_mult(), 1.0, "from behind, hits land fully")
	guard.model.rotation.y -= PI
	var hp := guard.health
	room.damage_enemy(guard, 10.0, Vector3.ZERO, "main", false)
	check(guard.health > hp - 10.0 * room.hero.damage_mult(), "a front hit is blocked")
	for i in 40:
		guard._state = "chase"
		guard.take_hit(10.0, Vector3.ZERO)
	check(guard._guard_broken > 0.0, "enough blocked hits break the guard")
	check_eq(guard.guard_mult(), 1.0, "a broken guard blocks nothing")
	await _end(room)


func test_mambabarang_heals_wounded_allies() -> void:
	var room := await _start_3d()
	var healer: Corrupted3D = room.spawn_enemy("mambabarang", false, room.hero.global_position + Vector3(9, 0, 0))
	var ally: Corrupted3D = room.spawn_enemy("warrior", false, room.hero.global_position + Vector3(9, 0, 2))
	await wait_seconds(2.5)
	ally.health = ally.max_health * 0.3
	var healed := false
	for i in 60 * 5:
		await wait_frames(1)
		if ally.health > ally.max_health * 0.45:
			healed = true
			break
	check(healed, "the mambabarang healed a wounded ally")
	check(ally._haste_left > 0.0, "and hastened it")
	await _end(room)


func test_nuno_burrows_and_cannot_be_hit_underground() -> void:
	var room := await _start_3d()
	var nuno: Corrupted3D = room.spawn_enemy("nuno", false, room.hero.global_position + Vector3(6, 0, 0))
	var hid := false
	var popped := false
	for i in 60 * 6:
		await wait_frames(1)
		if nuno._state == "burrow" and not hid:
			hid = true
			check(not nuno.targetable(), "a burrowed nuno can't be targeted")
			var hp := nuno.health
			nuno.take_hit(5.0, Vector3.ZERO)
			check_eq(nuno.health, hp, "hits miss it underground")
		if nuno._state == "pop_wind":
			popped = true
			check(nuno._wind >= Corrupted3D.MIN_TELEGRAPH, "the ground ring warns long enough")
			break
	check(hid, "the nuno burrowed")
	check(popped, "the nuno came up under the hero with a warning ring")
	await _end(room)


func test_champions_roll_affixes_with_a_label() -> void:
	var room := await _start_3d("fight", 1)
	var champ: Corrupted3D = room.spawn_enemy("warrior", true)
	check_eq(champ.affixes.size(), 2, "act 2 champions have two affixes")
	var label: Label3D = champ.get_node_or_null("AffixLabel")
	check(label != null and label.text != "", "the affixes show above it")
	for a in champ.affixes:
		check(Corrupted3D.AFFIXES.has(a), "%s is a real affix" % a)
	await _end(room)


func test_splitting_champion_splits_and_vampiric_heals() -> void:
	var room := await _start_3d()
	var champ: Corrupted3D = room.spawn_enemy("minion", true)
	champ.affixes.assign(["splitting", "vampiric"])
	await wait_seconds(3.5)
	champ.health = champ.max_health * 0.5
	var hp := champ.health
	room.hero.max_health = 1000.0
	room.hero.health = 1000.0
	champ._hurt_hero(10.0)
	check(champ.health > hp, "Vampiric heals when it hurts you")
	champ.take_hit(champ.max_health + 10.0, Vector3.ZERO)
	check(champ.dead, "the champion fell")
	var copies: Array = room.enemies.filter(func(e: Corrupted3D) -> bool: return e.kind == "minion")
	check_eq(copies.size(), 2, "Splitting leaves two copies")
	await _end(room)


func test_bosses_change_phase_at_half_health() -> void:
	for act in 3:
		var room := await _start_3d("boss", act)
		await wait_seconds(1.5)
		var boss: Corrupted3D = room.boss
		check(boss != null, "boss %d appeared" % act)
		await wait_seconds(3.0)
		boss.health = boss.max_health * 0.45
		boss._state = "chase"
		await wait_frames(3)
		check(boss._enraged, "%s changed phase" % boss.kind)
		check_eq(boss._state, "phase", "%s roars before the new phase" % boss.kind)
		await _end(room)


func test_every_boss_pattern_runs_with_a_long_telegraph() -> void:
	for act in 3:
		var room := await _start_3d("boss", act)
		await wait_seconds(1.5)
		var boss: Corrupted3D = room.boss
		await wait_seconds(3.0)
		for phase in 2:
			boss._enraged = phase == 1
			var options: Array = Corrupted3D.PATTERNS[boss.kind][phase]
			for idx in options.size():
				var move: String = options[idx]
				boss._cancel_telegraph()
				boss._state = "chase"
				boss._pattern = idx
				boss._begin_pattern(3.0)
				check_eq(boss.get_meta("move"), move, "%s started %s" % [boss.kind, move])
				if move not in ["summon", "bonerain", "starfall"]:
					check(boss._wind >= Corrupted3D.MIN_TELEGRAPH, "%s %s warns for %.2f s" % [boss.kind, move, boss._wind])
				for i in 60 * 4:
					await wait_frames(1)
					if boss._state != "boss":
						break
				check(boss._state != "boss", "%s finished %s" % [boss.kind, move])
		await _end(room)


func test_waves_follow_themes() -> void:
	for act in 3:
		Waves3D.reset()
		var kinds := {}
		for i in 80:
			kinds[Waves3D.next_kind(act, 3)] = true
		check(Waves3D.themes_seen.size() >= 4, "act %d mixes several themes (%s)" % [act + 1, Waves3D.themes_seen])
		for k in kinds:
			check(Corrupted3D.STATS.has(k), "%s has stats" % k)
		for i in Waves3D.themes_seen.size() - 1:
			check(Waves3D.themes_seen[i] != Waves3D.themes_seen[i + 1], "a theme doesn't repeat right away")
	Waves3D.reset()
	for i in 50:
		Waves3D.next_kind(0, 0)
	check(not Waves3D.themes_seen.has("stampede"), "no stampede in the very first room")
