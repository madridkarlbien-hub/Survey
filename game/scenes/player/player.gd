# Author: Karl Bien Madrid
class_name Player
extends CharacterBody2D
## The playable hero. Moves in 8 directions and dashes (safe from harm while
## dashing). Stats, art and attacks come from `character` (the hero picked at
## the hub). Collects XP, levels up, and takes upgrades and boons.

signal died
signal leveled_up(new_level: int)
signal hurt(amount: int)

const BODY_RADIUS := 16.0
## Seconds of safety after being hit, so a crowd can't drain health instantly.
const INVULNERABLE_TIME := 0.6
## Bumping into an enemy knocks you back this hard, so crowds can't pin you.
const CONTACT_KNOCKBACK := 520.0
const KNOCKBACK_DECAY := 2600.0
## Upgrades can never make the attack faster than this.
const MIN_ATTACK_COOLDOWN := 0.25
## Seconds of safety after Second Life brings you back.
const REVIVE_SAFE_TIME := 2.0
const DASH_TIME := 0.16
const DASH_SPEED_MULTIPLIER := 3.4
## Ghost images left behind while dashing.
const AFTERIMAGE_INTERVAL := 0.04
## Loaded when first needed; preloading would loop (FirePatch refers to Enemy).
const FIRE_PATCH_SCENE_PATH := "res://scenes/attacks/fire_patch.tscn"
## Blazing Trail: seconds between fire patches while moving.
const FIRE_PATCH_INTERVAL := 0.3

@export var character: CharacterData

var facing := Vector2.RIGHT
var health: int
var level := 1
var xp := 0
var boons: Array[BoonData] = []
var kills := 0
var dash_charges_left := 1

var _invulnerable_left := 0.0
var _fire_patch_left := 0.0
## Outside forces this frame (e.g. a Berberoka's whirlpool).
var _pull := Vector2.ZERO
## Being knocked back after a bump (fades quickly).
var _knockback := Vector2.ZERO
var _dash_left := 0.0
var _dash_dir := Vector2.RIGHT
var _dash_recharge := 0.0
var _afterimage_left := 0.0
var _forced_velocity := Vector2.ZERO
var _hurt_flash := 0.0
var _walk_time := 0.0
var _idle_time := 0.0
## Attack "punch": a quick scale pop when the hero attacks.
var _punch := 0.0
var _lean := 0.0
const SPRITE_FX := preload("res://shaders/sprite_fx.gdshader")
var _sprite: Sprite2D
var _shield_ready := false
var _xp_fraction := 0.0
var _dash_struck := {}

@onready var attack: HeroAttack = $Attack
@onready var _hurtbox: Area2D = $Hurtbox


func _ready() -> void:
	var picked: CharacterData = SaveData.selected_character()
	if picked:
		character = picked
	# Work on a copy, so upgrades during a run never change the saved .tres file.
	character = character.duplicate()
	_apply_shrine_upgrades()
	health = character.max_health
	dash_charges_left = character.dash_charges
	_build_look()


func _physics_process(delta: float) -> void:
	var input := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	if input != Vector2.ZERO:
		facing = input.normalized()
	_update_dash(delta, input)
	if _forced_velocity != Vector2.ZERO:
		velocity = _forced_velocity
		_forced_velocity = Vector2.ZERO
	elif _dash_left > 0.0:
		velocity = _dash_dir * character.move_speed * DASH_SPEED_MULTIPLIER
	else:
		velocity = input * character.move_speed + _pull + _knockback
	_pull = Vector2.ZERO
	_knockback = _knockback.move_toward(Vector2.ZERO, KNOCKBACK_DECAY * delta)
	move_and_slide()
	if input != Vector2.ZERO:
		_drop_fire(delta)
	_invulnerable_left = maxf(_invulnerable_left - delta, 0.0)
	if not is_untouchable():
		_check_contact_damage()
	_update_look(delta, input)


## True while dashing, during a special's rush, or just after a hit.
func is_untouchable() -> bool:
	return _invulnerable_left > 0.0 or _dash_left > 0.0 or attack.is_stampeding()


## Damage from attacks that respect the safety window (enemy projectiles).
func try_damage(amount: int) -> bool:
	if is_untouchable() or health <= 0:
		return false
	take_damage(amount)
	return true


## Pull the player this frame (pixels per second).
func pull(force: Vector2) -> void:
	_pull += force


## Move at this velocity this frame, ignoring input (used by specials).
func force_move(new_velocity: Vector2, _delta: float) -> void:
	_forced_velocity = new_velocity


