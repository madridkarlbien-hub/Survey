# Author: Karl Bien Madrid
extends Node3D
## Kaluwalhatian, the realm of the gods: a floating moonlit sky-temple where
## you walk between runs (Hades' House of Hades). Built in code with the toon
## look. Walk up to a station and press E (interact):
##   Bathala's Shrine - permanent upgrades for Diwa (Meta3D.SHRINE)
##   Altar of Heroes  - pick a hero; two are bought with Diwa
##   Pact of Omens    - pick the omen and, after a first win, Lagim curses
##   Talaan           - the codex of everything discovered (Codex3D)
##   The Gate         - start the run
## The four deity statues (Apolaki, Mayari, Anitun Tabu, Amanikable) and the
## moon basin are ambience. The hero walks with the real Hero3D controller.

const RUN_SCENE := "res://prototype3d/proto_room.tscn"
const TITLE_SCENE := "res://scenes/ui/title_screen.tscn"
const RADIUS := 12.6
const SHRINE_PAGE := 4
const OMEN_PAGE := 4
const STATIONS := {
	"gate": {"name": "Lagusan", "hint": "Begin the run", "pos": Vector3(0, 0, -9.5), "color": Color(0.75, 0.85, 1.0), "reach": 3.0, "block": 0.0},
	"shrine": {"name": "Dambana ni Bathala", "hint": "Permanent upgrades", "pos": Vector3(-7.6, 0, -5.2), "color": Color(1.0, 0.78, 0.38), "reach": 2.9, "block": 1.5},
	"heroes": {"name": "Altar ng mga Bayani", "hint": "Choose your hero", "pos": Vector3(7.6, 0, -5.2), "color": Color(0.6, 1.0, 0.7), "reach": 3.1, "block": 1.7},
	"pact": {"name": "Tipan ng Pangitain", "hint": "Omen and Lagim", "pos": Vector3(-7.4, 0, 4.4), "color": Color(0.85, 0.45, 1.0), "reach": 2.8, "block": 1.1},
	"codex": {"name": "Talaan", "hint": "Codex of discoveries", "pos": Vector3(7.4, 0, 4.4), "color": Color(0.55, 0.85, 1.0), "reach": 2.8, "block": 1.1},
}
const STATUES := [
	["apolaki", Vector3(-11.4, 0, -0.6)], ["mayari", Vector3(11.4, 0, -0.6)],
	["anitun", Vector3(-4.9, 0, -10.7)], ["amanikable", Vector3(4.9, 0, -10.7)],
]

## The Hero3D controller asks its room for these.
var frozen := false
var fighting := false
var hero: Hero3D
var menu: CardMenu3D
var codex: Codex3D
var talk: Dialogue3D # the gods' lines (Lore3D)
var near := "" # the station in reach
var _camera: Camera3D
var _blockers: Array = [] # [Vector3 center, radius]
var _station_rings := {} # id -> ShaderMaterial
var _station_labels := {} # id -> Label3D
var _hero_figures: Array = [] # [id, Node3D]
var _portal_mat: ShaderMaterial
var _orb: MeshInstance3D
var _time := 0.0
var _shake := 0.0
var _hud: Control
var _diwa_label: Label
var _status_label: Label
var _prompt: Label
var _overlay: Control
var _buttons_row: HBoxContainer
var _banner: Label
var _banner_left := 0.0
var _shrine_page := 0
var _omen_page := 0
var _font: Font = preload("res://fonts/AlegreyaSC-Bold.ttf")
var _body: Font = preload("res://fonts/AlegreyaSans-Regular.ttf")


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_PAUSABLE
	get_tree().paused = false
	# A clean, inactive run state so the hero walks with no leftovers.
	Run3D.start(Meta3D.chosen_hero(), "")
	Run3D.end()
	menu = CardMenu3D.new()
	add_child(menu)
	codex = Codex3D.new()
	add_child(codex)
	talk = Dialogue3D.new()
	add_child(talk)
	_build_world()
	_build_stations()
	_build_statues()
	_build_hud()
	for panel: Object in [menu, codex, talk]:
		panel.connect(&"closed", _on_panel_closed)
	menu.opened.connect(_on_panel_opened)
	menu.cancelled.connect(_close_menu) # B / Esc backs out of every hub menu
	_spawn_hero(Vector3(0, 0, 4.6))
	_camera = Camera3D.new()
	_camera.fov = 40.0
	add_child(_camera)
	_camera.current = true
	_place_camera(1.0)
	talk.attach(self) # "!" over gods with new lines; the ending card after a win
	Achievements3D.watch(self) # Mga Gawa: gods met, Talaan pages, shrine
	Fx.music("hub")
	_refresh_hud()
	if SaveData.records.get("runs", 0) == 0:
		banner("Kaluwalhatian, the realm of the gods.\nWalk to the Lagusan (gate) to begin.", 4.5)
	else:
		banner("Welcome back to Kaluwalhatian.", 2.0)


# --- Hero ----------------------------------------------------------------------

func _spawn_hero(at: Vector3) -> void:
	var facing := 0.0
	if hero:
		facing = hero.model.rotation.y
		hero.queue_free()
	Run3D.hero_id = Meta3D.chosen_hero()
	hero = Hero3D.new()
	hero.room = self
	add_child(hero)
	hero.global_position = at
	hero.model.rotation.y = facing if facing != 0.0 else PI


## Room API used by Hero3D.
func keep_inside(at: Vector3, r: float) -> Vector3:
	var flat := Vector3(at.x, 0, at.z)
	for b in _blockers:
		var gap: Vector3 = flat - b[0]
		var min_d: float = b[1] + r
		if gap.length() < min_d:
			flat = b[0] + (gap.normalized() if gap.length() > 0.01 else Vector3.BACK) * min_d
	if flat.length() > RADIUS - 0.6 - r:
		flat = flat.normalized() * (RADIUS - 0.6 - r)
	return Vector3(flat.x, at.y, flat.z)


func dash_puff(at: Vector3) -> void:
	_ring_pulse(at, 1.6, Color(0.8, 0.85, 1.0))


func shake(amount: float) -> void:
	if SaveData.screen_shake:
		_shake = maxf(_shake, amount * 0.5)


func banner(text: String, seconds := 2.5) -> void:
	_banner.text = text
	_banner_left = seconds


