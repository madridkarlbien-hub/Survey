# Author: Karl Bien Madrid
class_name Tips3D
extends CanvasLayer
## First-time tips for the 3D run: short banners that slide in once, when the
## thing they explain first happens (how to move, auto attacks, picking a
## card, doors, the special, evolutions, the first elite and boss). Each tip
## is remembered in SaveData.hints_seen so it never shows again.
## Text in [brackets] is drawn as a keyboard key.

const SHOW_TIME := 6.0
## Tips about a card menu show only over it; the rest wait until it closes.
const MENU_TIPS := ["cards", "evolve"]
const FIGHT_TIPS := ["move", "auto", "special", "elite", "boss"]
const TIPS := {
	"move": "[W] [A] [S] [D] or arrows to move.   [Space] dashes through danger.",
	"auto": "Your attacks fire on their own. Keep moving and stay out of the red.",
	"cards": "Level up! Click a card or press [1] - [4]. Gold numbers show what you gain.",
	"doors": "Each door shows its reward. Walk into one to choose your next room.",
	"special": "Special ready! Press [Q] to unleash it.",
	"evolve": "Raise a weapon to Lv 5 and own its paired blessing to Evolve it.",
	"elite": "Golden champion! Tougher, with a trait - and a better reward.",
	"boss": "Boss! Red rings and strips warn of attacks. [Space] to dash clear.",
	"pause": "[Esc] pauses: settings, how to play and your build live there.",
}
## Icon and accent for each tip.
const LOOK := {
	"move": ["footprint", Color(0.55, 0.85, 1.0)], "auto": ["sword", Color(1.0, 0.8, 0.45)],
	"cards": ["star", Color(1.0, 0.84, 0.42)], "doors": ["door", Color(0.7, 0.95, 0.6)],
	"special": ["flame", Color(1.0, 0.7, 0.25)], "evolve": ["crystal", Color(1.0, 0.82, 0.3)],
	"elite": ["crown", Color(1.0, 0.8, 0.3)], "boss": ["skull", Color(1.0, 0.35, 0.35)],
	"pause": ["hourglass", Color(0.8, 0.85, 1.0)],
}

var room: Node
var current := ""
var _left := 0.0
var _anim := 0.0
var _queue: Array[String] = []
var _canvas: Control


static func seen(id: String) -> bool:
	return id in SaveData.hints_seen


func _ready() -> void:
	layer = 25
	process_mode = Node.PROCESS_MODE_ALWAYS
	_canvas = Control.new()
	_canvas.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_canvas.draw.connect(_draw_tip)
	add_child(_canvas)


## Queue a tip if it was never shown. Returns true if it will show.
func tip(id: String) -> bool:
	if not TIPS.has(id) or seen(id) or id == current or id in _queue:
		return false
	_queue.append(id)
	return true


func _process(delta: float) -> void:
	if room == null or not is_instance_valid(room):
		return
	if not Run3D.active or room.state in ["dead", "won"]:
		_canvas.visible = false
		return
	_watch()
	if current != "" and not _fits(current):
		# Out of context (a menu opened, the fight ended): it waits its turn
		# again, except menu tips, which are done when their menu closes.
		if not current in MENU_TIPS:
			_queue.push_front(current)
		current = ""
	if current == "":
		for id in _queue:
			if _fits(id):
				current = id
				_queue.erase(id)
				if not id in SaveData.hints_seen:
					SaveData.hints_seen.append(id)
					SaveData.save_game()
				_left = SHOW_TIME
				_anim = 0.0
				break
	var fits := current != ""
	if fits:
		var hold: bool = (current == "cards" and room.menu.is_open()) or _paused_by_player()
		if not hold:
			_left -= delta
		_anim = minf(1.0, _anim + delta * 4.0)
		if _left <= 0.0:
			current = ""
	_canvas.visible = fits and not _paused_by_player()
	_canvas.queue_redraw()


## The pause menu covers the screen: no tips over it.
func _paused_by_player() -> bool:
	var p: Variant = room.get("pause_menu")
	return p != null and is_instance_valid(p) and (p as CanvasLayer).visible


