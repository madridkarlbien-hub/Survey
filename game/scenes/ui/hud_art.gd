# Author: Karl Bien Madrid
class_name HudArt
extends Control
## The in-run HUD, drawn in code: the hero's portrait in a medallion ringed by
## the special meter, an ornate HP bar, dash diamonds, a level badge with the
## XP bar, Diwa / ginto counters, and icons for boons (bottom right) and
## anting-anting (top right). Hover an icon to see its name.

const GOLD := Color(0.86, 0.68, 0.36)
const GOLD_BRIGHT := Color(1.0, 0.86, 0.5)
const INK := Color(0.06, 0.04, 0.08, 0.92)
const HP_COLOR := Color(0.86, 0.18, 0.22)
const HP_LOW := Color(1.0, 0.35, 0.25)
const SPECIAL_COLOR := Color(1.0, 0.72, 0.25)
const XP_COLOR := Color(0.45, 0.85, 1.0)
const DIWA_COLOR := Color(0.78, 0.55, 1.0)
const GINTO_COLOR := Color(1.0, 0.82, 0.3)

var player: Player
## Text for the top-centre objective is drawn by the old label; we only frame it.
var room_label := ""
## The boss currently fought (set by the room), or null.
var boss: Enemy:
	set(value):
		if value != boss and value != null:
			_boss_shown = value.health
			_boss_trail = value.health
		boss = value
var _boss_shown := 0.0
var _boss_trail := 0.0

var _shown_health := 0.0
var _trail_health := 0.0
var _time := 0.0
var _tooltip_text := ""
var _tooltip_at := Vector2.ZERO
var _icon_spots: Array = [] # [Rect2, name, description]
var _title_font: Font = preload("res://fonts/AlegreyaSC-Bold.ttf")
var _num_font: Font = preload("res://fonts/AlegreyaSans-Bold.ttf")
var _body_font: Font = preload("res://fonts/AlegreyaSans-Regular.ttf")


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _process(delta: float) -> void:
	if player == null or not is_instance_valid(player):
		return
	_time += delta
	var target := float(player.health)
	_shown_health = move_toward(_shown_health, target, maxf(absf(_shown_health - target) * delta * 12.0, delta * 30.0))
	if _trail_health < _shown_health:
		_trail_health = _shown_health
	else:
		_trail_health = move_toward(_trail_health, _shown_health, delta * 45.0)
	if boss and is_instance_valid(boss):
		var b := maxf(boss.health, 0.0)
		_boss_shown = move_toward(_boss_shown, b, maxf(absf(_boss_shown - b) * delta * 10.0, delta * 40.0))
		_boss_trail = _boss_shown if _boss_trail < _boss_shown else move_toward(_boss_trail, _boss_shown, delta * 60.0)
	_update_tooltip()
	queue_redraw()


func _update_tooltip() -> void:
	_tooltip_text = ""
	var mouse := get_local_mouse_position()
	for spot in _icon_spots:
		if (spot[0] as Rect2).has_point(mouse):
			_tooltip_text = "%s\n%s" % [spot[1], spot[2]]
			_tooltip_at = (spot[0] as Rect2).position
			return


func _draw() -> void:
	if player == null or not is_instance_valid(player):
		return
	_icon_spots.clear()
	var view := get_viewport_rect().size
	_draw_vitals(Vector2(20, view.y - 20))
	_draw_level(Vector2(18, 16))
	_draw_currency(Vector2(view.x - 18, 18))
	_draw_boons(Vector2(view.x - 20, view.y - 24))
	_draw_relics(Vector2(view.x - 20, 92))
	if boss and is_instance_valid(boss):
		_draw_boss(Vector2(view.x / 2.0, 92))
	if _tooltip_text != "":
		_draw_tooltip()


# --- Bottom left: portrait, special, HP, dash --------------------------------

