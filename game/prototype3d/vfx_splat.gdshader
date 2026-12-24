// Author: Karl Bien Madrid
// A crimson corruption stain left on the ground by heavy hits and deaths:
// an irregular blot with droplets and a glowing rim that cools and fades.
shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, cull_disabled, shadows_disabled;

uniform float age = 0.0;
uniform float seed = 0.0;
uniform vec4 glow : source_color = vec4(1.0, 0.1, 0.18, 1.0);
uniform vec4 stain : source_color = vec4(0.16, 0.0, 0.03, 1.0);

float h(float n) { return fract(sin(n) * 43758.5453); }

void fragment() {
	vec2 p = (UV - 0.5) * 2.0;
	float ang = atan(p.y, p.x);
	float r = length(p);
	float edge = 0.55 + 0.12 * sin(ang * 3.0 + seed * 7.0) + 0.08 * sin(ang * 7.0 + seed * 3.0) + 0.05 * sin(ang * 13.0 + seed);
	float blot = smoothstep(edge, edge - 0.06, r);
	// A few droplets flung outward.
	float drops = 0.0;
	for (int i = 0; i < 5; i++) {
		float fi = float(i);
		float a = h(seed + fi * 1.7) * 6.283;
		float d = 0.68 + h(seed * 2.0 + fi) * 0.25;
		vec2 c = vec2(cos(a), sin(a)) * d;
		drops = max(drops, smoothstep(0.07 + 0.04 * h(fi + seed), 0.02, length(p - c)));
	}
	float shape = max(blot, drops);
	float rim = smoothstep(edge - 0.2, edge - 0.04, r) * blot;
	float cool = smoothstep(0.0, 0.35, age);
	float fade = 1.0 - smoothstep(0.55, 1.0, age);
	vec3 col = mix(stain.rgb, glow.rgb * 1.8, rim * (1.0 - cool) + (1.0 - cool) * 0.35);
	ALBEDO = col;
	ALPHA = shape * fade * 0.8;
}
