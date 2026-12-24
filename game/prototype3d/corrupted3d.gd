# Author: Karl Bien Madrid
class_name Corrupted3D
extends Actor3D
## A corrupted foe (CC0 skeletons standing in for Karl's Evil creatures).
## Each kind has one clear job in a fight (see ROLES), so a wave reads at a
## glance and asks for a different move:
##   minion (chases, chops), rogue (short lunge), mage (keeps away, shoots),
##   warrior (brute, heavy chop), tiyanak (splits in two when slain),
##   kabayo (corrupted tikbalang: long telegraphed charge), liyab (wandering
##   flame: runs in and bursts after a crimson ring fills), bungisngis
##   (shielded giant: blocks hits from the front until its guard breaks),
##   mambabarang (insect sorcerer: heals and hastens nearby foes), nuno
##   (mound dweller: burrows and erupts under you after a ground ring).
## Golden champions are tougher and roll affixes (AFFIXES), shown above them.
## Bosses (kalansay, mangkukulam, hari) cycle telegraphed patterns and change
## phase at half health: a roar, a crimson tint, and new patterns.
## Every attack is telegraphed on the ground for at least MIN_TELEGRAPH s.

const MIN_TELEGRAPH := 0.6
const BOSSES := ["kalansay", "mangkukulam", "hari"]
const MODELS := {
	"minion": "Skeleton_Minion", "rogue": "Skeleton_Rogue", "mage": "Skeleton_Mage", "warrior": "Skeleton_Warrior",
	"tiyanak": "Skeleton_Minion", "tiyanak_spawn": "Skeleton_Minion", "kabayo": "Skeleton_Rogue",
	"liyab": "Skeleton_Minion", "bungisngis": "Skeleton_Warrior", "mambabarang": "Skeleton_Mage", "nuno": "Skeleton_Minion",
	"kalansay": "Skeleton_Warrior", "mangkukulam": "Skeleton_Mage", "hari": "Skeleton_Warrior",
}
const STATS := { # hp, speed, damage, radius, scale
	"minion": [24.0, 3.7, 10.0, 0.45, 1.0],
	"rogue": [30.0, 4.7, 13.0, 0.45, 1.0],
	"mage": [28.0, 2.9, 12.0, 0.45, 1.0],
	"warrior": [100.0, 2.6, 22.0, 0.8, 1.35],
	"tiyanak": [22.0, 4.1, 9.0, 0.4, 0.8],
	"tiyanak_spawn": [7.0, 5.3, 6.0, 0.3, 0.55],
	"kabayo": [52.0, 3.1, 17.0, 0.55, 1.2],
	"liyab": [14.0, 4.5, 22.0, 0.4, 0.85],
	"bungisngis": [120.0, 2.3, 24.0, 0.8, 1.45],
	"mambabarang": [38.0, 2.8, 8.0, 0.45, 1.0],
	"nuno": [32.0, 3.5, 15.0, 0.45, 0.8],
	"kalansay": [2200.0, 2.8, 22.0, 1.5, 2.6],
	"mangkukulam": [3800.0, 3.0, 20.0, 1.3, 2.4],
	"hari": [11000.0, 3.0, 26.0, 1.6, 2.9],
}
## What each kind is for, and its name in the game (for codex / tooltips).
const ROLES := {
	"minion": ["Kalansay", "Swarmer: chases and chops."],
	"rogue": ["Magnanakaw", "Flanker: a short telegraphed lunge."],
	"mage": ["Mangkukulam na Kalansay", "Ranged: keeps away and shoots."],
	"warrior": ["Mandirigma", "Brute: slow, tough, heavy chop."],
	"tiyanak": ["Tiyanak", "Splitter: bursts into two little ones."],
	"tiyanak_spawn": ["Tiyanak (little)", "Fast and frail."],
	"kabayo": ["Ligaw na Tikbalang", "Charger: dashes along a red strip."],
	"liyab": ["Ligaw na Liyab", "Bomber: runs in, then bursts when its ring fills."],
	"bungisngis": ["Bungisngis", "Guard: blocks from the front; flank it or break its guard."],
	"mambabarang": ["Mambabarang", "Support: heals and hastens nearby foes. Kill it first."],
	"nuno": ["Nuno sa Punso", "Burrower: travels underground, erupts under you."],
}
## Looks per kind: [tint, rim, eyes].
const LOOKS := {
	"tiyanak": [Color(0.55, 0.62, 0.5), Color(1.0, 0.35, 0.2), Color(1.0, 0.3, 0.1)],
	"tiyanak_spawn": [Color(0.6, 0.68, 0.52), Color(1.0, 0.35, 0.2), Color(1.0, 0.3, 0.1)],
	"kabayo": [Color(0.55, 0.38, 0.28), Color(1.0, 0.45, 0.2), Color(1.0, 0.5, 0.1)],
	"liyab": [Color(1.0, 0.55, 0.25), Color(1.0, 0.7, 0.2), Color(1.0, 0.9, 0.3)],
	"bungisngis": [Color(0.42, 0.45, 0.6), Color(0.6, 0.7, 1.0), Color(1.0, 0.15, 0.2)],
	"mambabarang": [Color(0.42, 0.55, 0.35), Color(0.5, 1.0, 0.4), Color(0.5, 1.0, 0.3)],
	"nuno": [Color(0.55, 0.45, 0.32), Color(0.9, 0.7, 0.35), Color(1.0, 0.6, 0.2)],
}
## Golden champion affixes.
const AFFIXES := {
	"hasty": {"name": "Mabilis", "label": "Hasty"},
	"vampiric": {"name": "Uhaw", "label": "Vampiric"},
	"thorny": {"name": "Matinik", "label": "Thorny"},
	"splitting": {"name": "Hati", "label": "Splitting"},
	"fortified": {"name": "Matibay", "label": "Fortified"},
}
## Boss patterns, before and after the phase change at half health.
const PATTERNS := {
	"kalansay": [["slam", "charge", "quake", "slam", "summon", "charge"],
		["quake", "charge", "bonerain", "slam", "summon", "charge", "bonerain"]],
	"mangkukulam": [["ring", "volley", "curse", "blink", "summon", "volley"],
		["spiral", "curse", "volley", "blink", "ring", "summon", "curse"]],
	"hari": [["slam", "charge", "cross", "volley", "summon", "charge"],
		["cross", "starfall", "charge", "ring", "slam", "summon", "starfall", "volley"]],
}

