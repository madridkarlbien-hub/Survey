# Author: Karl Bien Madrid
extends Node
## Game-feel helpers, available everywhere as `Fx`: sound effects, music,
## screen shake, hit-stop, floating damage numbers and particle bursts.
## Settings (volumes, shake) live in SaveData.

const SFX_DIR := "res://audio/sfx/"
const MUSIC_DIR := "res://audio/music/"
const AMBIENCE_DIR := "res://audio/ambience/"
## Music dips this much while a menu pauses the game (level-up cards, pause).
const DUCK_PAUSED_DB := -6.0
## ...and this much under a victory / defeat sting.
const DUCK_STING_DB := -14.0
const STINGS := ["victory", "defeat"]
## Ambience (insects, frogs, wind) sits this far under the music volume.
const AMBIENCE_DB := -9.0
const VOICES := 16
## The same sound can't restart more often than this (keeps swarms from roaring).
const SFX_MIN_GAP_MS := 40
const MAX_NUMBERS := 40
const MAX_BURSTS := 40
const NUMBER_SCRIPT := preload("res://scenes/fx/damage_number.gd")

## Off in automated tests, so time runs normally.
var hitstop_enabled := true
## No sound at all (automated runs with no audio device).
var muted := false

var _voices: Array[AudioStreamPlayer] = []
var _next_voice := 0
var _music: AudioStreamPlayer
var _music_name := ""
var _music_base_db := 0.0
var _duck_db := 0.0
var _sting_until := 0
var _ambience: AudioStreamPlayer
var _ambience_name := ""
var _ambience_scene := ""
var _streams := {}
var _last_played := {}
var _shake := 0.0
var _hitstop_left := 0.0
var _light_texture: GradientTexture2D


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	muted = DisplayServer.get_name() == "headless"
	for i in VOICES:
		var voice := AudioStreamPlayer.new()
		add_child(voice)
		_voices.append(voice)
	_music = AudioStreamPlayer.new()
	add_child(_music)
	_ambience = AudioStreamPlayer.new()
	add_child(_ambience)


func _process(delta: float) -> void:
	# `delta` is slowed by hit-stop, so measure real time for these.
	var real_delta := delta / maxf(Engine.time_scale, 0.001)
	if _hitstop_left > 0.0:
		_hitstop_left -= real_delta
		if _hitstop_left <= 0.0:
			Engine.time_scale = 1.0
	var camera := get_viewport().get_camera_2d()
	if camera:
		camera.offset = Vector2(randf_range(-1, 1), randf_range(-1, 1)) * _shake
	_shake = move_toward(_shake, 0.0, 40.0 * real_delta)
	if not muted:
		_update_ducking(real_delta)


## Play a sound effect by name (a file in audio/sfx/), with a little pitch variety.
func play(sound: String, pitch_spread := 0.08, volume_db := 0.0) -> void:
	if muted:
		return
	var now := Time.get_ticks_msec()
	if now - int(_last_played.get(sound, -1000)) < SFX_MIN_GAP_MS:
		return
	_last_played[sound] = now
	if sound in STINGS:
		_sting_until = now + 4500
	var stream := _stream(SFX_DIR + sound + ".ogg")
	if stream == null or SaveData.sfx_volume <= 0.0:
		return
	var voice := _voices[_next_voice]
	_next_voice = (_next_voice + 1) % VOICES
	voice.stream = stream
	voice.pitch_scale = 1.0 + randf_range(-pitch_spread, pitch_spread)
	voice.volume_db = linear_to_db(SaveData.sfx_volume) + volume_db
	voice.play()


## Switch the background music (a file in audio/music/). Same track keeps playing.
func music(track: String) -> void:
	if muted:
		return
	apply_volumes()
	if track == _music_name:
		return
	_music_name = track
	var stream: AudioStreamOggVorbis = music_stream(track)
	if stream == null:
		_music.stop()
		return
	stream.loop = true
	_music.stream = stream
	_music.play()


## The stream for a music track; "battle_2" falls back to "battle" when an
## act has no track of its own.
func music_stream(track: String) -> AudioStream:
	var stream := _stream(MUSIC_DIR + track + ".ogg")
	if stream == null and track.contains("_"):
		stream = _stream(MUSIC_DIR + track.get_slice("_", 0) + ".ogg")
	return stream


## A quiet looping bed under the music (a file in audio/ambience/, "" = none).
## It stops by itself when the scene that asked for it is left.
func ambience(name: String) -> void:
	if muted:
		return
	apply_volumes()
	var scene := get_tree().current_scene
	_ambience_scene = scene.scene_file_path if scene else ""
	if name == _ambience_name:
		return
	_ambience_name = name
	var stream: AudioStreamOggVorbis = _stream(AMBIENCE_DIR + name + ".ogg") if name != "" else null
	if stream == null:
		_ambience.stop()
		return
	stream.loop = true
	_ambience.stream = stream
	_ambience.volume_db = _music_base_db + AMBIENCE_DB
	_ambience.play()


