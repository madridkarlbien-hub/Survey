# Author: Karl Bien Madrid
extends TestCase
## Controller support without a controller: injects InputEventJoypadButton
## and InputEventJoypadMotion events (as a real pad would send them) into the
## hero, the hub, the run's menus, the Talaan, dialogue, results and title.
## Also checks the input map keeps every keyboard key next to the new buttons.

const ROOM3D := "res://prototype3d/proto_room.tscn"
const HUB3D := "res://prototype3d/hub3d.tscn"
const TITLE := "res://scenes/ui/title_screen.tscn"


func cleanup() -> void:
	for a in ["move_left", "move_right", "move_up", "move_down", "aim_left", "aim_right", "aim_up", "aim_down", "dash"]:
		Input.action_release(a)
	_axis(JOY_AXIS_LEFT_X, 0.0)
	_axis(JOY_AXIS_LEFT_Y, 0.0)
	_axis(JOY_AXIS_RIGHT_X, 0.0)
	_axis(JOY_AXIS_RIGHT_Y, 0.0)
	await super()
	Gamepad3D.using_pad = false
	SaveData.reset()
	Run3D.end()
	tree.paused = false


# --- Event helpers ----------------------------------------------------------------

func _button(index: int, pressed: bool) -> void:
	var e := InputEventJoypadButton.new()
	e.device = 0
	e.button_index = index as JoyButton
	e.pressed = pressed
	e.pressure = 1.0 if pressed else 0.0
	Input.parse_input_event(e)


## Press and release a button, as a thumb would.
func _tap(index: int) -> void:
	_button(index, true)
	await wait_frames(1)
	_button(index, false)
	await wait_frames(2)


func _axis(axis: int, value: float) -> void:
	var e := InputEventJoypadMotion.new()
	e.device = 0
	e.axis = axis as JoyAxis
	e.axis_value = value
	Input.parse_input_event(e)


func _load(path: String) -> Node:
	var scene: Node = load(path).instantiate()
	tree.root.add_child(scene)
	_room = scene
	await wait_frames(3)
	return scene


func _start_room() -> Node:
	Run3D.start("tikbalang", "")
	Run3D.room_kind = "store"
	Run3D.reward = ""
	Run3D.twist = ""
	return await _load(ROOM3D)


func _focused() -> Control:
	return tree.root.gui_get_focus_owner()


# --- Input map ----------------------------------------------------------------------

func _has_button(action: String, index: int) -> bool:
	for e in InputMap.action_get_events(action):
		if e is InputEventJoypadButton and (e as InputEventJoypadButton).button_index == index:
			return true
	return false


func _has_key(action: String, physical: Key) -> bool:
	for e in InputMap.action_get_events(action):
		if e is InputEventKey and ((e as InputEventKey).physical_keycode == physical or (e as InputEventKey).keycode == physical):
			return true
	return false


func test_input_map_has_pad_and_keeps_keys() -> void:
	for pair in [["move_left", JOY_BUTTON_DPAD_LEFT], ["move_right", JOY_BUTTON_DPAD_RIGHT], ["move_up", JOY_BUTTON_DPAD_UP],
			["move_down", JOY_BUTTON_DPAD_DOWN], ["interact", JOY_BUTTON_A], ["dash", JOY_BUTTON_B], ["special", JOY_BUTTON_Y],
			["pause", JOY_BUTTON_START], ["ui_accept", JOY_BUTTON_A], ["ui_cancel", JOY_BUTTON_B],
			["tab_prev", JOY_BUTTON_LEFT_SHOULDER], ["tab_next", JOY_BUTTON_RIGHT_SHOULDER]]:
		check(_has_button(pair[0], pair[1]), "%s has gamepad button %d" % pair)
	for pair in [["move_left", KEY_A], ["move_up", KEY_W], ["move_down", KEY_S], ["move_right", KEY_D], ["move_left", KEY_LEFT],
			["dash", KEY_SPACE], ["special", KEY_Q], ["interact", KEY_E], ["pause", KEY_ESCAPE], ["ui_accept", KEY_ENTER], ["ui_cancel", KEY_ESCAPE]]:
		check(_has_key(pair[0], pair[1]), "%s still has its keyboard key" % pair[0])
	for action in ["aim_left", "aim_right", "aim_up", "aim_down"]:
		check(InputMap.has_action(action) and not InputMap.action_get_events(action).is_empty(), "%s is on the right stick" % action)