func take_damage(amount: int) -> void:
	if health <= 0:
		return
	if _shield_ready:
		# Salamin ni Mayari: the first hit in each room is blocked.
		_shield_ready = false
		_invulnerable_left = invulnerable_time()
		Fx.play("select", 0.0, -2.0)
		Fx.burst(global_position, Color(0.8, 0.85, 1.0), 20, 200.0, 5.0)
		Fx.number(global_position + Vector2(0, -24), 0, Color(0.8, 0.85, 1.0))
		return
	var taken := maxi(1, roundi(amount * (1.0 - character.armor)))
	health = maxi(health - taken, 0)
	_invulnerable_left = invulnerable_time()
	_hurt_flash = 0.25
	hurt.emit(taken)
	Fx.play("hurt", 0.05)
	Fx.shake(9.0)
	Fx.hitstop(0.06)
	Fx.number(global_position + Vector2(0, -20), taken, Color(1, 0.3, 0.3), true)
	if health == 0:
		died.emit()


## Second Life: come back from defeat with this share of max HP, briefly safe.
func revive(health_share: float) -> void:
	health = maxi(1, int(character.max_health * health_share))
	_invulnerable_left = REVIVE_SAFE_TIME


## Called by the room when it starts (resets once-per-room relic effects).
func begin_room() -> void:
	_shield_ready = RunState.is_active() and RunState.relic_power("shield") > 0.0


func heal(amount: int) -> void:
	if RunState.is_active():
		amount = roundi(amount * RunState.healing_multiplier())
	if health > 0 and amount > 0:
		var before := health
		health = mini(health + amount, character.max_health)
		if health > before:
			Fx.number(global_position + Vector2(0, -24), health - before, Color(0.4, 1.0, 0.5))


## XP from orbs, with the run's XP bonuses (fractions carry over).
func gain_xp(base: int) -> void:
	var total := base * (RunState.xp_multiplier() if RunState.is_active() else 1.0) + _xp_fraction
	var whole := int(total)
	_xp_fraction = total - whole
	add_xp(whole)


func add_xp(amount: int) -> void:
	xp += amount
	while xp >= xp_to_next_level():
		xp -= xp_to_next_level()
		level += 1
		leveled_up.emit(level)


## XP needed to go from the current level to the next: 7, 12, 17, 22...
## How many times each upgrade was taken this run (shown on the cards).
var upgrade_counts := {}


func xp_to_next_level() -> int:
	return 7 + (level - 1) * 5


func apply_upgrade(upgrade: UpgradeData) -> void:
	upgrade_counts[upgrade.display_name] = upgrade_counts.get(upgrade.display_name, 0) + 1
	var current: Variant = character.get(upgrade.stat)
	var changed: float = float(current) * (1.0 + upgrade.amount) if upgrade.multiply else float(current) + upgrade.amount
	character.set(upgrade.stat, type_convert(changed, typeof(current)))
	character.attack_cooldown = maxf(character.attack_cooldown, MIN_ATTACK_COOLDOWN)
	character.armor = minf(character.armor, 0.75)
	if upgrade.stat == "max_health":
		health = mini(health + int(upgrade.amount), character.max_health)
	if upgrade.stat == "dash_charges":
		dash_charges_left = character.dash_charges


## Gain an anting-anting's stat bonuses (its special effect works by itself).
func apply_relic(relic: RelicData) -> void:
	if relic.damage_pct != 0.0:
		character.attack_damage *= 1.0 + relic.damage_pct
	if relic.max_health != 0:
		character.max_health += relic.max_health
		health = mini(health + relic.max_health, character.max_health)
	character.move_speed += relic.move_speed
	if relic.dash_charges != 0:
		character.dash_charges += relic.dash_charges
		dash_charges_left = character.dash_charges
	character.crit_chance = minf(character.crit_chance + relic.crit_chance, 0.9)
	character.armor = minf(character.armor + relic.armor, 0.75)
	character.pickup_radius += relic.pickup_radius
	if relic.special_pct != 0.0:
		character.special_charge /= 1.0 + relic.special_pct
	if relic.attack_count != 0:
		if character.attack_kind in ["lob", "petal", "orbit", "turret"]:
			character.attack_count += relic.attack_count
		else:
			character.attack_damage *= 1.0 + 0.15 * relic.attack_count
	if relic.effect == "shield":
		_shield_ready = true


## Seconds of safety after a hit (Lunar Veil makes it longer).
func invulnerable_time() -> float:
	var veil := get_boon("lunar_veil")
	return INVULNERABLE_TIME + (veil.power if veil else 0.0)


## The owned boon with this effect, or null.
func get_boon(effect: String) -> BoonData:
	for boon in boons:
		if boon.effect == effect:
			return boon
	return null


func add_boon(boon: BoonData) -> void:
	boons.append(boon)
	if boon.effect == "gale_step":
		character.move_speed += boon.power


