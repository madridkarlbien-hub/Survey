# Author: Karl Bien Madrid
class_name IconRow
extends Button
## A menu row with a medallion icon on the left: used for anting-anting in the
## store and relic picks, the spring, events and other choices.

var icon_name := ""
var accent := Color(1, 0.85, 0.45)


func setup(label: String, new_icon: String, color: Color) -> IconRow:
	text = label
	icon_name = new_icon
	accent = color
	alignment = HORIZONTAL_ALIGNMENT_LEFT
	custom_minimum_size = Vector2(700, 62)
	add_theme_font_size_override("font_size", 20)
	if icon_name != "":
		for state in ["normal", "hover", "pressed", "focus", "disabled", "hover_pressed"]:
			var box := get_theme_stylebox(state).duplicate() as StyleBox
			box.content_margin_left = 70
			add_theme_stylebox_override(state, box)
	return self


func _process(_delta: float) -> void:
	if icon_name != "":
		queue_redraw()


func _draw() -> void:
	if icon_name == "":
		return
	var lit := is_hovered() or has_focus()
	Icons.medallion(self, icon_name, Vector2(34, size.y / 2.0), 22.0 + (2.0 if lit else 0.0), accent if not disabled else Color(0.45, 0.42, 0.45), 0.8 if lit else 0.0)
