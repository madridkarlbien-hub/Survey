# Author: Karl Bien Madrid
class_name Hero3D
extends Actor3D
## The hero in the 3D test room (a CC0 Barbarian standing in for the
## Tikbalang): runs, dashes, slams out shockwaves on its own, and unleashes a
## spinning Stampede special.

signal died

const MODEL := preload("res://prototype3d/models/Barbarian.glb")
const AXE := preload("res://prototype3d/models/axe_2handed.gltf")

var room: Node3D
var speed := 6.5
var attack_interval := 1.35
var attack_damage := 12.0
var attack_radius := 4.0
var dash_charges := 2
var max_dash_charges := 2
var special_meter := 0.0
var level := 1
var xp := 0
var xp_needed := 6
var kills := 0

var _attack_left := 0.8
var _dash_left := 0.0
var _dash_dir := Vector3.FORWARD
var _dash_refill := 0.0
var _hurt_safe := 0.0
var _special_left := 0.0
var _special_tick := 0.0
var _move := Vector3.ZERO


func _ready() -> void:
	radius = 0.55
	max_health = 120.0
	health = max_health
	build_model(MODEL, 1.0, Color(1.0, 0.97, 0.92), Color(1.0, 0.82, 0.55))
	var hand: Node3D = model.find_child("handslot_r", true, false)
	if hand:
		var axe: Node3D = AXE.instantiate()
		hand.add_child(axe)
		materials.append_array(Look3D.apply(axe, Color.WHITE, Color(1.0, 0.82, 0.55), 0.03))


func _process(delta: float) -> void:
	if dead:
		return
	var push := _process_body(delta)
	_hurt_safe = maxf(0.0, _hurt_safe - delta)
	var input := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	var wanted := Vector3(input.x, 0, input.y)
	if wanted.length() > 1.0:
		wanted = wanted.normalized()
	_move = _move.lerp(wanted, minf(1.0, delta * 14.0))
	# Dash: a quick roll with no damage taken.
	if dash_charges < max_dash_charges:
		_dash_refill += delta
		if _dash_refill >= 1.1:
			_dash_refill = 0.0
			dash_charges += 1
	if Input.is_action_just_pressed("dash") and dash_charges > 0 and _dash_left <= 0.0:
		dash_charges -= 1
		_dash_left = 0.24
		_hurt_safe = maxf(_hurt_safe, 0.3)
		_dash_dir = wanted.normalized() if wanted.length() > 0.1 else Vector3(sin(model.rotation.y), 0, cos(model.rotation.y))
		play_action(&"Dodge_Forward", 1.7)
		room.dash_puff(global_position)
	var velocity := _move * speed
	if _dash_left > 0.0:
		_dash_left -= delta
		velocity = _dash_dir * 17.0
		face(_dash_dir, delta, 30.0)
	elif _special_left > 0.0:
		velocity = _move * speed * 1.35
	else:
		face(_move, delta)
	global_position += velocity * delta + push
	global_position = room.keep_inside(global_position, radius)
	set_run_amount(_move.length() * 1.2)
	# Special: Stampede, a whirling charge that hits everything nearby.
	if Input.is_action_just_pressed("special") and special_meter >= 1.0 and _special_left <= 0.0:
		special_meter = 0.0
		_special_left = 2.4
		_hurt_safe = 2.4
		play_action(&"2H_Melee_Attack_Spinning", 1.0)
		room.shake(0.4)
	if _special_left > 0.0:
		_special_left -= delta
		_special_tick -= delta
		model.rotation.y += delta * 14.0
		if _special_tick <= 0.0:
			_special_tick = 0.2
			room.shockwave(global_position, 3.0, attack_damage * 0.8, Color(1.0, 0.45, 0.2), false)
		return
	# The shockwave: a ground slam on a timer, aimed at nothing (it's a ring).
	_attack_left -= delta
	if _attack_left <= 0.0:
		_attack_left = attack_interval
		play_attack(&"2H_Melee_Attack_Chop", 1.9)
		get_tree().create_timer(0.24, false).timeout.connect(_slam)


func _slam() -> void:
	if dead:
		return
	room.shockwave(global_position, attack_radius, attack_damage, Color(1.0, 0.78, 0.35), true)


func hurt(amount: float, from: Vector3) -> void:
	if dead or _hurt_safe > 0.0:
		return
	health -= amount
	_hurt_safe = 0.6
	flash(1.0)
	set_shader("flash_color", Color(1.0, 0.25, 0.25))
	knock((global_position - from).normalized() * 3.0)
	room.shake(0.3)
	room.damage_number(global_position + Vector3.UP * 2.4, int(amount), Color(1.0, 0.35, 0.3))
	if health <= 0.0:
		health = 0.0
		dead = true
		play_solo(&"Death_A")
		died.emit()
	else:
		play_action(&"Hit_A", 1.4)


func gain_xp(amount: int) -> void:
	xp += amount
	while xp >= xp_needed:
		xp -= xp_needed
		level += 1
		xp_needed += 4
		var perks := [
			["Lakas: +25% damage", func() -> void: attack_damage *= 1.25],
			["Bilis ng Kamay: attack faster", func() -> void: attack_interval *= 0.85],
			["Lawak: bigger shockwave", func() -> void: attack_radius *= 1.15],
			["Tibay: +20 max HP and heal", func() -> void: max_health += 20; health = minf(health + 40, max_health)],
		]
		var perk: Array = perks[(level - 2) % perks.size()]
		(perk[1] as Callable).call()
		room.banner("Level %d - %s" % [level, perk[0]])
		play_action(&"Cheer", 1.6)


func is_safe() -> bool:
	return _hurt_safe > 0.0