# --- Device detection and glyphs ------------------------------------------------------

func test_last_device_switches_glyphs() -> void:
	Gamepad3D.using_pad = false
	check_eq(Gamepad3D.glyph_for("E"), "", "keyboard: E stays a key cap")
	_button(JOY_BUTTON_A, true)
	_button(JOY_BUTTON_A, false)
	await wait_frames(1)
	check(Gamepad3D.using_pad, "a gamepad button switches to glyphs")
	check_eq(Gamepad3D.glyph_for("E"), "A", "E (interact) shows the A button")
	check_eq(Gamepad3D.glyph_for("Space"), "B", "Space (dash) shows B")
	check_eq(Gamepad3D.glyph_for("Q"), "Y", "Q (special) shows Y")
	check_eq(Gamepad3D.glyph_for("Esc"), "START", "Esc shows Start")
	check_eq(Gamepad3D.glyph_for("WASD"), "LS", "WASD shows the left stick")
	check(UI3D.keycap_width("Space", 16) < 40.0, "a glyph is narrower than the Space key cap")
	check(Gamepad3D.translate("Press [Q] to unleash it.").contains("[@Y]"), "tips name the Y button")
	check(not Gamepad3D.translate(Tips3D.TIPS["move"]).contains("[W]"), "the move tip shows the stick, not WASD")
	var key := InputEventKey.new()
	key.keycode = KEY_E
	key.pressed = true
	Input.parse_input_event(key)
	key = key.duplicate()
	key.pressed = false
	Input.parse_input_event(key)
	await wait_frames(1)
	check(not Gamepad3D.using_pad, "a key press switches back to key caps")
	check_eq(Gamepad3D.glyph_for("@B"), "B", "@B always draws the B button")


func test_held_stick_moves_menus_once() -> void:
	var push := InputEventJoypadMotion.new()
	push.axis = JOY_AXIS_LEFT_X
	push.axis_value = 0.0
	Gamepad3D.note_event(push)
	push.axis_value = 0.8
	check(not Gamepad3D.note_event(push), "a fresh push reaches the menu")
	check_eq(Gamepad3D.nav(push), Vector2i.RIGHT, "and steps right")
	push.axis_value = 0.95
	check(Gamepad3D.note_event(push), "the same push held is swallowed")
	push.axis_value = 0.1
	Gamepad3D.note_event(push)
	push.axis_value = -0.9
	check(not Gamepad3D.note_event(push), "back to centre, then left, is a new step")
	check_eq(Gamepad3D.nav(push), Vector2i.LEFT, "and steps left")
	push.axis_value = 0.0
	Gamepad3D.note_event(push)


# --- Hero -----------------------------------------------------------------------------

