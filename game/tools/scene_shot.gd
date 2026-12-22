# Author: Karl Bien Madrid
extends Node
## Screenshot any scene for visual checks.
## Run: xvfb-run godot --path game -s res://tools/scene_shot_launcher.gd -- <scene path> <out name> [frames]


func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	SaveData.save_path = "user://ui_preview_save.json"
	SaveData.reset()
	SaveData.runs = 2
	SaveData.seen_story = true
	get_tree().change_scene_to_file(args[0])
	var frames := int(args[2]) if args.size() > 2 else 60
	for i in frames:
		await get_tree().process_frame
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("res://screenshots/%s.png" % args[1])
	get_tree().quit()
