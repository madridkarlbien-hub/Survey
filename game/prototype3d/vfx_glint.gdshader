// Author: Karl Bien Madrid
// Pickup glow: a soft orb with a twinkling star. Each pickup twinkles on its
// own beat (phase from its world position), so one material serves them all.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled;

uniform vec4 color : source_color = vec4(0.5, 0.95, 1.0, 1.0);
uniform float orb = 1.0;
uniform float star = 1.0;
uniform float energy = 2.0;

void vertex() {
	float s = length(MODEL_MATRIX[0].xyz);
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0] * s, INV_VIEW_MATRIX[1] * s, INV_VIEW_MATRIX[2] * s, MODEL_MATRIX[3]);
}

void fragment() {
	vec3 w = NODE_POSITION_WORLD;
	float phase = fract(sin(dot(floor(w.xz * 7.0), vec2(12.9898, 78.233))) * 43758.5453) * 6.283;
	float beat = pow(0.5 + 0.5 * sin(TIME * 3.2 + phase), 6.0);
	vec2 p = (UV - 0.5) * 2.0;
	float r = length(p);
	float core = smoothstep(0.35, 0.0, r);
	float halo = smoothstep(1.0, 0.1, r) * 0.35;
	float arms = smoothstep(0.07, 0.0, abs(p.x * p.y) * 6.0 + r * 0.12) * smoothstep(1.0, 0.2, r);
	float pulse = 0.85 + 0.15 * sin(TIME * 5.0 + phase);
	float a = orb * (core + halo) * pulse + star * arms * (0.25 + beat * 1.2);
	ALBEDO = mix(color.rgb, vec3(1.0), core * 0.6) * a * energy;
}