func _draw_vitals(corner: Vector2) -> void:
	var center := corner + Vector2(52, -52)
	var meter := player.attack.special_meter
	var ready := meter >= 1.0
	# Plate behind everything.
	var plate := PackedVector2Array([center + Vector2(10, -34), center + Vector2(330, -34), center + Vector2(348, -16),
			center + Vector2(348, 30), center + Vector2(330, 44), center + Vector2(10, 44)])
	draw_colored_polygon(plate, Color(INK, 0.75))
	draw_polyline(_closed(plate), Color(GOLD, 0.5), 1.5, true)
	# Special meter ring around the portrait.
	draw_circle(center, 50, INK)
	draw_arc(center, 44, -PI / 2.0, -PI / 2.0 + TAU, 48, Color(0.2, 0.15, 0.1), 7.0)
	if meter > 0.0:
		var glow := 0.5 + 0.5 * sin(_time * 6.0) if ready else 0.0
		draw_arc(center, 44, -PI / 2.0, -PI / 2.0 + TAU * minf(meter, 1.0), 48, SPECIAL_COLOR.lerp(Color.WHITE, glow * 0.4), 7.0)
		if ready:
			draw_arc(center, 51, 0.0, TAU, 48, Color(SPECIAL_COLOR, 0.35 + 0.3 * glow), 3.0)
	# Portrait.
	draw_circle(center, 38, Color(0.16, 0.12, 0.2))
	if player.character.sprite:
		var tex := player.character.sprite
		var scale_to := 64.0 / maxf(tex.get_width(), tex.get_height())
		var tex_size := Vector2(tex.get_width(), tex.get_height()) * scale_to
		draw_texture_rect(tex, Rect2(center - tex_size / 2.0 + Vector2(0, 4), tex_size), false)
	draw_arc(center, 39, 0.0, TAU, 48, GOLD, 2.5)
	draw_arc(center, 51, 0.0, TAU, 48, Color(GOLD, 0.8), 1.5)
	# Special name + key hint above the HP bar.
	var label := player.character.special_name
	if ready:
		label += "  -  READY  [Q]"
	draw_string(_title_font, center + Vector2(64, -14), label, HORIZONTAL_ALIGNMENT_LEFT, 280, 16, GOLD_BRIGHT if ready else Color(GOLD, 0.85))
	# HP bar.
	var bar := Rect2(center + Vector2(62, -4), Vector2(270, 22))
	var max_hp := float(player.character.max_health)
	draw_rect(bar.grow(3), Color(0, 0, 0, 0.7))
	draw_rect(bar, Color(0.18, 0.05, 0.07))
	var trail := bar
	trail.size.x = bar.size.x * clampf(_trail_health / max_hp, 0.0, 1.0)
	draw_rect(trail, Color(1, 0.85, 0.7, 0.8))
	var fill := bar
	fill.size.x = bar.size.x * clampf(_shown_health / max_hp, 0.0, 1.0)
	var low := player.health < max_hp * 0.3
	var hp_color := HP_LOW.lerp(HP_COLOR, 0.5 + 0.5 * sin(_time * 8.0)) if low else HP_COLOR
	draw_rect(fill, hp_color)
	draw_rect(Rect2(fill.position, Vector2(fill.size.x, 6)), Color(1, 1, 1, 0.18))
	# Segment ticks every 25 HP.
	var tick := 25.0
	var hp := tick
	while hp < max_hp:
		var x := bar.position.x + bar.size.x * hp / max_hp
		draw_line(Vector2(x, bar.position.y + 2), Vector2(x, bar.end.y - 2), Color(0, 0, 0, 0.35), 1.0)
		hp += tick
	draw_rect(bar.grow(1), GOLD, false, 1.5)
	for end in [bar.position + Vector2(-1, bar.size.y / 2.0), Vector2(bar.end.x + 1, bar.position.y + bar.size.y / 2.0)]:
		draw_colored_polygon(PackedVector2Array([end + Vector2(0, -8), end + Vector2(6, 0), end + Vector2(0, 8), end + Vector2(-6, 0)]), GOLD)
	draw_string(_num_font, bar.position + Vector2(0, 17), "%d / %d" % [player.health, player.character.max_health], HORIZONTAL_ALIGNMENT_CENTER, bar.size.x, 17, Color.WHITE)
	# Dash diamonds.
	var dash_at := center + Vector2(70, 34)
	for i in player.character.dash_charges:
		var c := dash_at + Vector2(i * 22, 0)
		var full := i < player.dash_charges_left
		var diamond := PackedVector2Array([c + Vector2(0, -7), c + Vector2(7, 0), c + Vector2(0, 7), c + Vector2(-7, 0)])
		draw_colored_polygon(diamond, Color(0.6, 0.85, 1.0) if full else Color(0.15, 0.18, 0.25))
		draw_polyline(_closed(diamond), Color(0.85, 0.95, 1.0, 0.8), 1.2)
	draw_string(_body_font, dash_at + Vector2(player.character.dash_charges * 22 - 4, 6), "Dash [Space]", HORIZONTAL_ALIGNMENT_LEFT, 160, 14, Color(0.75, 0.85, 1.0, 0.8))


