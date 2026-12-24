# Author: Karl Bien Madrid
extends Node3D
## One room of the 3D run. Before a run it shows the hero and omen picks.
## In a run it builds the arena for the current act, runs the encounter
## (defeat all, survive, elite champions, boss), hands out the reward, opens
## doors to the next rooms, and holds the combat helpers every actor uses.

const SCENE := "res://prototype3d/proto_room.tscn"
const TITLE_SCENE := "res://scenes/ui/title_screen.tscn"
const RING := preload("res://prototype3d/ring.gdshader")
const MAX_ALIVE := 40

var world: Arena3D
var hero: Hero3D
var enemies: Array[Corrupted3D] = []
var frozen := false
var fighting := false
var state := "setup" # setup, fight, reward, doors, dead, won
var doors: Array = [] # [door Dictionary, position]
var time_in_room := 0.0
var to_spawn := 0
var survive_left := 0.0
var boss: Corrupted3D
var menu: CardMenu3D
var _camera: Camera3D
var _shake := 0.0
var _spawn_left := 1.0
var _wisps: Array[Node3D] = []
var _coins: Array[Node3D] = []
var _shots: Array = [] # [node, velocity, damage, hostile, pierce, hit ids, life, size]
var _pools: Array = [] # cursed ground: [center, radius]
var _pool_tick := 0.0
var _hazard_left := 3.0
var _pending_levels := 0
var _stock: Array = []
var _look_ahead := Vector3.ZERO
var _numbers := 0
var _hud: Hud3D
var _banner: Label
var _banner_left := 0.0
var _hint_left := 10.0
var _num_font: Font = preload("res://fonts/AlegreyaSans-Bold.ttf")
var _font: Font = preload("res://fonts/AlegreyaSC-Bold.ttf")


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_PAUSABLE
	get_tree().paused = false
	menu = CardMenu3D.new()
	add_child(menu)
	menu.opened.connect(func() -> void: _banner.visible = false)
	menu.closed.connect(func() -> void: _banner.visible = true)
	var act_data: Dictionary = Data3D.ACTS[clampi(Run3D.act, 0, Data3D.ACTS.size() - 1)]
	var radius := 17.0
	var pillars := 0
	var room_seed := 7
	if Run3D.active:
		room_seed = Run3D.rng.randi()
		var r := RandomNumberGenerator.new()
		r.seed = room_seed
		match Run3D.room_kind:
			"boss":
				radius = 18.5
			"store", "spring":
				radius = 13.0
			_:
				radius = r.randf_range(15.0, 18.5)
				pillars = [0, 0, 2, 3, 4][r.randi() % 5]
	world = Arena3D.new()
	add_child(world)
	world.build(act_data, room_seed, radius, pillars)
	hero = Hero3D.new()
	hero.room = self
	add_child(hero)
	hero.died.connect(_on_hero_died)
	world.hero = hero
	_camera = Camera3D.new()
	_camera.fov = 40.0
	add_child(_camera)
	_camera.current = true
	world.camera = _camera
	_build_hud()
	_place_camera(1.0)
	if not Run3D.active:
		_setup_run()
		return
	_start_room()


# --- Before a run: hero and omen ---------------------------------------------

func _setup_run() -> void:
	frozen = true
	Fx.music("hub")
	var cards: Array = []
	for id in Data3D.HEROES:
		var h: Dictionary = Data3D.HEROES[id]
		cards.append({"id": id, "title": h["name"], "tag": "%d HP  -  stand-in: %s" % [h["hp"], h["model"].replace("_", " ")],
			"body": h["blurb"], "icon": h["icon"], "color": h["color"]})
	menu.open("Choose your hero", "A new run through 3 acts. Every run is shuffled: rooms, rewards, twists.", cards, _on_hero_picked)
	menu.add_button("Back to title", _to_title)


func _on_hero_picked(id: String) -> void:
	Run3D.hero_id = id
	var keys := Data3D.OMENS.keys()
	keys.shuffle()
	var cards: Array = []
	for omen_id in keys.slice(0, 3):
		var o: Dictionary = Data3D.OMENS[omen_id]
		cards.append({"id": omen_id, "title": o["name"], "tag": "Omen", "body": o["blurb"], "icon": o["icon"], "color": o["color"], "tier": 1})
	cards.append({"id": "", "title": "No Omen", "tag": "Plain run", "body": "No twist for the whole run.", "icon": "eye", "color": Color(0.75, 0.75, 0.8)})
	menu.open("Choose an omen", "Omens bend the rules of the whole run. A new three every time.", cards, _on_omen_picked)


func _on_omen_picked(id: String) -> void:
	Run3D.start(Run3D.hero_id, id)
	_change(SCENE)


# --- Running a room ----------------------------------------------------------

func _start_room() -> void:
	frozen = false
	var kind := Run3D.room_kind
	hero.global_position = Vector3(0, 0, 3.0)
	if kind in ["store", "spring"]:
		Fx.music("hub")
		state = "reward"
		_hint_left = 0.0
		_later(0.6, _give_reward)
		return
	Fx.music("boss" if kind == "boss" else "battle")
	Waves3D.reset()
	state = "fight"
	fighting = true
	var base := 26 + Run3D.act * 10 + Run3D.room * 5
	match kind:
		"fight":
			to_spawn = base
		"survive":
			survive_left = 40.0
			to_spawn = 99999
		"elite":
			to_spawn = int(base * 0.6)
			for i in 3 + Run3D.act:
				_later(2.0 + i * 3.0, func() -> void: spawn_enemy(_pick_kind(true), true))
		"boss":
			to_spawn = 0
			_later(1.2, _spawn_boss)
	match Run3D.twist:
		"swarm":
			to_spawn = to_spawn * 2 if to_spawn < 9999 else to_spawn
		"giants":
			to_spawn = int(to_spawn * 0.5) if to_spawn < 9999 else to_spawn
		"champions":
			for i in 2:
				_later(4.0 + i * 5.0, func() -> void: spawn_enemy(_pick_kind(true), true))
		"cursed":
			var r := RandomNumberGenerator.new()
			r.seed = Run3D.rng.randi()
			for i in 5:
				var a := r.randf() * TAU
				var spot := Vector3(cos(a), 0, sin(a)) * r.randf_range(3.5, world.ARENA_RADIUS - 3.0)
				_pools.append([spot, 1.8])
				var pool := make_ring(Color(1.0, 0.1, 0.2))
				pool.position = spot + Vector3.UP * 0.05
				pool.scale = Vector3.ONE * 1.8
				var mat := pool.material_override as ShaderMaterial
				mat.set_shader_parameter("progress", 1.0)
				mat.set_shader_parameter("fill", 0.35)
				mat.set_shader_parameter("alpha", 0.7)
				add_child(pool)
	var act_name: String = Data3D.ACTS[Run3D.act]["name"]
	var title := "Act %d  -  %s" % [Run3D.act + 1, act_name] if Run3D.room == 0 else _room_title(kind)
	if Run3D.twist != "":
		title += "\nTwist: %s - %s" % [Data3D.TWISTS[Run3D.twist]["name"], Data3D.TWISTS[Run3D.twist]["blurb"]]
	banner(title, 3.5)
	if Run3D.rooms_cleared > 0:
		_hint_left = 0.0