func _update_ducking(real_delta: float) -> void:
	var target := 0.0
	if get_tree().paused:
		target = DUCK_PAUSED_DB
	if Time.get_ticks_msec() < _sting_until:
		target = DUCK_STING_DB
	# Duck quickly, come back gently.
	var rate := 30.0 if target < _duck_db else 8.0
	_duck_db = move_toward(_duck_db, target, rate * real_delta)
	_music.volume_db = _music_base_db + _duck_db
	if _ambience_name != "":
		var scene := get_tree().current_scene
		if scene != null and scene.scene_file_path != _ambience_scene:
			_ambience.stop()
			_ambience_name = ""
		else:
			_ambience.volume_db = _music_base_db + AMBIENCE_DB + _duck_db * 0.5


## Stop and let go of every sound (before quitting, so nothing leaks).
func shutdown() -> void:
	for voice in _voices:
		voice.stop()
		voice.stream = null
	_music.stop()
	_music.stream = null
	_music_name = ""
	_ambience.stop()
	_ambience.stream = null
	_ambience_name = ""
	_streams.clear()
	Engine.time_scale = 1.0


func _exit_tree() -> void:
	shutdown()


func apply_volumes() -> void:
	_music_base_db = linear_to_db(maxf(SaveData.music_volume, 0.0001))
	_music.volume_db = _music_base_db + _duck_db
	_music.stream_paused = SaveData.music_volume <= 0.0
	_ambience.stream_paused = SaveData.music_volume <= 0.0


func shake(amount: float) -> void:
	if SaveData.screen_shake:
		_shake = minf(_shake + amount, 24.0)


## Freeze the action for a split second, so big hits land with weight.
func hitstop(seconds: float) -> void:
	if not hitstop_enabled:
		return
	Engine.time_scale = 0.05
	_hitstop_left = maxf(_hitstop_left, seconds)


func number(at: Vector2, amount: float, color := Color.WHITE, big := false) -> void:
	var scene := get_tree().current_scene
	if scene == null or get_tree().get_node_count_in_group("damage_numbers") >= MAX_NUMBERS:
		return
	var label: Node2D = NUMBER_SCRIPT.new()
	label.text = str(maxi(1, roundi(amount)))
	label.color = color
	label.big = big
	label.position = at + Vector2(randf_range(-8, 8), -20)
	scene.add_child(label)


## A one-shot spray of particles (hits, deaths, pickups).
func burst(at: Vector2, color: Color, amount := 12, speed := 160.0, size := 4.0) -> void:
	var scene := get_tree().current_scene
	if scene == null or get_tree().get_node_count_in_group("fx_bursts") >= MAX_BURSTS:
		return
	if SaveData.low_effects:
		amount = maxi(4, amount / 2)
	var particles := CPUParticles2D.new()
	particles.add_to_group("fx_bursts")
	particles.position = at
	particles.amount = amount
	particles.one_shot = true
	particles.explosiveness = 1.0
	particles.lifetime = 0.5
	particles.direction = Vector2.UP
	particles.spread = 180.0
	particles.gravity = Vector2.ZERO
	particles.initial_velocity_min = speed * 0.4
	particles.initial_velocity_max = speed
	particles.damping_min = speed
	particles.damping_max = speed * 1.5
	particles.scale_amount_min = size * 0.6
	particles.scale_amount_max = size
	var fade := Gradient.new()
	fade.set_color(0, color)
	fade.set_color(1, Color(color, 0.0))
	particles.color_ramp = fade
	particles.emitting = true
	scene.add_child(particles)
	particles.finished.connect(particles.queue_free)


func _stream(path: String) -> AudioStream:
	if not _streams.has(path):
		_streams[path] = load(path) if ResourceLoader.exists(path) else null
	return _streams[path]


## A soft round glow for PointLight2D (heroes, torches).
func light_texture() -> GradientTexture2D:
	if _light_texture == null:
		var fade := Gradient.new()
		fade.set_color(0, Color(1, 1, 1, 1))
		fade.set_color(1, Color(1, 1, 1, 0))
		_light_texture = GradientTexture2D.new()
		_light_texture.gradient = fade
		_light_texture.fill = GradientTexture2D.FILL_RADIAL
		_light_texture.fill_from = Vector2(0.5, 0.5)
		_light_texture.fill_to = Vector2(1.0, 0.5)
		_light_texture.width = 256
		_light_texture.height = 256
	return _light_texture


## Change scene behind a quick fade through the night (instant when headless,
## so tests and the playtest bot are unaffected).
func change_scene(path: String) -> void:
	if muted or _fading:
		get_tree().change_scene_to_file.call_deferred(path)
		return
	_fading = true
	if _fade == null:
		var layer := CanvasLayer.new()
		layer.layer = 100
		layer.process_mode = Node.PROCESS_MODE_ALWAYS
		add_child(layer)
		_fade = ColorRect.new()
		_fade.color = Color(0.03, 0.02, 0.05, 0.0)
		_fade.set_anchors_preset(Control.PRESET_FULL_RECT)
		_fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
		layer.add_child(_fade)
	var tween := create_tween().set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	tween.tween_property(_fade, "color:a", 1.0, 0.22)
	await tween.finished
	get_tree().paused = false
	get_tree().change_scene_to_file(path)
	await get_tree().process_frame
	await get_tree().process_frame
	var back := create_tween().set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)
	back.tween_property(_fade, "color:a", 0.0, 0.35)
	await back.finished
	_fading = false


var _fade: ColorRect
var _fading := false
