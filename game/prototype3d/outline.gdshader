// Author: Karl Bien Madrid
// Ink outline: the back faces, pushed out along the normals, drawn dark.
shader_type spatial;
render_mode unshaded, cull_front;

uniform vec4 color : source_color = vec4(0.06, 0.04, 0.07, 1.0);
uniform float width = 0.025;

void vertex() {
	VERTEX += NORMAL * width;
}

void fragment() {
	ALBEDO = color.rgb;
}