func _room_title(kind: String) -> String:
	match kind:
		"survive":
			return "Survive!"
		"elite":
			return "Golden champions await"
		"boss":
			return boss_name()
	return "Defeat them all"


func boss_name() -> String:
	return Data3D.ACTS[Run3D.act]["boss_name"]


func _spawn_boss() -> void:
	boss = spawn_enemy(Data3D.ACTS[Run3D.act]["boss"], false, Vector3(0, 0, -4))
	Fx.play("boss_roar")
	banner(boss_name(), 2.5)
	shake(0.6)


func _hp_mult() -> float:
	var act_data: Dictionary = Data3D.ACTS[Run3D.act]
	var m: float = act_data["hp"] * (1.0 + 0.08 * Run3D.room)
	if Run3D.omen == "pula":
		m *= 1.4
	match Run3D.twist:
		"swarm":
			m *= 0.5
		"giants":
			m *= 1.6
		"cursed":
			m *= 0.7
	if Run3D.has("anino") and Run3D.room == 0:
		m *= 0.5
	return m


func _pick_kind(elite := false) -> String:
	if elite:
		return Waves3D.pick_elite(Run3D.act)
	if Run3D.twist == "giants" or (Run3D.act >= 1 and randf() < 0.06):
		return "warrior" if Run3D.act < 2 or randf() < 0.6 else "bungisngis"
	# Themed waves (Waves3D): packs, lines and broods instead of pure random.
	var kind := Waves3D.next_kind(Run3D.act, Run3D.room)
	var call := Waves3D.take_call()
	if call != "" and time_in_room > 5.0 and _banner_left < 0.0:
		banner(call, 1.8)
	return kind


func spawn_enemy(kind: String, elite := false, at := Vector3.INF) -> Corrupted3D:
	if state != "fight":
		return null
	var enemy := Corrupted3D.new()
	var mult := _hp_mult()
	if kind in ["kalansay", "mangkukulam", "hari"]:
		mult = 1.0 + 0.02 * Run3D.level
		if Run3D.omen == "pula":
			mult *= 1.25
	enemy.setup(kind, elite, mult, Data3D.ACTS[Run3D.act]["dmg"])
	enemy.room = self
	enemy.hero = hero
	if at == Vector3.INF:
		var angle := randf() * TAU
		at = hero.global_position + Vector3(cos(angle), 0, sin(angle)) * randf_range(6.5, 10.5)
	enemy.position = keep_inside(at, enemy.radius)
	add_child(enemy)
	enemies.append(enemy)
	return enemy


func _process(delta: float) -> void:
	if Run3D.active and state not in ["setup", "dead", "won"]:
		Run3D.time += delta
	time_in_room += delta
	_place_camera(delta)
	_update_pickups(delta)
	_update_shots(delta)
	_banner_left -= delta
	_banner.modulate.a = clampf(_banner_left * 2.0, 0.0, 1.0)
	_hint_left -= delta
	_hud.queue_redraw()
	if state == "fight":
		_run_fight(delta)
	elif state == "doors":
		_check_doors()


func _run_fight(delta: float) -> void:
	var kind := Run3D.room_kind
	_spawn_left -= delta
	var cap := mini(MAX_ALIVE, 13 + Run3D.act * 6 + int(time_in_room * 0.35))
	if Run3D.twist == "swarm":
		cap = MAX_ALIVE
	if _spawn_left <= 0.0 and to_spawn > 0 and kind != "boss":
		_spawn_left = 0.9 if kind != "survive" else 0.55
		var batch := 2 + Run3D.act + (2 if kind == "survive" else 0)
		# Now and then a pack rises in a ring around you.
		var ring := randf() < 0.22 and enemies.size() + 6 <= cap
		if ring:
			batch = 6
		var turn := randf() * TAU
		for i in batch:
			if enemies.size() < cap and to_spawn > 0:
				to_spawn -= 1
				var at := Vector3.INF
				var kind_now := _pick_kind()
				if not ring:
					at = Waves3D.spot(hero.global_position, world.ARENA_RADIUS)
				if ring:
					var a := turn + TAU * i / batch
					at = hero.global_position + Vector3(cos(a), 0, sin(a)) * 7.0
				spawn_enemy(kind_now, false, at)
	if kind == "survive":
		survive_left -= delta
		if survive_left <= 0.0:
			to_spawn = 0
			for e in enemies.duplicate():
				e.take_hit(99999, Vector3.ZERO)
	_hazards(delta)
	var done := false
	if kind == "boss":
		done = boss != null and boss.dead
	elif kind == "survive":
		done = survive_left <= 0.0
	else:
		done = to_spawn <= 0 and enemies.is_empty() and time_in_room > 2.5
	if done:
		for e in enemies.duplicate():
			e.take_hit(99999, Vector3.ZERO)
		_room_cleared()


func _hazards(delta: float) -> void:
	if not _pools.is_empty():
		_pool_tick -= delta
		if _pool_tick <= 0.0:
			_pool_tick = 0.5
			for pool in _pools:
				if hero.global_position.distance_to(pool[0]) < pool[1]:
					hero.hurt(5.0 * Data3D.ACTS[Run3D.act]["dmg"], pool[0])
	if Run3D.twist == "meteors" or Run3D.omen == "bagyo":
		_hazard_left -= delta
		if _hazard_left <= 0.0:
			_hazard_left = 2.6 if Run3D.twist == "meteors" else 3.0
			if Run3D.twist == "meteors":
				var spot := hero.global_position + Vector3(randf_range(-3, 3), 0, randf_range(-3, 3))
				meteor(spot, 2.0, 12.0 * Data3D.ACTS[Run3D.act]["dmg"], 1.1, true)
			if Run3D.omen == "bagyo":
				var foe := random_enemy()
				if foe:
					lightning(foe, 30.0)


func _room_cleared() -> void:
	state = "reward"
	fighting = false
	Run3D.rooms_cleared += 1
	if Run3D.room_kind == "boss":
		Run3D.bosses += 1
	var heal := SaveData.bonus("room_clear_heal")
	if heal > 0.0:
		hero.heal(heal)
	banner("Room cleared!", 1.6)
	Fx.music("hub")
	for wisp in _wisps:
		wisp.set_meta("fly", true)
	for coin in _coins:
		coin.set_meta("fly", true)
	_later(1.2, _give_reward)


func _give_reward() -> void:
	if state != "reward":
		return
	match Run3D.reward:
		"boon":
			_offer_boons(Run3D.reward_deity)
		"relic":
			_offer_relics("Choose an anting-anting", 3)
		"ginto":
			var amount := Run3D.ginto_gain(45 + Run3D.act * 25)
			Run3D.ginto += amount
			banner("+%d ginto" % amount, 2.0)
			_open_doors()
		"heal":
			hero.heal(hero.max_health * 0.4)
			banner("Healed", 1.5)
			_open_doors()
		"power":
			_level_up(1)
			_after_menus(_open_doors)
		"chaos":
			_offer_chaos()
		"store":
			_open_store()
		"spring":
			_open_spring()
		_:
			_open_doors()


## Runs `then` once no menu is open and no level-up is waiting.
func _after_menus(then: Callable) -> void:
	if menu.is_open() or _pending_levels > 0:
		await menu.closed
		_after_menus.call_deferred(then)
		return
	then.call()


