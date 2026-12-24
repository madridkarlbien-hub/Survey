# Author: Karl Bien Madrid
class_name Hud3D
extends Control
## The drawn HUD of the 3D run (lacquer black and gold): HP, dashes and the
## special meter (bottom left); level, XP, ginto and rerolls (top left); where
## you are and the goal or boss bar (top centre); omen and twist (top right);
## your build as icons (bottom right); a minimap (top right, Minimap3D); and
## the labels over each door.

const GOLD := Color(0.86, 0.68, 0.36)
const INK := Color(0.06, 0.04, 0.08, 0.88)
const CREAM := Color(1.0, 0.9, 0.7)

var room: Node3D
var _font: Font = preload("res://fonts/AlegreyaSC-Bold.ttf")
var _num: Font = preload("res://fonts/AlegreyaSans-Bold.ttf")
var _time := 0.0
var _hurt := 0.0
var _last_hp := 0.0
## XP bar fill as shown (eases toward the real value) and the level-up pop.
var _xp_shown := 0.0
var _level_shown := -1
var _pop := 0.0


func _process(delta: float) -> void:
	_time += delta
	if not Run3D.active:
		return
	if Run3D.level != _level_shown:
		if _level_shown >= 0:
			_pop = 1.0
			_xp_shown = 0.0
		_level_shown = Run3D.level
	_pop = maxf(0.0, _pop - delta * 2.2)
	var target := clampf(float(Run3D.xp) / Run3D.xp_needed(), 0.0, 1.0)
	_xp_shown = lerpf(_xp_shown, target, minf(1.0, delta * 8.0))


func _draw() -> void:
	if room == null or room.hero == null or not Run3D.active:
		return
	var view := get_viewport_rect().size
	var hero: Hero3D = room.hero
	_draw_danger(view, hero)
	_draw_vitals(hero, view)
	_draw_progress(view)
	_draw_goal(view)
	_draw_badges(view)
	Minimap3D.draw(self, room, Vector2(view.x - 92, 196), 76.0, _time)
	_draw_build(view)
	if room.state == "doors":
		_draw_doors()


## Low HP: the screen edges throb crimson with a heartbeat (lub-dub) that
## quickens as HP drops; any hit also flashes the edges briefly.
func _draw_danger(view: Vector2, hero: Hero3D) -> void:
	if hero.health < _last_hp - 0.5:
		_hurt = minf(1.0, _hurt + 0.35 + (_last_hp - hero.health) / hero.max_health * 3.0)
	_last_hp = hero.health
	_hurt = maxf(0.0, _hurt - get_process_delta_time() * 2.2)
	var frac := clampf(hero.health / hero.max_health, 0.0, 1.0)
	var danger := 0.0 if hero.dead else clampf(1.0 - frac / 0.35, 0.0, 1.0)
	var beat := 0.0
	if danger > 0.0:
		var period := lerpf(1.15, 0.62, danger)
		var ph := fmod(_time, period) / period
		beat = maxf(exp(-pow((ph - 0.04) / 0.045, 2.0)), 0.65 * exp(-pow((ph - 0.2) / 0.05, 2.0)))
	var strength := danger * (0.22 + 0.45 * beat) + _hurt * 0.45
	if strength <= 0.01:
		return
	var band := 70.0 + 70.0 * danger + 40.0 * beat + 40.0 * _hurt
	# Two layers: a soft wide crimson glow and a tight darker rim.
	_edge_glow(view, band, Color(0.85, 0.04, 0.1, strength * 0.75))
	_edge_glow(view, band * 0.35, Color(0.25, 0.0, 0.03, strength * 0.9))


