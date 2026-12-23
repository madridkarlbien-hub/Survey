# Author: Karl Bien Madrid
extends SceneTree
## Runs every test method in tests/test_*.gd and prints PASS/FAIL for each.
## Exits with code 1 if any test fails. Start it with tools/run_tests.sh.

const TEST_DIR := "res://tests/"


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	seed(12345)
	# Tests use their own save file, so they never touch real progress.
	var save_data := root.get_node("SaveData")
	save_data.save_path = "user://test_save.json"
	save_data.reset()
	save_data.hero_override = load("res://tests/fixtures/test_hero.tres")
	root.get_node("Fx").hitstop_enabled = false
	var passed := 0
	var failed: Array[String] = []
	for file in DirAccess.get_files_at(TEST_DIR):
		if not (file.begins_with("test_") and file.ends_with(".gd")):
			continue
		# TEST_ONLY=name runs just the matching test file (for quick checks).
		if OS.get_environment("TEST_ONLY") != "" and not file.contains(OS.get_environment("TEST_ONLY")):
			continue
		var script: GDScript = load(TEST_DIR + file)
		if script == null or not script.can_instantiate():
			failed.append(file)
			print("  FAIL  ", file, " could not be loaded (see errors above)")
			continue
		var seen := {}
		for method in script.get_script_method_list():
			var test_name: String = method.name
			if not test_name.begins_with("test_") or seen.has(test_name):
				continue
			seen[test_name] = true
			# Untyped on purpose: naming TestCase here would compile the tests
			# before autoloads such as RunState exist.
			var test = script.new()
			test.tree = self
			await test.call(test_name)
			await test.cleanup()
			var label := "%s > %s" % [file.get_basename(), test_name]
			if test.failures.is_empty():
				passed += 1
				print("  PASS  ", label)
			else:
				failed.append(label)
				print("  FAIL  ", label)
				for failure in test.failures:
					print("          - ", failure)
	root.get_node("Fx").shutdown()
	await process_frame
	print("\n%d passed, %d failed" % [passed, failed.size()])
	quit(1 if failed.size() > 0 else 0)