func _offer_boons(deity: String) -> void:
	var picks := Run3D.boon_choices(deity, 3)
	if picks.is_empty():
		Run3D.ginto += Run3D.ginto_gain(60)
		_open_doors()
		return
	var d: Dictionary = Data3D.DEITIES[deity]
	menu.open("%s offers a boon" % d["name"], "%s. Elements from every god stack together." % d["title"], _boon_cards(picks), func(id: String) -> void:
		Run3D.boons[id] = true
		hero.recalc()
		banner(Data3D.BOONS[id]["name"], 1.5)
		_open_doors())


func _boon_cards(ids: Array) -> Array:
	var cards: Array = []
	for id in ids:
		var b: Dictionary = Data3D.BOONS[id]
		var d: Dictionary = Data3D.DEITIES[b["deity"]]
		var tag: String = d["name"]
		var tier := 1
		if b.has("duo"):
			tag = "Duo: %s + %s" % [d["name"], Data3D.DEITIES[b["duo"]]["name"]]
			tier = 3
		cards.append({"id": id, "title": b["name"], "tag": tag, "body": b["blurb"], "icon": b["icon"], "color": d["color"], "tier": tier})
	return cards


func _offer_relics(title: String, count: int) -> void:
	var picks := Run3D.relic_choices(count)
	if picks.is_empty():
		Run3D.ginto += Run3D.ginto_gain(100)
		_open_doors()
		return
	menu.open(title, "Anting-anting are rare charms that last the whole run.", _relic_cards(picks), func(id: String) -> void:
		Run3D.add_relic(id)
		hero.recalc()
		Fx.play("relic")
		banner(Data3D.RELICS[id]["name"], 1.5)
		_open_doors())


func _relic_cards(ids: Array) -> Array:
	var cards: Array = []
	for id in ids:
		var r: Dictionary = Data3D.RELICS[id]
		cards.append({"id": id, "title": r["name"], "tag": "Anting-anting", "body": r["blurb"], "icon": r["icon"], "color": Color(1.0, 0.6, 0.9), "tier": 2})
	return cards


func _offer_chaos() -> void:
	var cards: Array = []
	var relic := Run3D.relic_choices(1)
	if not relic.is_empty():
		cards.append_array(_relic_cards(relic))
	var deities := Run3D.deities_with_boons()
	deities.shuffle()
	for d in deities.slice(0, 2):
		cards.append_array(_boon_cards(Run3D.boon_choices(d, 1)))
	cards.append({"id": "double", "title": "Dobleng Lakas", "tag": "Kaguluhan", "body": "Two level-ups right now.", "icon": "plus", "color": Color(0.5, 0.95, 1.0), "tier": 2})
	menu.open("The Kaguluhan Gate rewards you", "Pick one wild prize.", cards, func(id: String) -> void:
		if id == "double":
			_level_up(2)
		elif id in Data3D.RELICS:
			Run3D.add_relic(id)
		else:
			Run3D.boons[id] = true
		hero.recalc()
		_after_menus(_open_doors))


func _open_store() -> void:
	_stock = []
	var deity := Run3D.deities_with_boons()
	if not deity.is_empty():
		var boon := Run3D.boon_choices(deity[randi() % deity.size()], 1)
		if not boon.is_empty():
			_stock.append({"id": boon[0], "price": 70})
	var relic := Run3D.relic_choices(1)
	if not relic.is_empty():
		_stock.append({"id": relic[0], "price": 130})
	_stock.append({"id": "heal", "price": 35})
	_stock.append({"id": "level", "price": 50})
	_stock.append({"id": "rerolls", "price": 30})
	_show_store()


func _show_store() -> void:
	menu.open("Sari-sari Store", "You have %d ginto." % Run3D.ginto, _store_cards(), _on_store_pick, true)
	menu.add_button("Leave the store", func() -> void:
		menu.close()
		_open_doors())


func _store_cards() -> Array:
	var cards: Array = []
	for item in _stock:
		var id: String = item["id"]
		var price: int = item["price"]
		var card: Dictionary
		if id in Data3D.BOONS:
			card = _boon_cards([id])[0]
		elif id in Data3D.RELICS:
			card = _relic_cards([id])[0]
		elif id == "heal":
			card = {"title": "Tinola", "body": "Heal 40% of your HP.", "icon": "heart", "color": Color(1.0, 0.4, 0.45)}
		elif id == "level":
			card = {"title": "Bote ng Lakas", "body": "One level-up.", "icon": "plus", "color": Color(0.5, 0.95, 1.0)}
		else:
			card = {"title": "Barya", "body": "+2 rerolls for level-up choices.", "icon": "coin", "color": Color(1.0, 0.85, 0.3)}
		card["id"] = id
		card["tag"] = "Sold" if item.get("sold", false) else "%d ginto" % price
		card["locked"] = item.get("sold", false) or Run3D.ginto < price
		cards.append(card)
	return cards


func _on_store_pick(id: String) -> void:
	for item in _stock:
		if item["id"] != id or item.get("sold", false) or Run3D.ginto < item["price"]:
			continue
		Run3D.ginto -= item["price"]
		item["sold"] = true
		match id:
			"heal":
				hero.heal(hero.max_health * 0.4)
			"level":
				menu.close()
				_level_up(1)
				_after_menus(_show_store)
				return
			"rerolls":
				Run3D.rerolls += 2
			_:
				if id in Data3D.RELICS:
					Run3D.add_relic(id)
				else:
					Run3D.boons[id] = true
				hero.recalc()
	menu._subtitle.text = "You have %d ginto." % Run3D.ginto
	menu.refresh_cards(_store_cards())


func _open_spring() -> void:
	var cards := [
		{"id": "drink", "title": "Drink", "tag": "Bukal", "body": "Heal 60% of your HP.", "icon": "drop", "color": Color(0.45, 0.95, 0.85)},
		{"id": "bathe", "title": "Bathe", "tag": "Bukal", "body": "+20 max HP for the rest of the run.", "icon": "heart", "color": Color(1.0, 0.5, 0.55)},
		{"id": "pray", "title": "Pray", "tag": "Bukal", "body": "A level-up and 30 ginto.", "icon": "plus", "color": Color(0.5, 0.95, 1.0)},
	]
	menu.open("A quiet spring", "Rest a moment. Choose one blessing.", cards, func(id: String) -> void:
		match id:
			"drink":
				hero.heal(hero.max_health * 0.6)
			"bathe":
				Run3D.bonus_hp += 20.0
				hero.recalc()
			"pray":
				Run3D.ginto += Run3D.ginto_gain(30)
				_level_up(1)
		_after_menus(_open_doors))


func _open_doors() -> void:
	if state != "reward":
		return
	var list := Run3D.make_doors()
	if list.is_empty():
		_win()
		return
	state = "doors"
	var count := list.size()
	for i in count:
		var x := (i - (count - 1) / 2.0) * 5.5
		var at := Vector3(x, 0, -world.ARENA_RADIUS + 3.0)
		_build_door(at, list[i])
		doors.append([list[i], at])
	banner("Choose your path: walk into a door", 2.5)


