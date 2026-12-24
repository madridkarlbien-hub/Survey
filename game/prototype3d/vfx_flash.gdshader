// Author: Karl Bien Madrid
// A camera-facing hit flash: a white-hot core with a four-point star whose
// arms snap out and shrink back. "t" runs 0..1 over the flash's short life.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, depth_test_disabled, cull_disabled, fog_disabled;

uniform vec4 color : source_color = vec4(1.0, 0.8, 0.4, 1.0);
uniform float t = 0.0;
uniform float spin = 0.0;

void vertex() {
	float s = length(MODEL_MATRIX[0].xyz);
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0] * s, INV_VIEW_MATRIX[1] * s, INV_VIEW_MATRIX[2] * s, MODEL_MATRIX[3]);
}

void fragment() {
	vec2 p = (UV - 0.5) * 2.0;
	float c = cos(spin), sn = sin(spin);
	p = vec2(c * p.x - sn * p.y, sn * p.x + c * p.y);
	float grow = smoothstep(0.0, 0.25, t);
	float fade = 1.0 - smoothstep(0.35, 1.0, t);
	float r = length(p);
	float core = smoothstep(0.32 * grow, 0.0, r);
	// Star arms: thin along one axis, long along the other.
	float arm_len = mix(0.4, 1.0, grow) * (1.0 - t * 0.5);
	float ax = smoothstep(0.09, 0.0, abs(p.y) + abs(p.x) * 0.09 / max(arm_len, 0.01)) * step(abs(p.x), arm_len);
	float ay = smoothstep(0.09, 0.0, abs(p.x) + abs(p.y) * 0.09 / max(arm_len, 0.01)) * step(abs(p.y), arm_len);
	float halo = smoothstep(1.0, 0.0, r) * 0.25;
	float a = (core * 1.6 + max(ax, ay) + halo) * fade;
	vec3 hot = mix(color.rgb, vec3(1.0), core);
	ALBEDO = hot * a * 2.2;
}
