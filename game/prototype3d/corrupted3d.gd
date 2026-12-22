# Author: Karl Bien Madrid
class_name Corrupted3D
extends Actor3D
## A corrupted enemy in the 3D test room (CC0 skeletons standing in for the
## Evil creatures): claws out of the ground, chases, winds up a chop that
## can be dodged, staggers when hit, and burns away when it dies.

const MINION := preload("res://prototype3d/models/Skeleton_Minion.glb")
const WARRIOR := preload("res://prototype3d/models/Skeleton_Warrior.glb")
const BLADE := preload("res://prototype3d/models/Skeleton_Blade.gltf")

var room: Node3D
var hero: Hero3D
var big := false
var speed := 3.2
var damage := 8.0
var _state := "spawn"
var _timer := 0.0
var _attack_cooldown := 0.0
var _telegraph: MeshInstance3D
var _stagger := 0.0
var _death_time := 0.0


func setup(is_big: bool) -> void:
	big = is_big


func _ready() -> void:
	if big:
		radius = 0.8
		max_health = 90.0
		speed = 2.4
		damage = 16.0
		build_model(WARRIOR, 1.35, Color(0.5, 0.46, 0.5), Color(1.0, 0.2, 0.25), Color(1.0, 0.15, 0.2))
	else:
		radius = 0.45
		max_health = 24.0
		speed = 3.4 + randf() * 0.8
		build_model(MINION, 1.0, Color(0.5, 0.46, 0.5), Color(1.0, 0.2, 0.25), Color(1.0, 0.15, 0.2))
	health = max_health
	set_shader("corrupt", 1.0 if big else 0.75)
	set_shader("rim_strength", 0.6)
	var hand: Node3D = model.find_child("handslot_r", true, false)
	if hand and big:
		var blade: Node3D = BLADE.instantiate()
		hand.add_child(blade)
		Look3D.apply(blade, Color(0.8, 0.75, 0.75), Color(1.0, 0.2, 0.25), 0.03)
	set_run_animation(&"Running_C" if not big else &"Walking_D_Skeletons" if player_anim.has_animation(&"Walking_D_Skeletons") else &"Walking_A")
	play_solo(&"Spawn_Ground_Skeletons", 1.6)
	_timer = player_anim.get_animation(&"Spawn_Ground_Skeletons").length / 1.6
	model.rotation.y = randf() * TAU


func _process(delta: float) -> void:
	if dead:
		_death_time += delta
		if _death_time > 0.7:
			set_shader("dissolve", minf(1.0, (_death_time - 0.7) * 1.4))
		if _death_time > 1.6:
			queue_free()
		return
	var push := _process_body(delta)
	global_position += push
	_timer -= delta
	_attack_cooldown -= delta
	match _state:
		"spawn":
			if _timer <= 0.0:
				resume_tree()
				_state = "chase"
		"chase":
			_chase(delta)
		"windup":
			face(hero.global_position - global_position, delta, 6.0)
			set_run_amount(0.0)
			if _telegraph:
				var t := 1.0 - _timer / 0.55
				(_telegraph.material_override as ShaderMaterial).set_shader_parameter("progress", t)
			if _timer <= 0.0:
				_strike()
		"recover":
			set_run_amount(0.0)
			if _timer <= 0.0:
				_state = "chase"
	global_position = room.keep_inside(global_position, radius)


func _chase(delta: float) -> void:
	if hero.dead:
		set_run_amount(0.0)
		return
	var to_hero := hero.global_position - global_position
	to_hero.y = 0.0
	var distance := to_hero.length()
	var reach := radius + hero.radius + (0.9 if big else 0.55)
	if distance < reach and _attack_cooldown <= 0.0 and _stagger <= 0.0:
		_begin_windup()
		return
	_stagger = maxf(0.0, _stagger - delta)
	var direction := to_hero / maxf(distance, 0.001)
	direction += room.separation(self) * 1.4
	direction.y = 0.0
	direction = direction.normalized()
	var slow := 0.25 if _stagger > 0.0 else 1.0
	global_position += direction * speed * slow * delta
	face(direction, delta, 8.0)
	set_run_amount(slow)


func _begin_windup() -> void:
	_state = "windup"
	_timer = 0.55
	play_action(&"1H_Melee_Attack_Chop" if not big else &"2H_Melee_Attack_Chop", 1.2 if not big else 0.9)
	_telegraph = room.telegraph(self, radius + (1.6 if big else 1.1))


func _strike() -> void:
	if _telegraph:
		_telegraph.queue_free()
		_telegraph = null
	var reach := radius + hero.radius + (1.6 if big else 1.1)
	if not hero.dead and hero.global_position.distance_to(global_position) < reach:
		hero.hurt(damage, global_position)
	_state = "recover"
	_timer = 0.5
	_attack_cooldown = 1.3 if not big else 2.0


func take_hit(amount: float, push: Vector3) -> void:
	if dead or _state == "spawn":
		return
	health -= amount
	flash(1.0)
	knock(push * (0.35 if big else 1.0))
	if health <= 0.0:
		_die()
		return
	if _state == "chase":
		_stagger = 0.25
		play_action(&"Hit_A", 1.6)


func _die() -> void:
	dead = true
	if _telegraph:
		_telegraph.queue_free()
		_telegraph = null
	play_solo(&"Death_A", 1.3)
	room.on_enemy_died(self)
