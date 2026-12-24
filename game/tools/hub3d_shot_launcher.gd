# Author: Karl Bien Madrid
extends SceneTree
## Starts tools/hub3d_shot.gd one frame late (autoloads must exist first).


func _initialize() -> void:
	_start.call_deferred()


func _start() -> void:
	root.add_child(load("res://tools/hub3d_shot.gd").new())