func _edge_glow(view: Vector2, band: float, red: Color) -> void:
	var clear := Color(red, 0.0)
	var w := view.x
	var h := view.y
	# Each edge is a trapezoid whose inner corners meet the next edge, so the
	# corners blend without darker overlaps.
	var quads := [
		[Vector2(0, 0), Vector2(w, 0), Vector2(w - band, band), Vector2(band, band)],
		[Vector2(w, h), Vector2(0, h), Vector2(band, h - band), Vector2(w - band, h - band)],
		[Vector2(0, h), Vector2(0, 0), Vector2(band, band), Vector2(band, h - band)],
		[Vector2(w, 0), Vector2(w, h), Vector2(w - band, h - band), Vector2(w - band, band)],
	]
	for q: Array in quads:
		draw_polygon(PackedVector2Array(q), PackedColorArray([red, red, clear, clear]))


func _panel(rect: Rect2) -> void:
	draw_rect(rect, INK)
	draw_rect(rect, GOLD, false, 1.5)


func _draw_vitals(hero: Hero3D, view: Vector2) -> void:
	var bar := Rect2(24, view.y - 60, 320, 22)
	_panel(bar.grow(4))
	var frac := clampf(hero.health / hero.max_health, 0.0, 1.0)
	draw_rect(Rect2(bar.position, Vector2(bar.size.x * frac, bar.size.y)), Color(0.86, 0.18, 0.22))
	draw_rect(Rect2(bar.position, Vector2(bar.size.x * frac, 6)), Color(1, 1, 1, 0.18))
	draw_string(_num, bar.position + Vector2(0, 17), "%d / %d" % [ceili(hero.health), int(hero.max_health)], HORIZONTAL_ALIGNMENT_CENTER, bar.size.x, 17, Color(1, 0.95, 0.9))
	var data: Dictionary = Data3D.HEROES[Run3D.hero_id]
	Icons.medallion(self, data["icon"], Vector2(38, view.y - 92), 16, data["color"])
	draw_string(_font, Vector2(62, view.y - 85), data["name"].to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, 18, GOLD)
	for i in hero.max_dash_charges:
		var c := Vector2(362 + i * 22, view.y - 49)
		var pts := PackedVector2Array([c + Vector2(0, -8), c + Vector2(7, 0), c + Vector2(0, 8), c + Vector2(-7, 0)])
		draw_colored_polygon(pts, Color(0.55, 0.85, 1.0) if i < hero.dash_charges else Color(0.2, 0.25, 0.3))
	var meter := Rect2(24, view.y - 28, 320, 9)
	_panel(meter.grow(2))
	var full := hero.special_meter >= 1.0
	var pulse := 0.7 + 0.3 * sin(_time * 8.0) if full else 1.0
	draw_rect(Rect2(meter.position, Vector2(meter.size.x * hero.special_meter, meter.size.y)), Color(1.0, 0.7, 0.25) * pulse)
	if full:
		var special: String = data["special_name"]
		draw_string(_font, Vector2(354, view.y - 18), "Q: %s" % special.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, 17, Color(1.0, 0.8, 0.4))


func _draw_progress(_view: Vector2) -> void:
	draw_string(_font, Vector2(24, 38), "Level", HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color(CREAM, 0.85))
	# The level number pops (grows, flashes gold) when you level up.
	var pop := _pop * _pop
	var anchor := Vector2(86, 39)
	draw_set_transform(anchor, 0.0, Vector2.ONE * (1.0 + 0.6 * pop))
	draw_string(_font, Vector2(0, 0), str(Run3D.level), HORIZONTAL_ALIGNMENT_LEFT, -1, 28, CREAM.lerp(Color(1.0, 0.85, 0.3), pop))
	draw_set_transform(Vector2.ZERO)
	var xp_bar := Rect2(24, 50, 230, 10)
	_panel(xp_bar.grow(2))
	draw_rect(Rect2(xp_bar.position, Vector2(xp_bar.size.x * _xp_shown, xp_bar.size.y)), Color(0.45, 0.85, 1.0).lerp(Color.WHITE, pop))
	draw_rect(Rect2(xp_bar.position, Vector2(xp_bar.size.x * _xp_shown, 3)), Color(1, 1, 1, 0.25))
	Icons.medallion(self, "coin", Vector2(36, 82), 11, Color(1.0, 0.82, 0.3))
	draw_string(_num, Vector2(54, 89), str(Run3D.ginto), HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color(1.0, 0.88, 0.45))
	Icons.medallion(self, "whirl", Vector2(122, 82), 11, Color(0.7, 0.85, 1.0))
	draw_string(_num, Vector2(140, 89), "%d rerolls" % Run3D.rerolls, HORIZONTAL_ALIGNMENT_LEFT, -1, 17, Color(0.8, 0.9, 1.0))
	draw_string(_num, Vector2(24, 116), "%d slain" % Run3D.kills, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color(CREAM, 0.7))