## Active ground warnings, so the test bot (and future AI helpers) can read
## them: {"node": telegraph, "at": Vector3, "r": float} or a line with
## "from", "dir", "len", "w". Stale entries are pruned when read.
static var dangers: Array = []
## Set right before spawn_enemy to tweak the next foe (splits): quick rise,
## health and size multipliers.
static var spawn_mod := {}

var room: Node3D
var hero: Hero3D
var kind := "minion"
var big := false
var boss := false
var elite := false
var affixes: Array[String] = []
## False for split-offs: they drop no XP (so splitting is a threat, not a feast).
var drops := true
var speed := 3.2
var damage := 8.0
var burn_dps := 0.0
var _burn_left := 0.0
var _burn_tick := 0.0
var _slow_left := 0.0
var _stun_left := 0.0
var _haste_left := 0.0
var _state := "spawn"
var _timer := 0.0
var _wind := 1.0
var _attack_cooldown := 0.0
var _telegraph: MeshInstance3D
var _stagger := 0.0
var _death_time := 0.0
var _lunge_dir := Vector3.ZERO
var _target := Vector3.ZERO
var _pattern := 0
var _enraged := false
var _hp_mult := 1.0
var _spawn_total := 0.0
var _touch_left := 0.0
var _base_tint := Color(0.5, 0.46, 0.5)
var _quick := false
var _guard_hp := 0.0
var _guard_broken := 0.0
var _thorn_cd := 0.0
var _thorn_wind := 0.0
var _thorn_mark: MeshInstance3D
var _mound: MeshInstance3D
var _spiral_turn := 0.0
var _spiral_tick := 0.0
var _purged := false


func setup(new_kind: String, is_elite := false, hp_mult := 1.0, dmg_mult := 1.0) -> void:
	kind = new_kind
	elite = is_elite
	boss = kind in BOSSES
	big = boss or kind in ["warrior", "bungisngis"] or elite
	var s: Array = STATS[kind]
	var mod := spawn_mod
	spawn_mod = {}
	_quick = mod.get("quick", false)
	drops = not _quick
	max_health = s[0] * hp_mult * (3.5 if elite else 1.0) * float(mod.get("hp", 1.0))
	speed = s[1] * (1.15 if elite else 1.0) * randf_range(0.92, 1.08)
	damage = s[2] * dmg_mult * (1.3 if elite else 1.0)
	radius = s[3] * (1.25 if elite else 1.0) * float(mod.get("scale", 1.0))
	_hp_mult = s[4] * (1.3 if elite else 1.0) * float(mod.get("scale", 1.0))
	if Run3D.omen == "bagyo":
		speed *= 1.1
	speed *= Meta3D.foe_speed_mult()
	if Run3D.twist == "haste":
		speed *= 1.3
	if elite:
		_roll_affixes()
	if kind == "bungisngis":
		_guard_hp = max_health * 0.35
	health = max_health


func _roll_affixes() -> void:
	var pool: Array = AFFIXES.keys()
	pool.shuffle()
	var count := 1 if Run3D.act == 0 else 2
	for i in count:
		affixes.append(pool[i])
	if has_affix("hasty"):
		speed *= 1.35
	if has_affix("fortified"):
		max_health *= 1.6


func has_affix(id: String) -> bool:
	return affixes.has(id)


func _ready() -> void:
	_base_tint = Color(0.5, 0.46, 0.5)
	var rim := Color(1.0, 0.2, 0.25)
	var eyes := Color(1.0, 0.15, 0.2)
	if LOOKS.has(kind):
		_base_tint = LOOKS[kind][0]
		rim = LOOKS[kind][1]
		eyes = LOOKS[kind][2]
	if elite:
		_base_tint = Color(0.95, 0.75, 0.35)
		rim = Color(1.0, 0.8, 0.3)
		eyes = Color(1.0, 0.85, 0.3)
	elif boss:
		_base_tint = Color(0.42, 0.36, 0.42)
	var scene: PackedScene = load("res://prototype3d/models/%s.glb" % MODELS[kind])
	build_model(scene, _hp_mult, _base_tint, rim, eyes)
	set_shader("corrupt", 0.0 if elite else 1.0 if big else 0.75)
	set_shader("rim_strength", 0.9 if elite else 0.6)
	match kind:
		"warrior", "kalansay":
			_attach("Skeleton_Blade")
		"hari":
			_attach("Skeleton_Axe")
		"mage", "mangkukulam":
			_attach("Skeleton_Staff")
		"rogue", "kabayo":
			_attach("Skeleton_Blade")
		"bungisngis":
			_attach("Skeleton_Axe")
			_attach("shield_round", "handslot_l", Color(0.55, 0.6, 0.8))
		"mambabarang":
			_attach("Skeleton_Staff")
			_attach("spellbook_open", "handslot_l", Color(0.6, 0.9, 0.5))
	_add_kind_props()
	var walk := &"Walking_D_Skeletons" if big else &"Running_C"
	if kind in ["mage", "mambabarang"]:
		walk = &"Walking_B"
	set_run_animation(walk)
	model.rotation.y = randf() * TAU
	if elite:
		_add_affix_label()
	if _quick:
		# Split-offs hop straight into the fight.
		_state = "recover"
		_timer = 0.35
		_attack_cooldown = 0.8
		play_action(&"Jump_Land", 1.4)
		return
	var rise := &"Spawn_Ground_Skeletons" if not boss else &"Skeletons_Awaken_Standing"
	play_solo(rise, 1.6 if not boss else 1.0)
	_timer = player_anim.get_animation(rise).length / (1.6 if not boss else 1.0)
	if boss:
		_attack_cooldown = 1.5
	else:
		# A crimson ring marks where a foe is clawing out of the ground.
		_telegraph = room.telegraph(self, radius + 0.5, Color(0.9, 0.1, 0.2))
		_spawn_total = _timer


func _attach(item: String, slot := "handslot_r", tint := Color(0.8, 0.75, 0.75)) -> void:
	var hand: Node3D = model.find_child(slot, true, false)
	if hand:
		var thing: Node3D = (load("res://prototype3d/models/%s.gltf" % item) as PackedScene).instantiate()
		hand.add_child(thing)
		Look3D.apply_shared(thing, tint, Color(1.0, 0.2, 0.25), 0.03)


