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
	var ink := Color(0.05, 0.03, 0.04)
	draw_set_transform(Vector2(10, 22), 0.0, Vector2(1, 0.4))
	draw_circle(Vector2.ZERO, 80.0, Color(0, 0, 0, 0.35))
	draw_set_transform(Vector2.ZERO)
	match kind:
		"shop":
			# Aling Nena's nipa-hut store: bamboo walls, thatched roof, and snack
			# packets hanging in the window.
			var bamboo := Color(0.72, 0.58, 0.32)
			draw_rect(Rect2(-74, -46, 148, 78).grow(2), ink)
			draw_rect(Rect2(-74, -46, 148, 78), bamboo)
			for k in 10:
				var x := -74 + k * 15.0
				draw_line(Vector2(x, -46), Vector2(x, 32), Color(0.5, 0.38, 0.2), 2.0)
				draw_line(Vector2(x + 2, -46), Vector2(x + 2, 32), Color(0.85, 0.72, 0.45, 0.6), 1.0)
			var window := Rect2(-56, -34, 112, 38)
			draw_rect(window, Color(0.12, 0.08, 0.06))
			var packet_colors := [Color(0.9, 0.3, 0.25), Color(0.95, 0.8, 0.3), Color(0.35, 0.65, 0.9), Color(0.5, 0.8, 0.4), Color(0.95, 0.55, 0.2)]
			for k in 9:
				var x := window.position.x + 8 + k * 11.5
				var sway := sin(t * 2.0 + k) * 1.5
				draw_line(Vector2(x, window.position.y), Vector2(x + sway, window.position.y + 8), Color(0.8, 0.8, 0.8, 0.6), 1.0)
				draw_rect(Rect2(x - 4 + sway, window.position.y + 8, 8, 14 + (k % 3) * 3), packet_colors[k % packet_colors.size()])
			draw_rect(Rect2(-60, 4, 120, 10), Color(0.45, 0.3, 0.18))
			draw_circle(Vector2(-30, 0), 6, Color(0.95, 0.85, 0.6))
			draw_circle(Vector2(36, -1), 5, Color(0.9, 0.5, 0.3))
			# Thatched roof.
			var roof := PackedVector2Array([Vector2(-96, -42), Vector2(0, -96), Vector2(96, -42)])
			draw_colored_polygon(PackedVector2Array([roof[0] + Vector2(-3, 3), roof[1] + Vector2(0, -4), roof[2] + Vector2(3, 3)]), ink)
			draw_colored_polygon(roof, Color(0.55, 0.42, 0.22))
			for k in 6:
				var y := -48 - k * 8.0
				var w := 92.0 * (1.0 - k / 6.5)
				draw_line(Vector2(-w, y), Vector2(w, y), Color(0.38, 0.28, 0.14), 2.0)
				for j in int(w / 6.0):
					var x := -w + j * 12.0 + (k % 2) * 6.0
					draw_line(Vector2(x, y), Vector2(x + 2, y + 7), Color(0.7, 0.56, 0.3, 0.7), 1.0)
			# Tin sign.
			draw_rect(Rect2(-40, 34, 80, 18), Color(0.75, 0.2, 0.18))
			draw_rect(Rect2(-40, 34, 80, 18), ink, false, 1.5)
			draw_string(ThemeDB.fallback_font, Vector2(-40, 48), "SARI-SARI", HORIZONTAL_ALIGNMENT_CENTER, 80, 12, Color(1, 0.95, 0.85))
		"spring":
			# A ring of mossy stones around clear, glowing water.
			for k in 14:
				var a := TAU * k / 14.0
				var at := Vector2(cos(a) * 58.0, sin(a) * 50.0)
				draw_circle(at, 13.0 + 2.0 * sin(k * 1.7), ink)
				draw_circle(at, 11.0 + 2.0 * sin(k * 1.7), Color(0.42, 0.42, 0.46))
				draw_circle(at + Vector2(-3, -4), 5.0, Color(0.32, 0.5, 0.3))
			draw_set_transform(Vector2.ZERO, 0.0, Vector2(1, 0.86))
			draw_circle(Vector2.ZERO, 50.0, Color(0.12, 0.35, 0.5))
			draw_circle(Vector2.ZERO, 42.0, Color(0.3, 0.65, 0.88, 0.95))
			for k in 3:
				var r := fmod(t * 14.0 + k * 14.0, 42.0)
				draw_arc(Vector2.ZERO, r, 0.0, TAU, 32, Color(1, 1, 1, 0.55 * (1.0 - r / 42.0)), 2.0)
			draw_set_transform(Vector2.ZERO)
			for k in 5:
				var sparkle := Vector2(cos(k * 2.4 + t * 0.6) * 30.0, sin(k * 1.9 + t * 0.4) * 22.0)
				var flick := 0.5 + 0.5 * sin(t * 5.0 + k * 1.3)
				draw_circle(sparkle, 2.0 + flick * 1.5, Color(1, 1, 1, 0.4 + 0.5 * flick))
			# A lotus floating on the water.
			for k in 6:
				var a := TAU * k / 6.0 + 0.3
				draw_circle(Vector2(14, 8) + Vector2(cos(a), sin(a)) * 6.0, 5.0, Color(1, 0.75, 0.85))
			draw_circle(Vector2(14, 8), 3.5, Color(1, 0.9, 0.5))
		"event":
			# A small roadside dambana (shrine) with flickering candles.
			var wood := Color(0.3, 0.2, 0.18)
			draw_rect(Rect2(-8, -10, 16, 46).grow(2), ink)
			draw_rect(Rect2(-8, -10, 16, 46), wood)
			draw_rect(Rect2(-38, -78, 76, 68).grow(2), ink)
			draw_rect(Rect2(-38, -78, 76, 68), Color(0.36, 0.25, 0.22))
			draw_rect(Rect2(-30, -70, 60, 50), Color(0.08, 0.05, 0.1))
			draw_colored_polygon(PackedVector2Array([Vector2(-50, -76), Vector2(0, -108), Vector2(50, -76)]), Color(0.45, 0.2, 0.2))
			draw_polyline(PackedVector2Array([Vector2(-50, -76), Vector2(0, -108), Vector2(50, -76)]), ink, 2.5)
			var pulse := 0.5 + 0.5 * sin(t * 3.0)
			Icons.medallion(self, "eye", Vector2(0, -46), 18.0 + pulse * 1.5, Color(0.8, 0.55, 1.0), 0.6 + pulse * 0.4)
			for x in [-26.0, 26.0]:
				draw_rect(Rect2(x - 4, 22, 8, 16), Color(0.95, 0.92, 0.85))
				var flame := 1.0 + 0.25 * sin(t * 13.0 + x)
				draw_colored_polygon(PackedVector2Array([Vector2(x - 4, 22), Vector2(x, 22 - 13 * flame), Vector2(x + 4, 22)]), Color(1, 0.7, 0.25))
				draw_circle(Vector2(x, 18), 2.5, Color(1, 0.95, 0.7))
			draw_set_transform(Vector2(0, 40), 0.0, Vector2(1, 0.4))
			draw_circle(Vector2.ZERO, 14, Color(0.55, 0.4, 0.3))
			draw_circle(Vector2.ZERO, 10, Color(0.95, 0.95, 0.9))
			draw_set_transform(Vector2.ZERO)