func _draw_goal(view: Vector2) -> void:
	var act: Dictionary = Data3D.ACTS[Run3D.act]
	var where := "Act %d  -  %s  -  Room %d of %d" % [Run3D.act + 1, act["name"], Run3D.room + 1, Data3D.ROOMS_PER_ACT + 1]
	if Run3D.room_kind in Arena3D.COMBAT and room.world:
		where += "  -  " + room.world.layout_name()
	draw_string(_font, Vector2(0, 30), where, HORIZONTAL_ALIGNMENT_CENTER, view.x, 18, Color(GOLD, 0.9))
	var goal := ""
	match room.state:
		"fight":
			match Run3D.room_kind:
				"survive":
					goal = "Survive  %d" % ceili(maxf(room.survive_left, 0.0))
				"boss":
					_draw_boss(view)
				_:
					goal = "Foes left: %d" % (room.enemies.size() + room.to_spawn)
		"doors":
			goal = "Choose a door"
	if goal != "":
		draw_string(_font, Vector2(0, 62), goal, HORIZONTAL_ALIGNMENT_CENTER, view.x, 28, CREAM)


func _draw_boss(view: Vector2) -> void:
	var boss: Corrupted3D = room.boss
	if boss == null or not is_instance_valid(boss):
		return
	var w := 560.0
	var bar := Rect2((view.x - w) / 2.0, 70, w, 16)
	_panel(bar.grow(4))
	var frac := clampf(boss.health / boss.max_health, 0.0, 1.0)
	var flicker := 0.8 + 0.2 * sin(_time * 12.0) if boss._enraged else 1.0
	draw_rect(Rect2(bar.position, Vector2(w * frac, bar.size.y)), Color(0.75, 0.12, 0.18) * flicker)
	for i in range(1, 4):
		var x := bar.position.x + w * i / 4.0
		draw_line(Vector2(x, bar.position.y), Vector2(x, bar.end.y), Color(0, 0, 0, 0.6), 2.0)
	# The phase change happens at half HP: mark it on the bar.
	var mid := bar.position.x + w * 0.5
	draw_line(Vector2(mid, bar.position.y - 4), Vector2(mid, bar.end.y + 4), Color(1.0, 0.85, 0.5, 0.9), 2.0)
	Icons.medallion(self, "skull", Vector2(bar.position.x - 22, bar.position.y + 8), 14, Color(1.0, 0.3, 0.3))
	Icons.medallion(self, "skull", Vector2(bar.end.x + 22, bar.position.y + 8), 14, Color(1.0, 0.3, 0.3))
	draw_string(_font, Vector2(0, 62), room.boss_name().to_upper(), HORIZONTAL_ALIGNMENT_CENTER, view.x, 26, Color(1.0, 0.7, 0.6))
	var phase := "Phase 2 of 2  -  ENRAGED" if boss._enraged else "Phase 1 of 2"
	draw_string(_num, Vector2(bar.position.x, bar.end.y + 22), phase, HORIZONTAL_ALIGNMENT_LEFT, w, 16, Color(1.0, 0.5, 0.45) if boss._enraged else Color(CREAM, 0.8))
	draw_string(_num, Vector2(bar.position.x, bar.end.y + 22), "%d%%" % ceili(frac * 100.0), HORIZONTAL_ALIGNMENT_RIGHT, w, 16, Color(CREAM, 0.8))