## Little extras so each kind has its own silhouette.
func _add_kind_props() -> void:
	match kind:
		"liyab":
			# A flame hovering over its head, and a warm light.
			var flame := _glow_ball(0.32, Color(1.0, 0.55, 0.15), 3.5)
			flame.position = Vector3(0, 2.0 * _hp_mult, 0)
			add_child(flame)
			var light := OmniLight3D.new()
			light.light_color = Color(1.0, 0.55, 0.2)
			light.omni_range = 3.5
			light.light_energy = 1.4
			light.position = Vector3(0, 1.6 * _hp_mult, 0)
			add_child(light)
		"mambabarang":
			# Insects (green motes) circling the sorcerer.
			for i in 3:
				var bug := _glow_ball(0.09, Color(0.5, 1.0, 0.35), 3.0)
				bug.set_meta("phase", TAU * i / 3.0)
				bug.name = "Bug%d" % i
				add_child(bug)
		"kabayo":
			# Long horse ears/horns, riding on the head bone.
			var skel: Skeleton3D = model.find_children("*", "Skeleton3D", true, false)[0]
			var attach := BoneAttachment3D.new()
			attach.bone_name = "head"
			skel.add_child(attach)
			for side in [-1.0, 1.0]:
				var horn := MeshInstance3D.new()
				var cone := CylinderMesh.new()
				cone.top_radius = 0.0
				cone.bottom_radius = 0.08
				cone.height = 0.55
				cone.radial_segments = 6
				horn.mesh = cone
				horn.material_override = Look3D.flat(Color(0.25, 0.15, 0.1), 0.02, 0.5)
				horn.position = Vector3(side * 0.25, 0.85, 0.0)
				horn.rotation.z = -side * 0.5
				attach.add_child(horn)
		"nuno":
			# A pointed earth-cap, and a dirt mound shown while burrowed.
			var cap := MeshInstance3D.new()
			var cone := CylinderMesh.new()
			cone.top_radius = 0.0
			cone.bottom_radius = 0.35
			cone.height = 0.6
			cone.radial_segments = 8
			cap.mesh = cone
			cap.material_override = Look3D.flat(Color(0.45, 0.3, 0.18), 0.02, 0.5)
			cap.position = Vector3(0, 2.05, 0)
			model.add_child(cap)
			_mound = MeshInstance3D.new()
			var dome := SphereMesh.new()
			dome.radius = 0.7
			dome.height = 0.6
			dome.radial_segments = 10
			dome.rings = 4
			_mound.mesh = dome
			_mound.material_override = Look3D.flat(Color(0.35, 0.25, 0.15), 0.02, 0.5)
			_mound.visible = false
			add_child(_mound)


func _glow_ball(size: float, color: Color, energy: float) -> MeshInstance3D:
	var ball := MeshInstance3D.new()
	var sphere := SphereMesh.new()
	sphere.radius = size
	sphere.height = size * 2.0
	sphere.radial_segments = 8
	sphere.rings = 4
	ball.mesh = sphere
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = color
	mat.emission_enabled = true
	mat.emission = color
	mat.emission_energy_multiplier = energy
	ball.material_override = mat
	ball.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return ball


func _add_affix_label() -> void:
	var names: Array[String] = []
	for a in affixes:
		names.append(AFFIXES[a]["label"])
	var label := Label3D.new()
	label.name = "AffixLabel"
	label.text = " · ".join(names)
	label.font = load("res://fonts/AlegreyaSC-Bold.ttf")
	label.font_size = 44
	label.pixel_size = 0.007
	label.outline_size = 12
	label.modulate = Color(1.0, 0.85, 0.4)
	label.outline_modulate = Color(0.1, 0.03, 0.03)
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.no_depth_test = true
	label.position = Vector3(0, 2.3 * _hp_mult + 0.4, 0)
	add_child(label)


## False while a foe can't be hit (rising, burrowed).
func targetable() -> bool:
	return not dead and _state not in ["spawn", "burrow", "pop_wind"]


## True while this foe is winding up or doing something that can hurt you.
func is_dangerous() -> bool:
	return _state in ["windup", "lunge_wind", "lunge", "charge_wind", "charge", "fuse", "pop_wind", "boss", "phase"]


func _process(delta: float) -> void:
	if dead:
		_death_time += delta
		if _death_time > 0.7:
			set_shader("dissolve", minf(1.0, (_death_time - 0.7) * 1.4))
		if _death_time > 1.6:
			queue_free()
		return
	if room.frozen:
		return
	var push := _process_body(delta)
	if _state not in ["burrow", "pop_wind"]:
		global_position += push * (0.0 if has_affix("fortified") else 1.0)
	_update_status(delta)
	if dead:
		return
	_animate_props(delta)
	if _stun_left > 0.0:
		_stun_left -= delta
		set_run_amount(0.0)
		if _state in ["windup", "lunge_wind", "cast", "boss", "charge_wind", "channel"]:
			_cancel_telegraph()
			_state = "chase"
		if _state not in ["burrow", "pop_wind", "fuse", "phase"]:
			global_position = room.keep_inside(global_position, radius)
			return
	var slow := 0.6 if _slow_left > 0.0 else 1.0
	if _haste_left > 0.0:
		slow *= 1.3
	if has_affix("hasty"):
		slow *= 1.2
	_timer -= delta * slow
	_attack_cooldown -= delta * slow
	_update_thorns(delta)
	match _state:
		"spawn":
			if _spawn_total > 0.0:
				_telegraph_progress(1.0 - _timer / _spawn_total)
			if _timer <= 0.0:
				_cancel_telegraph()
				resume_tree()
				_state = "chase"
		"chase":
			if boss:
				_boss_think(delta, slow)
			else:
				_chase(delta, slow)
		"windup":
			face(hero.global_position - global_position, delta, 6.0)
			set_run_amount(0.0)
			_telegraph_progress(1.0 - _timer / _wind)
			if _timer <= 0.0:
				_strike()
		"lunge_wind":
			set_run_amount(0.0)
			_telegraph_progress(1.0 - _timer / _wind)
			if _timer <= 0.0:
				_cancel_telegraph()
				_state = "lunge"
				_timer = 0.32
				play_action(&"Dodge_Forward", 1.5)
		"lunge":
			global_position += _lunge_dir * 15.0 * delta
			if not hero.dead and hero.global_position.distance_to(global_position) < radius + hero.radius + 0.3:
				_hurt_hero(damage)
			if _timer <= 0.0:
				_state = "recover"
				_timer = 0.6
		"charge_wind":
			set_run_amount(0.0)
			_telegraph_progress(1.0 - _timer / _wind)
			if _timer <= 0.0:
				_cancel_telegraph()
				_state = "charge"
				_timer = 0.55
				set_run_amount(1.0)
				Fx.play("dash", 0.1, -6.0)
		"charge":
			global_position += _lunge_dir * 20.0 * delta
			set_run_amount(1.0)
			if not hero.dead and hero.global_position.distance_to(global_position) < radius + hero.radius + 0.35:
				_hurt_hero(damage)
			if _timer <= 0.0:
				# Winded after a charge: a window to punish it.
				_state = "recover"
				_timer = 1.1
				play_action(&"Hit_B", 0.8)
		"fuse":
			set_run_amount(0.0)
			var t := 1.0 - _timer / _wind
			_telegraph_progress(t)
			flash(0.5 + 0.5 * sin(t * 30.0))
			if _timer <= 0.0:
				_explode()
				return
		"burrow":
			_burrow_move(delta, slow)
		"pop_wind":
			_telegraph_progress(1.0 - _timer / _wind)
			if _timer <= 0.0:
				_erupt()
		"cast":
			face(hero.global_position - global_position, delta, 8.0)
			set_run_amount(0.0)
			if _timer <= 0.0:
				_fire_bolts()
				_state = "recover"
				_timer = 0.5
		"channel":
			set_run_amount(0.0)
			_telegraph_progress(1.0 - _timer / _wind)
			if _timer <= 0.0:
				_bless_allies()
		"boss":
			_boss_action(delta)
		"phase":
			set_run_amount(0.0)
			if _timer <= 0.0:
				_state = "chase"
				_attack_cooldown = 0.4
		"recover":
			set_run_amount(0.0)
			if _timer <= 0.0:
				_state = "chase"
	if _state not in ["burrow", "pop_wind"]:
		global_position = room.keep_inside(global_position, radius)


