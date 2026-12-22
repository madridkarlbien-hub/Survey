# Author: Karl Bien Madrid
class_name RoomFeature
extends StaticBody2D
## The centerpiece of a peaceful room: Aling Nena's sari-sari store, a spring,
## or a mysterious shrine. Solid; walk up to it and press Interact.

@export_enum("shop", "spring", "event") var kind := "shop"

var _label: Label


func _ready() -> void:
	var shape := CircleShape2D.new()
	shape.radius = 46.0
	var collision := CollisionShape2D.new()
	collision.shape = shape
	add_child(collision)
	_label = Label.new()
	_label.text = {"shop": "Aling Nena's Sari-sari Store", "spring": "Bukal (Spring)", "event": "???"}[kind]
	_label.position = Vector2(-160, 60)
	_label.size = Vector2(320, 30)
	_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_label.add_theme_font_size_override("font_size", 20)
	_label.add_theme_color_override("font_outline_color", Color.BLACK)
	_label.add_theme_constant_override("outline_size", 6)
	add_child(_label)
	if SaveData.low_effects:
		return
	var glow := PointLight2D.new()
	glow.texture = Fx.light_texture()
	glow.texture_scale = 2.5
	glow.energy = 0.9
	glow.color = {"shop": Color(1, 0.8, 0.5), "spring": Color(0.5, 0.85, 1), "event": Color(0.8, 0.55, 1)}[kind]
	add_child(glow)


func _process(_delta: float) -> void:
	queue_redraw()


func _draw() -> void:
	var t := Time.get_ticks_msec() / 1000.0
	draw_set_transform(Vector2(10, 18), 0.0, Vector2(1, 0.45))
	draw_circle(Vector2.ZERO, 70.0, Color(0, 0, 0, 0.35))
	draw_set_transform(Vector2.ZERO)
	match kind:
		"shop":
			# A little bamboo store with a striped awning.
			draw_rect(Rect2(-70, -40, 140, 70), Color("8a5a32"))
			draw_rect(Rect2(-64, -34, 128, 30), Color("d9b37a"))
			for i in 7:
				draw_rect(Rect2(-80 + i * 23, -70, 23, 30), Color("c8423a") if i % 2 == 0 else Color("f2e6c8"))
			draw_rect(Rect2(-50, -28, 18, 18), Color("e8c34a"))
			draw_rect(Rect2(-26, -28, 18, 18), Color("6ab04c"))
			draw_rect(Rect2(-2, -28, 18, 18), Color("e07a5f"))
			draw_circle(Vector2(40, -18), 10.0, Color("f4d6a0"))
		"spring":
			draw_circle(Vector2.ZERO, 52.0, Color("3a5a6a"))
			draw_circle(Vector2.ZERO, 44.0, Color(0.35, 0.7, 0.95, 0.9))
			for k in 3:
				var r := fmod(t * 20.0 + k * 15.0, 44.0)
				draw_arc(Vector2.ZERO, r, 0.0, TAU, 32, Color(1, 1, 1, 0.5 * (1.0 - r / 44.0)), 2.0)
		"event":
			draw_rect(Rect2(-30, -70, 60, 90), Color("4a4060"))
			draw_rect(Rect2(-40, -78, 80, 14), Color("5d5478"))
			draw_circle(Vector2(0, -36), 14.0 + sin(t * 3.0) * 2.0, Color(0.8, 0.55, 1, 0.9))
			draw_string(ThemeDB.fallback_font, Vector2(-6, -29), "?", HORIZONTAL_ALIGNMENT_LEFT, -1, 22, Color.WHITE)
