// Author: Karl Bien Madrid
// The sea of clouds far below Kaluwalhatian: slow moonlit cloud banks over a
// deep indigo night, with twinkling stars showing through the gaps.
shader_type spatial;
render_mode unshaded, cull_disabled, fog_disabled, shadows_disabled;

uniform vec4 deep : source_color = vec4(0.03, 0.03, 0.09, 1.0);
uniform vec4 cloud : source_color = vec4(0.3, 0.3, 0.52, 1.0);
uniform vec4 moonlit : source_color = vec4(0.72, 0.68, 0.9, 1.0);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
	float v = 0.0;
	float amp = 0.5;
	for (int i = 0; i < 4; i++) {
		v += noise(p) * amp;
		p *= 2.1;
		amp *= 0.5;
	}
	return v;
}

void fragment() {
	vec2 p = UV * 9.0;
	float t = TIME * 0.015;
	float n = fbm(p + vec2(t, t * 0.4));
	float n2 = fbm(p * 1.7 - vec2(t * 1.3, 0.0) + 3.0);
	float c = smoothstep(0.42, 0.75, n);
	vec3 col = deep.rgb;
	// Stars in the gaps.
	vec2 sp = UV * 260.0;
	float s = hash(floor(sp));
	float star = step(0.985, s) * smoothstep(0.35, 0.0, length(fract(sp) - 0.5)) * (0.5 + 0.5 * sin(TIME * (1.0 + s * 3.0) + s * 40.0));
	col += vec3(0.9, 0.9, 1.0) * star * (1.0 - c);
	col = mix(col, cloud.rgb, c * 0.85);
	col = mix(col, moonlit.rgb, smoothstep(0.62, 0.9, n2) * c * 0.55);
	// Fade into the dark at the far edge.
	float r = length(UV - 0.5) * 2.0;
	col = mix(col, deep.rgb, smoothstep(0.6, 1.0, r));
	ALBEDO = col;
}