func _build_door(at: Vector3, door: Dictionary) -> void:
	var color := door_color(door)
	var stone := Look3D.flat(Color(0.4, 0.38, 0.36), 0.04)
	for side in [-1.0, 1.0]:
		var post := MeshInstance3D.new()
		var box := BoxMesh.new()
		box.size = Vector3(0.5, 3.4, 0.6)
		post.mesh = box
		post.material_override = stone
		post.position = at + Vector3(side * 1.3, 1.7, 0)
		add_child(post)
		world.obstacles.append([at + Vector3(side * 1.3, 0, 0), 0.4])
	var top := MeshInstance3D.new()
	var lintel := BoxMesh.new()
	lintel.size = Vector3(3.4, 0.5, 0.7)
	top.mesh = lintel
	top.material_override = Look3D.flat(Color(0.75, 0.55, 0.25), 0.03, 0.5)
	top.position = at + Vector3(0, 3.5, 0)
	add_child(top)
	var portal := MeshInstance3D.new()
	var quad := QuadMesh.new()
	quad.size = Vector2(2.1, 3.2)
	portal.mesh = quad
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.albedo_color = Color(color, 0.55)
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	portal.material_override = mat
	portal.position = at + Vector3(0, 1.65, 0)
	add_child(portal)
	var light := OmniLight3D.new()
	light.light_color = color
	light.light_energy = 1.4
	light.omni_range = 5.0
	light.position = at + Vector3(0, 1.6, 1.0)
	add_child(light)


func door_color(door: Dictionary) -> Color:
	if door["kind"] == "boss":
		return Color(1.0, 0.25, 0.25)
	if door["reward"] == "boon":
		return Data3D.DEITIES[door["deity"]]["color"]
	return Data3D.REWARDS[door["reward"]].get("color", Color(1, 0.85, 0.5))


func door_icon(door: Dictionary) -> String:
	if door["kind"] == "boss":
		return "skull"
	if door["reward"] == "boon":
		return Data3D.DEITIES[door["deity"]]["icon"]
	return Data3D.REWARDS[door["reward"]]["icon"]


func door_label(door: Dictionary) -> String:
	if door["kind"] == "boss":
		return "BOSS: " + Data3D.ACTS[Run3D.act]["boss_name"]
	if door["reward"] == "boon":
		return "%s's Boon" % Data3D.DEITIES[door["deity"]]["name"]
	return Data3D.REWARDS[door["reward"]]["name"]


func door_sublabel(door: Dictionary) -> String:
	var parts: Array = []
	match door["kind"]:
		"elite":
			parts.append("Elite")
		"survive":
			parts.append("Survive")
	if door.get("twist", "") != "":
		parts.append(Data3D.TWISTS[door["twist"]]["name"])
	return "  ·  ".join(parts)


func _check_doors() -> void:
	for d in doors:
		var at: Vector3 = d[1]
		if hero.global_position.distance_to(at + Vector3(0, 0, 0.6)) < 1.4:
			state = "leaving"
			Fx.play("door")
			Run3D.health = hero.health
			Run3D.enter(d[0])
			_change(SCENE)
			return


# --- Levels ------------------------------------------------------------------

func gain_xp(amount: float) -> void:
	if hero.dead:
		return
	Run3D.xp += int(ceil(amount * hero.xp_mult))
	var levels := 0
	while Run3D.xp >= Run3D.xp_needed():
		Run3D.xp -= Run3D.xp_needed()
		Run3D.level += 1
		levels += 1
	if levels > 0:
		_level_up(levels)


func _level_up(count: int) -> void:
	_pending_levels += count
	Fx.play("levelup")
	hit_area(hero.global_position, 3.0, 0.0, Color(0.5, 0.95, 1.0), true, "enemy")
	if not menu.is_open():
		_show_level_menu()


func _show_level_menu() -> void:
	if _pending_levels <= 0:
		return
	hero.play_action(&"Cheer", 1.6)
	var ids := Run3D.level_choices(4 if Run3D.has("balintataw") else 3)
	menu.open("Level up!", "Pick one. Weapons fire on their own; blessings make you stronger.", _level_cards(ids), _on_level_pick)
	if Run3D.rerolls > 0:
		menu.add_button("Reroll (%d left)" % Run3D.rerolls, func() -> void:
			Run3D.rerolls -= 1
			menu.close()
			_show_level_menu())


func _level_cards(ids: Array) -> Array:
	var cards: Array = []
	for id in ids:
		var l := Run3D.lvl(id)
		if id in Data3D.WEAPONS:
			var w: Dictionary = Data3D.WEAPONS[id]
			cards.append({"id": id, "title": w["name"], "tag": "New weapon" if l == 0 else "Weapon  Lv %d > %d" % [l, l + 1],
				"body": w["blurb"] if l == 0 else w["per_level"], "icon": w["icon"], "color": w["color"], "tier": 1 if l == 0 else 0})
		elif id in Data3D.PASSIVES:
			var p: Dictionary = Data3D.PASSIVES[id]
			cards.append({"id": id, "title": p["name"], "tag": "Blessing  Lv %d > %d" % [l, l + 1], "body": p["blurb"], "icon": p["icon"], "color": p["color"]})
		else:
			cards.append({"id": id, "title": "Tinola", "tag": "Everything is maxed", "body": "Heal 30% of your HP.", "icon": "heart", "color": Color(1.0, 0.4, 0.45)})
	return cards


func _on_level_pick(id: String) -> void:
	_pending_levels -= 1
	if id == "heal_card":
		hero.heal(hero.max_health * 0.3)
	else:
		Run3D.take_level_choice(id)
	hero.recalc()
	if _pending_levels > 0:
		_show_level_menu.call_deferred()


# --- Endings -----------------------------------------------------------------

func _on_hero_died() -> void:
	state = "dead"
	fighting = false
	_later(1.6, func() -> void: _results(false))


func _win() -> void:
	state = "won"
	Run3D.won = true
	_results(true)


func _results(won: bool) -> void:
	Fx.play("victory" if won else "defeat")
	var diwa := Run3D.diwa_earned()
	SaveData.diwa += diwa
	SaveData.save_game()
	var t := int(Run3D.time)
	var news := _update_records(won)
	var lines := "%s  -  %d:%02d  -  %d foes slain  -  %d rooms  -  Level %d\n+%d Diwa (spend it at Bathala's shrine)" % [
		Data3D.HEROES[Run3D.hero_id]["name"], t / 60, t % 60, Run3D.kills, Run3D.rooms_cleared, Run3D.level, diwa]
	lines += "\n" + ("New record: " + ", ".join(news) + "!" if not news.is_empty() else _records_line())
	Run3D.end()
	var cards: Array = []
	for id in Run3D.boons.keys().slice(0, 3):
		cards.append_array(_boon_cards([id]))
	for id in Run3D.relics.slice(0, 2):
		cards.append_array(_relic_cards([id]))
	menu.open("Victory! The night is saved." if won else "Defeated in Act %d" % (Run3D.act + 1), lines, cards, func(_id: String) -> void: pass, true)
	for c in menu._cards:
		(c[0] as ChoiceCard).disabled = true
	menu.add_button("New run", func() -> void:
		menu.close()
		_change(SCENE))
	menu.add_button("Title", _to_title)


