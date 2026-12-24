// Author: Karl Bien Madrid
// Special-ready sigil under the hero: a gold okir ring of curling lobes that
// turns slowly and breathes. Flat on the ground.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

uniform vec4 color : source_color = vec4(1.0, 0.72, 0.3, 1.0);
uniform float alpha = 1.0;

void fragment() {
	vec2 p = (UV - 0.5) * 2.0;
	float r = length(p);
	float ang = atan(p.y, p.x) + TIME * 0.6;
	float ring = smoothstep(0.035, 0.0, abs(r - 0.86));
	float inner = smoothstep(0.02, 0.0, abs(r - 0.62)) * 0.6;
	// Okir-like curls: eight lobes whose radius spirals between the rings.
	float lobe = fract(ang / 6.283 * 8.0);
	float curl_r = 0.64 + 0.2 * sin(lobe * 3.1416) * (1.0 - lobe * 0.5);
	float curl = smoothstep(0.03, 0.0, abs(r - curl_r)) * step(0.62, r) * step(r, 0.86);
	float breathe = 0.7 + 0.3 * sin(TIME * 3.0);
	float glowfill = smoothstep(0.9, 0.0, r) * 0.12;
	float a = (ring + inner + curl * 0.9 + glowfill) * breathe * alpha;
	ALBEDO = color.rgb * a * 1.6;
}
