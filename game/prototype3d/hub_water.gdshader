// Author: Karl Bien Madrid
// The moon basin's water: deep blue with slow ripple rings and the floating
// moon's reflection shimmering in the middle.
shader_type spatial;
render_mode unshaded, fog_disabled, shadows_disabled;

uniform vec4 deep : source_color = vec4(0.06, 0.12, 0.38, 1.0);
uniform vec4 shallow : source_color = vec4(0.2, 0.38, 0.85, 1.0);
uniform vec4 moon : source_color = vec4(0.95, 0.92, 1.0, 1.0);
uniform vec3 center = vec3(0.0, 0.0, -1.0);
uniform float radius = 2.0;

varying vec3 wpos;

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 p = (wpos.xz - center.xz) / radius;
	float r = length(p);
	float rings = 0.5 + 0.5 * sin(r * 22.0 - TIME * 1.8);
	vec3 col = mix(shallow.rgb, deep.rgb, smoothstep(0.0, 1.0, r));
	col += shallow.rgb * rings * 0.18 * (1.0 - r);
	float wobble = sin(p.y * 30.0 + TIME * 2.0) * 0.03;
	float glint = smoothstep(0.32, 0.12, length(p + vec2(wobble, 0.15)));
	col = mix(col, moon.rgb, glint * (0.6 + 0.25 * rings));
	col = mix(col, vec3(1.0, 0.82, 0.45), smoothstep(0.9, 1.0, r) * 0.6);
	ALBEDO = col;
}