## Saves personal bests; returns what was beaten this run.
func _update_records(won: bool) -> Array[String]:
	var r := SaveData.records
	var news: Array[String] = []
	r["runs"] = int(r.get("runs", 0)) + 1
	if won:
		r["wins"] = int(r.get("wins", 0)) + 1
		if Run3D.time < float(r.get("best_time", 1e9)):
			if r.has("best_time"):
				news.append("fastest win")
			r["best_time"] = Run3D.time
	var rooms := Run3D.act * (Data3D.ROOMS_PER_ACT + 1) + Run3D.room + (1 if won else 0)
	if rooms > int(r.get("best_rooms", 0)):
		if r.has("best_rooms"):
			news.append("furthest room")
		r["best_rooms"] = rooms
	if Run3D.kills > int(r.get("best_kills", 0)):
		if r.has("best_kills"):
			news.append("most foes slain")
		r["best_kills"] = Run3D.kills
	SaveData.save_game()
	return news


func _records_line() -> String:
	var r := SaveData.records
	var text := "Best: room %d of 15  -  %d foes" % [int(r.get("best_rooms", 0)), int(r.get("best_kills", 0))]
	if r.has("best_time"):
		var b := int(r["best_time"])
		text += "  -  fastest win %d:%02d" % [b / 60, b % 60]
	return text + "  -  %d wins in %d runs" % [int(r.get("wins", 0)), int(r.get("runs", 0))]


func _to_title() -> void:
	Run3D.end()
	menu.close()
	_change(TITLE_SCENE)


func _change(path: String) -> void:
	get_tree().paused = false
	Fx.change_scene(path)


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("pause") and not menu.is_open() and state not in ["setup", "dead", "won"]:
		menu.open("Paused", "Act %d, room %d. Your run is kept while you rest." % [Run3D.act + 1, Run3D.room + 1], [], func(_id: String) -> void: pass, true)
		menu.add_button("Resume", menu.close)
		menu.add_button("Give up", func() -> void:
			menu.close()
			hero.dead = true
			hero.play_solo(&"Death_A")
			_on_hero_died())
		menu.add_button("Title", _to_title)
		get_viewport().set_input_as_handled()


# --- Combat helpers used by actors -------------------------------------------

func keep_inside(at: Vector3, r: float) -> Vector3:
	return world.keep_inside(at, r)


func separation(enemy: Corrupted3D) -> Vector3:
	var push := Vector3.ZERO
	for other in enemies:
		if other == enemy or other.dead:
			continue
		var gap := enemy.global_position - other.global_position
		var min_gap := enemy.radius + other.radius + 0.15
		var d := gap.length()
		if d < min_gap and d > 0.001:
			push += gap / d * (min_gap - d) / min_gap
	return push


func nearest_enemy(at: Vector3, max_range: float) -> Corrupted3D:
	var best: Corrupted3D = null
	var best_d := max_range
	for e in enemies:
		if e.dead or not e.targetable():
			continue
		var d := e.global_position.distance_to(at)
		if d < best_d:
			best_d = d
			best = e
	return best


func random_enemy() -> Corrupted3D:
	var live: Array = []
	for e in enemies:
		if not e.dead and e.targetable():
			live.append(e)
	return null if live.is_empty() else live[randi() % live.size()]


func enemies_near(at: Vector3, reach: float, limit: int) -> Array:
	var out: Array = []
	for e in enemies:
		if e.dead or not e.targetable():
			continue
		var gap := e.global_position - at
		gap.y = 0.0
		if gap.length() < reach + e.radius:
			out.append(e)
			if out.size() >= limit:
				break
	return out


## The one place damage to foes happens: multipliers, crits and boon effects.
func damage_enemy(foe: Corrupted3D, amount: float, push: Vector3, source: String, effects := true) -> void:
	if foe == null or foe.dead or amount <= 0.0:
		return
	var crit := false
	if source != "burn":
		amount *= hero.damage_mult()
		if randf() < hero.crit:
			crit = true
			amount *= 3.0 if Run3D.has("buwaya") else 2.0
	var b := Run3D.boons
	if effects and source != "burn":
		if b.has("sunfire"):
			foe.ignite(amount * 0.3 + 3.0)
		if b.has("moonlit"):
			foe.chill(2.0)
		if b.has("tidal"):
			push *= 2.2
		if b.has("steam") and foe.is_burning() and push.length() > 0.5:
			_blast(foe.global_position, 2.2, amount * 0.5, Color(0.9, 0.95, 1.0))
		if b.has("riptide") and push.length() > 0.5:
			for other in enemies_near(foe.global_position, 1.3, 3):
				if other != foe:
					damage_enemy(other, amount * 0.4, push * 0.5, "riptide", false)
		if b.has("stormcall") and source != "chain":
			var jumps := 2 + (3 if b.has("starfall") else 0)
			var from := foe
			var hit := {foe.get_instance_id(): true}
			for i in jumps:
				var next: Corrupted3D = null
				var best := 6.0
				for e in enemies:
					if e.dead or hit.has(e.get_instance_id()):
						continue
					var d := e.global_position.distance_to(from.global_position)
					if d < best:
						best = d
						next = e
				if next == null:
					break
				hit[next.get_instance_id()] = true
				_bolt(from.global_position + Vector3.UP, next.global_position + Vector3.UP, Color(1.0, 0.95, 0.5))
				if b.has("starfall"):
					next.chill(2.0)
				damage_enemy(next, amount * 0.45 / hero.damage_mult(), Vector3.ZERO, "chain", false)
				from = next
	# A bungisngis blocks hits from the front (grey numbers).
	var guard := foe.guard_mult()
	amount *= guard
	foe.take_hit(amount, push)
	if source != "burn":
		Fx.play("hit", 0.15, -9.0)
	var color := Color(1.0, 0.92, 0.8)
	if crit:
		color = Color(1.0, 0.85, 0.2)
	elif source == "burn":
		color = Color(1.0, 0.55, 0.2)
	elif source == "chain":
		color = Color(1.0, 1.0, 0.6)
	if guard < 1.0:
		color = Color(0.6, 0.65, 0.75)
	damage_number(foe.global_position + Vector3.UP * (2.0 * foe._hp_mult), int(round(amount)), color, crit)


func hit_area(at: Vector3, reach: float, damage: float, color: Color, big_ring: bool, source: String, stun := 0.0) -> void:
	var ring := _ring(at, reach, color)
	var tween := ring.create_tween()
	var mat := ring.material_override as ShaderMaterial
	tween.tween_method(func(v: float) -> void: mat.set_shader_parameter("progress", v), 0.1, 1.0, 0.28 if big_ring else 0.18).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
	tween.parallel().tween_method(func(v: float) -> void: mat.set_shader_parameter("alpha", v), 1.0, 0.0, 0.4 if big_ring else 0.25)
	tween.tween_callback(ring.queue_free)
	if big_ring:
		_dust(at, reach, color)
		if source in ["main", "special"]:
			Fx.play("stomp", 0.1, -5.0)
	if damage <= 0.0 or source == "enemy":
		return
	var hit := false
	for foe in enemies_near(at, reach, 200):
		var push: Vector3 = foe.global_position - at
		push.y = 0.0
		damage_enemy(foe, damage, push.normalized() * 2.5, source)
		if stun > 0.0:
			foe.stun(stun)
		hit = true
	if hit and big_ring:
		shake(0.15)
		_hitstop()


