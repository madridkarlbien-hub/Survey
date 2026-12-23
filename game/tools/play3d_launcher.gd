# Author: Karl Bien Madrid
extends SceneTree
## Starts tools/play3d.gd one frame late (autoloads must exist first).


func _initialize() -> void:
	_start.call_deferred()


func _start() -> void:
	root.add_child(load("res://tools/play3d.gd").new())
