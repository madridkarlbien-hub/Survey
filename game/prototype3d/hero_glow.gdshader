// Author: Karl Bien Madrid
// A soft warm pool of light under the hero with a faint gold ring, so the
// hero is always easy to find in a crowd (Hades-style readability).
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

uniform vec4 color : source_color = vec4(1.0, 0.72, 0.36, 1.0);
uniform float alpha = 1.0;

void fragment() {
	vec2 p = (UV - 0.5) * 2.0;
	float r = length(p);
	float pool = pow(smoothstep(1.0, 0.0, r), 2.2) * 0.95;
	float ring = smoothstep(0.03, 0.0, abs(r - 0.46)) * 0.95;
	ALBEDO = color.rgb * (pool + ring) * alpha;
}