func test_hero_moves_with_stick_and_dpad() -> void:
	Run3D.start("tikbalang", "")
	Run3D.room_kind = "fight"
	Run3D.reward = "ginto"
	Run3D.twist = ""
	var room := await _load(ROOM3D)
	room.to_spawn = 0
	var hero: Hero3D = room.hero
	var start := hero.global_position
	_axis(JOY_AXIS_LEFT_X, 1.0)
	await wait_frames(20)
	_axis(JOY_AXIS_LEFT_X, 0.0)
	check(hero.global_position.x > start.x + 0.5, "the left stick walks right (%.2f -> %.2f)" % [start.x, hero.global_position.x])
	await wait_frames(10)
	var mid := hero.global_position
	_button(JOY_BUTTON_DPAD_UP, true)
	await wait_frames(20)
	_button(JOY_BUTTON_DPAD_UP, false)
	check(hero.global_position.z < mid.z - 0.5, "the d-pad walks up")
	var charges := hero.dash_charges
	_button(JOY_BUTTON_B, true)
	await wait_frames(2)
	_button(JOY_BUTTON_B, false)
	check(hero.dash_charges < charges, "B dashes")
	# Right stick: aim where the stick points when no foe is near.
	_axis(JOY_AXIS_RIGHT_X, -1.0)
	await wait_frames(1)
	var dir := hero.aim(15.0)
	check(dir.x < -0.9, "the right stick aims left (%s)" % dir)
	var foe: Corrupted3D = room.spawn_enemy("minion", false, hero.global_position + Vector3(-5, 0, 1))
	for i in 240: # wait until it has risen from the ground
		if foe.targetable():
			break
		await wait_frames(1)
	dir = hero.aim(15.0)
	var to := (foe.global_position - hero.global_position)
	to.y = 0
	check(dir.dot(to.normalized()) > 0.99, "and snaps to the foe in that direction")
	_axis(JOY_AXIS_RIGHT_X, 0.0)


# --- Run menus ---------------------------------------------------------------------------

func test_level_up_cards_and_reroll_with_pad() -> void:
	var room := await _start_room()
	var picked := [""]
	var rerolled := [false]
	var cards := [{"id": "one", "title": "One"}, {"id": "two", "title": "Two"}, {"id": "three", "title": "Three"}]
	room.menu.open("Level up!", "", cards, func(id: String) -> void: picked[0] = id)
	room.menu.add_button("Reroll (2 left)", func() -> void: rerolled[0] = true)
	await wait_frames(2)
	check(_focused() == room.menu._cards[0][0], "the first card is selected")
	await _tap(JOY_BUTTON_DPAD_RIGHT)
	check(_focused() == room.menu._cards[1][0], "d-pad right selects the next card")
	await _tap(JOY_BUTTON_DPAD_DOWN)
	check(_focused() is Button and (_focused() as Button).text.begins_with("Reroll"), "d-pad down reaches the reroll button")
	await _tap(JOY_BUTTON_A)
	check(rerolled[0], "A rerolls")
	await _tap(JOY_BUTTON_DPAD_UP)
	await _tap(JOY_BUTTON_A)
	check(picked[0] != "", "A picks the selected card (%s)" % picked[0])
	check(not room.menu.is_open(), "and the menu closes")


func test_store_keeps_selection_after_buying() -> void:
	var room := await _start_room()
	var cards := [{"id": "a", "title": "A"}, {"id": "b", "title": "B"}, {"id": "c", "title": "C"}]
	var bought := [0]
	room.menu.open("Sari-sari Store", "", cards, func(_id: String) -> void:
		bought[0] += 1
		room.menu.refresh_cards(cards), true)
	await wait_frames(2)
	await _tap(JOY_BUTTON_DPAD_RIGHT)
	await _tap(JOY_BUTTON_DPAD_RIGHT)
	await _tap(JOY_BUTTON_A)
	await wait_frames(2)
	check_eq(bought[0], 1, "A buys")
	check(_focused() == room.menu._cards[2][0], "the same item stays selected after buying")
	room.menu.close()


func test_pause_menu_with_pad() -> void:
	Run3D.start("tikbalang", "")
	Run3D.room_kind = "fight"
	Run3D.reward = "ginto"
	Run3D.twist = ""
	var room := await _load(ROOM3D)
	room.to_spawn = 0
	await _tap(JOY_BUTTON_START)
	check(room.pause_menu.is_open(), "Start pauses")
	await wait_frames(1)
	check(_focused() == room.pause_menu._main_buttons[0], "Resume is selected")
	await _tap(JOY_BUTTON_DPAD_DOWN)
	check(_focused() == room.pause_menu._main_buttons[1], "d-pad down selects Settings")
	await _tap(JOY_BUTTON_A)
	check_eq(room.pause_menu.page, "settings", "A opens Settings")
	await wait_frames(1)
	var slider: HSlider = room.pause_menu.sliders["music"]
	var before := slider.value
	await _tap(JOY_BUTTON_DPAD_LEFT)
	check(slider.value < before or before <= 0.0, "d-pad left turns the music down")
	slider.value = before
	await _tap(JOY_BUTTON_B)
	check_eq(room.pause_menu.page, "main", "B goes back")
	await _tap(JOY_BUTTON_B)
	await wait_frames(1)
	check(not room.pause_menu.is_open(), "B again resumes")
	check(not tree.paused, "the game runs again")