## Build one hit with this hero's crits and every boon effect it owns.
func make_hit(damage: float, push: Vector2) -> Hit:
	var hit := Hit.new(damage * fury_multiplier(), push)
	if randf() < character.crit_chance:
		hit.crit = true
		hit.damage *= 2.0
	var tidal := get_boon("tidal_stomp")
	if tidal:
		hit.push *= 1.0 + tidal.power
	var sunfire := get_boon("sunfire_stomp")
	if sunfire:
		hit.burn_dps = sunfire.power
		hit.burn_time = sunfire.duration
	var moonlit := get_boon("moonlit_stomp")
	if moonlit:
		hit.slow_amount = moonlit.power
		hit.slow_time = moonlit.duration
	var riptide := get_boon("riptide")
	if riptide:
		hit.wall_damage = riptide.power
	var tide := get_boon("moon_tide")
	if tide:
		hit.push *= 1.5
		hit.slow_amount = maxf(hit.slow_amount, tide.power)
		hit.slow_time = maxf(hit.slow_time, tide.duration)
	if RunState.is_active():
		var ash := RunState.relic_power("burn")
		if ash > 0.0:
			hit.burn_dps = maxf(hit.burn_dps, ash)
			hit.burn_time = maxf(hit.burn_time, 2.0)
	return hit


## Warrior's Fury: extra damage while below half health.
func fury_multiplier() -> float:
	var fury := get_boon("warriors_fury")
	if fury and health < character.max_health / 2.0:
		return 1.0 + fury.power
	return 1.0


## Called after each of the hero's hits lands.
func on_damage_dealt(_amount: float) -> void:
	pass


func register_kill() -> void:
	kills += 1
	var rain := get_boon("cleansing_rain")
	if rain and kills % rain.count == 0:
		heal(int(rain.power))
	if attack.is_special_active("frenzy"):
		heal(2)
	if RunState.is_active():
		RunState.kills += 1
		var every := RunState.relic_power("heal_on_kill")
		if every > 0.0 and kills % int(every) == 0:
			heal(1)


## Permanent upgrades bought at Bathala's shrine.
func _apply_shrine_upgrades() -> void:
	character.max_health += int(SaveData.bonus("max_health"))
	character.attack_damage += SaveData.bonus("attack_damage")
	character.move_speed += SaveData.bonus("move_speed")


func _update_dash(delta: float, input: Vector2) -> void:
	if dash_charges_left < character.dash_charges:
		_dash_recharge -= delta
		if _dash_recharge <= 0.0:
			dash_charges_left += 1
			_dash_recharge = character.dash_cooldown
	if _dash_left > 0.0:
		_dash_left -= delta
		_dash_strike()
		_afterimage_left -= delta
		if _afterimage_left <= 0.0:
			_afterimage_left = AFTERIMAGE_INTERVAL
			_spawn_afterimage()
	elif Input.is_action_just_pressed("dash") and dash_charges_left > 0 and health > 0:
		dash_charges_left -= 1
		if _dash_recharge <= 0.0:
			_dash_recharge = character.dash_cooldown
		_dash_left = DASH_TIME
		_dash_struck.clear()
		_dash_dir = input.normalized() if input != Vector2.ZERO else facing
		Fx.play("dash", 0.1, -4.0)


func _dash_strike() -> void:
	# Hangin ng Amihan: dashing through enemies hits them.
	if not RunState.is_active():
		return
	var power := RunState.relic_power("dash_strike")
	if power <= 0.0:
		return
	for enemy: Enemy in get_tree().get_nodes_in_group("enemies"):
		var id := enemy.get_instance_id()
		if not _dash_struck.has(id) and enemy.global_position.distance_to(global_position) <= 40.0 + enemy.data.radius:
			_dash_struck[id] = true
			attack.strike(enemy, power, _dash_dir * 300.0)


func _spawn_afterimage() -> void:
	if _sprite == null:
		return
	var ghost := Sprite2D.new()
	ghost.texture = _sprite.texture
	ghost.scale = _sprite.scale
	ghost.flip_h = _sprite.flip_h
	ghost.position = position + _sprite.position
	ghost.modulate = Color(character.color, 0.5)
	get_parent().add_child(ghost)
	var fade := ghost.create_tween()
	fade.tween_property(ghost, "modulate:a", 0.0, 0.25)
	fade.tween_callback(ghost.queue_free)


func _build_look() -> void:
	if character.sprite:
		_sprite = Sprite2D.new()
		_sprite.texture = character.sprite
		_sprite.scale = Vector2.ONE * (character.sprite_height / character.sprite.get_height())
		_sprite.position.y = -character.sprite_height * 0.3
		var look := ShaderMaterial.new()
		look.shader = SPRITE_FX
		look.set_shader_parameter("outline_width", 2.0 / _sprite.scale.x * 0.5)
		look.set_shader_parameter("rim_color", Color(1.0, 0.92, 0.75))
		_sprite.material = look
		add_child(_sprite)
	if SaveData.low_effects:
		return
	var light := PointLight2D.new()
	light.texture = Fx.light_texture()
	light.texture_scale = 5.0
	light.energy = 1.0
	light.color = Color(1.0, 0.92, 0.78)
	add_child(light)


