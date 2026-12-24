# Author: Karl Bien Madrid
class_name UI3D
## Shared look for the 3D run's screens (HUD, tips, pause, results): the
## lacquer-and-gold palette, panels, key caps, text with the numbers picked
## out in gold, and the player's build as a list of items with names, levels
## and descriptions (for icons, tooltips and the results screen).

const GOLD := Color(0.86, 0.68, 0.36)
const GOLD_HI := Color(1.0, 0.84, 0.42)
const INK := Color(0.06, 0.04, 0.08, 0.9)
const CREAM := Color(1.0, 0.92, 0.76)
const MUTED := Color(0.78, 0.74, 0.68)
const TITLE_FONT: Font = preload("res://fonts/AlegreyaSC-Bold.ttf")
const BODY_FONT: Font = preload("res://fonts/AlegreyaSans-Regular.ttf")
const BOLD_FONT: Font = preload("res://fonts/AlegreyaSans-Bold.ttf")
## Smallest text size anywhere in the 3D run's UI (readable at 720p).
const MIN_TEXT := 16
const WEAPON_MAX := 5


## A dark lacquer panel with a gold rim and small corner diamonds.
static func panel(canvas: CanvasItem, rect: Rect2, rim := GOLD, fill := INK) -> void:
	canvas.draw_rect(rect, fill)
	canvas.draw_rect(rect, rim, false, 1.5)
	canvas.draw_rect(rect.grow(-4), Color(rim, 0.25), false, 1.0)
	for corner in [rect.position, Vector2(rect.end.x, rect.position.y), rect.end, Vector2(rect.position.x, rect.end.y)]:
		var c: Vector2 = corner
		canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(0, -4), c + Vector2(4, 0), c + Vector2(0, 4), c + Vector2(-4, 0)]), rim)