func hit_cone(at: Vector3, dir: Vector3, reach: float, angle_deg: float, damage: float, color: Color, knock_power := 1.0) -> void:
	_slash_fx(at, dir, reach, angle_deg, color)
	var half := deg_to_rad(angle_deg) / 2.0
	for foe in enemies_near(at, reach, 200):
		var gap: Vector3 = foe.global_position - at
		gap.y = 0.0
		if gap.length() < 0.8 or absf(dir.signed_angle_to(gap.normalized(), Vector3.UP)) <= half:
			damage_enemy(foe, damage, gap.normalized() * 2.0 * knock_power, "main")


func hit_hero_area(at: Vector3, reach: float, damage: float) -> void:
	if not hero.dead and hero.global_position.distance_to(at) < reach + hero.radius:
		hero.hurt(damage, at)


func shoot(from: Vector3, dir: Vector3, speed: float, damage: float, color: Color, pierce: int, hostile: bool, size := 0.3, spear := false) -> void:
	var node := MeshInstance3D.new()
	if spear:
		var capsule := CapsuleMesh.new()
		capsule.radius = 0.08
		capsule.height = 1.4
		capsule.radial_segments = 6
		capsule.rings = 2
		node.mesh = capsule
		node.material_override = Look3D.flat(color, 0.02, 0.6)
	else:
		var sphere := SphereMesh.new()
		sphere.radius = size
		sphere.height = size * 2.0
		sphere.radial_segments = 10
		sphere.rings = 5
		node.mesh = sphere
		node.material_override = _glow_mat(color, 3.0)
		var halo := MeshInstance3D.new()
		var halo_mesh := SphereMesh.new()
		halo_mesh.radius = size * 1.9
		halo_mesh.height = size * 3.8
		halo_mesh.radial_segments = 8
		halo_mesh.rings = 4
		halo.mesh = halo_mesh
		halo.material_override = _glow_mat(Color(color, 0.25), 1.0)
		node.add_child(halo)
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.position = from
	add_child(node)
	if spear:
		node.look_at(from + dir, Vector3.UP)
		node.rotate_object_local(Vector3.RIGHT, PI / 2.0)
	_shots.append([node, dir * speed, damage, hostile, pierce, {}, 4.0, size])
	Fx.play("shoot", 0.12, -12.0 if not hostile else -10.0)


func _glow_mat(color: Color, energy: float) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.albedo_color = Color(color.r * energy * 0.5, color.g * energy * 0.5, color.b * energy * 0.5, color.a)
	return mat


func _update_shots(delta: float) -> void:
	for shot in _shots.duplicate():
		var node: MeshInstance3D = shot[0]
		shot[6] -= delta
		var at: Vector3 = node.position + shot[1] * delta
		node.position = at
		var flat := Vector2(at.x, at.z)
		var gone: bool = shot[6] <= 0.0 or flat.length() > world.ARENA_RADIUS + 1.0
		if shot[3]:
			if not hero.dead and Vector2(hero.global_position.x, hero.global_position.z).distance_to(flat) < hero.radius + shot[7]:
				hero.hurt(shot[2], at)
				gone = true
		elif fighting:
			for foe in enemies_near(Vector3(at.x, 0, at.z), shot[7] + 0.2, 4):
				var key: int = foe.get_instance_id()
				if shot[5].has(key):
					continue
				shot[5][key] = true
				damage_enemy(foe, shot[2], (shot[1] as Vector3).normalized() * 1.2, "shot")
				shot[4] -= 1
				if shot[4] < 0:
					gone = true
					break
		if gone:
			_shots.erase(shot)
			node.queue_free()


func lightning(foe: Corrupted3D, damage: float) -> void:
	if foe == null or foe.dead:
		return
	_bolt(foe.global_position + Vector3(randf_range(-1, 1), 12, randf_range(-1, 1)), foe.global_position, Color(1.0, 0.95, 0.55))
	Fx.play("zap", 0.15, -7.0)
	damage_enemy(foe, damage, Vector3.ZERO, "lightning")


func chain_burst(at: Vector3, reach: float, damage: float) -> void:
	_ring_flash(at, reach, Color(1.0, 0.95, 0.5))
	for foe in enemies_near(at, reach, 8):
		_bolt(at + Vector3.UP, foe.global_position + Vector3.UP, Color(1.0, 0.95, 0.5))
		damage_enemy(foe, damage, Vector3.ZERO, "chain")


func undertow(at: Vector3, reach: float, damage: float) -> void:
	_ring_flash(at, reach, Color(0.35, 0.8, 1.0))
	for foe in enemies_near(at, reach, 40):
		var pull: Vector3 = at - foe.global_position
		pull.y = 0.0
		foe.knock(pull * 0.5)
		damage_enemy(foe, damage, Vector3.ZERO, "undertow")
		if Run3D.boons.has("thunderstorm"):
			lightning(foe, damage)


func bounce(from: Vector3, bounces: int, damage: float) -> void:
	var ball := MeshInstance3D.new()
	var sphere := SphereMesh.new()
	sphere.radius = 0.22
	sphere.height = 0.44
	ball.mesh = sphere
	ball.material_override = Look3D.flat(Color(0.85, 0.65, 0.35), 0.02, 0.5)
	ball.position = from
	add_child(ball)
	var hit := {}
	var at := from
	for i in bounces:
		var next: Corrupted3D = null
		var best := 9.0
		for e in enemies:
			if e.dead or not e.targetable() or hit.has(e.get_instance_id()):
				continue
			var d := e.global_position.distance_to(at)
			if d < best:
				best = d
				next = e
		if next == null:
			break
		hit[next.get_instance_id()] = true
		var target := next.global_position + Vector3.UP
		var tween := ball.create_tween()
		tween.tween_property(ball, "position", target, 0.12)
		await tween.finished
		if not is_instance_valid(ball):
			return
		if is_instance_valid(next) and not next.dead:
			damage_enemy(next, damage, (target - at).normalized() * 1.5, "weapon")
		at = target
	if is_instance_valid(ball):
		ball.queue_free()


func meteor(at: Vector3, reach: float, damage: float, delay: float, hostile: bool, color := Color(1.0, 0.5, 0.2)) -> void:
	var mark := telegraph_at(at, reach, Color(1.0, 0.2, 0.2) if hostile else Color(color, 0.8))
	var mat := mark.material_override as ShaderMaterial
	var tween := mark.create_tween()
	tween.tween_method(func(v: float) -> void: mat.set_shader_parameter("progress", v), 0.0, 1.0, delay)
	var rock := MeshInstance3D.new()
	var sphere := SphereMesh.new()
	sphere.radius = 0.35
	sphere.height = 0.7
	rock.mesh = sphere
	rock.material_override = _glow_mat(color, 3.0)
	rock.position = at + Vector3(2, 14, 2)
	rock.visible = false
	add_child(rock)
	await get_tree().create_timer(maxf(0.0, delay - 0.25), false).timeout
	if not is_instance_valid(rock):
		return
	rock.visible = true
	var fall := rock.create_tween()
	fall.tween_property(rock, "position", at, 0.25).set_ease(Tween.EASE_IN)
	await fall.finished
	if is_instance_valid(mark):
		mark.queue_free()
	if not is_instance_valid(rock):
		return
	rock.queue_free()
	Fx.play("explode", 0.15, -8.0)
	hit_area(at, reach, 0.0, color, true, "enemy")
	shake(0.12)
	if hostile:
		hit_hero_area(at, reach, damage)
	for foe in enemies_near(at, reach, 100):
		damage_enemy(foe, damage, Vector3.ZERO, "meteor" if not hostile else "burn", not hostile)