func hit_area(at: Vector3, reach: float, _damage: float, color: Color, _big: bool, _source: String, _stun := 0.0) -> void:
	_ring_pulse(at, reach, color)


func chain_burst(_at: Vector3, _reach: float, _damage: float) -> void:
	pass


func nearest_enemy(_at: Vector3, _max_range: float) -> Node3D:
	return null


func random_enemy() -> Node3D:
	return null


func enemies_near(_at: Vector3, _reach: float, _limit: int) -> Array:
	return []


func damage_number(_at: Vector3, _amount: int, _color: Color, _big := false) -> void:
	pass


# --- Loop ----------------------------------------------------------------------

func _process(delta: float) -> void:
	_time += delta
	frozen = menu.is_open() or codex.is_open() or talk.is_open()
	_place_camera(delta)
	_update_near()
	if _orb:
		_orb.position.y = 3.1 + sin(_time * 0.9) * 0.18
	for pair in _hero_figures:
		(pair[1] as Node3D).rotation.y += delta * (0.6 if pair[0] == Meta3D.chosen_hero() else 0.0)
	_banner_left -= delta
	_banner.modulate.a = clampf(_banner_left / 0.5, 0.0, 1.0)


func _update_near() -> void:
	var best := ""
	var best_d := 1e9
	if hero and not frozen:
		for id in STATIONS:
			var d := Vector2(hero.global_position.x - STATIONS[id]["pos"].x, hero.global_position.z - STATIONS[id]["pos"].z).length()
			if d < float(STATIONS[id]["reach"]) and d < best_d:
				best = id
				best_d = d
		for pair in STATUES: # deity statues: press E to talk
			var d := Vector2(hero.global_position.x - pair[1].x, hero.global_position.z - pair[1].z).length()
			if d < 2.7 and d < best_d:
				best = pair[0]
				best_d = d
	near = best
	for id in _station_rings:
		var mat: ShaderMaterial = _station_rings[id]
		var target := 0.9 if id == near else 0.22
		var now: float = mat.get_shader_parameter("alpha")
		mat.set_shader_parameter("alpha", lerpf(now, target, 0.15))
		(_station_labels[id] as Label3D).modulate.a = 1.0 if id == near else 0.7
	if near == "":
		_prompt.text = ""
	else:
		_prompt.text = "%s  -  %s" % [STATIONS[near]["name"], STATIONS[near]["hint"]] if STATIONS.has(near) else "%s  -  Speak" % Lore3D.speaker_name(near)
	_overlay.queue_redraw()


func _unhandled_input(event: InputEvent) -> void:
	if codex.is_open() or talk.is_open():
		return
	if menu.is_open():
		if event.is_action_pressed("pause"):
			get_viewport().set_input_as_handled()
			menu.close()
		return
	if event.is_action_pressed("interact") and near != "":
		get_viewport().set_input_as_handled()
		open_station(near)
	elif event.is_action_pressed("pause"):
		get_viewport().set_input_as_handled()
		menu.open("Kaluwalhatian", "The gods keep your Diwa safe between runs.", [], func(_id: String) -> void: pass, true)
		menu.add_button("Resume", menu.close)
		menu.add_button("Title", func() -> void:
			menu.close()
			Fx.change_scene(TITLE_SCENE))


func _on_panel_opened() -> void:
	_prompt.text = ""
	_buttons_row.visible = false
	_overlay.queue_redraw()


func _on_panel_closed() -> void:
	_buttons_row.visible = true
	_overlay.queue_redraw()
	_refresh_hud()


func open_station(id: String) -> void:
	Fx.play("select", 0.04, -3.0)
	_on_panel_opened()
	match id:
		"shrine":
			_shrine_page = 0
			if not talk.speak_first("bathala", _open_shrine): # Bathala greets you first when he has news
				_open_shrine()
		"heroes":
			_open_heroes()
		"pact":
			_omen_page = 0
			_open_omens()
		"codex":
			codex.open()
		"gate":
			_open_gate()
		_:
			talk.speak(id)


# --- Bathala's Shrine ------------------------------------------------------------

func _open_shrine() -> void:
	var ids: Array = Meta3D.SHRINE.keys()
	var pages := ceili(ids.size() / float(SHRINE_PAGE))
	_shrine_page = clampi(_shrine_page, 0, pages - 1)
	var subtitle := "You have %d Diwa.  Gifts bought here last forever.   (page %d of %d)" % [SaveData.diwa, _shrine_page + 1, pages]
	menu.open("Dambana ni Bathala", subtitle, _shrine_cards(), _on_shrine_pick, true)
	if pages > 1:
		menu.add_button("< Prev", func() -> void:
			_shrine_page = (_shrine_page - 1 + pages) % pages
			_open_shrine())
		menu.add_button("Next >", func() -> void:
			_shrine_page = (_shrine_page + 1) % pages
			_open_shrine())
	menu.add_button("Done", _close_menu)


func _shrine_cards() -> Array:
	var ids: Array = Meta3D.SHRINE.keys().slice(_shrine_page * SHRINE_PAGE, (_shrine_page + 1) * SHRINE_PAGE)
	var cards: Array = []
	for id in ids:
		var u: Dictionary = Meta3D.SHRINE[id]
		var lv := Meta3D.level(id)
		var mx := Meta3D.max_level(id)
		var price := Meta3D.cost(id)
		var tag := "Rank %d / %d  -  %s" % [lv, mx, "%d Diwa" % price if price >= 0 else "complete"]
		cards.append({"id": id, "title": u["name"], "tag": tag, "body": Meta3D.shrine_text(id), "icon": u["icon"],
			"color": u["color"], "tier": 2 if price < 0 else mini(lv, 1), "locked": not Meta3D.can_buy(id)})
	return cards


func _on_shrine_pick(id: String) -> void:
	if Meta3D.buy(id):
		Fx.play("diwa", 0.05, -2.0)
		_ring_pulse(STATIONS["shrine"]["pos"], 3.0, Color(1.0, 0.8, 0.4))
		shake(0.2)
	_refresh_hud()
	_open_shrine()


# --- Altar of Heroes -----------------------------------------------------------

