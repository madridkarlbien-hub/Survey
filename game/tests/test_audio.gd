# Author: Karl Bien Madrid
extends TestCase
## Audio: every sound the code asks for by name exists, every act has its
## battle music (or falls back), and the ambience loops are there.

const CODE_DIRS := ["res://prototype3d/", "res://scenes/", "res://autoload/"]


func test_every_played_sound_exists() -> void:
	var regex := RegEx.new()
	regex.compile("Fx\\.play\\(\"([a-z_0-9]+)\"")
	var names := {}
	for dir in CODE_DIRS:
		_collect(dir, regex, names)
	# Picked with a ternary, so the regex above can't see them.
	for extra in ["crit", "elite_death", "hover", "boss_phase"]:
		names[extra] = true
	check(names.size() > 15, "found the sound names in the code")
	for sound in names:
		check(ResourceLoader.exists("res://audio/sfx/%s.ogg" % sound), "sound '%s' exists" % sound)


func test_music_for_every_act_and_ambience() -> void:
	for track in ["hub", "battle", "battle_2", "battle_3", "boss"]:
		check(ResourceLoader.exists("res://audio/music/%s.ogg" % track), "music '%s' exists" % track)
	for act in Data3D.ACTS.size():
		var own := "res://audio/music/battle_%d.ogg" % (act + 1)
		check(ResourceLoader.exists(own) or ResourceLoader.exists("res://audio/music/battle.ogg"),
			"act %d has battle music" % (act + 1))
		check(ResourceLoader.exists("res://audio/ambience/amb_%d.ogg" % (act + 1)), "act %d has ambience" % (act + 1))


func test_ambience_and_music_calls_are_safe_headless() -> void:
	# Muted when headless: these must simply do nothing, without errors.
	Fx.music("battle_9")
	Fx.ambience("amb_1")
	Fx.ambience("")
	Fx.play("victory")
	check(true, "audio calls are safe")


func _collect(dir: String, regex: RegEx, names: Dictionary) -> void:
	for file in DirAccess.get_files_at(dir):
		if file.ends_with(".gd"):
			var text := FileAccess.get_file_as_string(dir + file)
			for m in regex.search_all(text):
				names[m.get_string(1)] = true
	for sub in DirAccess.get_directories_at(dir):
		_collect(dir + sub + "/", regex, names)


func test_music_falls_back_per_act() -> void:
	var own: AudioStream = Fx.music_stream("battle_3")
	check(own != null and own.resource_path.ends_with("battle_3.ogg"), "act 3 has its own music")
	var fallback: AudioStream = Fx.music_stream("battle_1")
	check(fallback != null and fallback.resource_path.ends_with("battle.ogg"), "act 1 falls back to battle")
	check(Fx.music_stream("nothing") == null, "unknown track is null")