func _blast(at: Vector3, reach: float, damage: float, color: Color) -> void:
	Fx.play("explode", 0.2, -12.0)
	hit_area(at, reach, 0.0, color, false, "enemy")
	for foe in enemies_near(at, reach, 30):
		damage_enemy(foe, damage, Vector3.ZERO, "blast", false)


func on_enemy_died(enemy: Corrupted3D) -> void:
	enemies.erase(enemy)
	Run3D.kills += 1
	Fx.play("kill", 0.15, -8.0)
	hero.add_special(0.15 if enemy.big else 0.035)
	var at := enemy.global_position
	var orbs := 0 if enemy.boss or not enemy.drops else 5 if enemy.elite else 3 if enemy.big else 1
	for i in orbs:
		_drop(at, false)
	var coins := 0
	if enemy.elite:
		coins = 8
	elif enemy.boss:
		coins = 25
	elif Run3D.twist == "goldrush":
		coins = 2
	elif randf() < 0.07:
		coins = 1
	for i in coins:
		_drop(at, true)
	if Run3D.has("aswang"):
		hero.heal(1.0)
	if Run3D.has("lampara"):
		_blast(at, 2.0, 8.0 + 4.0 * Run3D.act, Color(1.0, 0.45, 0.2))
	if Run3D.boons.has("solar_flare") and enemy.is_burning():
		_blast(at, 2.6, 18.0, Color(1.0, 0.6, 0.2))
	if Run3D.twist == "bombers" and not enemy.boss:
		var mark := telegraph_at(at, 1.8, Color(1.0, 0.3, 0.1))
		var mat := mark.material_override as ShaderMaterial
		var tween := mark.create_tween()
		tween.tween_method(func(v: float) -> void: mat.set_shader_parameter("progress", v), 0.0, 1.0, 0.7)
		tween.tween_callback(func() -> void:
			mark.queue_free()
			hit_area(at, 1.8, 0.0, Color(1.0, 0.4, 0.1), false, "enemy")
			hit_hero_area(at, 1.8, 8.0 * Data3D.ACTS[Run3D.act]["dmg"]))
	if enemy.boss:
		shake(1.0)
		banner("%s falls!" % boss_name(), 2.5)


func _drop(at: Vector3, coin: bool) -> void:
	var node := MeshInstance3D.new()
	if coin:
		var cyl := CylinderMesh.new()
		cyl.top_radius = 0.18
		cyl.bottom_radius = 0.18
		cyl.height = 0.05
		node.mesh = cyl
		node.material_override = Look3D.flat(Color(1.0, 0.78, 0.25), 0.015, 0.8)
		node.rotation.x = PI / 2.0
	else:
		var sphere := SphereMesh.new()
		sphere.radius = 0.14
		sphere.height = 0.28
		sphere.radial_segments = 8
		sphere.rings = 4
		node.mesh = sphere
		node.material_override = _glow_mat(Color(0.5, 0.95, 1.0), 2.5)
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	node.position = at + Vector3(randf_range(-0.6, 0.6), 0.6, randf_range(-0.6, 0.6))
	node.set_meta("t", randf() * TAU)
	node.set_meta("fly", false)
	add_child(node)
	if coin:
		_coins.append(node)
	else:
		_wisps.append(node)


func _update_pickups(delta: float) -> void:
	for is_coin in [false, true]:
		var list: Array[Node3D] = _coins if is_coin else _wisps
		for node: Node3D in list.duplicate():
			var t: float = node.get_meta("t") + delta * 3.0
			node.set_meta("t", t)
			var to_hero: Vector3 = hero.global_position + Vector3.UP * 1.0 - node.position
			if to_hero.length() < hero.pickup or node.get_meta("fly"):
				node.set_meta("fly", true)
				node.position += to_hero.normalized() * minf(to_hero.length(), delta * 16.0)
				if to_hero.length() < 0.5:
					list.erase(node)
					node.queue_free()
					if is_coin:
						Run3D.ginto += Run3D.ginto_gain(5)
						Fx.play("coin", 0.1, -8.0)
					else:
						gain_xp(1.0)
						Fx.play("xp", 0.2, -14.0)
			else:
				node.position.y = 0.6 + sin(t) * 0.12
				if is_coin:
					node.rotation.y = t


# --- Visual effects ----------------------------------------------------------

func make_ring(color: Color) -> MeshInstance3D:
	var ring := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(2, 2)
	ring.mesh = plane
	var mat := ShaderMaterial.new()
	mat.shader = RING
	mat.set_shader_parameter("color", color)
	ring.material_override = mat
	ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return ring


func _ring(at: Vector3, reach: float, color: Color) -> MeshInstance3D:
	var ring := make_ring(color)
	ring.position = at + Vector3(0, 0.08, 0)
	ring.scale = Vector3.ONE * reach
	add_child(ring)
	return ring


func _ring_flash(at: Vector3, reach: float, color: Color) -> void:
	hit_area(at, reach, 0.0, color, false, "enemy")


func telegraph(enemy: Node3D, reach: float, color := Color(1.0, 0.15, 0.15)) -> MeshInstance3D:
	var mark := make_ring(color)
	mark.scale = Vector3.ONE * reach
	(mark.material_override as ShaderMaterial).set_shader_parameter("fill", 0.35)
	(mark.material_override as ShaderMaterial).set_shader_parameter("progress", 0.0)
	enemy.add_child(mark)
	mark.position = Vector3(0, 0.06, 0)
	return mark


func telegraph_at(at: Vector3, reach: float, color: Color) -> MeshInstance3D:
	var mark := _ring(at, reach, color)
	(mark.material_override as ShaderMaterial).set_shader_parameter("fill", 0.35)
	(mark.material_override as ShaderMaterial).set_shader_parameter("progress", 0.0)
	return mark


## A glowing strip on the ground showing where a lunge or charge will go.
func telegraph_line(from: Vector3, dir: Vector3, length: float, width: float) -> MeshInstance3D:
	var strip := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(width * 2.0, length)
	strip.mesh = plane
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.albedo_color = Color(1.0, 0.15, 0.15, 0.45)
	mat.disable_fog = true
	strip.material_override = mat
	strip.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(strip)
	strip.global_position = from + dir * (length / 2.0) + Vector3.UP * 0.07
	strip.rotation.y = atan2(dir.x, dir.z)
	var life := strip.create_tween()
	life.tween_interval(1.4)
	life.tween_callback(strip.queue_free)
	# Return a hidden ring child, so callers can set "progress" and free it.
	var dummy := ShaderMaterial.new()
	dummy.shader = RING
	var holder := MeshInstance3D.new()
	holder.material_override = dummy
	holder.visible = false
	strip.add_child(holder)
	return holder