func _open_heroes() -> void:
	var cards: Array = []
	for id in Data3D.HEROES:
		var h: Dictionary = Data3D.HEROES[id]
		var open := Meta3D.hero_unlocked(id)
		var tag := "%d HP" % int(h["hp"])
		var body: String = h["blurb"]
		if Data3D.HEROES.size() > 5: # small cards: the attack line and the special's name
			body = "%s\nSpecial: %s." % [body.get_slice("\n", 0), h["special_name"]]
		if id == Meta3D.chosen_hero():
			tag += "  -  chosen"
		if not open:
			var price := int(Meta3D.HERO_COSTS[id])
			tag = "Unlock: %d Diwa" % price
			if Data3D.HEROES.size() <= 5:
				body = "Awaken with Diwa.\n" + body
		cards.append({"id": id, "title": h["name"], "tag": tag, "body": body, "icon": h["icon"], "color": h["color"],
			"tier": 1 if id == Meta3D.chosen_hero() else 0, "locked": not open and SaveData.diwa < int(Meta3D.HERO_COSTS.get(id, 0))})
	menu.open("Altar ng mga Bayani", "Choose who descends tonight. You have %d Diwa." % SaveData.diwa, cards, _on_hero_pick, true)
	_fit_cards(330.0)
	menu.add_button("Done", _close_menu)


func _on_hero_pick(id: String) -> void:
	if not Meta3D.hero_unlocked(id):
		if not Meta3D.unlock_hero(id):
			return
		Fx.play("diwa", 0.05, -2.0)
		_build_hero_figures()
	SaveData.hero3d = id
	SaveData.save_game()
	var at := hero.global_position
	_spawn_hero(at)
	_ring_pulse(at, 2.4, Data3D.HEROES[id]["color"])
	_refresh_hud()
	_close_menu()
	banner("%s will descend." % Data3D.HEROES[id]["name"], 1.6)


# --- Pact: omen and Lagim -------------------------------------------------------

func _open_omens() -> void:
	var ids: Array = [""]
	ids.append_array(Data3D.OMENS.keys())
	var pages := ceili(ids.size() / float(OMEN_PAGE))
	_omen_page = clampi(_omen_page, 0, pages - 1)
	var cards: Array = []
	for id in ids.slice(_omen_page * OMEN_PAGE, (_omen_page + 1) * OMEN_PAGE):
		var chosen: bool = id == Meta3D.chosen_omen()
		if id == "":
			cards.append({"id": "none", "title": "No Omen", "tag": "Plain run" + ("  -  chosen" if chosen else ""), "body": "No twist for the whole run.", "icon": "eye", "color": Color(0.75, 0.75, 0.8), "tier": 1 if chosen else 0})
		else:
			var o: Dictionary = Data3D.OMENS[id]
			cards.append({"id": id, "title": o["name"], "tag": "Omen" + ("  -  chosen" if chosen else ""), "body": o["blurb"], "icon": o["icon"], "color": o["color"], "tier": 2 if chosen else 1})
	menu.open("Tipan ng Pangitain", "An omen bends the rules of the whole run.   (page %d of %d)" % [_omen_page + 1, pages], cards, _on_omen_pick, true)
	menu.add_button("< Prev", func() -> void:
		_omen_page = (_omen_page - 1 + pages) % pages
		_open_omens())
	menu.add_button("Next >", func() -> void:
		_omen_page = (_omen_page + 1) % pages
		_open_omens())
	if Meta3D.lagim_open():
		menu.add_button("Lagim  (heat %d)" % Meta3D.heat_of(Meta3D.chosen_lagim()), _open_lagim)
	menu.add_button("Done", _close_menu)


func _on_omen_pick(id: String) -> void:
	SaveData.omen3d = "" if id == "none" else id
	SaveData.save_game()
	_refresh_hud()
	_open_omens()


func _open_lagim() -> void:
	var cards: Array = []
	var picked := Meta3D.chosen_lagim()
	for id in Meta3D.LAGIM:
		var l: Dictionary = Meta3D.LAGIM[id]
		var on: bool = id in picked
		cards.append({"id": id, "title": l["name"], "tag": "Heat %d  -  %s" % [l["heat"], "ON" if on else "off"], "body": l["blurb"],
			"icon": l["icon"], "color": Color(1.0, 0.3, 0.35) if on else Color(0.6, 0.5, 0.6), "tier": 2 if on else 0})
	var heat := Meta3D.heat_of(picked)
	var sub := "Curse your next run for more Diwa.  Heat %d: +%d%% Diwa.  Best heat won: %s" % [heat, int(round(heat * Meta3D.HEAT_DIWA * 100.0)), str(SaveData.best_heat3d) if SaveData.best_heat3d >= 0 else "-"]
	menu.open("Lagim", sub, cards, func(id: String) -> void:
		Meta3D.toggle_lagim(id)
		_refresh_hud()
		_open_lagim(), true)
	_fit_cards()
	menu.add_button("Omens", _open_omens)
	menu.add_button("Done", _close_menu)


# --- The Gate -----------------------------------------------------------------

func _open_gate() -> void:
	var h: Dictionary = Data3D.HEROES[Meta3D.chosen_hero()]
	var omen := Meta3D.chosen_omen()
	var lines := "%s  -  Omen: %s  -  Lagim heat %d" % [h["name"], Data3D.OMENS[omen]["name"] if omen != "" else "none", Meta3D.heat_of(Meta3D.chosen_lagim())]
	menu.open("Descend to the mortal world?", lines + "\nThree acts, four rooms and a boss each. Diwa is kept even if you fall.", [], func(_id: String) -> void: pass, true)
	menu.add_button("Begin the run", start_run)
	menu.add_button("Not yet", _close_menu)


## Start a run with the hub's choices.
func start_run() -> void:
	if menu.is_open():
		menu.close()
	Run3D.start(Meta3D.chosen_hero(), Meta3D.chosen_omen(), Meta3D.chosen_lagim())
	Fx.play("special")
	get_tree().paused = false
	Fx.change_scene(RUN_SCENE)


## Six cards are too wide for the screen at the menu's size: shrink them.
func _fit_cards(height := 290.0) -> void:
	if menu._cards.size() <= 5:
		return
	for pair in menu._cards:
		var card: ChoiceCard = pair[0]
		card.card_size = Vector2(178, height)
		card.custom_minimum_size = card.card_size
		card.pivot_offset = card.card_size / 2.0


func _close_menu() -> void:
	if menu.is_open():
		menu.close()


