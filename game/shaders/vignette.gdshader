// Author: Karl Bien Madrid
// Darkens the screen edges; flashes red when hurt and pulses at low health.
shader_type canvas_item;

uniform float hurt = 0.0;
uniform float low_health = 0.0;

void fragment() {
	vec2 uv = UV - 0.5;
	float edge = smoothstep(0.42, 0.95, length(uv * vec2(1.5, 1.0)));
	float pulse = low_health * (0.6 + 0.4 * sin(TIME * 5.0));
	float red = clamp(hurt + pulse, 0.0, 1.0);
	COLOR = vec4(mix(vec3(0.0), vec3(0.75, 0.0, 0.05), red), edge * (0.5 + 0.45 * red));
}
