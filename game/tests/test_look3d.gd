# Author: Karl Bien Madrid
extends TestCase
## Art direction: every act has a full look (Palette3D), the hero gets its
## readability treatment (warm rim, gold outline, light pool, vignette), and
## the Corrupted get a crimson ink line.

const SCENE := "res://prototype3d/proto_room.tscn"
const KEYS := ["sky", "fog", "ambient", "moon", "grass_a", "grass_b", "moss", "litter", "loam", "trail",
	"leaf", "tree_rim", "top_light", "vignette"]


func test_every_act_has_a_full_look() -> void:
	check_eq(Palette3D.ACTS.size(), Data3D.ACTS.size(), "one look per act")
	for act in Data3D.ACTS.size():
		var look := Palette3D.for_act(act, Data3D.ACTS[act])
		for key: String in KEYS:
			check(look.has(key), "act %d look has %s" % [act, key])
		check_eq(look["hp"], Data3D.ACTS[act]["hp"], "gameplay numbers are kept")


func test_hero_and_foes_read_apart() -> void:
	Run3D.start("tikbalang", "")
	Run3D.room_kind = "fight"
	Run3D.twist = ""
	var room: Node = load(SCENE).instantiate()
	tree.root.add_child(room)
	_room = room
	await wait_frames(4)
	var mat: ShaderMaterial = room.hero.materials[0]
	check_eq(mat.get_shader_parameter("rim_color"), Readability3D.HERO_RIM, "the hero has the warm rim")
	check_eq((mat.next_pass as ShaderMaterial).get_shader_parameter("color"), Readability3D.HERO_OUTLINE, "the hero has a gold-brown outline")
	room.to_spawn = 0
	var foe: Corrupted3D = room.spawn_enemy("minion")
	await wait_frames(2)
	var outlined := false
	for m: ShaderMaterial in foe.materials:
		if m.next_pass and (m.next_pass as ShaderMaterial).get_shader_parameter("color") == Look3D.FOE_OUTLINE:
			outlined = true
	check(outlined, "the Corrupted have a crimson outline")
	room.queue_free()