# --- HUD ----------------------------------------------------------------------

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	layer.layer = 5
	add_child(layer)
	_hud = Control.new()
	_hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(_hud)
	# Drawn with the run's UI kit (UI3D): lacquer panels and key caps.
	_overlay = Control.new()
	_overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_overlay.draw.connect(_draw_overlay)
	_hud.add_child(_overlay)
	var badge := HubBadge3D.new()
	badge.position = Vector2(22, 18)
	_hud.add_child(badge)
	_diwa_label = _label(_font, 30, Color(0.85, 0.8, 1.0))
	_diwa_label.position = Vector2(80, 20)
	_hud.add_child(_diwa_label)
	_status_label = _label(_body, 18, Color(0.92, 0.88, 0.8))
	_status_label.position = Vector2(80, 58)
	_hud.add_child(_status_label)
	var title := _label(_font, 18, Color(1.0, 0.85, 0.5, 0.85))
	title.text = "Kaluwalhatian  -  realm of the gods"
	title.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	title.offset_left = -420
	title.offset_right = -20
	title.offset_top = 16
	_hud.add_child(title)
	_prompt = _label(_font, 26, Color(1.0, 0.92, 0.7))
	_prompt.visible = false # drawn by _draw_overlay with a key cap
	_prompt.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	_prompt.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_prompt.offset_left = -500
	_prompt.offset_right = 500
	_prompt.offset_top = -110
	_prompt.offset_bottom = -76
	_hud.add_child(_prompt)
	# Quick buttons (mouse and touch): every station without walking.
	var row := HBoxContainer.new()
	_buttons_row = row
	row.add_theme_constant_override("separation", 8)
	row.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT)
	row.offset_left = 18
	row.offset_top = -54
	row.offset_bottom = -12
	row.offset_right = 760
	_hud.add_child(row)
	for pair in [["shrine", "Shrine"], ["heroes", "Heroes"], ["pact", "Omen"], ["codex", "Talaan"], ["gate", "Begin run"]]:
		var b := Button.new()
		b.text = pair[1]
		b.focus_mode = Control.FOCUS_NONE
		b.custom_minimum_size = Vector2(108, 40)
		b.add_theme_font_override("font", _font)
		b.add_theme_font_size_override("font_size", 17)
		var id: String = pair[0]
		b.pressed.connect(func() -> void:
			if not menu.is_open() and not codex.is_open():
				open_station(id))
		row.add_child(b)
	_banner = _label(_font, 30, Color(1.0, 0.9, 0.65))
	_banner.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	_banner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_banner.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
	_banner.offset_left = -560
	_banner.offset_right = 560
	_banner.offset_top = -260
	_banner.offset_bottom = -150
	_hud.add_child(_banner)