func test_results_with_pad() -> void:
	var results := Results3D.new()
	results.setup(true, 100, [])
	tree.root.add_child(results)
	_room = results
	var went := [""]
	results.play_again.connect(func() -> void: went[0] = "hub")
	results.to_title.connect(func() -> void: went[0] = "title")
	await wait_frames(2)
	await _tap(JOY_BUTTON_DPAD_RIGHT)
	await _tap(JOY_BUTTON_DPAD_LEFT)
	await _tap(JOY_BUTTON_A)
	check_eq(went[0], "hub", "A on the first button returns to Kaluwalhatian")


# --- Hub ------------------------------------------------------------------------------------

func test_hub_station_talaan_and_dialogue_with_pad() -> void:
	SaveData.records = {"runs": 2}
	var hub := await _load(HUB3D)
	hub.hero.global_position = hub.STATIONS["codex"]["pos"] + Vector3(0, 0, 1.6)
	await wait_frames(3)
	check_eq(hub.near, "codex", "standing at the Talaan")
	await _tap(JOY_BUTTON_A)
	check(hub.codex.is_open(), "A opens the station")
	var tab: int = hub.codex._tab
	await _tap(JOY_BUTTON_RIGHT_SHOULDER)
	check_eq(hub.codex._tab, tab + 1, "RB turns the page")
	await _tap(JOY_BUTTON_LEFT_SHOULDER)
	await _tap(JOY_BUTTON_LEFT_SHOULDER)
	check(hub.codex.is_gawa(), "LB from the first page wraps to Mga Gawa")
	await _tap(JOY_BUTTON_DPAD_RIGHT)
	check_eq(hub.codex._sel, 1, "d-pad right selects the next deed")
	await _tap(JOY_BUTTON_DPAD_DOWN)
	check_eq(hub.codex._sel, 1 + AchievementsPage3D.COLS, "d-pad down goes a row down")
	await _tap(JOY_BUTTON_A)
	check(hub.codex.is_open(), "A does not close the Talaan")
	await _tap(JOY_BUTTON_B)
	check(not hub.codex.is_open(), "B closes it")
	await wait_frames(2)
	# A god: A talks and advances, B leaves.
	hub.open_station("apolaki")
	await wait_frames(1)
	check(hub.talk.is_open(), "the god speaks")
	await _tap(JOY_BUTTON_B)
	await wait_frames(1)
	check(not hub.talk.is_open(), "B ends the talk")
	# The shrine: cards, B backs out.
	hub.open_station("heroes")
	await wait_frames(2)
	check(hub.menu.is_open(), "the Altar opens")
	check(_focused() != null, "a card is selected")
	await _tap(JOY_BUTTON_B)
	await wait_frames(1)
	check(not hub.menu.is_open(), "B closes the Altar")
	# Start: the hub menu.
	await _tap(JOY_BUTTON_START)
	check(hub.menu.is_open(), "Start opens the hub menu")
	await _tap(JOY_BUTTON_A)
	check(not hub.menu.is_open(), "A on Resume closes it")


func test_title_with_pad() -> void:
	var title := await _load(TITLE)
	check(_focused() != null and (_focused() as Button).text == "Play", "Play is selected")
	await _tap(JOY_BUTTON_DPAD_DOWN)
	check((_focused() as Button).text == "Settings", "d-pad down selects Settings")
	await _tap(JOY_BUTTON_A)
	check(title._settings.visible, "A opens Settings")
	await _tap(JOY_BUTTON_B)
	check(not title._settings.visible, "B closes Settings")
	tree.paused = false
