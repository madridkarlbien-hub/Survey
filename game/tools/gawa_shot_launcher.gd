# Author: Karl Bien Madrid
extends SceneTree
## Starts tools/gawa_shot.gd one frame late (autoloads must exist first).


func _initialize() -> void:
	_start.call_deferred()


func _start() -> void:
	root.add_child(load("res://tools/gawa_shot.gd").new())