func _draw_overlay() -> void:
	var view := _overlay.size
	UI3D.panel(_overlay, Rect2(12, 10, 470, 100), UI3D.GOLD, Color(0.05, 0.03, 0.08, 0.78))
	# Controls, bottom right, as key caps.
	var x := view.x - 18.0
	var y := view.y - 18.0
	var hints := [["Esc", "menu"], ["E", "use"], ["Space", "dash"], ["WASD", "walk"]]
	_overlay.draw_rect(Rect2(view.x - 410, view.y - 46, 400, 38), Color(0.04, 0.02, 0.07, 0.7))
	for h: Array in hints:
		var tw := UI3D.BODY_FONT.get_string_size(h[1], HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x
		x -= tw
		_overlay.draw_string(UI3D.BODY_FONT, Vector2(x, y), h[1], HORIZONTAL_ALIGNMENT_LEFT, -1, 16, UI3D.MUTED)
		var kw := UI3D.keycap_width(h[0], 15)
		x -= kw + 6.0
		UI3D.keycap(_overlay, Vector2(x, y), h[0], 15)
		x -= 22.0
	# The station prompt: a panel with the E key cap.
	if _prompt.text != "" and _buttons_row.visible:
		var size := 24
		var tw := UI3D.TITLE_FONT.get_string_size(_prompt.text, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
		var w := tw + 80.0
		var rect := Rect2((view.x - w) / 2.0, view.y - 126.0, w, 46.0)
		UI3D.panel(_overlay, rect, STATIONS[near]["color"] if STATIONS.has(near) else Lore3D.speaker_color(near))
		UI3D.keycap(_overlay, rect.position + Vector2(18, 32), "E", 18, UI3D.GOLD_HI)
		_overlay.draw_string(UI3D.TITLE_FONT, rect.position + Vector2(60, 32), _prompt.text, HORIZONTAL_ALIGNMENT_LEFT, -1, size, UI3D.CREAM)


func _label(font: Font, size: int, color: Color) -> Label:
	var label := Label.new()
	label.add_theme_font_override("font", font)
	label.add_theme_font_size_override("font_size", size)
	label.add_theme_color_override("font_color", color)
	label.add_theme_color_override("font_outline_color", Color(0.02, 0.01, 0.04))
	label.add_theme_constant_override("outline_size", 7)
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return label


func _refresh_hud() -> void:
	_diwa_label.text = "%d Diwa" % SaveData.diwa
	var omen := Meta3D.chosen_omen()
	var text := "%s   -   Omen: %s" % [Data3D.HEROES[Meta3D.chosen_hero()]["name"], Data3D.OMENS[omen]["name"] if omen != "" else "none"]
	if Meta3D.lagim_open():
		text += "   -   Lagim heat %d" % Meta3D.heat_of(Meta3D.chosen_lagim())
	var c := Meta3D.codex_count()
	text += "\nShrine %d / %d Diwa spent   -   Talaan %d / %d" % [Meta3D.shrine_spent(), Meta3D.shrine_total(), c.x, c.y]
	text += "   -   Gawa %d / %d" % [Achievements3D.unlocked_count(), Achievements3D.LIST.size()]
	_status_label.text = text


# --- Camera ---------------------------------------------------------------------

func _place_camera(delta: float) -> void:
	var focus := Vector3.ZERO
	if hero:
		focus = Vector3(hero.global_position.x * 0.35, 0, hero.global_position.z * 0.35 - 4.5)
	var target := focus + Vector3(0, 20.0, 15.0)
	_camera.global_position = _camera.global_position.lerp(target, minf(1.0, delta * 4.0))
	if _shake > 0.0:
		_shake = maxf(0.0, _shake - delta * 2.0)
		_camera.global_position += Vector3(randf_range(-1, 1), randf_range(-1, 1), 0) * _shake * 0.3
	_camera.look_at(_camera.global_position + Vector3(0, -20.0, -15.0), Vector3.UP)


# --- World ---------------------------------------------------------------------

func _build_world() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.03, 0.03, 0.08)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.45, 0.45, 0.78)
	env.ambient_light_energy = 0.34
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.tonemap_exposure = 0.98
	env.glow_enabled = true
	env.glow_intensity = 0.6
	env.glow_bloom = 0.04
	env.fog_enabled = true
	env.fog_light_color = Color(0.12, 0.1, 0.22)
	env.fog_density = 0.012
	env.adjustment_enabled = true
	env.adjustment_contrast = 1.08
	env.adjustment_saturation = 1.05
	var world := WorldEnvironment.new()
	world.environment = env
	add_child(world)
	var moon := DirectionalLight3D.new()
	moon.light_color = Color(0.86, 0.86, 1.0)
	moon.light_energy = 1.0
	moon.rotation_degrees = Vector3(-55, 32, 0)
	moon.shadow_enabled = true
	moon.shadow_blur = 1.5
	moon.directional_shadow_max_distance = 50.0
	add_child(moon)
	# The sea of clouds far below.
	var sea := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(220, 220)
	sea.mesh = plane
	var sea_mat := ShaderMaterial.new()
	sea_mat.shader = preload("res://prototype3d/hub_sky.gdshader")
	sea.material_override = sea_mat
	sea.position = Vector3(0, -14, -10)
	sea.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(sea)
	# The floating temple: floor disc, stone rim, rocky underside.
	var floor_mesh := CylinderMesh.new()
	floor_mesh.top_radius = RADIUS
	floor_mesh.bottom_radius = RADIUS
	floor_mesh.height = 0.6
	floor_mesh.radial_segments = 72
	var floor_node := MeshInstance3D.new()
	floor_node.mesh = floor_mesh
	var floor_mat := ShaderMaterial.new()
	floor_mat.shader = preload("res://prototype3d/hub_floor.gdshader")
	floor_mat.set_shader_parameter("radius", RADIUS)
	floor_node.material_override = floor_mat
	floor_node.position.y = -0.3
	add_child(floor_node)
	var rim := _mesh(_cylinder(RADIUS + 0.35, RADIUS + 0.2, 0.9, 72), Look3D.flat(Color(0.36, 0.33, 0.46), 0.03), Vector3(0, -0.75, 0))
	rim.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var gold_band := _mesh(_cylinder(RADIUS + 0.38, RADIUS + 0.38, 0.12, 72), _glow(Color(1.0, 0.75, 0.35), 0.6), Vector3(0, -0.45, 0))
	gold_band.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var under := _mesh(_cylinder(RADIUS + 0.2, 1.5, 7.5, 24), Look3D.flat(Color(0.22, 0.2, 0.3), 0.04), Vector3(0, -4.95, 0))
	under.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var rng := RandomNumberGenerator.new()
	rng.seed = 4
	# Hanging roots/rocks and small floating islets with crystals.
	for i in 14:
		var a := TAU * i / 14.0 + rng.randf_range(-0.1, 0.1)
		var d := rng.randf_range(4.0, RADIUS - 1.0)
		var rock := _mesh(_cylinder(rng.randf_range(0.6, 1.3), 0.05, rng.randf_range(2.0, 4.0), 6), Look3D.flat(Color(0.2, 0.18, 0.27), 0.03), Vector3(cos(a) * d, -8.0 - rng.randf_range(0, 1.5), sin(a) * d))
		rock.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for i in 7:
		var a := TAU * i / 7.0 + 0.4
		var d := rng.randf_range(16.0, 22.0)
		var at := Vector3(cos(a) * d, rng.randf_range(-5.0, -1.5), sin(a) * d)
		_islet(at, rng.randf_range(0.8, 1.6), rng)
	# Balustrade: short posts with gold caps, open at the front and the gate.
	var post_mesh := _cylinder(0.16, 0.2, 0.9, 8)
	var post_mat := Look3D.flat(Color(0.62, 0.6, 0.72), 0.025)
	var cap_mat := _glow(Color(1.0, 0.78, 0.4), 0.5)
	for i in 48:
		var a := TAU * i / 48.0
		var p := Vector3(cos(a), 0, sin(a)) * (RADIUS - 0.25)
		if p.z > 9.0 or (p.z < -9.0 and absf(p.x) < 3.4):
			continue
		_mesh(post_mesh, post_mat, p + Vector3(0, 0.45, 0))
		_mesh(_sphere(0.16), cap_mat, p + Vector3(0, 0.98, 0))
	# Steps down at the front (to nowhere: the mortal world is far below).
	for k in 3:
		_mesh(_box(Vector3(4.6 - k * 0.3, 0.3, 0.9)), Look3D.flat(Color(0.5, 0.48, 0.6), 0.03), Vector3(0, -0.45 - k * 0.32, RADIUS + 0.2 + k * 0.85))
	# The moon basin in the middle, with the last moon floating above it.
	_mesh(_cylinder(2.3, 2.5, 0.55, 40), Look3D.flat(Color(0.34, 0.32, 0.46), 0.03), Vector3(0, 0.27, -1.0))
	_mesh(_torus(2.3, 0.08), _glow(Color(1.0, 0.78, 0.4), 0.6), Vector3(0, 0.56, -1.0))
	var water_mat := ShaderMaterial.new()
	water_mat.shader = preload("res://prototype3d/hub_water.gdshader")
	var water := _mesh(_cylinder(2.05, 2.05, 0.05, 40), water_mat, Vector3(0, 0.56, -1.0))
	water.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_orb = _mesh(_sphere(0.55), _glow(Color(1.0, 0.95, 0.85), 2.2), Vector3(0, 3.1, -1.0))
	_orb.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var orb_light := OmniLight3D.new()
	orb_light.light_color = Color(0.8, 0.85, 1.0)
	orb_light.light_energy = 0.7
	orb_light.omni_range = 7.0
	orb_light.position = Vector3(0, 4.2, -1.0)
	add_child(orb_light)
	_blockers.append([Vector3(0, 0, -1.0), 2.5])
	_motes()