# --- Top left: level + XP -------------------------------------------------------

func _draw_level(at: Vector2) -> void:
	var center := at + Vector2(24, 24)
	draw_colored_polygon(_star(center, 27, 21, 8), INK)
	draw_polyline(_closed(_star(center, 27, 21, 8)), GOLD, 1.5, true)
	draw_string(_title_font, center + Vector2(-24, 8), str(player.level), HORIZONTAL_ALIGNMENT_CENTER, 48, 22, GOLD_BRIGHT)
	var bar := Rect2(at + Vector2(56, 22), Vector2(220, 8))
	draw_rect(bar.grow(2), Color(0, 0, 0, 0.6))
	var fill := bar
	fill.size.x *= clampf(float(player.xp) / float(player.xp_to_next_level()), 0.0, 1.0)
	draw_rect(fill, XP_COLOR)
	draw_rect(bar.grow(1), Color(GOLD, 0.7), false, 1.0)
	draw_string(_title_font, at + Vector2(58, 14), "Room " + room_label, HORIZONTAL_ALIGNMENT_LEFT, 240, 16, Color(0.95, 0.9, 0.8))


# --- Top right: Diwa and ginto -------------------------------------------------

func _draw_currency(corner: Vector2) -> void:
	var rows := [["gem", DIWA_COLOR, SaveData.diwa]]
	if RunState.is_active():
		rows.append(["coin", GINTO_COLOR, RunState.ginto])
	for i in rows.size():
		var row: Array = rows[i]
		var y := corner.y + 14 + i * 34
		var amount := str(row[2])
		var width := _num_font.get_string_size(amount, HORIZONTAL_ALIGNMENT_LEFT, -1, 22).x
		var plate := Rect2(Vector2(corner.x - width - 52, y - 14), Vector2(width + 52, 28))
		draw_rect(plate, Color(INK, 0.7))
		draw_rect(plate, Color(row[1], 0.45), false, 1.0)
		Icons.draw(self, row[0], Vector2(plate.position.x + 16, y), 10.0, row[1])
		draw_string(_num_font, Vector2(plate.position.x + 32, y + 8), amount, HORIZONTAL_ALIGNMENT_LEFT, -1, 22, row[1].lerp(Color.WHITE, 0.3))


# --- Icons: boons and anting-anting -----------------------------------------------

func _draw_boons(corner: Vector2) -> void:
	var radius := 19.0
	for i in player.boons.size():
		var boon: BoonData = player.boons[i]
		var c := corner + Vector2(-radius - i * (radius * 2 + 8), -radius)
		var color := _boon_color(boon)
		Icons.medallion(self, boon.icon, c, radius, color, 0.3 + 0.2 * boon.rarity)
		_icon_spots.append([Rect2(c - Vector2.ONE * radius, Vector2.ONE * radius * 2), boon.display_name, boon.description])


func _draw_relics(corner: Vector2) -> void:
	if not RunState.is_active():
		return
	var radius := 15.0
	for i in RunState.relics.size():
		var relic: RelicData = RunState.relics[i]
		var c := corner + Vector2(-radius - (i % 8) * (radius * 2 + 6), radius + (i / 8) * (radius * 2 + 6))
		Icons.medallion(self, relic.icon, c, radius, relic.color, 0.6 if relic.rarity >= RelicData.Rarity.LEGENDARY else 0.0)
		_icon_spots.append([Rect2(c - Vector2.ONE * radius, Vector2.ONE * radius * 2), relic.display_name, relic.description])


# --- Top centre: the boss's name and health ---------------------------------

