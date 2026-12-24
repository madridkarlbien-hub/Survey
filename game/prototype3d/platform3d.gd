# Author: Karl Bien Madrid
extends Node
## The platform layer (autoload `Platform`): things that outlive one scene.
## - Follows the last input device (Gamepad3D.using_pad) so screens show
##   controller glyphs or key caps, and stops a held left stick from
##   skipping through menus (only a fresh push moves the selection).
## - Shows achievement toasts (AchievementToast3D) over every scene.
## - Pushes saved achievements to Steam at startup (Achievements3D).
## Other code never names this autoload (see the CLAUDE.md gotcha); it reads
## the static state in Gamepad3D and Achievements3D instead.

var toast: AchievementToast3D


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	toast = AchievementToast3D.new()
	add_child(toast)
	Achievements3D.sync_platform.call_deferred()


func _input(event: InputEvent) -> void:
	if Gamepad3D.note_event(event):
		get_viewport().set_input_as_handled()