func _animate_props(delta: float) -> void:
	if kind == "mambabarang":
		var t := Time.get_ticks_msec() * 0.003
		for i in 3:
			var bug: Node3D = get_node_or_null("Bug%d" % i)
			if bug:
				var p: float = bug.get_meta("phase") + t
				bug.position = Vector3(cos(p) * 0.9, 1.6 + sin(p * 2.0) * 0.25, sin(p) * 0.9)
	if _guard_broken > 0.0:
		_guard_broken -= delta
		if _guard_broken <= 0.0:
			_guard_hp = max_health * 0.35
			set_shader("rim_color", LOOKS["bungisngis"][1])


func _update_status(delta: float) -> void:
	if _haste_left > 0.0:
		_haste_left -= delta
	if _slow_left > 0.0:
		_slow_left -= delta
		if _slow_left <= 0.0:
			set_shader("tint", _current_tint())
	if _burn_left > 0.0:
		_burn_left -= delta
		_burn_tick -= delta
		if _burn_tick <= 0.0:
			_burn_tick = 0.5
			var dps := burn_dps * (2.0 if Run3D.boons.has("eclipse") and _slow_left > 0.0 else 1.0)
			room.damage_enemy(self, dps * 0.5, Vector3.ZERO, "burn", false)
			room.burn_puff(global_position)


func _current_tint() -> Color:
	if boss and _enraged:
		return Color(0.8, 0.3, 0.32)
	return _base_tint


func ignite(dps: float, seconds := 3.0) -> void:
	burn_dps = maxf(burn_dps, dps)
	_burn_left = maxf(_burn_left, seconds)


func is_burning() -> bool:
	return _burn_left > 0.0


func chill(seconds: float) -> void:
	_slow_left = maxf(_slow_left, seconds)
	set_shader("tint", Color(0.55, 0.7, 1.0))


func stun(seconds: float) -> void:
	if boss:
		seconds *= 0.3
	if has_affix("fortified"):
		seconds *= 0.5
	_stun_left = maxf(_stun_left, seconds)


## Damage multiplier for a hit (the bungisngis' shield blocks from the front).
func guard_mult() -> float:
	if kind != "bungisngis" or _guard_broken > 0.0 or _state in ["recover", "spawn"] or _stun_left > 0.0:
		return 1.0
	var to_hero := hero.global_position - global_position
	to_hero.y = 0.0
	if to_hero.length() < 0.01:
		return 1.0
	var facing := Vector3(sin(model.rotation.y), 0, cos(model.rotation.y))
	return 0.25 if facing.dot(to_hero.normalized()) > 0.2 else 1.0


## All harm to the hero goes through here (for the Vampiric affix).
func _hurt_hero(amount: float, from := Vector3.INF) -> void:
	if hero.dead:
		return
	var before := hero.health
	hero.hurt(amount, global_position if from == Vector3.INF else from)
	if has_affix("vampiric") and hero.health < before:
		var gain := (before - hero.health) * 3.0 + max_health * 0.03
		health = minf(max_health, health + gain)
		room.damage_number(global_position + Vector3.UP * 2.6 * _hp_mult, int(gain), Color(0.9, 0.2, 0.3))


func _area_hero(at: Vector3, reach: float, amount: float) -> void:
	if not hero.dead and hero.global_position.distance_to(at) < reach + hero.radius:
		_hurt_hero(amount, at)


## Damage the hero if they stand on a strip from `from` along `dir`.
func _line_hero(from: Vector3, dir: Vector3, length: float, width: float, amount: float) -> void:
	if hero.dead:
		return
	var gap := hero.global_position - from
	gap.y = 0.0
	var along := gap.dot(dir)
	if along < -0.3 or along > length + 0.3:
		return
	if (gap - dir * along).length() < width + hero.radius:
		_hurt_hero(amount, hero.global_position - dir)


# --- Telegraphs ---------------------------------------------------------------

## A ground ring on this foe that fills up; a faint outline shows the full area.
func _tele(reach: float, color := Color(1.0, 0.15, 0.15)) -> MeshInstance3D:
	var mark: MeshInstance3D = room.telegraph(self, reach, color)
	_outline(mark, color)
	if color.r > color.g * 2.0:
		dangers.append({"node": mark, "owner": self, "r": reach})
	return mark


func _tele_at(at: Vector3, reach: float, color := Color(1.0, 0.15, 0.15)) -> MeshInstance3D:
	var mark: MeshInstance3D = room.telegraph_at(at, reach, color)
	_outline(mark, color)
	dangers.append({"node": mark, "at": at, "r": reach})
	return mark


