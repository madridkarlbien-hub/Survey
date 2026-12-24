# Author: Karl Bien Madrid
extends Logger
## Counts engine and script errors for the headless bot, so a run that prints
## an error is reported as a problem. Errors can arrive from other threads.

var errors: Array[String] = []
var _lock := Mutex.new()


func _log_error(function: String, file: String, line: int, code: String, rationale: String, _editor_notify: bool, error_type: int, _script_backtraces: Array[ScriptBacktrace]) -> void:
	if error_type == ERROR_TYPE_WARNING:
		return
	_lock.lock()
	errors.append("%s (%s:%d %s) frame %d" % [rationale if rationale != "" else code, file.get_file(), line, function, Engine.get_process_frames()])
	_lock.unlock()


func take() -> Array[String]:
	_lock.lock()
	var out := errors.duplicate()
	errors.clear()
	_lock.unlock()
	return out
