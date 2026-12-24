# Author: Karl Bien Madrid
class_name Gamepad3D
## Controller (gamepad) support shared by every 3D screen: which device was
## used last, menu navigation from the d-pad / left stick, and the button
## glyphs drawn in place of keyboard key caps when a gamepad is in use.
##
## Layout (Xbox names, as on Steam Deck): A = interact / confirm, B = dash /
## back, Y or LB = special, Start or View = pause, LB / RB = change tabs,
## left stick or d-pad = move and navigate, right stick = aim.
## The `Platform` autoload (platform3d.gd) feeds every input event to
## `note_event` so `using_pad` follows the player's hands.

## True when the last input came from a gamepad (glyphs replace key caps).
static var using_pad := false
## Left stick direction per axis (-1, 0, 1), so a held stick moves a menu
## selection once instead of on every tiny motion event.
static var _stick := {0: 0, 1: 0}

const STICK_PRESS := 0.5
## Keyboard key cap text -> glyph. Unknown keys keep their key cap.
const KEY_TO_PAD := {
	"E": "A", "Enter": "A", "Space": "B", "Q": "Y", "F": "Y", "Esc": "START", "P": "START",
	"WASD": "LS", "W": "LS", "Arrows": "DPAD", "Tab": "RB", "R": "RB",
	"1": "A", "2": "A", "3": "A", "4": "A", "5": "A",
}
## Face button colours, muted to sit in the lacquer-and-gold palette.
const FACE := {
	"A": Color(0.55, 0.9, 0.5), "B": Color(1.0, 0.45, 0.4),
	"X": Color(0.5, 0.75, 1.0), "Y": Color(1.0, 0.84, 0.42),
}
## Phrases in tips / help text that read differently with a gamepad.
const PAD_TEXT := [
	["[W] [A] [S] [D] or arrows", "[@LS]"],
	["[W] [A] [S] [D]", "[@LS]"],
	["Click a card or press [1] - [4]", "Pick a card with [@DPAD] and [@A]"],
	["Press [Q]", "Press [@Y]"],
]


## Updates `using_pad` from one event. Returns true when the event is a
## left-stick wobble that should not reach menus (the stick is still held in
## the same direction).
static func note_event(event: InputEvent) -> bool:
	if event is InputEventJoypadButton:
		if (event as InputEventJoypadButton).pressed:
			using_pad = true
		return false
	if event is InputEventJoypadMotion:
		var m := event as InputEventJoypadMotion
		if absf(m.axis_value) >= STICK_PRESS:
			using_pad = true
		if m.axis == JOY_AXIS_LEFT_X or m.axis == JOY_AXIS_LEFT_Y:
			var dir := 0 if absf(m.axis_value) < STICK_PRESS else signi(int(signf(m.axis_value)))
			var was: int = _stick.get(m.axis, 0)
			_stick[m.axis] = dir
			return dir != 0 and dir == was
		return false
	if event is InputEventKey and (event as InputEventKey).pressed:
		using_pad = false
	elif event is InputEventMouseButton and (event as InputEventMouseButton).pressed:
		using_pad = false
	elif event is InputEventMouseMotion and (event as InputEventMouseMotion).relative.length() > 4.0:
		using_pad = false
	return false


## A menu step from arrows / WASD, the d-pad or a fresh left-stick push.
static func nav(event: InputEvent) -> Vector2i:
	if event is InputEventKey and event.pressed:
		match (event as InputEventKey).keycode:
			KEY_LEFT, KEY_A:
				return Vector2i.LEFT
			KEY_RIGHT, KEY_D:
				return Vector2i.RIGHT
			KEY_UP, KEY_W:
				return Vector2i.UP
			KEY_DOWN, KEY_S:
				return Vector2i.DOWN
	elif event is InputEventJoypadButton and event.pressed:
		match (event as InputEventJoypadButton).button_index:
			JOY_BUTTON_DPAD_LEFT:
				return Vector2i.LEFT
			JOY_BUTTON_DPAD_RIGHT:
				return Vector2i.RIGHT
			JOY_BUTTON_DPAD_UP:
				return Vector2i.UP
			JOY_BUTTON_DPAD_DOWN:
				return Vector2i.DOWN
	elif event is InputEventJoypadMotion:
		var m := event as InputEventJoypadMotion
		if absf(m.axis_value) >= STICK_PRESS:
			var s := int(signf(m.axis_value))
			if m.axis == JOY_AXIS_LEFT_X:
				return Vector2i(s, 0)
			if m.axis == JOY_AXIS_LEFT_Y:
				return Vector2i(0, s)
	return Vector2i.ZERO