## Called by the attack each time it strikes.
func on_attack() -> void:
	_punch = 1.0


func _update_look(delta: float, input: Vector2) -> void:
	_hurt_flash = maxf(_hurt_flash - delta, 0.0)
	if _sprite:
		if absf(facing.x) > 0.1:
			_sprite.flip_h = (facing.x < 0.0) == character.sprite_faces_right
		# Hop while walking, breathe while idle, lean into the run, pop on attacks.
		var moving := input != Vector2.ZERO or _dash_left > 0.0
		_walk_time = _walk_time + delta * 12.0 if moving else 0.0
		_idle_time += delta
		var bounce := absf(sin(_walk_time)) * 0.07 if moving else sin(_idle_time * 2.4) * 0.015
		_punch = move_toward(_punch, 0.0, delta * 5.0)
		var pop := sin(_punch * PI) * 0.14
		var base := character.sprite_height / character.sprite.get_height()
		var stretch := 0.12 if _dash_left > 0.0 else 0.0
		_sprite.scale = Vector2(base * (1.0 - bounce * 0.5 + pop + stretch), base * (1.0 + bounce + pop * 0.5 - stretch * 0.6))
		_lean = lerpf(_lean, clampf(velocity.x / 900.0, -0.14, 0.14), minf(delta * 10.0, 1.0))
		_sprite.rotation = _lean
		_sprite.position.y = -character.sprite_height * 0.3 - absf(sin(_walk_time)) * 6.0
		var tint := Color.WHITE
		(_sprite.material as ShaderMaterial).set_shader_parameter("flash", 0.4 if _hurt_flash > 0.0 else 0.0)
		(_sprite.material as ShaderMaterial).set_shader_parameter("flash_color", Color(1.0, 0.3, 0.3))
		if _hurt_flash > 0.0:
			tint = Color(1.0, 0.6, 0.6)
		elif _invulnerable_left > 0.0 and fmod(_invulnerable_left, 0.12) < 0.06:
			tint = Color(1, 1, 1, 0.4)
		_sprite.modulate = tint
	queue_redraw()


func _drop_fire(delta: float) -> void:
	var trail := get_boon("blazing_trail")
	if trail == null:
		return
	_fire_patch_left -= delta
	if _fire_patch_left > 0.0:
		return
	_fire_patch_left = FIRE_PATCH_INTERVAL
	var patch: FirePatch = load(FIRE_PATCH_SCENE_PATH).instantiate()
	patch.damage_per_second = trail.power
	patch.lifetime = trail.duration
	patch.position = position
	# Behind the player and enemies, so the fire doesn't cover them.
	get_parent().add_child(patch)
	get_parent().move_child(patch, 0)


func _check_contact_damage() -> void:
	# Take one hit from the strongest enemy touching us.
	var damage := 0
	var touching: Array[Enemy] = []
	for body in _hurtbox.get_overlapping_bodies():
		if body is Enemy and body.is_targetable() and body.health > 0.0:
			damage = maxi(damage, body.contact_damage())
			touching.append(body)
	if damage > 0:
		take_damage(damage)
		var away := Vector2.ZERO
		for enemy in touching:
			away += enemy.global_position.direction_to(global_position)
		_knockback = away.normalized() * CONTACT_KNOCKBACK
		# Sungay ng Kalabaw: whatever touches you gets hurt back.
		var thorns := RunState.relic_power("thorns") if RunState.is_active() else 0.0
		if thorns > 0.0:
			for enemy in touching:
				attack.strike(enemy, thorns, global_position.direction_to(enemy.global_position) * 200.0)


func _draw() -> void:
	# Shadow under the hero; a placeholder body when there is no sprite.
	draw_set_transform(Vector2(0, 6), 0.0, Vector2(1.0, 0.4))
	draw_circle(Vector2.ZERO, BODY_RADIUS * 1.2, Color(0, 0, 0, 0.4))
	draw_set_transform(Vector2.ZERO)
	if _sprite == null:
		draw_circle(Vector2.ZERO, BODY_RADIUS, character.placeholder_color)
		draw_line(Vector2.ZERO, facing * (BODY_RADIUS + 6.0), Color.WHITE, 3.0)
	if _dash_left > 0.0 or attack.is_stampeding():
		draw_arc(Vector2(0, -10), BODY_RADIUS + 8.0, 0.0, TAU, 24, Color(character.color, 0.6), 3.0)