func _tele_line(from: Vector3, dir: Vector3, length: float, width: float) -> MeshInstance3D:
	var mark: MeshInstance3D = room.telegraph_line(from, dir, length, width)
	dangers.append({"node": mark, "from": from, "dir": dir, "len": length, "w": width})
	return mark


func _outline(mark: MeshInstance3D, color: Color) -> void:
	var edge: MeshInstance3D = room.make_ring(color)
	var mat := edge.material_override as ShaderMaterial
	mat.set_shader_parameter("progress", 0.97)
	mat.set_shader_parameter("fill", 0.0)
	mat.set_shader_parameter("alpha", 0.45)
	mat.set_shader_parameter("thickness", 0.06)
	edge.position = Vector3(0, 0.005, 0)
	mark.add_child(edge)


## Fills a free-standing mark over `seconds`, then frees it.
func _fill_and_free(mark: MeshInstance3D, seconds: float) -> void:
	var mat := mark.material_override as ShaderMaterial
	var tween := mark.create_tween()
	tween.tween_method(func(v: float) -> void: mat.set_shader_parameter("progress", v), 0.0, 1.0, seconds)
	tween.tween_callback(mark.queue_free)


## Danger zones still on the ground (for bots): prunes finished ones.
static func live_dangers() -> Array:
	dangers = dangers.filter(func(d: Dictionary) -> bool: return is_instance_valid(d["node"]) and (not d.has("owner") or is_instance_valid(d["owner"])))
	return dangers


# --- Regular foes -------------------------------------------------------------

func _chase(delta: float, slow: float) -> void:
	if hero.dead:
		set_run_amount(0.0)
		return
	var to_hero := hero.global_position - global_position
	to_hero.y = 0.0
	var distance := to_hero.length()
	_stagger = maxf(0.0, _stagger - delta)
	var direction := to_hero / maxf(distance, 0.001)
	# Bumping into a foe hurts a little (crowds are dangerous).
	_touch_left -= delta
	if distance < radius + hero.radius + 0.15 and _touch_left <= 0.0:
		_touch_left = 0.8
		_hurt_hero(damage * (0.2 + 0.08 * Run3D.act))
	match kind:
		"mage", "mambabarang":
			if distance < 5.5:
				direction = -direction
			elif distance < 8.5:
				direction = direction.rotated(Vector3.UP, PI / 2.0) * 0.6
			if kind == "mambabarang" and _attack_cooldown <= 0.0 and _wounded_allies() > 0:
				_begin_channel()
				return
			if _attack_cooldown <= 0.0 and distance < 13.0:
				_begin_cast()
				return
		"rogue":
			if distance < 6.5 and distance > 2.0 and _attack_cooldown <= 0.0:
				_begin_lunge(to_hero)
				return
		"kabayo":
			if distance < 10.0 and distance > 3.0 and _attack_cooldown <= 0.0:
				_begin_charge(to_hero)
				return
			if distance < radius + hero.radius + 0.6 and _attack_cooldown <= 0.0 and _stagger <= 0.0:
				_begin_windup()
				return
		"liyab":
			if distance < radius + hero.radius + 1.3:
				_begin_fuse()
				return
		"nuno":
			if _attack_cooldown <= 0.0 and distance < 13.0:
				_begin_burrow()
				return
			if distance < radius + hero.radius + 0.55 and _stagger <= 0.0:
				_begin_windup()
				return
		_:
			var reach := radius + hero.radius + (0.9 if big else 0.55)
			if distance < reach and _attack_cooldown <= 0.0 and _stagger <= 0.0:
				_begin_windup()
				return
	direction += room.separation(self) * 1.4
	direction = room.world.steer(global_position, direction, radius)
	var stagger := 0.25 if _stagger > 0.0 else 1.0
	global_position += direction * speed * stagger * slow * delta
	face(direction if kind not in ["mage", "mambabarang", "bungisngis"] else to_hero, delta, 8.0 if kind != "bungisngis" else 3.0)
	set_run_amount(stagger * slow)


func _begin_windup() -> void:
	_state = "windup"
	_wind = 0.6 if kind != "bungisngis" else 0.85
	_timer = _wind
	play_action(&"1H_Melee_Attack_Chop" if not big else &"2H_Melee_Attack_Chop", 1.1 if not big else 0.85)
	_telegraph = _tele(radius + (1.6 if big else 1.1))


func _strike() -> void:
	_cancel_telegraph()
	var reach := radius + hero.radius + (1.6 if big else 1.1)
	if not hero.dead and hero.global_position.distance_to(global_position) < reach:
		_hurt_hero(damage)
	_state = "recover"
	_timer = 0.5
	_attack_cooldown = 1.3 if not big else 2.0
	if kind == "bungisngis":
		# Its swing leaves it open: guard down for a moment.
		_timer = 1.3
		room.hit_area(global_position, reach, 0.0, Color(0.6, 0.7, 1.0), false, "enemy")


func _begin_lunge(to_hero: Vector3) -> void:
	_state = "lunge_wind"
	_wind = 0.6
	_timer = _wind
	_attack_cooldown = 2.0
	_lunge_dir = to_hero.normalized()
	face(_lunge_dir, 1.0, 1.0)
	play_action(&"Block", 1.2)
	_telegraph = _tele_line(global_position, _lunge_dir, 5.2, 0.7)


func _begin_charge(to_hero: Vector3) -> void:
	_state = "charge_wind"
	_wind = 0.85
	_timer = _wind
	_attack_cooldown = 3.6
	_lunge_dir = to_hero.normalized()
	face(_lunge_dir, 1.0, 1.0)
	play_action(&"Taunt", 1.2)
	_telegraph = _tele_line(global_position, _lunge_dir, 11.0, 0.8)


func _begin_cast() -> void:
	_state = "cast"
	_timer = 0.7
	_attack_cooldown = 2.6
	play_action(&"Spellcast_Shoot", 0.9)
	_telegraph = room.telegraph(self, 0.9, Color(1.0, 0.3, 0.6))
	get_tree().create_timer(0.7, false).timeout.connect(_cancel_telegraph)


func _fire_bolts() -> void:
	var dir := hero.global_position - global_position
	dir.y = 0.0
	dir = dir.normalized()
	var spread := 3 if (Run3D.act >= 2 or elite) and kind == "mage" else 1
	var color := Color(1.0, 0.25, 0.55) if kind == "mage" else Color(0.55, 1.0, 0.3)
	for i in spread:
		var d := dir.rotated(Vector3.UP, (i - (spread - 1) / 2.0) * 0.28)
		room.shoot(global_position + Vector3.UP * 1.2 + d * 0.5, d, 9.5 if kind == "mage" else 7.0, damage, color, 0, true, 0.28)


