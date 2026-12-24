# Author: Karl Bien Madrid
extends TestCase
## QA edge cases for the 3D run: deaths during menus, pausing at awkward
## moments, foes that hide or split at the end of a fight, evolutions at full
## slots, exact-change shopping, the Mutya revive on a boss, door arrows on the
## HUD, shared prop materials and the shader warm-up.

const SCENE := "res://prototype3d/proto_room.tscn"


func _start_3d(kind := "fight", hero := "tikbalang", reward := "ginto") -> Node:
	Run3D.start(hero, "")
	Run3D.room_kind = kind
	Run3D.reward = reward
	Run3D.twist = ""
	var room: Node = load(SCENE).instantiate()
	tree.root.add_child(room)
	_room = room
	await wait_frames(2)
	return room


func _pause_event() -> InputEventAction:
	var ev := InputEventAction.new()
	ev.action = "pause"
	ev.pressed = true
	return ev


func _boss(room: Node) -> Corrupted3D:
	await wait_seconds(1.4)
	var boss: Corrupted3D = room.boss
	while boss != null and boss._state == "spawn":
		await wait_frames(1)
	return boss


# --- Esc and doors -----------------------------------------------------------

func test_no_pause_menu_while_leaving_through_a_door() -> void:
	var room := await _start_3d()
	room.state = "leaving"
	room._unhandled_input(_pause_event())
	check(not room.pause_menu.is_open(), "Esc while walking through a door opens no pause menu")


func test_esc_spam_at_the_doors_opens_one_menu() -> void:
	var room := await _start_3d()
	room.to_spawn = 0
	room._room_cleared()
	await wait_seconds(1.5)
	check_eq(room.state, "doors", "the doors are open")
	for i in 5:
		room._unhandled_input(_pause_event())
	check(room.pause_menu.is_open(), "Esc opened the pause menu")
	check(not room.menu.is_open(), "and nothing else")
	room.pause_menu.close()
	await wait_frames(1)
	check(not tree.paused, "closing the menu resumes")
	check_eq(room.state, "doors", "the doors stay open")


# --- Late harm after a room is won -------------------------------------------

func test_cleared_room_cannot_hurt_the_hero() -> void:
	var room := await _start_3d()
	room.to_spawn = 0
	Run3D.twist = "bombers"
	var foe: Corrupted3D = room.spawn_enemy("minion", false, room.hero.global_position + Vector3(1.0, 0, 0))
	await wait_frames(2)
	room.hero.health = 10.0
	foe.take_hit(1e6, Vector3.ZERO) # leaves a bomb right next to the hero
	room._room_cleared()
	await wait_seconds(1.0) # the bomb goes off
	check(not room.hero.dead, "a bomb that lands after the clear can't kill the hero")
	check_eq(room.hero.health, 10.0, "and does no harm")
	room.hero.hurt(1e6, room.hero.global_position + Vector3.FORWARD)
	check(not room.hero.dead, "nothing hurts in a cleared room")


func test_fallen_boss_leaves_no_killing_blow() -> void:
	var room := await _start_3d("boss", "tikbalang", "relic")
	var boss := await _boss(room)
	check(boss != null, "the boss rose")
	boss.take_hit(1e9, Vector3.ZERO)
	room.hero.hurt(1e6, room.hero.global_position + Vector3.FORWARD)
	check(not room.hero.dead, "a hit in the frame the boss falls doesn't kill the hero")


func test_mutya_revive_on_the_boss_killing_blow() -> void:
	var room := await _start_3d("boss", "tikbalang", "relic")
	Run3D.add_relic("mutya")
	var boss := await _boss(room)
	boss.health = 5.0
	boss.global_position = room.hero.global_position + Vector3(2.0, 0, 0)
	room.hero.hurt(1e6, boss.global_position)
	check(not room.hero.dead, "Mutya saved the hero from the boss")
	check(boss.dead, "the revive's burst finished the boss")
	await wait_frames(3)
	check_eq(room.state, "reward", "the boss room counts as won")
	check(Run3D.active, "the run goes on")


# --- Menus and death -----------------------------------------------------------

func test_dying_during_the_level_up_menu() -> void:
	var room := await _start_3d()
	room.gain_xp(Run3D.xp_needed())
	check(room.menu.is_open(), "the level-up menu is open")
	room.hero.hurt(1e6, room.hero.global_position + Vector3.FORWARD)
	check(room.hero.dead, "the hero died")
	room.menu._pick(room.menu._cards[0][1])
	await wait_seconds(2.0)
	check(room.results != null and room.results.is_inside_tree(), "the results screen follows")
	check(not Run3D.active and not Run3D.won, "the run ended in defeat")
	room.gain_xp(Run3D.xp_needed() * 3)
	check(not room.menu.is_open(), "no level-up opens over the results")


