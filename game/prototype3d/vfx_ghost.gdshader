// Author: Karl Bien Madrid
// Dash afterimage: a see-through silhouette with a bright rim, fading out.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_back, fog_disabled, shadows_disabled;

uniform vec4 color : source_color = vec4(0.5, 0.85, 1.0, 1.0);
uniform float alpha = 1.0;

void fragment() {
	float fres = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.0);
	float bands = 0.75 + 0.25 * step(0.5, fract(FRAGCOORD.y * 0.25));
	ALBEDO = color.rgb * (0.12 + fres * 1.1) * bands * alpha * 1.6;
}