# Liyab: runs in, stops, its ring fills, then it bursts (killing it first
# means no blast).
func _begin_fuse() -> void:
	_state = "fuse"
	_wind = 0.9
	_timer = _wind
	play_action(&"Taunt", 1.6)
	_telegraph = _tele(2.6)
	Fx.play("special", 0.2, -10.0)


func _explode() -> void:
	_cancel_telegraph()
	Fx.play("explode", 0.15, -4.0)
	room.hit_area(global_position, 2.6, 0.0, Color(1.0, 0.45, 0.15), true, "enemy")
	room.shake(0.25)
	_area_hero(global_position, 2.6, damage)
	# Lure them into crowds: the burst hurts other foes too.
	for foe: Corrupted3D in room.enemies_near(global_position, 2.6, 30):
		if foe != self and not foe.boss:
			foe.take_hit(damage * 1.5, (foe.global_position - global_position).normalized() * 2.0)
	_purged = true
	take_hit(1e9, Vector3.ZERO)


# Nuno: sinks, travels as a mound, stops under you, a ring fills, it erupts.
func _begin_burrow() -> void:
	_state = "burrow"
	_timer = 1.6
	_attack_cooldown = 4.5
	model.visible = false
	if _mound:
		_mound.visible = true
	room.hit_area(global_position, 1.0, 0.0, Color(0.6, 0.45, 0.25), false, "enemy")


func _burrow_move(delta: float, slow: float) -> void:
	var to_hero := hero.global_position - global_position
	to_hero.y = 0.0
	if to_hero.length() > 0.3:
		global_position += to_hero.normalized() * minf(to_hero.length(), 6.5 * slow * delta)
	global_position = room.keep_inside(global_position, radius)
	if _mound:
		_mound.scale = Vector3.ONE * (0.9 + 0.1 * sin(Time.get_ticks_msec() * 0.02))
	if _timer <= 0.0 or to_hero.length() < 0.4:
		_state = "pop_wind"
		_wind = 0.8
		_timer = _wind
		_target = global_position
		_telegraph = _tele(1.9)


func _erupt() -> void:
	_cancel_telegraph()
	model.visible = true
	if _mound:
		_mound.visible = false
	play_action(&"Jump_Full_Short", 1.4)
	room.hit_area(global_position, 1.9, 0.0, Color(0.8, 0.55, 0.3), true, "enemy")
	room.shake(0.2)
	_area_hero(global_position, 1.9, damage)
	_state = "recover"
	_timer = 1.0


# Mambabarang: a green ring (not a danger to you), then nearby foes heal and
# speed up for a while. Green beams show who was blessed.
func _wounded_allies() -> int:
	var n := 0
	for foe: Corrupted3D in room.enemies_near(global_position, 6.5, 30):
		if foe != self and not foe.boss and foe.health < foe.max_health * 0.9:
			n += 1
	return n


func _begin_channel() -> void:
	_state = "channel"
	_wind = 0.9
	_timer = _wind
	_attack_cooldown = 5.0
	play_action(&"Spellcast_Raise", 0.9)
	_telegraph = _tele(6.5, Color(0.3, 1.0, 0.4))


func _bless_allies() -> void:
	_cancel_telegraph()
	room.hit_area(global_position, 6.5, 0.0, Color(0.4, 1.0, 0.45), false, "enemy")
	for foe: Corrupted3D in room.enemies_near(global_position, 6.5, 12):
		if foe == self or foe.boss:
			continue
		foe.health = minf(foe.max_health, foe.health + foe.max_health * 0.3)
		foe._haste_left = 4.0
		foe.flash(0.6)
		room._bolt(global_position + Vector3.UP * 1.6, foe.global_position + Vector3.UP, Color(0.5, 1.0, 0.4))
	_state = "recover"
	_timer = 0.6


# Thorny affix: being hit charges a burst of thorns, shown by a pink ring.
func _update_thorns(delta: float) -> void:
	if not has_affix("thorny"):
		return
	_thorn_cd -= delta
	if _thorn_wind > 0.0:
		_thorn_wind -= delta
		if is_instance_valid(_thorn_mark):
			(_thorn_mark.material_override as ShaderMaterial).set_shader_parameter("progress", 1.0 - _thorn_wind / 0.7)
		if _thorn_wind <= 0.0:
			if is_instance_valid(_thorn_mark):
				_thorn_mark.queue_free()
			var turn := randf() * TAU
			for i in 8:
				var d := Vector3(cos(TAU * i / 8.0 + turn), 0, sin(TAU * i / 8.0 + turn))
				room.shoot(global_position + Vector3.UP * 1.0 + d * radius, d, 6.0, damage * 0.45, Color(1.0, 0.75, 0.3), 0, true, 0.22)


func _on_hurt_affixes() -> void:
	if has_affix("thorny") and _thorn_cd <= 0.0 and _thorn_wind <= 0.0:
		_thorn_cd = 2.6
		_thorn_wind = 0.7
		_thorn_mark = room.telegraph(self, radius + 1.2, Color(1.0, 0.7, 0.25))
		_outline(_thorn_mark, Color(1.0, 0.7, 0.25))


func _telegraph_progress(t: float) -> void:
	if is_instance_valid(_telegraph):
		(_telegraph.material_override as ShaderMaterial).set_shader_parameter("progress", clampf(t, 0.0, 1.0))


func _cancel_telegraph() -> void:
	if is_instance_valid(_telegraph):
		_telegraph.queue_free()
	_telegraph = null


# --- Bosses ------------------------------------------------------------------

func _boss_think(delta: float, slow: float) -> void:
	if hero.dead:
		set_run_amount(0.0)
		return
	if not _enraged and health < max_health * 0.5:
		_phase_change()
		return
	var to_hero := hero.global_position - global_position
	to_hero.y = 0.0
	var distance := to_hero.length()
	if _attack_cooldown <= 0.0:
		_begin_pattern(distance)
		return
	var want := 2.5 if kind != "mangkukulam" else 5.5
	var direction: Vector3 = room.world.steer(global_position, to_hero, radius) * (1.0 if distance > want else -0.4)
	global_position += direction * speed * slow * delta
	face(to_hero, delta, 5.0)
	set_run_amount(slow if distance > want else 0.3)