## A keyboard key ("Space", "Q", "1") drawn as a small rounded cap, or the
## matching controller button when a gamepad is in use (Gamepad3D; "@A"
## always draws the A button). Returns the width it took.
static func keycap(canvas: CanvasItem, at: Vector2, key: String, size := 16, color := CREAM) -> float:
	var glyph := Gamepad3D.glyph_for(key)
	if glyph != "":
		return Gamepad3D.draw_glyph(canvas, at, glyph, size, color)
	var w := maxf(BOLD_FONT.get_string_size(key, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x + 14.0, size + 10.0)
	var rect := Rect2(at + Vector2(0, -size - 3), Vector2(w, size + 10))
	canvas.draw_rect(rect, Color(0.16, 0.12, 0.16, 0.95))
	canvas.draw_rect(Rect2(rect.position + Vector2(0, rect.size.y - 3), Vector2(w, 3)), Color(0, 0, 0, 0.5))
	canvas.draw_rect(rect, Color(color, 0.8), false, 1.2)
	canvas.draw_string(BOLD_FONT, at + Vector2(0, -1), key, HORIZONTAL_ALIGNMENT_CENTER, w, size, color)
	return w


## The width `keycap` will take for this key (glyph or key cap).
static func keycap_width(key: String, size := 16) -> float:
	var glyph := Gamepad3D.glyph_for(key)
	if glyph != "":
		return Gamepad3D.glyph_width(glyph, size)
	return maxf(BOLD_FONT.get_string_size(key, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x + 14.0, size + 10.0)


## True for words that carry a number ("+15%", "x3", "40", "Lv").
static func is_number_word(word: String) -> bool:
	for ch in word:
		if ch >= "0" and ch <= "9":
			return true
	return false


## Word-wrapped text where words holding numbers are drawn in gold.
## Returns the height used. Newlines start a new line.
static func rich(canvas: CanvasItem, font: Font, at: Vector2, text: String, width: float, size: int,
		color: Color, accent := GOLD_HI, align := HORIZONTAL_ALIGNMENT_LEFT, max_lines := 99) -> float:
	var lines := wrap_lines(font, text, width, size)
	var line_h := font.get_height(size) + 1.0
	var y := at.y
	for i in mini(lines.size(), max_lines):
		var words: PackedStringArray = lines[i]
		var line_w := line_width(font, words, size)
		var x := at.x
		if align == HORIZONTAL_ALIGNMENT_CENTER:
			x += (width - line_w) / 2.0
		elif align == HORIZONTAL_ALIGNMENT_RIGHT:
			x += width - line_w
		var space := font.get_string_size(" ", HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
		for word in words:
			var tint := accent if is_number_word(word) else color
			canvas.draw_string(font, Vector2(x, y), word, HORIZONTAL_ALIGNMENT_LEFT, -1, size, tint)
			x += font.get_string_size(word, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x + space
		y += line_h
	return mini(lines.size(), max_lines) * line_h


static func line_width(font: Font, words: PackedStringArray, size: int) -> float:
	return font.get_string_size(" ".join(words), HORIZONTAL_ALIGNMENT_LEFT, -1, size).x


## Splits text into lines of words that fit `width`.
static func wrap_lines(font: Font, text: String, width: float, size: int) -> Array:
	var lines: Array = []
	for para in text.split("\n"):
		var current := PackedStringArray()
		for word in para.split(" ", false):
			var trial := current.duplicate()
			trial.append(word)
			if not current.is_empty() and line_width(font, trial, size) > width:
				lines.append(current)
				current = PackedStringArray([word])
			else:
				current = trial
		lines.append(current)
	return lines


## The run's build: weapons, blessings, boons and anting-anting, each as
## {kind, id, name, icon, color, level, max, evolved, desc}.
static func build_items() -> Array:
	var items: Array = []
	for id in Run3D.weapons:
		var evo: bool = Run3D.evolved.has(id)
		var w: Dictionary = Data3D.EVOLUTIONS[id] if evo else Data3D.WEAPONS[id]
		var desc: String = w["blurb"]
		if not evo and Data3D.EVOLUTIONS.has(id):
			desc += "\nEvolves at Lv 5 with " + Data3D.PASSIVES[Data3D.EVOLUTIONS[id]["with"]]["name"] + "."
		items.append({"kind": "Weapon", "id": id, "name": w["name"], "icon": w["icon"], "color": w["color"],
			"level": int(Run3D.weapons[id]), "max": WEAPON_MAX, "evolved": evo, "desc": desc})
	for id in Run3D.passives:
		var p: Dictionary = Data3D.PASSIVES[id]
		var lvl := int(Run3D.passives[id])
		items.append({"kind": "Blessing", "id": id, "name": p["name"], "icon": p["icon"], "color": p["color"],
			"level": lvl, "max": Run3D.passive_max(id), "evolved": false,
			"desc": "Now: " + String(p["fmt"]) % _num(float(p["step"]) * Run3D.plv(id))})
	for id in Run3D.boons:
		var b: Dictionary = Data3D.BOONS[id]
		var d: Dictionary = Data3D.DEITIES[b["deity"]]
		items.append({"kind": "Boon of " + String(d["name"]), "id": id, "name": b["name"], "icon": b["icon"],
			"color": d["color"], "level": 0, "max": 0, "evolved": false, "desc": b["blurb"]})
	for id in Run3D.relics:
		var r: Dictionary = Data3D.RELICS[id]
		items.append({"kind": "Anting-anting", "id": id, "name": r["name"], "icon": r["icon"],
			"color": Color(1.0, 0.6, 0.9), "level": 0, "max": 0, "evolved": false, "desc": r["blurb"]})
	return items


static func _num(v: float) -> String:
	return str(int(round(v))) if absf(v - round(v)) < 0.05 else "%.1f" % v


## Level pips under a build icon: filled diamonds for levels owned, hollow
## for levels still to come; an evolved weapon gets a gold star instead.
static func pips(canvas: CanvasItem, center: Vector2, item: Dictionary, color := CREAM) -> void:
	if item["evolved"]:
		canvas.draw_colored_polygon(_star(center, 6.0, 2.6), GOLD_HI)
		return
	var count: int = item["max"]
	if count <= 0:
		return
	var step := 6.0
	var x0 := center.x - step * (count - 1) / 2.0
	for k in count:
		var c := Vector2(x0 + k * step, center.y)
		var pts := PackedVector2Array([c + Vector2(0, -2.6), c + Vector2(2.6, 0), c + Vector2(0, 2.6), c + Vector2(-2.6, 0)])
		if k < int(item["level"]):
			canvas.draw_colored_polygon(pts, color)
		else:
			pts.append(pts[0])
			canvas.draw_polyline(pts, Color(color, 0.45), 1.0)


static func _star(c: Vector2, outer: float, inner: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for i in 10:
		var a := -PI / 2.0 + i * PI / 5.0
		pts.append(c + Vector2(cos(a), sin(a)) * (outer if i % 2 == 0 else inner))
	return pts


## "12:05" from seconds.
static func clock(seconds: float) -> String:
	var t := int(seconds)
	return "%d:%02d" % [t / 60, t % 60]
