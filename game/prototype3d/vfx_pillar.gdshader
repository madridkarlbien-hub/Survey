// Author: Karl Bien Madrid
// A column of light (level-up, boss death): fades toward the top, bright at
// the edges, with streaks rising through it.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

uniform vec4 color : source_color = vec4(0.55, 0.95, 1.0, 1.0);
uniform float alpha = 1.0;

void fragment() {
	float v = UV.y; // 0 at the top, 1 at the bottom
	float fade = pow(smoothstep(0.0, 1.0, v), 2.2) * smoothstep(1.0, 0.96, v);
	float fres = pow(1.0 - abs(dot(NORMAL, VIEW)), 2.0);
	// Thin rising streaks of light, broken into dashes that climb.
	float lanes = smoothstep(0.82, 1.0, sin(UV.x * 75.4 + sin(UV.x * 23.0) * 2.0) * 0.5 + 0.5);
	float climb = smoothstep(0.3, 1.0, sin(v * 22.0 + TIME * 16.0 + floor(UV.x * 12.0) * 1.7) * 0.5 + 0.5);
	float streak = lanes * climb;
	float a = (0.06 + fres * 0.55 + streak * 0.9) * fade * alpha;
	ALBEDO = mix(color.rgb, vec3(1.0), streak * 0.5) * a * 1.6;
}