## Half health: a roar, a shockwave that pushes you back (no damage), a
## crimson tint, and the second set of patterns.
func _phase_change() -> void:
	_enraged = true
	_cancel_telegraph()
	speed *= 1.2
	_state = "phase"
	_timer = 1.6
	play_action(&"Taunt_Longer", 1.2)
	Fx.play("boss_roar")
	Fx.play("boss_phase")
	room.banner("%s is enraged!" % room.boss_name(), 2.0)
	Lore3D.boss_phase(room, kind) # the boss's line at half health
	room.shake(0.8)
	set_shader("corrupt", 1.8)
	set_shader("tint", _current_tint())
	set_shader("rim_color", Color(1.0, 0.1, 0.15))
	set_shader("rim_strength", 1.1)
	flash(1.0)
	room.hit_area(global_position, 7.0, 0.0, Color(1.0, 0.2, 0.25), true, "enemy")
	var away := hero.global_position - global_position
	away.y = 0.0
	if away.length() < 7.0:
		hero.knock(away.normalized() * 5.0)


func _windup_time(base: float) -> float:
	return maxf(MIN_TELEGRAPH, base * (0.8 if _enraged else 1.0))


func _begin_pattern(distance: float) -> void:
	var options: Array = PATTERNS.get(kind, PATTERNS["hari"])[1 if _enraged else 0]
	var move: String = options[_pattern % options.size()]
	_pattern += 1
	if move == "slam" and distance > 7.0:
		move = "charge"
	_state = "boss"
	set_meta("move", move)
	set_meta("left", 0)
	set_run_amount(0.0)
	var to_hero := hero.global_position - global_position
	to_hero.y = 0.0
	var aim := to_hero.normalized() if to_hero.length() > 0.01 else Vector3.FORWARD
	_lunge_dir = aim
	match move:
		"slam":
			_timer = _windup_time(1.1)
			play_action(&"2H_Melee_Attack_Chop", 0.6)
			_telegraph = _tele(5.0)
		"charge":
			_timer = _windup_time(0.9)
			face(aim, 1.0, 1.0)
			play_action(&"Taunt", 1.4)
			_telegraph = _tele_line(global_position, aim, 13.0, radius * 1.6)
		"summon":
			_timer = 1.2
			play_action(&"Spellcast_Summon", 1.0)
			_telegraph = _tele(3.0, Color(0.7, 0.4, 1.0))
		"ring":
			_timer = _windup_time(0.9)
			play_action(&"Spellcast_Raise", 1.0)
			_telegraph = _tele(2.5, Color(1.0, 0.3, 0.6))
		"volley":
			_timer = _windup_time(0.8)
			play_action(&"Spellcast_Shoot", 0.8)
			face(aim, 1.0, 1.0)
			var n := 5 if not _enraged else 7
			for i in [-1.0, 0.0, 1.0]:
				_tele_line(global_position, aim.rotated(Vector3.UP, i * (n - 1) * 0.09), 7.0, 0.35)
		"blink":
			_timer = _windup_time(0.7)
			set_shader("dissolve", 0.6)
			_target = room.keep_inside(hero.global_position + Vector3(randf_range(-1, 1), 0, randf_range(-1, 1)).normalized() * 8.0, radius)
			_fill_and_free(_tele_at(_target, 2.5, Color(1.0, 0.3, 0.6)), _timer)
		"quake":
			# Three shockwave lines fan out toward you.
			_timer = _windup_time(1.0)
			play_action(&"2H_Melee_Attack_Spin", 0.7)
			for i in [-1, 0, 1]:
				_tele_line(global_position, aim.rotated(Vector3.UP, i * 0.45), 14.0, 0.9)
		"bonerain":
			_timer = 0.8
			play_action(&"Spellcast_Summon", 1.2)
			for i in 6:
				var spot: Vector3 = hero.global_position + (Vector3.ZERO if i == 0 else Vector3(randf_range(-5, 5), 0, randf_range(-5, 5)))
				room.meteor(room.keep_inside(spot, 1.6), 1.6, damage * 0.9, 1.1 + i * 0.12, true, Color(0.95, 0.9, 0.8))
		"curse":
			# Crimson rings under and around you, then they burst.
			_timer = _windup_time(1.1)
			play_action(&"Spellcast_Long", 1.0)
			var spots: Array[Vector3] = [hero.global_position]
			for i in (3 if not _enraged else 5):
				var a := randf() * TAU
				spots.append(room.keep_inside(hero.global_position + Vector3(cos(a), 0, sin(a)) * randf_range(3.0, 6.0), 2.0))
			set_meta("spots", spots)
			for s in spots:
				_fill_and_free(_tele_at(s, 2.0), _timer)
		"spiral":
			_timer = _windup_time(0.9)
			play_action(&"Spellcast_Raise", 0.8)
			_telegraph = _tele(3.0, Color(1.0, 0.3, 0.6))
			_spiral_turn = randf() * TAU
		"cross":
			# A cross of strips from the boss (an X joins it after the phase change).
			_timer = _windup_time(1.0)
			play_action(&"2H_Melee_Attack_Spin", 0.7)
			var lines := 4 if not _enraged else 8
			for i in lines:
				_tele_line(global_position, aim.rotated(Vector3.UP, TAU * i / lines), 15.0, 0.8)
		"starfall":
			_timer = 0.8
			play_action(&"Spellcast_Summon", 1.0)
			var limit: float = room.world.ARENA_RADIUS - 2.0
			for i in 9:
				var spot: Vector3
				if i < 2:
					spot = hero.global_position + Vector3(randf_range(-1.5, 1.5), 0, randf_range(-1.5, 1.5))
				else:
					var a := randf() * TAU
					spot = Vector3(cos(a), 0, sin(a)) * sqrt(randf()) * limit
				room.meteor(room.keep_inside(spot, 2.0), 2.0, damage, 1.2 + i * 0.1, true)
	_wind = _timer


