# Author: Karl Bien Madrid
extends TestCase
## The 3D test room: it builds, enemies rise and chase, the hero's shockwave
## kills them, XP is collected, and nothing errors along the way.


func _start_proto() -> Node:
	var room: Node = load("res://prototype3d/proto_room.tscn").instantiate()
	tree.root.add_child(room)
	_room = room
	await wait_frames(2)
	return room


func test_room_builds_and_fights() -> void:
	var room := await _start_proto()
	var hero: Hero3D = room.hero
	check(hero != null and hero.tree != null, "hero has an animation tree")
	hero.health = 1_000_000
	hero.max_health = 1_000_000
	await wait_seconds(14.0)
	check(room.enemies.size() > 0 or hero.kills > 0, "enemies spawned")
	check(hero.kills > 0, "the shockwave killed something (kills=%d)" % hero.kills)
	check(hero.level > 1 or hero.xp > 0, "XP was collected")
	for enemy: Corrupted3D in room.enemies:
		check(enemy.global_position.length() <= 17.0 + 0.01, "enemies stay inside the clearing")


func test_hero_can_die_and_room_stops() -> void:
	var room := await _start_proto()
	var hero: Hero3D = room.hero
	hero.hurt(10_000, hero.global_position + Vector3.FORWARD)
	await wait_frames(3)
	check(hero.dead, "hero died")
	check(room._over, "the room knows the run is over")


func test_enemy_dissolves_after_death() -> void:
	var room := await _start_proto()
	room._spawn_enemy(false)
	var enemy: Corrupted3D = room.enemies[0]
	room.hero.attack_damage = 0.0 # keep the hero from killing it first
	await wait_seconds(4.0) # finish rising out of the ground
	enemy.take_hit(1000, Vector3.ZERO)
	check(enemy.dead, "enemy died")
	check(not room.enemies.has(enemy), "dead enemy left the list")
	await wait_seconds(2.0)
	check(not is_instance_valid(enemy), "dead enemy was removed after dissolving")