func _draw_boss(center: Vector2) -> void:
	var width := 560.0
	var rect := Rect2(center.x - width / 2.0, center.y, width, 16)
	var top := maxf(boss.max_health(), 1.0)
	var share := clampf(_boss_shown / top, 0.0, 1.0)
	var trail := clampf(_boss_trail / top, 0.0, 1.0)
	# Name plate with a skull medallion.
	var name_text := boss.data.display_name.to_upper()
	var name_width := _title_font.get_string_size(name_text, HORIZONTAL_ALIGNMENT_LEFT, -1, 22).x
	draw_string(_title_font, Vector2(center.x - name_width / 2.0 + 1, center.y - 9), name_text, HORIZONTAL_ALIGNMENT_LEFT, -1, 22, Color(0, 0, 0, 0.8))
	draw_string(_title_font, Vector2(center.x - name_width / 2.0, center.y - 10), name_text, HORIZONTAL_ALIGNMENT_LEFT, -1, 22, Color(1.0, 0.72, 0.68))
	for side in [-1.0, 1.0]:
		var x: float = center.x + side * (name_width / 2.0 + 26.0)
		Icons.medallion(self, "skull", Vector2(x, center.y - 17), 11.0, Color(0.95, 0.3, 0.3), false)
	# Frame, damage trail, fill, shine, and quarter ticks.
	draw_rect(rect.grow(4), INK)
	draw_rect(rect.grow(4), GOLD, false, 1.5)
	draw_rect(Rect2(rect.position, Vector2(rect.size.x * trail, rect.size.y)), Color(1.0, 0.85, 0.6, 0.85))
	var fill := Color(0.75, 0.08, 0.16) if not (boss.has_method("is_enraged") and boss.is_enraged()) else Color(0.95, 0.2 + 0.1 * sin(_time * 8.0), 0.1)
	draw_rect(Rect2(rect.position, Vector2(rect.size.x * share, rect.size.y)), fill)
	draw_rect(Rect2(rect.position, Vector2(rect.size.x * share, 5)), Color(1, 1, 1, 0.18))
	for k in range(1, 4):
		var x := rect.position.x + rect.size.x * k / 4.0
		draw_line(Vector2(x, rect.position.y), Vector2(x, rect.end.y), Color(0, 0, 0, 0.5), 2.0)
	for side in [rect.position.x - 4.0, rect.end.x + 4.0]:
		var mid := Vector2(side, rect.get_center().y)
		draw_colored_polygon(PackedVector2Array([mid + Vector2(0, -10), mid + Vector2(8, 0), mid + Vector2(0, 10), mid + Vector2(-8, 0)]), GOLD_BRIGHT)


func _boon_color(boon: BoonData) -> Color:
	if boon.is_duo():
		return Color(1, 0.75, 0.3)
	var colors := {"Apolaki": Color(1, 0.55, 0.2), "Mayari": Color(0.7, 0.8, 1.0), "Amanikable": Color(0.3, 0.7, 1.0), "Anitun Tabu": Color(0.95, 0.9, 0.4)}
	return colors.get(boon.deity_name, Color.WHITE)


func _draw_tooltip() -> void:
	var width := 280.0
	var lines := _tooltip_text.split("\n", true, 1)
	var body_height := _body_font.get_multiline_string_size(lines[1] if lines.size() > 1 else "", HORIZONTAL_ALIGNMENT_LEFT, width - 20, 15).y
	var box := Rect2(_tooltip_at + Vector2(-width + 30, -body_height - 50), Vector2(width, body_height + 40))
	box.position.x = clampf(box.position.x, 8, get_viewport_rect().size.x - width - 8)
	box.position.y = clampf(box.position.y, 8, get_viewport_rect().size.y - box.size.y - 8)
	draw_rect(box, Color(INK, 0.97))
	draw_rect(box, GOLD, false, 1.5)
	draw_string(_title_font, box.position + Vector2(10, 22), lines[0], HORIZONTAL_ALIGNMENT_LEFT, width - 20, 17, GOLD_BRIGHT)
	if lines.size() > 1:
		draw_multiline_string(_body_font, box.position + Vector2(10, 42), lines[1], HORIZONTAL_ALIGNMENT_LEFT, width - 20, 15, -1, Color(0.92, 0.9, 0.86))


static func _star(c: Vector2, outer: float, inner: float, points: int) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for i in points * 2:
		var a := -PI / 2.0 + PI * i / points
		pts.append(c + Vector2(cos(a), sin(a)) * (outer if i % 2 == 0 else inner))
	return pts


static func _closed(points: PackedVector2Array) -> PackedVector2Array:
	var copy := points.duplicate()
	copy.append(points[0])
	return copy