func _boss_action(delta: float) -> void:
	var move: String = get_meta("move")
	_telegraph_progress(1.0 - _timer / maxf(_wind, 0.01))
	if get_meta("left") == 1:
		if move == "charge":
			global_position += _lunge_dir * 16.0 * delta
			if not hero.dead and hero.global_position.distance_to(global_position) < radius + hero.radius + 0.4:
				_hurt_hero(damage)
			if _timer <= 0.0:
				_end_pattern(1.2)
		elif move == "spiral":
			_spiral_tick -= delta
			if _spiral_tick <= 0.0:
				_spiral_tick = 0.16
				_spiral_turn += 0.33
				for arm in 3:
					var d := Vector3(cos(_spiral_turn + TAU * arm / 3.0), 0, sin(_spiral_turn + TAU * arm / 3.0))
					room.shoot(global_position + Vector3.UP * 1.5 + d, d, 6.0, damage * 0.7, Color(1.0, 0.25, 0.55), 0, true, 0.3)
			if _timer <= 0.0:
				_end_pattern(1.4)
		return
	if _timer > 0.0:
		return
	_cancel_telegraph()
	match move:
		"slam":
			_area_hero(global_position, 5.0, damage * 1.3)
			room.hit_area(global_position, 5.0, 0.0, Color(1.0, 0.25, 0.25), true, "enemy")
			room.shake(0.7)
			_end_pattern(1.4)
		"charge":
			set_meta("left", 1)
			_timer = 0.8
			play_action(&"Dodge_Forward", 0.8)
		"summon":
			var picks: Array = ["minion", "tiyanak"] if kind == "kalansay" else ["rogue", "nuno"] if kind == "mangkukulam" else ["minion", "rogue", "mage", "kabayo"]
			for i in (3 if not _enraged else 5):
				room.spawn_enemy(picks[i % picks.size()], false, global_position + Vector3(randf_range(-4, 4), 0, randf_range(-4, 4)))
			_end_pattern(2.0)
		"ring":
			var n := 14 if not _enraged else 20
			var turn := randf() * TAU
			for i in n:
				var d := Vector3(cos(TAU * i / n + turn), 0, sin(TAU * i / n + turn))
				room.shoot(global_position + Vector3.UP * 1.5 + d, d, 6.5, damage * 0.8, Color(1.0, 0.25, 0.55), 0, true, 0.34)
			_end_pattern(1.3)
		"volley":
			var n := 5 if not _enraged else 7
			for i in n:
				var d := _lunge_dir.rotated(Vector3.UP, (i - (n - 1) / 2.0) * 0.18)
				room.shoot(global_position + Vector3.UP * 1.5 + d, d, 9.5, damage * 0.8, Color(1.0, 0.25, 0.55), 0, true, 0.3)
			_end_pattern(1.0)
		"blink":
			global_position = _target
			set_shader("dissolve", 0.0)
			room.hit_area(global_position, 2.5, 0.0, Color(1.0, 0.3, 0.6), false, "enemy")
			_end_pattern(0.6)
		"quake":
			room.shake(0.6)
			Fx.play("stomp", 0.1, -2.0)
			for i in [-1, 0, 1]:
				var d := _lunge_dir.rotated(Vector3.UP, i * 0.45)
				_line_hero(global_position, d, 14.0, 0.9, damage * 1.1)
				for k in 5:
					room.hit_area(global_position + d * (2.0 + k * 2.6), 1.0, 0.0, Color(1.0, 0.35, 0.25), false, "enemy")
			_end_pattern(1.3)
		"bonerain", "starfall":
			_end_pattern(1.6)
		"curse":
			Fx.play("explode", 0.1, -4.0)
			for s: Vector3 in get_meta("spots"):
				room.hit_area(s, 2.0, 0.0, Color(0.9, 0.2, 0.5), true, "enemy")
				_area_hero(s, 2.0, damage)
			_end_pattern(1.3)
		"spiral":
			set_meta("left", 1)
			_timer = 2.4
			_spiral_tick = 0.0
		"cross":
			room.shake(0.6)
			Fx.play("stomp", 0.1, -2.0)
			var lines := 4 if not _enraged else 8
			for i in lines:
				var d := _lunge_dir.rotated(Vector3.UP, TAU * i / lines)
				_line_hero(global_position, d, 15.0, 0.8, damage)
				for k in 5:
					room.hit_area(global_position + d * (2.0 + k * 2.8), 0.9, 0.0, Color(1.0, 0.3, 0.2), false, "enemy")
			_end_pattern(1.4)


func _end_pattern(rest: float) -> void:
	_state = "chase"
	_attack_cooldown = rest * (0.75 if _enraged else 1.0)


# --- Taking hits and dying ------------------------------------------------------

func take_hit(amount: float, push: Vector3) -> void:
	if dead:
		return
	if amount >= 99999.0:
		_purged = true # cleared rooms: no splits or bursts
	elif not targetable():
		return
	if kind == "bungisngis" and _guard_broken <= 0.0 and guard_mult() < 1.0:
		_guard_hp -= amount
		if _guard_hp <= 0.0:
			_break_guard()
	health -= amount
	flash(1.0 if guard_mult() >= 1.0 else 0.35)
	knock(push * (0.0 if boss else 0.35 if big else 1.0))
	if health <= 0.0:
		_die()
		return
	_on_hurt_affixes()
	if _state == "chase" and not big:
		_stagger = 0.25
		play_action(&"Hit_A", 1.6)


func _break_guard() -> void:
	_guard_broken = 3.0
	set_shader("rim_color", Color(1.0, 0.9, 0.5))
	play_action(&"Block_Hit", 0.9)
	room.damage_number(global_position + Vector3.UP * 3.2, 0, Color(1.0, 0.9, 0.5), true)
	room.hit_area(global_position, 1.8, 0.0, Color(0.7, 0.8, 1.0), false, "enemy")
	_stun_left = maxf(_stun_left, 1.0)


func _die() -> void:
	dead = true
	_cancel_telegraph()
	if is_instance_valid(_thorn_mark):
		_thorn_mark.queue_free()
	model.visible = true
	if _mound:
		_mound.visible = false
	set_shader("dissolve", 0.0)
	play_solo(&"Death_A", 1.3 if not boss else 0.7)
	room.on_enemy_died(self)
	if _purged:
		return
	# Splitters: the tiyanak bursts into two little ones; Splitting champions
	# split into two smaller copies of themselves.
	if kind == "tiyanak":
		_split("tiyanak_spawn", 2, 1.0, 1.0)
	elif has_affix("splitting"):
		_split(kind, 2, 0.35, 0.75)


func _split(child_kind: String, count: int, hp: float, size: float) -> void:
	for i in count:
		var side := Vector3(cos(TAU * i / count + randf()), 0, sin(TAU * i / count + randf())) * 0.9
		spawn_mod = {"quick": true, "hp": hp, "scale": size}
		var child: Corrupted3D = room.spawn_enemy(child_kind, false, global_position + side)
		spawn_mod = {}
		if child:
			child.knock(side * 3.0)