func test_pause_during_boss_phase_change() -> void:
	var room := await _start_3d("boss", "tikbalang", "relic")
	room.hero.attack_damage = 0.0
	var boss := await _boss(room)
	boss._attack_cooldown = 0.0
	boss.health = boss.max_health * 0.49
	boss._state = "chase"
	boss._boss_think(0.016, 1.0)
	check_eq(boss._state, "phase", "the boss is changing phase")
	room._unhandled_input(_pause_event())
	check(tree.paused and room.pause_menu.is_open(), "paused")
	var t: float = boss._timer
	await wait_frames(30)
	check_eq(boss._timer, t, "the phase change waits while paused")
	room.pause_menu.close()
	await wait_seconds(2.0)
	check(boss._enraged, "the boss is enraged")
	check(boss._state != "phase", "the phase change finished after the pause")


func test_leaving_during_slow_mo_restores_time() -> void:
	var room := await _start_3d()
	Fx.hitstop_enabled = true
	room.vfx.slowmo(0.2, 3.0)
	await wait_frames(5)
	var slowed := Engine.time_scale < 1.0
	room.queue_free()
	await wait_frames(2)
	Fx.hitstop_enabled = false
	check(slowed, "slow-mo was on")
	check_eq(Engine.time_scale, 1.0, "time runs normally after leaving the room")
	Engine.time_scale = 1.0


# --- Foes at the end of a fight --------------------------------------------------

func test_burrowed_foe_when_the_room_is_cleared() -> void:
	var room := await _start_3d("survive")
	room.to_spawn = 0
	room.hero.attack_damage = 0.0
	Run3D.weapons = {}
	for e in room.enemies.duplicate():
		e.take_hit(99999, Vector3.ZERO)
	var nuno: Corrupted3D = room.spawn_enemy("nuno", false, room.hero.global_position + Vector3(6, 0, 0))
	await wait_seconds(1.5)
	nuno._begin_burrow()
	check(not nuno.targetable(), "the nuno is underground")
	room.survive_left = 0.01
	await wait_frames(5)
	check_eq(room.state, "reward", "the room cleared")
	check(nuno.dead, "the burrowed nuno died with the room")
	check(nuno.model.visible and not nuno._mound.visible, "it came up to die (no mound left)")


func test_splitter_dying_as_the_last_foe() -> void:
	var room := await _start_3d()
	room.to_spawn = 0
	for e in room.enemies.duplicate():
		e.take_hit(99999, Vector3.ZERO)
	room.hero.attack_damage = 0.0
	Run3D.weapons = {}
	var mother: Corrupted3D = room.spawn_enemy("tiyanak", false, room.hero.global_position + Vector3(6, 0, 0))
	await wait_seconds(3.0)
	check_eq(room.state, "fight", "the room waits for the tiyanak")
	mother.take_hit(mother.health + 1.0, Vector3.ZERO) # a real blow (99999+ purges without splitting)
	await wait_frames(3)
	check_eq(room.state, "fight", "the fight goes on while the little ones live")
	check_eq(room.enemies.size(), 2, "the tiyanak split in two")
	for e in room.enemies.duplicate():
		e.take_hit(1e6, Vector3.ZERO)
	await wait_frames(3)
	check_eq(room.state, "reward", "then the room clears")


# --- Builds and the store ---------------------------------------------------------

func test_evolving_a_weapon_at_max_slots() -> void:
	Run3D.start("tikbalang", "")
	var ids: Array = []
	for id in Data3D.EVOLUTIONS:
		ids.append(id)
	Run3D.weapons = {}
	for i in Run3D.weapon_slots():
		Run3D.weapons[ids[i]] = 5 if i == 0 else 1
	Run3D.passives = {Data3D.EVOLUTIONS[ids[0]]["with"]: 1}
	var choices := Run3D.level_choices(3)
	check_eq(choices[0], "evo:" + ids[0], "the evolution is offered with every slot full")
	for c in choices:
		check(not (c in Data3D.WEAPONS and not Run3D.weapons.has(c)), "no new weapon is offered with full slots (%s)" % c)
	Run3D.take_level_choice(choices[0])
	check(Run3D.evolved.has(ids[0]), "the weapon evolved")
	check_eq(Run3D.weapons.size(), Run3D.weapon_slots(), "evolving takes no extra slot")
	check(not Run3D.level_choices(3).has("evo:" + ids[0]), "it is not offered again")


func test_buying_with_exact_ginto() -> void:
	var room := await _start_3d("store", "tikbalang", "store")
	await wait_seconds(0.8)
	check(room.menu.is_open() and room.menu._title.text == "Sari-sari Store", "the store is open")
	var price := 0
	for item in room._stock:
		if item["id"] == "heal":
			price = item["price"]
	Run3D.ginto = price
	room.menu.refresh_cards(room._store_cards())
	var card: ChoiceCard = null
	for c in room.menu._cards:
		if c[1] == "heal":
			card = c[0]
	check(card != null and not card.disabled, "exactly enough ginto unlocks the item")
	room.menu._pick("heal")
	check_eq(Run3D.ginto, 0, "it costs every coin")
	for c in room.menu._cards:
		if c[1] == "heal":
			check((c[0] as ChoiceCard).disabled, "and is sold out")
	room.menu.close()