## The right stick as a flat aim direction (x = right, y = down), or zero.
static func aim_vector() -> Vector2:
	return Input.get_vector("aim_left", "aim_right", "aim_up", "aim_down")


## Right-stick aim for Hero3D.aim: the foe in range closest to the stick's
## direction (within 50 degrees), else the stick direction itself.
static func stick_aim(hero: Node3D, dir: Vector3, max_range: float) -> Vector3:
	var best := dir
	var best_dot := cos(deg_to_rad(50.0))
	for foe: Node3D in hero.get("room").enemies_near(hero.global_position, max_range, 40):
		var to := foe.global_position - hero.global_position
		to.y = 0.0
		if to.length() < 0.01:
			continue
		var d := to.normalized().dot(dir)
		if d > best_dot:
			best_dot = d
			best = to.normalized()
	return best


## Tips and help text with keyboard phrases swapped for gamepad ones.
static func translate(text: String) -> String:
	if not using_pad:
		return text
	for pair: Array in PAD_TEXT:
		text = text.replace(pair[0], pair[1])
	return text


## The glyph for a key cap ("@A" always means the A button), or "" to keep
## the key cap.
static func glyph_for(key: String) -> String:
	if key.begins_with("@"):
		return key.substr(1)
	if using_pad and KEY_TO_PAD.has(key):
		return KEY_TO_PAD[key]
	return ""


static func glyph_width(glyph: String, size: int) -> float:
	match glyph:
		"LB", "RB", "LT", "RT":
			return size * 2.0 + 6.0
		"START", "VIEW":
			return size * 1.7 + 6.0
	return size + 10.0


