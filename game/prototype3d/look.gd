# Author: Karl Bien Madrid
class_name Look3D
## Gives 3D models the game's painterly look: toon shading, ink outline.

const TOON := preload("res://prototype3d/toon.gdshader")
const OUTLINE := preload("res://prototype3d/outline.gdshader")


## Swap every mesh's material for the toon shader (keeping its texture) and
## add an ink outline. Returns the toon materials, so callers can flash them.
static func apply(root: Node, tint := Color.WHITE, rim := Color(1.0, 0.86, 0.62), outline_width := 0.022, glow_eyes := Color(0, 0, 0, 0)) -> Array[ShaderMaterial]:
	var made: Array[ShaderMaterial] = []
	var cache := {}
	for mesh_instance: MeshInstance3D in root.find_children("*", "MeshInstance3D", true, false):
		var mesh := mesh_instance.mesh
		if mesh == null:
			continue
		for surface in mesh.get_surface_count():
			var original := mesh_instance.get_active_material(surface)
			var key := original
			if cache.has(key):
				mesh_instance.set_surface_override_material(surface, cache[key])
				continue
			var mat := ShaderMaterial.new()
			mat.shader = TOON
			var texture: Texture2D = null
			if original is BaseMaterial3D:
				texture = (original as BaseMaterial3D).albedo_texture
			mat.set_shader_parameter("use_texture", texture != null)
			if texture:
				mat.set_shader_parameter("albedo_tex", texture)
			mat.set_shader_parameter("tint", tint)
			mat.set_shader_parameter("rim_color", rim)
			if original and original.resource_name == "Glow" and glow_eyes.a > 0.0:
				mat.set_shader_parameter("use_texture", false)
				mat.set_shader_parameter("tint", glow_eyes)
				mat.set_shader_parameter("flash_color", glow_eyes)
				mat.set_shader_parameter("flash", 1.0)
			else:
				var outline := ShaderMaterial.new()
				outline.shader = OUTLINE
				outline.set_shader_parameter("width", outline_width)
				mat.next_pass = outline
				made.append(mat)
			cache[key] = mat
			mesh_instance.set_surface_override_material(surface, mat)
	return made


## A double-sided toon material for thin leaves (no outline).
static func leaf(color: Color) -> ShaderMaterial:
	if _leaf_shader == null:
		_leaf_shader = Shader.new()
		_leaf_shader.code = TOON.code.replace("render_mode specular_disabled;", "render_mode specular_disabled, cull_disabled;").replace("void fragment() {", "void fragment() {\n\tNORMAL = FRONT_FACING ? NORMAL : -NORMAL;")
	var mat := ShaderMaterial.new()
	mat.shader = _leaf_shader
	mat.set_shader_parameter("use_texture", false)
	mat.set_shader_parameter("tint", color)
	mat.set_shader_parameter("rim_strength", 0.25)
	mat.set_shader_parameter("burn_edge", false)
	return mat


## An arching leaf or frond as a mesh: a strip along a curve, tapering at both
## ends; serrated makes coconut-style leaflets.
static func frond_mesh(length: float, width: float, rise: float, droop: float, serrated: bool) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var steps := 14
	var prev_l := Vector3.ZERO
	var prev_r := Vector3.ZERO
	var prev_c := Vector3.ZERO
	for k in steps + 1:
		var t := float(k) / steps
		var center := Vector3(t * length, rise * sin(t * PI * 0.7) - droop * t * t, 0)
		var w := width * pow(sin(t * PI), 0.6)
		if serrated:
			w *= 1.0 if k % 2 == 0 else 0.35
		var left := center + Vector3(0, 0, w)
		var right := center - Vector3(0, 0, w)
		if k > 0:
			for tri in [[prev_c, prev_l, left], [prev_c, left, center], [prev_c, center, right], [prev_c, right, prev_r]]:
				var normal := ((tri[1] as Vector3) - (tri[0] as Vector3)).cross((tri[2] as Vector3) - (tri[0] as Vector3)).normalized()
				if normal.y < 0.0:
					normal = -normal
				for v in tri:
					st.set_normal(normal)
					st.add_vertex(v)
		prev_l = left
		prev_r = right
		prev_c = center
	return st.commit()


static var _leaf_shader: Shader


## A simple toon material with a flat color (for props built from primitives).
static func flat(color: Color, outline_width := 0.03, rim_strength := 0.2) -> ShaderMaterial:
	var mat := ShaderMaterial.new()
	mat.shader = TOON
	mat.set_shader_parameter("use_texture", false)
	mat.set_shader_parameter("tint", color)
	mat.set_shader_parameter("rim_strength", rim_strength)
	if outline_width > 0.0:
		var outline := ShaderMaterial.new()
		outline.shader = OUTLINE
		outline.set_shader_parameter("width", outline_width)
		mat.next_pass = outline
	return mat
