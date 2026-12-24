# Author: Karl Bien Madrid
class_name Readability3D
extends Node3D
## Keeps the hero easy to read in a busy room (art direction, after Hades):
## - a warm pool of light and a faint gold ring under the hero,
## - a small warm light that follows the hero and lifts the ground around it,
## - a strong warm rim and a gold-brown ink outline on the hero (the Corrupted
##   get a crimson-black outline, see Look3D), so the two never blend,
## - a gentle act-tinted vignette over the screen.
## Owned by VFX3D; costs one light, one quad and one screen rect.

const GLOW := preload("res://prototype3d/hero_glow.gdshader")
const VIGNETTE := preload("res://prototype3d/grade_vignette.gdshader")
const HERO_RIM := Color(1.0, 0.8, 0.48)
const HERO_TINT := Color(1.12, 1.07, 1.0)
const HERO_OUTLINE := Color(0.45, 0.3, 0.08)

var room: Node3D
var _disc: MeshInstance3D
var _light: OmniLight3D
var _styled: Object


static func create(owner: Node3D, owner_room: Node3D, look: Dictionary) -> Readability3D:
	var r := Readability3D.new()
	r.room = owner_room
	owner.add_child(r)
	r._build(look)
	return r


func _build(look: Dictionary) -> void:
	_disc = MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(3.4, 3.4)
	_disc.mesh = plane
	var mat := ShaderMaterial.new()
	mat.shader = GLOW
	_disc.material_override = mat
	_disc.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_disc.visible = false
	add_child(_disc)
	_light = OmniLight3D.new()
	_light.light_color = Color(1.0, 0.78, 0.5)
	_light.light_energy = 2.0
	_light.omni_range = 5.0
	_light.omni_attenuation = 1.4
	_light.shadow_enabled = false
	_light.visible = false
	add_child(_light)
	var layer := CanvasLayer.new()
	layer.layer = 0
	add_child(layer)
	var rect := ColorRect.new()
	rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var vmat := ShaderMaterial.new()
	vmat.shader = VIGNETTE
	vmat.set_shader_parameter("tint", look.get("vignette", Color(0.0, 0.02, 0.03, 0.55)))
	rect.material = vmat
	layer.add_child(rect)


func _process(_delta: float) -> void:
	var hero: Node3D = room.get("hero") if room else null
	var alive: bool = hero != null and is_instance_valid(hero) and not hero.get("dead")
	_disc.visible = alive
	_light.visible = alive
	if not alive:
		return
	if _styled != hero:
		_style_hero(hero)
	var at := hero.global_position
	_disc.global_position = at + Vector3.UP * 0.05
	_light.global_position = at + Vector3.UP * 1.8


func _style_hero(hero: Node3D) -> void:
	_styled = hero
	var mats: Array = hero.get("materials") if hero.get("materials") != null else []
	for mat: ShaderMaterial in mats:
		mat.set_shader_parameter("rim_color", HERO_RIM)
		mat.set_shader_parameter("rim_strength", 0.7)
		mat.set_shader_parameter("tint", HERO_TINT)
		if mat.next_pass is ShaderMaterial:
			(mat.next_pass as ShaderMaterial).set_shader_parameter("color", HERO_OUTLINE)