func _draw_badges(view: Vector2) -> void:
	var y := 34.0
	if Run3D.omen != "":
		var o: Dictionary = Data3D.OMENS[Run3D.omen]
		Icons.medallion(self, o["icon"], Vector2(view.x - 40, y), 15, o["color"])
		draw_string(_font, Vector2(view.x - 420, y + 6), "Omen: " + o["name"], HORIZONTAL_ALIGNMENT_RIGHT, 355, 17, o["color"])
		y += 40.0
	if Run3D.twist != "" and room.state == "fight":
		var t: Dictionary = Data3D.TWISTS[Run3D.twist]
		Icons.medallion(self, t["icon"], Vector2(view.x - 40, y), 15, Color(1.0, 0.45, 0.9))
		draw_string(_font, Vector2(view.x - 420, y + 6), "Twist: " + t["name"], HORIZONTAL_ALIGNMENT_RIGHT, 355, 17, Color(1.0, 0.6, 0.9))


func _draw_build(view: Vector2) -> void:
	var items := UI3D.build_items()
	var per_row := 10
	for i in items.size():
		var row := i / per_row
		var col := i % per_row
		var c := Vector2(view.x - 32 - col * 40, view.y - 34 - row * 46)
		var item: Dictionary = items[i]
		Icons.medallion(self, item["icon"], c, 15, item["color"])
		UI3D.pips(self, c + Vector2(0, 22), item)


## Where off-screen door arrows may sit: below the "slain" line (top left),
## clear of the minimap and badges (top right) and the build icons.
static func _arrow_zone(view: Vector2) -> Rect2:
	return Rect2(Vector2(70, 168), view - Vector2(70 + 210, 168 + 150))


func _draw_doors() -> void:
	var cam: Camera3D = room.camera()
	for d in room.doors:
		var door: Dictionary = d[0]
		var at: Vector3 = d[1]
		var spot := at + Vector3(0, 4.6, 0)
		if cam.is_position_behind(spot):
			continue
		var p := cam.unproject_position(spot)
		var color: Color = room.door_color(door)
		var view := get_viewport_rect().size
		var inner := _arrow_zone(view)
		if not inner.has_point(p):
			# Off screen: an arrow at the edge points the way.
			var center := view / 2.0
			var dir := (p - center).normalized()
			var edge := center + dir * 2000.0
			edge.x = clampf(edge.x, inner.position.x, inner.end.x)
			edge.y = clampf(edge.y, inner.position.y, inner.end.y)
			# Keep clear of the minimap in the top-right corner.
			var map_box := Rect2(view.x - 210, 0, 210, 300)
			if map_box.has_point(edge):
				if absf(dir.x) > absf(dir.y):
					edge.y = map_box.end.y
				else:
					edge.x = map_box.position.x
			var tip := edge + dir * 22.0
			var side := Vector2(-dir.y, dir.x) * 14.0
			draw_colored_polygon(PackedVector2Array([tip, edge - dir * 6.0 + side, edge - dir * 6.0 - side]), color)
			Icons.medallion(self, room.door_icon(door), edge - dir * 30.0, 16, color)
			continue
		var bob := sin(_time * 2.5 + at.x) * 4.0
		Icons.medallion(self, room.door_icon(door), p + Vector2(0, -24 + bob), 24, color, 0.6)
		var label: String = room.door_label(door)
		draw_string(_font, p + Vector2(-150, 20), label, HORIZONTAL_ALIGNMENT_CENTER, 300, 20, color.lerp(Color.WHITE, 0.3))
		var sub: String = room.door_sublabel(door)
		if sub != "":
			draw_string(_num, p + Vector2(-150, 42), sub, HORIZONTAL_ALIGNMENT_CENTER, 300, 16, Color(1.0, 0.6, 0.9))