func _islet(at: Vector3, size: float, rng: RandomNumberGenerator) -> void:
	_mesh(_cylinder(size, size * 0.9, size * 0.4, 8), Look3D.flat(Color(0.5, 0.48, 0.6), 0.03), at)
	_mesh(_cylinder(size * 0.9, 0.05, size * 2.0, 7), Look3D.flat(Color(0.22, 0.2, 0.3), 0.03), at + Vector3(0, -size * 1.2, 0))
	var color: Color = [Color(0.55, 0.8, 1.0), Color(0.9, 0.6, 1.0), Color(1.0, 0.8, 0.45)][rng.randi() % 3]
	for k in 3:
		var c := _mesh(_cylinder(0.0, 0.18 * size, 0.9 * size, 5), _glow(color, 1.4), at + Vector3(rng.randf_range(-0.4, 0.4) * size, size * 0.6, rng.randf_range(-0.4, 0.4) * size))
		c.rotation = Vector3(rng.randf_range(-0.3, 0.3), 0, rng.randf_range(-0.3, 0.3))


func _motes() -> void:
	var motes := CPUParticles3D.new()
	motes.amount = 60
	motes.lifetime = 7.0
	motes.preprocess = 7.0
	motes.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	motes.emission_box_extents = Vector3(RADIUS, 0.5, RADIUS)
	motes.direction = Vector3.UP
	motes.spread = 25.0
	motes.gravity = Vector3(0, 0.05, 0)
	motes.initial_velocity_min = 0.2
	motes.initial_velocity_max = 0.5
	var quad := QuadMesh.new()
	quad.size = Vector2(0.09, 0.09)
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	mat.albedo_color = Color(1.0, 0.9, 0.6)
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	quad.material = mat
	motes.mesh = quad
	var fade := Gradient.new()
	fade.set_color(0, Color(1, 1, 1, 0))
	fade.add_point(0.3, Color(1, 1, 1, 1))
	fade.set_color(fade.get_point_count() - 1, Color(1, 1, 1, 0))
	motes.color_ramp = fade
	motes.position.y = 0.6
	add_child(motes)


func _build_stations() -> void:
	for id in STATIONS:
		var s: Dictionary = STATIONS[id]
		var at: Vector3 = s["pos"]
		var color: Color = s["color"]
		match id:
			"gate":
				_build_gate(at)
			"shrine":
				_build_shrine(at)
			"heroes":
				_build_hero_altar(at)
			"pact":
				_build_pact(at)
			"codex":
				_build_codex(at)
		if float(s["block"]) > 0.0:
			_blockers.append([Vector3(at.x, 0, at.z), float(s["block"])])
		var ring := MeshInstance3D.new()
		var quad := PlaneMesh.new()
		var reach: float = s["reach"]
		quad.size = Vector2(reach * 2.0, reach * 2.0)
		ring.mesh = quad
		var mat := ShaderMaterial.new()
		mat.shader = preload("res://prototype3d/ring.gdshader")
		mat.set_shader_parameter("color", color)
		mat.set_shader_parameter("progress", 0.92)
		mat.set_shader_parameter("thickness", 0.05)
		mat.set_shader_parameter("fill", 0.12)
		mat.set_shader_parameter("alpha", 0.22)
		ring.material_override = mat
		ring.position = Vector3(at.x, 0.03, at.z + (1.6 if id == "gate" else 0.0))
		ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(ring)
		_station_rings[id] = mat
		var label := Label3D.new()
		label.text = s["name"]
		label.font = _font
		label.font_size = 64
		label.pixel_size = 0.0075
		label.outline_size = 14
		label.outline_modulate = Color(0.03, 0.02, 0.06)
		label.modulate = color.lerp(Color.WHITE, 0.45)
		label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		label.no_depth_test = true
		label.position = at + Vector3(0, 5.5 if id == "gate" else 3.4, 0)
		add_child(label)
		_station_labels[id] = label
		var light := OmniLight3D.new()
		light.light_color = color
		light.light_energy = 0.6
		light.omni_range = 5.0
		light.position = at + Vector3(0, 2.2, 0.8)
		add_child(light)


func _build_gate(at: Vector3) -> void:
	var stone := Look3D.flat(Color(0.55, 0.52, 0.66), 0.03)
	var gold := _glow(Color(1.0, 0.78, 0.4), 0.6)
	for side in [-1.0, 1.0]:
		_mesh(_box(Vector3(0.9, 0.5, 0.9)), stone, at + Vector3(side * 2.2, 0.25, 0))
		_mesh(_cylinder(0.32, 0.38, 4.4, 10), stone, at + Vector3(side * 2.2, 2.6, 0))
		_mesh(_sphere(0.35), gold, at + Vector3(side * 2.2, 5.0, 0))
	var arch := MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 1.95
	torus.outer_radius = 2.45
	torus.rings = 48
	arch.mesh = torus
	arch.material_override = stone
	arch.position = at + Vector3(0, 4.6, 0)
	arch.rotation_degrees = Vector3(90, 0, 0)
	add_child(arch)
	_mesh(_box(Vector3(5.6, 0.35, 0.6)), gold, at + Vector3(0, 4.85, 0))
	# The portal: moonlight swirling between the pillars.
	var portal := MeshInstance3D.new()
	var quad := QuadMesh.new()
	quad.size = Vector2(3.9, 4.6)
	portal.mesh = quad
	_portal_mat = ShaderMaterial.new()
	_portal_mat.shader = preload("res://prototype3d/hub_portal.gdshader")
	portal.material_override = _portal_mat
	portal.position = at + Vector3(0, 2.4, 0)
	portal.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(portal)
	for side in [-1.0, 1.0]:
		_blockers.append([at + Vector3(side * 2.2, 0, 0), 0.6])