## Whether a tip makes sense right now (menu tips over menus, fight tips
## while fighting, the door tip while doors are open).
func _fits(id: String) -> bool:
	var in_menu: bool = room.menu.is_open()
	if (id in MENU_TIPS) != in_menu:
		return false
	if id in FIGHT_TIPS:
		return room.state == "fight"
	if id == "doors" or id == "pause":
		return room.state == "doors"
	return true


## Looks at the room each frame for the moments a tip explains.
func _watch() -> void:
	if not Run3D.active:
		return
	var state: String = room.state
	var hero: Hero3D = room.hero
	if state == "fight":
		if Run3D.rooms_cleared == 0:
			tip("move")
			if seen("move") and room.time_in_room > 7.0:
				tip("auto")
		if hero and hero.special_meter >= 1.0:
			tip("special")
		var boss: Variant = room.boss
		if boss != null and is_instance_valid(boss):
			tip("boss")
		for e: Corrupted3D in room.enemies:
			if e.elite:
				tip("elite")
				break
	if room.menu.is_open() and not Builds3D.offered.is_empty():
		tip("cards")
		for id in Run3D.weapons:
			if int(Run3D.weapons[id]) >= 2 and Data3D.EVOLUTIONS.has(id) and not Run3D.evolved.has(id):
				tip("evolve")
				break
	if state == "doors":
		tip("doors")
		if Run3D.rooms_cleared >= 1:
			tip("pause")


func _draw_tip() -> void:
	if current == "":
		return
	var view := _canvas.get_viewport_rect().size
	var text: String = TIPS[current]
	var look: Array = LOOK[current]
	var accent: Color = look[1]
	var size := 19
	var width := _measure(text, size) + 74.0
	var in_menu: bool = room.menu.is_open()
	# Over a menu the tip sits at the very top; in play, above the HUD rows.
	var y := 22.0 if in_menu else view.y - 178.0
	var ease_in := 1.0 - pow(1.0 - _anim, 3.0)
	var fade := clampf(_left * 2.0, 0.0, 1.0) * ease_in
	y += (1.0 - ease_in) * (-30.0 if in_menu else 30.0)
	var rect := Rect2((view.x - width) / 2.0, y, width, 46.0)
	_canvas.modulate.a = fade
	UI3D.panel(_canvas, rect, Color(accent, 0.9))
	Icons.medallion(_canvas, look[0], rect.position + Vector2(26, 23), 14.0, accent)
	var x := rect.position.x + 50.0
	var base := rect.position.y + 30.0
	for part in _parts(text):
		if part.begins_with("["):
			x += UI3D.keycap(_canvas, Vector2(x, base), part.substr(1, part.length() - 2), 16) + 4.0
		else:
			_canvas.draw_string(UI3D.BODY_FONT, Vector2(x, base), part, HORIZONTAL_ALIGNMENT_LEFT, -1, size, UI3D.CREAM)
			x += UI3D.BODY_FONT.get_string_size(part, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	# A thin timer line along the bottom edge.
	var frac := clampf(_left / SHOW_TIME, 0.0, 1.0)
	_canvas.draw_rect(Rect2(rect.position + Vector2(6, rect.size.y - 4), Vector2((rect.size.x - 12) * frac, 2)), Color(accent, 0.7))


## Splits "Press [Q] now" into ["Press ", "[Q]", " now"].
static func _parts(text: String) -> Array[String]:
	var out: Array[String] = []
	var rest := text
	while rest != "":
		var a := rest.find("[")
		if a < 0:
			out.append(rest)
			break
		if a > 0:
			out.append(rest.substr(0, a))
		var b := rest.find("]", a)
		out.append(rest.substr(a, b - a + 1))
		rest = rest.substr(b + 1)
	return out


func _measure(text: String, size: int) -> float:
	var w := 0.0
	for part in _parts(text):
		if part.begins_with("["):
			var key := part.substr(1, part.length() - 2)
			w += maxf(UI3D.BOLD_FONT.get_string_size(key, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x + 14.0, 26.0) + 4.0
		else:
			w += UI3D.BODY_FONT.get_string_size(part, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	return w
