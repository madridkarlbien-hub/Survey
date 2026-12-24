# Author: Karl Bien Madrid
class_name AchievementsPage3D
## The "Mga Gawa" page of the Talaan (Codex3D draws its tab and calls this):
## every deed as a medallion, lit when done, dark with a lock when not. The
## selected deed shows its name, what to do (the hint), its Diwa reward,
## progress for counted deeds, and the day it was done.

const COLS := 11
const CELL := Vector2(106, 98)


static func count() -> int:
	return Achievements3D.LIST.size()


static func origin(view: Vector2) -> Vector2:
	return Vector2((view.x - COLS * CELL.x) / 2.0, 146)


static func cell_at(view: Vector2, pos: Vector2) -> int:
	var local := pos - origin(view)
	if local.x < 0 or local.y < 0:
		return -1
	var col := int(local.x / CELL.x)
	var i := int(local.y / CELL.y) * COLS + col
	return i if col < COLS and i < count() else -1


static func draw(canvas: CanvasItem, view: Vector2, sel: int) -> void:
	var o := origin(view)
	for i in count():
		var a: Dictionary = Achievements3D.LIST[i]
		var done := Achievements3D.is_unlocked(a["id"])
		var cell := o + Vector2(i % COLS, i / COLS) * CELL
		var center := cell + Vector2(CELL.x / 2.0, 34)
		if i == sel:
			canvas.draw_rect(Rect2(cell + Vector2(4, 0), CELL - Vector2(8, 6)), Color(1.0, 0.85, 0.5, 0.12))
			canvas.draw_rect(Rect2(cell + Vector2(4, 0), CELL - Vector2(8, 6)), Color(1.0, 0.85, 0.5, 0.7), false, 1.5)
		var accent := Achievements3D.color_of(a)
		if done:
			Icons.medallion(canvas, Achievements3D.icon_of(a), center, 25.0, accent, 0.45)
		else:
			Icons.medallion(canvas, Achievements3D.icon_of(a), center, 25.0, Color(0.36, 0.34, 0.42), 0.0)
			_lock(canvas, center + Vector2(17, 16))
		var lines := UI3D.wrap_lines(UI3D.BODY_FONT, a["name"], CELL.x - 10, 13)
		for k in mini(2, lines.size()):
			var text := " ".join(lines[k])
			canvas.draw_string(UI3D.BODY_FONT, cell + Vector2(5, 74 + k * 14), text, HORIZONTAL_ALIGNMENT_CENTER, CELL.x - 10, 13,
				Color(0.95, 0.9, 0.82) if done else Color(0.6, 0.58, 0.64))
	if sel < 0 or sel >= count():
		return
	var a: Dictionary = Achievements3D.LIST[sel]
	var done := Achievements3D.is_unlocked(a["id"])
	var rows := ceili(count() / float(COLS))
	var box := Rect2(view.x / 2.0 - 390, o.y + rows * CELL.y + 12, 780, 118)
	UI3D.panel(canvas, box, Color(Achievements3D.color_of(a), 0.85) if done else UI3D.GOLD, Color(0.08, 0.05, 0.1, 0.95))
	var group: String = Achievements3D.GROUPS.get(a["group"], "")
	canvas.draw_string(UI3D.BOLD_FONT, box.position + Vector2(20, 24), group.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(UI3D.GOLD, 0.8))
	var status := "Natupad - done" if done else "Hindi pa - not yet"
	canvas.draw_string(UI3D.BOLD_FONT, box.position + Vector2(0, 24), status, HORIZONTAL_ALIGNMENT_RIGHT, box.size.x - 20, 13, Color(0.6, 0.95, 0.6) if done else UI3D.MUTED)
	canvas.draw_string(UI3D.TITLE_FONT, box.position + Vector2(0, 50), a["name"], HORIZONTAL_ALIGNMENT_CENTER, box.size.x, 24, Color(1.0, 0.9, 0.7))
	UI3D.rich(canvas, UI3D.BODY_FONT, box.position + Vector2(40, 76), a["desc"], box.size.x - 80, 18, UI3D.CREAM, UI3D.GOLD_HI, HORIZONTAL_ALIGNMENT_CENTER, 1)
	var foot := ""
	var p := Achievements3D.progress(a["id"])
	if p.y > 0 and not done:
		var bar := Rect2(box.position.x + 240, box.end.y - 22, 300, 8)
		canvas.draw_rect(bar, Color(0.15, 0.1, 0.15))
		canvas.draw_rect(Rect2(bar.position, Vector2(bar.size.x * p.x / float(p.y), bar.size.y)), Color(UI3D.GOLD, 0.9))
		canvas.draw_rect(bar, Color(UI3D.GOLD, 0.5), false, 1.0)
		foot = "%s / %s" % [_grouped(p.x), _grouped(p.y)]
		canvas.draw_string(UI3D.BOLD_FONT, Vector2(bar.end.x + 12, bar.end.y + 1), foot, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, UI3D.GOLD_HI)
	elif done:
		var when := int(Achievements3D._got()[a["id"]])
		var date := Time.get_date_string_from_unix_time(when) if when > 0 else ""
		canvas.draw_string(UI3D.BODY_FONT, Vector2(box.position.x, box.end.y - 14), "Done " + date, HORIZONTAL_ALIGNMENT_CENTER, box.size.x, 14, UI3D.MUTED)
	if int(a["diwa"]) > 0:
		canvas.draw_string(UI3D.BOLD_FONT, Vector2(box.position.x + 20, box.end.y - 14), "+%d Diwa" % int(a["diwa"]), HORIZONTAL_ALIGNMENT_LEFT, -1, 15,
			Color(0.85, 0.75, 1.0) if not done else Color(0.85, 0.75, 1.0, 0.5))


## A small padlock badge for deeds not yet done.
static func _lock(canvas: CanvasItem, c: Vector2) -> void:
	canvas.draw_circle(c, 9.0, Color(0.06, 0.04, 0.08))
	canvas.draw_arc(c, 9.0, 0.0, TAU, 20, Color(UI3D.GOLD, 0.8), 1.2)
	canvas.draw_arc(c + Vector2(0, -2.5), 3.2, PI, TAU, 10, UI3D.GOLD, 1.6)
	canvas.draw_rect(Rect2(c + Vector2(-4.5, -2.0), Vector2(9, 7)), UI3D.GOLD)


## 10000 -> "10,000".
static func _grouped(n: int) -> String:
	var s := str(n)
	var out := ""
	while s.length() > 3:
		out = "," + s.right(3) + out
		s = s.left(s.length() - 3)
	return s + out