## Draws a controller button at a key cap's spot (`at` = left end of the text
## baseline, like UI3D.keycap). Lacquer face, gold rim. Returns the width.
static func draw_glyph(canvas: CanvasItem, at: Vector2, glyph: String, size := 16, tint := UI3D.CREAM) -> float:
	var w := glyph_width(glyph, size)
	var h := float(size) + 10.0
	var center := at + Vector2(w / 2.0, -size / 2.0 + 2.0)
	var r := h / 2.0
	var rim := Color(UI3D.GOLD, tint.a)
	var fill := Color(0.12, 0.08, 0.13, 0.95 * tint.a)
	var font: Font = UI3D.BOLD_FONT
	match glyph:
		"A", "B", "X", "Y":
			var face: Color = FACE[glyph]
			canvas.draw_circle(center + Vector2(0, 1.5), r, Color(0, 0, 0, 0.45 * tint.a))
			canvas.draw_circle(center, r, fill)
			canvas.draw_arc(center, r, 0.0, TAU, 32, rim, 1.4, true)
			canvas.draw_arc(center, r - 3.0, 0.0, TAU, 32, Color(face, 0.45 * tint.a), 1.0, true)
			_letter(canvas, font, center, glyph, size, Color(face.lerp(Color.WHITE, 0.25), tint.a))
		"LB", "RB", "LT", "RT":
			var rect := Rect2(center - Vector2(w, h) / 2.0, Vector2(w, h))
			var pts := _rounded(rect, r * 0.7, glyph.begins_with("L"))
			canvas.draw_colored_polygon(pts, fill)
			pts.append(pts[0])
			canvas.draw_polyline(pts, rim, 1.4, true)
			_letter(canvas, font, center, glyph, size - 3, Color(UI3D.CREAM, tint.a))
		"LS", "RS":
			canvas.draw_circle(center + Vector2(0, 1.5), r, Color(0, 0, 0, 0.45 * tint.a))
			canvas.draw_circle(center, r, fill)
			canvas.draw_arc(center, r, 0.0, TAU, 32, rim, 1.4, true)
			canvas.draw_arc(center, r * 0.62, 0.0, TAU, 24, Color(rim, 0.6 * tint.a), 1.0, true)
			for k in 4: # little arrows: the stick moves every way
				var d := Vector2.RIGHT.rotated(k * PI / 2.0)
				var tip := center + d * (r - 2.5)
				canvas.draw_colored_polygon(PackedVector2Array([tip, tip - d * 3.5 + d.orthogonal() * 2.5, tip - d * 3.5 - d.orthogonal() * 2.5]), Color(UI3D.GOLD_HI, 0.8 * tint.a))
			_letter(canvas, font, center, glyph.left(1), size - 4, Color(UI3D.CREAM, tint.a))
		"DPAD":
			var arm := r * 0.42
			for rect: Rect2 in [Rect2(center - Vector2(r, arm), Vector2(r * 2.0, arm * 2.0)), Rect2(center - Vector2(arm, r), Vector2(arm * 2.0, r * 2.0))]:
				canvas.draw_rect(rect, fill)
			var cross := PackedVector2Array([
				center + Vector2(-arm, -r), center + Vector2(arm, -r), center + Vector2(arm, -arm), center + Vector2(r, -arm),
				center + Vector2(r, arm), center + Vector2(arm, arm), center + Vector2(arm, r), center + Vector2(-arm, r),
				center + Vector2(-arm, arm), center + Vector2(-r, arm), center + Vector2(-r, -arm), center + Vector2(-arm, -arm),
				center + Vector2(-arm, -r)])
			canvas.draw_polyline(cross, rim, 1.3, true)
			canvas.draw_circle(center, arm * 0.45, Color(UI3D.GOLD_HI, 0.7 * tint.a))
		"START", "VIEW":
			var rect := Rect2(center - Vector2(w, h * 0.8) / 2.0, Vector2(w, h * 0.8))
			var pts := _rounded(rect, rect.size.y / 2.0, false, true)
			canvas.draw_colored_polygon(pts, fill)
			pts.append(pts[0])
			canvas.draw_polyline(pts, rim, 1.4, true)
			for k in 3: # the "menu" lines
				var y := center.y - 4.0 + k * 4.0
				canvas.draw_line(Vector2(center.x - 6.0, y), Vector2(center.x + 6.0, y), Color(UI3D.CREAM, tint.a), 1.6)
		_:
			return UI3D.keycap(canvas, at, glyph, size, tint)
	return w


static func _letter(canvas: CanvasItem, font: Font, center: Vector2, text: String, size: int, color: Color) -> void:
	var tw := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	var base := center.y + (font.get_ascent(size) - font.get_descent(size)) / 2.0
	canvas.draw_string(font, Vector2(center.x - tw / 2.0, base), text, HORIZONTAL_ALIGNMENT_LEFT, -1, size, color)


## A rectangle with rounded corners: a bumper (rounder on its outer top
## corner) or a pill.
static func _rounded(rect: Rect2, radius: float, left_bumper: bool, pill := false) -> PackedVector2Array:
	var pts := PackedVector2Array()
	var corners := [
		[rect.position + Vector2(radius, radius), PI, 1.5 * PI],
		[Vector2(rect.end.x - radius, rect.position.y + radius), 1.5 * PI, TAU],
		[rect.end - Vector2(radius, radius), 0.0, 0.5 * PI],
		[Vector2(rect.position.x + radius, rect.end.y - radius), 0.5 * PI, PI],
	]
	for i in 4:
		var big := pill or (i == 0 and left_bumper) or (i == 1 and not left_bumper)
		var rr := radius if big else radius * 0.35
		var c: Vector2 = corners[i][0]
		if not big:
			c = Vector2(
				rect.position.x + rr if i in [0, 3] else rect.end.x - rr,
				rect.position.y + rr if i in [0, 1] else rect.end.y - rr)
		for k in 5:
			var a := lerpf(corners[i][1], corners[i][2], k / 4.0)
			pts.append(c + Vector2(cos(a), sin(a)) * rr)
	return pts