func _build_shrine(at: Vector3) -> void:
	var stone := Look3D.flat(Color(0.4, 0.37, 0.5), 0.03)
	var gold := _glow(Color(1.0, 0.75, 0.35), 0.7)
	_mesh(_box(Vector3(3.0, 0.4, 2.4)), stone, at + Vector3(0, 0.2, 0))
	_mesh(_box(Vector3(2.4, 0.4, 1.8)), stone, at + Vector3(0, 0.6, 0))
	_mesh(_box(Vector3(1.6, 0.7, 1.1)), Look3D.flat(Color(0.3, 0.2, 0.25), 0.03), at + Vector3(0, 1.15, 0))
	_mesh(_box(Vector3(1.7, 0.08, 1.2)), gold, at + Vector3(0, 1.52, 0))
	# Bathala's sun disc standing behind the altar.
	var disc := _mesh(_cylinder(1.05, 1.05, 0.12, 32), gold, at + Vector3(0, 2.7, -0.55))
	disc.rotation_degrees = Vector3(90, 0, 0)
	for k in 8:
		var a := TAU * k / 8.0
		var ray := _mesh(_box(Vector3(0.14, 0.7, 0.08)), gold, at + Vector3(cos(a) * 1.45, 2.7 + sin(a) * 1.45, -0.55))
		ray.rotation.z = a - PI / 2.0
	var eye := _mesh(_sphere(0.28), _glow(Color(1.0, 0.95, 0.8), 2.0), at + Vector3(0, 2.7, -0.45))
	eye.scale = Vector3(1, 1, 0.4)
	for side in [-1.0, 1.0]:
		_mesh(_cylinder(0.08, 0.08, 0.35, 6), Look3D.flat(Color(0.95, 0.9, 0.8), 0.02), at + Vector3(side * 0.6, 1.73, 0.3))
		_mesh(_sphere(0.08), _glow(Color(1.0, 0.7, 0.3), 2.5), at + Vector3(side * 0.6, 1.97, 0.3))


func _build_hero_altar(at: Vector3) -> void:
	var stone := Look3D.flat(Color(0.3, 0.34, 0.38), 0.03)
	_mesh(_cylinder(1.9, 2.1, 0.35, 32), stone, at + Vector3(0, 0.17, 0))
	_mesh(_torus(1.95, 0.06), _glow(Color(0.45, 1.0, 0.6), 0.8), at + Vector3(0, 0.35, 0))
	_build_hero_figures()


## Small statues of the four heroes on the altar: lit in their colour when
## playable, dark stone while still locked. The chosen one slowly turns.
func _build_hero_figures() -> void:
	for pair in _hero_figures:
		(pair[1] as Node3D).queue_free()
	_hero_figures.clear()
	var at: Vector3 = STATIONS["heroes"]["pos"]
	var ids: Array = Data3D.HEROES.keys()
	for i in ids.size():
		var id: String = ids[i]
		var h: Dictionary = Data3D.HEROES[id]
		var a := PI * 0.25 + PI * 1.5 * i / float(ids.size() - 1) + PI * 0.5
		var spot := at + Vector3(cos(a) * 1.25, 0.4, sin(a) * 1.25)
		var open := Meta3D.hero_unlocked(id)
		var figure: Node3D = (load("res://prototype3d/models/%s.glb" % h["model"]) as PackedScene).instantiate()
		figure.scale = Vector3.ONE * 0.62
		figure.position = spot
		figure.rotation.y = -0.35
		add_child(figure)
		var tint: Color = h["color"].lerp(Color.WHITE, 0.55) if open else Color(0.42, 0.4, 0.52)
		Look3D.apply(figure, tint, h["color"] if open else Color(0.55, 0.5, 0.75), 0.035)
		HeroKits3D.dress(id, figure, true)
		var anims := figure.find_children("*", "AnimationPlayer", true, false)
		if not anims.is_empty():
			var player := anims[0] as AnimationPlayer
			if player.has_animation(&"Idle"):
				player.play(&"Idle")
				player.seek(randf() * 2.0, true)
			if not open:
				player.speed_scale = 0.0
		_hero_figures.append([id, figure])


func _build_pact(at: Vector3) -> void:
	var dark := Look3D.flat(Color(0.2, 0.15, 0.26), 0.035)
	_mesh(_cylinder(1.0, 1.2, 0.4, 6), Look3D.flat(Color(0.4, 0.36, 0.48), 0.03), at + Vector3(0, 0.2, 0))
	var obelisk := _mesh(_cylinder(0.12, 0.55, 3.0, 4), dark, at + Vector3(0, 1.9, 0))
	obelisk.rotation.y = PI / 4.0
	var glow := _glow(Color(0.85, 0.35, 1.0), 1.6)
	var eye := _mesh(_sphere(0.32), glow, at + Vector3(0, 3.9, 0))
	eye.scale = Vector3(1.4, 0.75, 0.75)
	_mesh(_sphere(0.14), _glow(Color(1.0, 0.25, 0.35), 2.5), at + Vector3(0, 3.9, 0.22))
	for k in 3:
		var band := _mesh(_cylinder(0.62 - k * 0.12, 0.62 - k * 0.12, 0.05, 16), _glow(Color(0.9, 0.3, 0.5), 0.9), at + Vector3(0, 0.9 + k * 0.8, 0))
		band.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


func _build_codex(at: Vector3) -> void:
	var wood := Look3D.flat(Color(0.42, 0.28, 0.2), 0.03)
	_mesh(_cylinder(0.9, 1.05, 0.3, 8), Look3D.flat(Color(0.45, 0.42, 0.55), 0.03), at + Vector3(0, 0.15, 0))
	_mesh(_cylinder(0.16, 0.22, 1.3, 8), wood, at + Vector3(0, 0.95, 0))
	var top := _mesh(_box(Vector3(1.3, 0.12, 0.9)), wood, at + Vector3(0, 1.65, 0))
	top.rotation.x = -0.35
	for side in [-1.0, 1.0]:
		var page := _mesh(_box(Vector3(0.58, 0.05, 0.78)), Look3D.flat(Color(0.95, 0.9, 0.78), 0.02), at + Vector3(side * 0.31, 1.76, 0.02))
		page.rotation = Vector3(-0.35, 0, side * -0.12)
	var glow := _mesh(_sphere(0.18), _glow(Color(0.6, 0.85, 1.0), 2.0), at + Vector3(0, 2.3, 0))
	glow.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	# Scroll racks behind the lectern.
	for k in 3:
		var scroll := _mesh(_cylinder(0.12, 0.12, 0.9, 8), Look3D.flat(Color(0.9, 0.8, 0.6), 0.02), at + Vector3(-0.5 + k * 0.5, 0.5 + k * 0.05, -0.9))
		scroll.rotation.z = PI / 2.0