func _bolt(a: Vector3, b: Vector3, color: Color) -> void:
	var holder := Node3D.new()
	add_child(holder)
	var points: Array[Vector3] = [a]
	var steps := 6
	for i in range(1, steps):
		var t := float(i) / steps
		points.append(a.lerp(b, t) + Vector3(randf_range(-0.4, 0.4), randf_range(-0.2, 0.2), randf_range(-0.4, 0.4)))
	points.append(b)
	var mat := _glow_mat(color, 3.5)
	for i in points.size() - 1:
		var seg := MeshInstance3D.new()
		var box := BoxMesh.new()
		var length := points[i].distance_to(points[i + 1])
		box.size = Vector3(0.09, 0.09, length)
		seg.mesh = box
		seg.material_override = mat
		seg.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		holder.add_child(seg)
		seg.global_position = (points[i] + points[i + 1]) / 2.0
		if points[i].distance_to(points[i + 1]) > 0.01:
			seg.look_at(points[i + 1], Vector3.UP if absf((points[i + 1] - points[i]).normalized().y) < 0.99 else Vector3.RIGHT)
	var tween := holder.create_tween()
	tween.tween_interval(0.12)
	tween.tween_callback(holder.queue_free)


func _slash_fx(at: Vector3, dir: Vector3, reach: float, angle_deg: float, color: Color) -> void:
	var arc := MeshInstance3D.new()
	var mesh := ImmediateMesh.new()
	arc.mesh = mesh
	var half := deg_to_rad(angle_deg) / 2.0
	var base := atan2(dir.x, dir.z)
	mesh.surface_begin(Mesh.PRIMITIVE_TRIANGLES)
	var steps := 14
	for i in steps:
		var a0 := base - half + (half * 2.0) * i / steps
		var a1 := base - half + (half * 2.0) * (i + 1) / steps
		var inner := reach * 0.55
		var p0 := Vector3(sin(a0), 0, cos(a0))
		var p1 := Vector3(sin(a1), 0, cos(a1))
		var fade0 := float(i) / steps
		var fade1 := float(i + 1) / steps
		mesh.surface_set_color(Color(color, 0.0))
		mesh.surface_add_vertex(p0 * inner)
		mesh.surface_set_color(Color(color, 0.8 * fade0))
		mesh.surface_add_vertex(p0 * reach)
		mesh.surface_set_color(Color(color, 0.8 * fade1))
		mesh.surface_add_vertex(p1 * reach)
		mesh.surface_set_color(Color(color, 0.0))
		mesh.surface_add_vertex(p0 * inner)
		mesh.surface_set_color(Color(color, 0.8 * fade1))
		mesh.surface_add_vertex(p1 * reach)
		mesh.surface_set_color(Color(color, 0.0))
		mesh.surface_add_vertex(p1 * inner)
	mesh.surface_end()
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.vertex_color_use_as_albedo = true
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mat.disable_fog = true
	arc.material_override = mat
	arc.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	arc.position = at + Vector3.UP * 0.9
	add_child(arc)
	var tween := arc.create_tween()
	tween.tween_property(arc, "scale", Vector3(1.08, 1, 1.08), 0.16)
	tween.parallel().tween_property(mat, "albedo_color:a", 0.0, 0.16)
	tween.tween_callback(arc.queue_free)


func _dust(at: Vector3, reach: float, color: Color) -> void:
	var dust := CPUParticles3D.new()
	dust.one_shot = true
	dust.emitting = true
	dust.amount = 18
	dust.lifetime = 0.6
	dust.explosiveness = 1.0
	dust.direction = Vector3.UP
	dust.spread = 80.0
	dust.initial_velocity_min = reach * 0.6
	dust.initial_velocity_max = reach * 1.2
	dust.gravity = Vector3(0, -6, 0)
	dust.damping_min = 2.0
	dust.damping_max = 4.0
	var mesh := SphereMesh.new()
	mesh.radius = 0.09
	mesh.height = 0.18
	mesh.radial_segments = 6
	mesh.rings = 3
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = color.lerp(Color(0.9, 0.85, 0.75), 0.4)
	mesh.material = mat
	dust.mesh = mesh
	dust.position = at + Vector3.UP * 0.2
	add_child(dust)
	get_tree().create_timer(1.0, false).timeout.connect(dust.queue_free)


func dash_puff(at: Vector3) -> void:
	_dust(at, 1.0, Color(0.85, 0.8, 0.7))


func burn_puff(at: Vector3) -> void:
	if randf() < 0.5:
		_dust(at + Vector3.UP * 0.8, 0.4, Color(1.0, 0.5, 0.15))


func _hitstop() -> void:
	if Engine.time_scale < 1.0:
		return
	Engine.time_scale = 0.1
	await get_tree().create_timer(0.04, true, false, true).timeout
	Engine.time_scale = 1.0


func shake(amount: float) -> void:
	if SaveData.screen_shake:
		_shake = maxf(_shake, amount)


func _place_camera(delta: float) -> void:
	if hero == null:
		return
	var offset := Vector3(0, 21.0, 14.0)
	_look_ahead = _look_ahead.lerp(hero._move * 1.6, minf(1.0, delta * 3.0))
	var target := hero.global_position + offset + _look_ahead
	_camera.global_position = _camera.global_position.lerp(target, minf(1.0, delta * 6.0))
	_shake = maxf(0.0, _shake - delta * 1.5)
	var jitter := Vector3(randf_range(-1, 1), randf_range(-1, 1), 0) * _shake * 0.5
	_camera.look_at_from_position(_camera.global_position + jitter, _camera.global_position + jitter - offset, Vector3.UP)


func damage_number(at: Vector3, amount: int, color: Color, big := false) -> void:
	if amount <= 0 or _numbers > 45:
		return
	_numbers += 1
	var label := Label3D.new()
	label.text = str(amount)
	label.font = _num_font
	label.font_size = 84 if big else 60
	label.outline_size = 14
	label.outline_modulate = Color(0, 0, 0, 0.85)
	label.modulate = color
	label.pixel_size = 0.009
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.no_depth_test = true
	label.position = at + Vector3(randf_range(-0.3, 0.3), 0, 0)
	add_child(label)
	var tween := label.create_tween()
	tween.tween_property(label, "position:y", at.y + 1.0, 0.6).set_ease(Tween.EASE_OUT)
	tween.parallel().tween_property(label, "modulate:a", 0.0, 0.6).set_delay(0.25)
	tween.tween_callback(func() -> void:
		_numbers -= 1
		label.queue_free())


func banner(text: String, seconds := 2.5) -> void:
	_banner.text = text
	_banner_left = seconds


func _later(seconds: float, what: Callable) -> void:
	get_tree().create_timer(seconds, false).timeout.connect(_run_later.bind(what))


func _run_later(what: Callable) -> void:
	if is_inside_tree() and what.is_valid():
		what.call()


func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	_hud = Hud3D.new()
	_hud.room = self
	_hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(_hud)
	_banner = Label.new()
	_banner.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	_banner.offset_top = 110
	_banner.offset_left = -520
	_banner.offset_right = 520
	_banner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_banner.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_banner.add_theme_font_override("font", _font)
	_banner.add_theme_font_size_override("font_size", 30)
	_banner.add_theme_color_override("font_color", Color(1.0, 0.88, 0.6))
	_banner.add_theme_color_override("font_outline_color", Color(0, 0, 0))
	_banner.add_theme_constant_override("outline_size", 8)
	layer.add_child(_banner)


func hint_alpha() -> float:
	return clampf(_hint_left, 0.0, 1.0)


func camera() -> Camera3D:
	return _camera