# --- HUD, props and effects -------------------------------------------------------

func test_door_arrows_stay_clear_of_the_hud() -> void:
	for view: Vector2 in [Vector2(1280, 720), Vector2(1920, 1080), Vector2(1024, 600)]:
		# An arrow reaches about 22 px past its spot (tip and medallion).
		var area := Hud3D._arrow_zone(view).grow(22.0)
		var slain := Rect2(24, 100, 140, 22)
		var minimap := Rect2(view.x - 92 - 79, 196 - 79, 158, 158)
		check(not area.intersects(slain), "door arrows miss the slain counter at %s" % view)
		check(not area.intersects(minimap), "door arrows miss the minimap at %s" % view)
		check(area.size.x > 200 and area.size.y > 150, "arrows still have room at %s" % view)


func test_props_share_materials_and_free_cleanly() -> void:
	var holder := Node3D.new()
	tree.root.add_child(holder)
	var scene: PackedScene = load("res://prototype3d/models/sword_1handed.gltf")
	var a: Node3D = scene.instantiate()
	var b: Node3D = scene.instantiate()
	Look3D.apply_shared(a, Color.WHITE, Color(1.0, 0.75, 0.4), 0.02)
	Look3D.apply_shared(b, Color.WHITE, Color(1.0, 0.75, 0.4), 0.02)
	holder.add_child(a)
	holder.add_child(b)
	var mesh_a: MeshInstance3D = a.find_children("*", "MeshInstance3D", true, false)[0]
	var mesh_b: MeshInstance3D = b.find_children("*", "MeshInstance3D", true, false)[0]
	var mat := mesh_a.get_surface_override_material(0)
	check(mat is ShaderMaterial and mat == mesh_b.get_surface_override_material(0), "both blades share one toon material")
	await wait_frames(2)
	# Freeing a blade used to free its own material first ("material is null").
	a.queue_free()
	await wait_frames(2)
	check(is_instance_valid(mat), "the shared material lives on")
	holder.queue_free()
	await wait_frames(1)


func test_vfx_warm_up_leaves_nothing_behind() -> void:
	var room := await _start_3d()
	var vfx: VFX3D = room.vfx
	var before := vfx.get_child_count()
	vfx.warm_up(Vector3.ZERO)
	await wait_seconds(0.3)
	for l: Array in vfx._labels:
		check(not (l[0] as Label3D).visible, "no warm-up number stays on screen")
	for f: Array in vfx._flashes:
		check(not (f[0] as MeshInstance3D).visible, "no warm-up flash stays")
	for s: Array in vfx._splats:
		check(not (s[0] as MeshInstance3D).visible or (s[0] as MeshInstance3D).global_position.y > -1.0, "the warm-up stain is gone")
	await wait_frames(2)
	check(vfx.get_child_count() <= before + 1, "warm-up nodes were freed (%d -> %d)" % [before, vfx.get_child_count()])


func test_stuck_foe_and_boss_rise_near_the_hero() -> void:
	var room := await _start_3d()
	room.to_spawn = 0
	var foe: Corrupted3D = room.spawn_enemy("minion", false, room.hero.global_position + Vector3(12, 0, 0))
	await wait_seconds(1.5)
	foe._state = "chase"
	var spot := foe.global_position
	var moved := 0
	for i in 300: # 5 s pinned in place, still chasing from 12 m
		foe.global_position = spot
		moved += room.world.regroup([foe], room.hero.global_position, 1.0 / 60.0)
		if moved > 0:
			break
	check_eq(moved, 1, "a foe wedged far away rises again")
	check(foe.global_position.distance_to(room.hero.global_position) < 11.0, "near the hero")
	# A boss that keeps its distance on purpose (7 m) is left alone.
	var boss: Corrupted3D = room.spawn_enemy("mangkukulam", false, room.hero.global_position + Vector3(7, 0, 0))
	await wait_seconds(1.6)
	boss._state = "chase"
	moved = 0
	for i in 300:
		boss.global_position = room.hero.global_position + Vector3(7, 0, 0)
		moved += room.world.regroup([boss], room.hero.global_position, 1.0 / 60.0)
	check_eq(moved, 0, "a boss standing 7 m away is not moved")
	for i in 300:
		boss._state = "chase"
		if moved == 0:
			boss.global_position = room.hero.global_position + Vector3(14, 0, 0)
		moved += room.world.regroup([boss], room.hero.global_position, 1.0 / 60.0)
	check_eq(moved, 1, "a boss stuck 14 m away rises near the hero")


func test_never_two_stores_in_a_row() -> void:
	# A store room used to roll another random store door for the next room.
	for s in 400:
		Run3D.start("santelmo", "")
		Run3D.rng.seed = s
		Run3D.room = s % (Data3D.ROOMS_PER_ACT - 1)
		Run3D.room_kind = "store"
		for d in Run3D.make_doors():
			check(d["kind"] != "store", "no store right after a store (seed %d, room %d)" % [s, Run3D.room])
	Run3D.end()