func _build_statues() -> void:
	for pair in STATUES:
		var id: String = pair[0]
		var at: Vector3 = pair[1]
		var d: Dictionary = Data3D.DEITIES[id]
		var color: Color = d["color"]
		var node := Node3D.new()
		node.position = at
		add_child(node)
		node.look_at_from_position(at, Vector3(0, 0, -1.0) if absf(at.x) > 6.0 else Vector3(at.x * 0.3, 0, 0), Vector3.UP)
		node.rotate_y(PI)
		var stone := Look3D.flat(Color(0.56, 0.54, 0.66), 0.03)
		_child_mesh(node, _box(Vector3(1.3, 0.7, 1.3)), Look3D.flat(Color(0.4, 0.37, 0.5), 0.03), Vector3(0, 0.35, 0))
		_child_mesh(node, _box(Vector3(1.38, 0.08, 1.38)), _glow(color, 0.6), Vector3(0, 0.72, 0))
		_child_mesh(node, _cylinder(0.22, 0.62, 2.1, 12), stone, Vector3(0, 1.8, 0))
		_child_mesh(node, _sphere(0.34), stone, Vector3(0, 3.1, 0))
		_child_mesh(node, _cylinder(0.5, 0.25, 0.5, 12), stone, Vector3(0, 2.55, 0)) # shoulders
		var emblem_mat := _glow(color, 1.8)
		match id:
			"apolaki":
				var sun := _child_mesh(node, _cylinder(0.45, 0.45, 0.08, 24), emblem_mat, Vector3(0, 3.95, 0))
				sun.rotation_degrees = Vector3(90, 0, 0)
				for k in 8:
					var a := TAU * k / 8.0
					var ray := _child_mesh(node, _box(Vector3(0.08, 0.32, 0.05)), emblem_mat, Vector3(cos(a) * 0.68, 3.95 + sin(a) * 0.68, 0))
					ray.rotation.z = a - PI / 2.0
			"mayari":
				var moon := MeshInstance3D.new()
				var t := TorusMesh.new()
				t.inner_radius = 0.32
				t.outer_radius = 0.48
				moon.mesh = t
				moon.material_override = emblem_mat
				moon.position = Vector3(0.1, 3.95, 0)
				moon.rotation_degrees = Vector3(90, 0, 0)
				node.add_child(moon)
				_child_mesh(node, _sphere(0.36), stone, Vector3(0.32, 4.02, 0.02))
			"anitun":
				var pts := [Vector3(0.15, 4.5, 0), Vector3(-0.12, 4.15, 0), Vector3(0.14, 3.85, 0), Vector3(-0.1, 3.45, 0)]
				for k in pts.size() - 1:
					var a: Vector3 = pts[k]
					var b: Vector3 = pts[k + 1]
					var seg := _child_mesh(node, _box(Vector3(0.11, a.distance_to(b), 0.08)), emblem_mat, (a + b) / 2.0)
					seg.rotation.z = atan2(b.x - a.x, a.y - b.y)
			"amanikable":
				for k in 3:
					var wave := MeshInstance3D.new()
					var t := TorusMesh.new()
					t.inner_radius = 0.18 + k * 0.12
					t.outer_radius = 0.24 + k * 0.12
					wave.mesh = t
					wave.material_override = emblem_mat
					wave.position = Vector3(0, 3.9 + k * 0.08, 0)
					node.add_child(wave)
		var light := OmniLight3D.new()
		light.light_color = color
		light.light_energy = 1.2
		light.omni_range = 4.0
		light.position = Vector3(0, 3.8, 0.8)
		node.add_child(light)
		var label := Label3D.new()
		label.text = d["name"]
		label.font = _body
		label.font_size = 48
		label.pixel_size = 0.0075
		label.outline_size = 10
		label.outline_modulate = Color(0.03, 0.02, 0.06)
		label.modulate = color.lerp(Color.WHITE, 0.5)
		label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		label.position = at + Vector3(0, 0.25, 0.95 if at.z < -6.0 else 0.0) + (Vector3(0.0, 0, 0.95) if absf(at.x) > 6.0 else Vector3.ZERO)
		add_child(label)
		_blockers.append([Vector3(at.x, 0, at.z), 0.95])


# --- Small helpers --------------------------------------------------------------

func _ring_pulse(at: Vector3, reach: float, color: Color) -> void:
	var ring := MeshInstance3D.new()
	var quad := PlaneMesh.new()
	quad.size = Vector2(reach * 2.0, reach * 2.0)
	ring.mesh = quad
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://prototype3d/ring.gdshader")
	mat.set_shader_parameter("color", color)
	ring.material_override = mat
	ring.position = Vector3(at.x, 0.05, at.z)
	add_child(ring)
	var tween := ring.create_tween()
	tween.tween_method(func(v: float) -> void:
		mat.set_shader_parameter("progress", v)
		mat.set_shader_parameter("alpha", 1.0 - v), 0.0, 1.0, 0.5)
	tween.tween_callback(ring.queue_free)


func _mesh(mesh: Mesh, mat: Material, at: Vector3) -> MeshInstance3D:
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.material_override = mat
	node.position = at
	add_child(node)
	return node


func _child_mesh(parent: Node3D, mesh: Mesh, mat: Material, at: Vector3) -> MeshInstance3D:
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.material_override = mat
	node.position = at
	parent.add_child(node)
	return node


func _cylinder(top: float, bottom: float, height: float, segments: int) -> CylinderMesh:
	var m := CylinderMesh.new()
	m.top_radius = top
	m.bottom_radius = bottom
	m.height = height
	m.radial_segments = segments
	m.rings = 1
	return m


## A thin flat ring (gold inlays) of `radius` with tube `thickness`.
func _torus(radius: float, thickness: float) -> TorusMesh:
	var m := TorusMesh.new()
	m.inner_radius = radius - thickness
	m.outer_radius = radius + thickness
	m.rings = 48
	m.ring_segments = 6
	return m


func _box(size: Vector3) -> BoxMesh:
	var m := BoxMesh.new()
	m.size = size
	return m


func _sphere(r: float) -> SphereMesh:
	var m := SphereMesh.new()
	m.radius = r
	m.height = r * 2.0
	m.radial_segments = 16
	m.rings = 8
	return m


func _glow(color: Color, energy: float) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.emission_enabled = true
	mat.emission = color
	mat.emission_energy_multiplier = energy
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED if energy > 1.2 else BaseMaterial3D.SHADING_MODE_PER_PIXEL
	return mat
