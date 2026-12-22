# Author: Karl Bien Madrid
class_name Actor3D
extends Node3D
## Shared body for 3D heroes and enemies: an animated KayKit model with a
## blend tree (idle/run, an upper-body attack layer, a full-body action
## layer), toon look, hit flash, and simple circle collision.

const UPPER_BODY := ["spine", "chest", "head", "upperarm.l", "lowerarm.l", "wrist.l", "hand.l", "handslot.l",
	"upperarm.r", "lowerarm.r", "wrist.r", "hand.r", "handslot.r", "elbowIK.l", "handIK.l", "elbowIK.r", "handIK.r"]

var radius := 0.5
var health := 100.0
var max_health := 100.0
var dead := false
var model: Node3D
var player_anim: AnimationPlayer
var tree: AnimationTree
var materials: Array[ShaderMaterial] = []
var _blend: AnimationNodeBlendTree
var _flash := 0.0
var _knock := Vector3.ZERO


func build_model(scene: PackedScene, scale_by: float, tint: Color, rim: Color, eyes := Color(0, 0, 0, 0)) -> void:
	model = scene.instantiate()
	model.scale = Vector3.ONE * scale_by
	add_child(model)
	player_anim = model.find_children("*", "AnimationPlayer", true, false)[0]
	materials = Look3D.apply(model, tint, rim, 0.022 / scale_by, eyes)
	_build_tree()


func _build_tree() -> void:
	_blend = AnimationNodeBlendTree.new()
	var idle := AnimationNodeAnimation.new()
	idle.animation = &"Idle"
	var run := AnimationNodeAnimation.new()
	run.animation = &"Running_A"
	var loco := AnimationNodeBlend2.new()
	_blend.add_node(&"idle", idle, Vector2(0, 0))
	_blend.add_node(&"run", run, Vector2(0, 200))
	_blend.add_node(&"loco", loco, Vector2(200, 100))
	_blend.connect_node(&"loco", 0, &"idle")
	_blend.connect_node(&"loco", 1, &"run")
	var attack_anim := AnimationNodeAnimation.new()
	attack_anim.animation = &"2H_Melee_Attack_Chop"
	var attack_speed := AnimationNodeTimeScale.new()
	var attack := AnimationNodeOneShot.new()
	attack.filter_enabled = true
	for bone in UPPER_BODY:
		attack.set_filter_path(NodePath("Rig/Skeleton3D:" + bone), true)
	attack.fadein_time = 0.08
	attack.fadeout_time = 0.15
	_blend.add_node(&"attack_anim", attack_anim, Vector2(200, 300))
	_blend.add_node(&"attack_speed", attack_speed, Vector2(350, 300))
	_blend.add_node(&"attack", attack, Vector2(500, 100))
	_blend.connect_node(&"attack_speed", 0, &"attack_anim")
	_blend.connect_node(&"attack", 0, &"loco")
	_blend.connect_node(&"attack", 1, &"attack_speed")
	var action_anim := AnimationNodeAnimation.new()
	action_anim.animation = &"Hit_A"
	var action_speed := AnimationNodeTimeScale.new()
	var action := AnimationNodeOneShot.new()
	action.fadein_time = 0.06
	action.fadeout_time = 0.18
	_blend.add_node(&"action_anim", action_anim, Vector2(500, 300))
	_blend.add_node(&"action_speed", action_speed, Vector2(650, 300))
	_blend.add_node(&"action", action, Vector2(800, 100))
	_blend.connect_node(&"action_speed", 0, &"action_anim")
	_blend.connect_node(&"action", 0, &"attack")
	_blend.connect_node(&"action", 1, &"action_speed")
	_blend.connect_node(&"output", 0, &"action")
	tree = AnimationTree.new()
	model.add_child(tree)
	tree.root_node = NodePath("..")
	tree.anim_player = tree.get_path_to(player_anim)
	tree.tree_root = _blend
	tree.active = true


## 0 = standing, 1 = running.
func set_run_amount(amount: float) -> void:
	tree.set("parameters/loco/blend_amount", clampf(amount, 0.0, 1.0))


func set_run_animation(anim: StringName) -> void:
	(_blend.get_node(&"run") as AnimationNodeAnimation).animation = anim


func play_attack(anim: StringName, speed := 1.0) -> void:
	(_blend.get_node(&"attack_anim") as AnimationNodeAnimation).animation = anim
	tree.set("parameters/attack_speed/scale", speed)
	tree.set("parameters/attack/request", AnimationNodeOneShot.ONE_SHOT_REQUEST_FIRE)


func play_action(anim: StringName, speed := 1.0) -> void:
	(_blend.get_node(&"action_anim") as AnimationNodeAnimation).animation = anim
	tree.set("parameters/action_speed/scale", speed)
	tree.set("parameters/action/request", AnimationNodeOneShot.ONE_SHOT_REQUEST_FIRE)


## Plays an animation outside the blend tree (deaths, spawning).
func play_solo(anim: StringName, speed := 1.0) -> void:
	tree.active = false
	player_anim.play(anim, 0.1, speed)


func resume_tree() -> void:
	player_anim.stop()
	tree.active = true


func flash(amount := 1.0) -> void:
	_flash = amount


func knock(push: Vector3) -> void:
	_knock += push


func face(direction: Vector3, delta: float, turn_speed := 14.0) -> void:
	if direction.length_squared() < 0.0001:
		return
	var target := atan2(direction.x, direction.z)
	model.rotation.y = lerp_angle(model.rotation.y, target, minf(1.0, delta * turn_speed))


func _process_body(delta: float) -> Vector3:
	if _flash > 0.0:
		_flash = maxf(0.0, _flash - delta * 6.0)
		for mat in materials:
			mat.set_shader_parameter("flash", _flash)
	var push := _knock * delta * 8.0
	_knock = _knock.lerp(Vector3.ZERO, minf(1.0, delta * 8.0))
	return push


func set_shader(param: String, value: Variant) -> void:
	for mat in materials:
		mat.set_shader_parameter(param, value)
