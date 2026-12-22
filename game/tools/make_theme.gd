# Author: Karl Bien Madrid
extends SceneTree
## Builds ui/theme.tres, the look of every menu: dark lacquered panels with gold
## trim, Alegreya fonts, and clear hover and focus states.
## Run: godot --headless --path game -s res://tools/make_theme.gd

const INK := Color(0.07, 0.05, 0.09, 0.96)
const INK_LIGHT := Color(0.15, 0.1, 0.17, 0.98)
const GOLD := Color(0.78, 0.6, 0.3)
const GOLD_BRIGHT := Color(1.0, 0.85, 0.45)
const CREAM := Color(0.96, 0.9, 0.78)


func _initialize() -> void:
	var theme := Theme.new()
	var body: FontFile = load("res://fonts/AlegreyaSans-Regular.ttf")
	var bold: FontFile = load("res://fonts/AlegreyaSans-Bold.ttf")
	var title: FontFile = load("res://fonts/AlegreyaSC-Black.ttf")
	var heading: FontFile = load("res://fonts/AlegreyaSC-Bold.ttf")
	theme.default_font = body
	theme.default_font_size = 19

	theme.set_stylebox("panel", "PanelContainer", _box(INK, GOLD, 3, 12, 20, true))
	theme.set_stylebox("panel", "Panel", _box(INK, GOLD, 3, 12, 20, true))

	var normal := _box(Color(0.1, 0.07, 0.12, 0.94), GOLD.darkened(0.25), 2, 8, 12)
	var hover := _box(INK_LIGHT, GOLD_BRIGHT, 2, 8, 12)
	var pressed := _box(Color(0.3, 0.2, 0.1, 0.98), GOLD_BRIGHT, 2, 8, 12)
	var focus := _box(Color(0, 0, 0, 0), GOLD_BRIGHT, 3, 8, 12)
	focus.draw_center = false
	focus.shadow_color = Color(GOLD_BRIGHT, 0.35)
	focus.shadow_size = 6
	var disabled := _box(Color(0.08, 0.07, 0.09, 0.8), Color(0.35, 0.32, 0.35), 2, 8, 12)
	for type in ["Button", "CheckButton", "OptionButton"]:
		theme.set_stylebox("normal", type, normal)
		theme.set_stylebox("hover", type, hover)
		theme.set_stylebox("pressed", type, pressed)
		theme.set_stylebox("hover_pressed", type, pressed)
		theme.set_stylebox("focus", type, focus)
		theme.set_stylebox("disabled", type, disabled)
		theme.set_color("font_color", type, CREAM)
		theme.set_color("font_hover_color", type, Color.WHITE)
		theme.set_color("font_focus_color", type, Color.WHITE)
		theme.set_color("font_pressed_color", type, GOLD_BRIGHT)
		theme.set_color("font_disabled_color", type, Color(0.55, 0.5, 0.55))
		theme.set_font("font", type, bold)
	theme.set_color("font_color", "Label", CREAM)

	theme.set_type_variation("TitleLabel", "Label")
	theme.set_font("font", "TitleLabel", title)
	theme.set_font_size("font_size", "TitleLabel", 34)
	theme.set_color("font_color", "TitleLabel", GOLD_BRIGHT)
	theme.set_color("font_outline_color", "TitleLabel", Color(0.15, 0.05, 0.1))
	theme.set_constant("outline_size", "TitleLabel", 8)
	theme.set_type_variation("HeadingLabel", "Label")
	theme.set_font("font", "HeadingLabel", heading)
	theme.set_font_size("font_size", "HeadingLabel", 24)
	theme.set_color("font_color", "HeadingLabel", GOLD_BRIGHT)

	var track := _box(Color(0, 0, 0, 0.5), GOLD.darkened(0.4), 1, 4, 0)
	track.content_margin_top = 4
	track.content_margin_bottom = 4
	theme.set_stylebox("slider", "HSlider", track)
	var fill := _box(GOLD, GOLD, 0, 4, 0)
	fill.content_margin_top = 4
	fill.content_margin_bottom = 4
	theme.set_stylebox("grabber_area", "HSlider", fill)
	theme.set_stylebox("grabber_area_highlight", "HSlider", _box(GOLD_BRIGHT, GOLD_BRIGHT, 0, 4, 0))

	ResourceSaver.save(theme, "res://ui/theme.tres")
	print("saved res://ui/theme.tres")
	quit()


func _box(bg: Color, border: Color, width: int, radius: int, margin: int, shadow := false) -> StyleBoxFlat:
	var box := StyleBoxFlat.new()
	box.bg_color = bg
	box.border_color = border
	box.set_border_width_all(width)
	box.set_corner_radius_all(radius)
	box.content_margin_left = margin
	box.content_margin_right = margin
	box.content_margin_top = margin * 0.6
	box.content_margin_bottom = margin * 0.6
	if shadow:
		box.shadow_color = Color(0, 0, 0, 0.55)
		box.shadow_size = 14
	return box
