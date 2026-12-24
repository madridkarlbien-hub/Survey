# Author: Karl Bien Madrid
class_name Palette3D
## The art direction per act: ground, foliage, light, fog and colour grade.
## Kept apart from Data3D.ACTS (which holds the act's gameplay numbers), and
## merged over it by `for_act`, so the look can be tuned without touching
## balance data.
##
## Readability rule (after Hades): the world stays calm, darker and less
## saturated in value than the characters; heroes are warm and bright, the
## Corrupted crimson, pickups the brightest things on screen.
##  - Act 1 Gubat ng Gabi: deep emerald night forest, warm braziers.
##  - Act 2 Latian ng Sumpa: sickly teal-violet swamp.
##  - Act 3 Bundok ng Buwan: silver-blue moonlit mountain, crimson corruption.

const ACTS := [
	{
		"sky": Color(0.035, 0.07, 0.08), "fog": Color(0.07, 0.15, 0.16), "fog_density": 0.02,
		"ambient": Color(0.36, 0.44, 0.62), "ambient_energy": 0.5,
		"moon": Color(0.86, 0.92, 1.0), "moon_energy": 1.0,
		"grass_a": Color(0.12, 0.21, 0.17), "grass_b": Color(0.21, 0.31, 0.21),
		"moss": Color(0.27, 0.39, 0.16), "litter": Color(0.38, 0.26, 0.15), "loam": Color(0.09, 0.13, 0.1),
		"dirt": Color(0.27, 0.21, 0.15), "trail": Color(0.33, 0.26, 0.18), "flower": Color(1.0, 0.82, 0.55),
		"leaf": Color(0.92, 1.02, 0.95), "tree_rim": Color(0.55, 0.78, 0.95), "top_light": Color(0.16, 0.24, 0.3),
		"saturation": 1.02, "contrast": 1.06, "brightness": 1.04, "exposure": 1.08,
		"vignette": Color(0.0, 0.03, 0.03, 0.55),
	},
	{
		"sky": Color(0.05, 0.04, 0.08), "fog": Color(0.13, 0.13, 0.2), "fog_density": 0.024,
		"ambient": Color(0.48, 0.44, 0.7), "ambient_energy": 0.62,
		"moon": Color(0.78, 0.98, 0.9), "moon_energy": 1.08, "water": Color(0.13, 0.2, 0.27),
		"grass_a": Color(0.11, 0.21, 0.23), "grass_b": Color(0.21, 0.31, 0.28),
		"moss": Color(0.3, 0.36, 0.2), "litter": Color(0.32, 0.22, 0.34), "loam": Color(0.14, 0.1, 0.2),
		"dirt": Color(0.22, 0.19, 0.17), "trail": Color(0.27, 0.23, 0.2), "flower": Color(0.75, 1.0, 0.7),
		"leaf": Color(0.72, 0.95, 1.0), "tree_rim": Color(0.7, 0.55, 1.0), "top_light": Color(0.16, 0.2, 0.26),
		"saturation": 0.98, "contrast": 1.05, "brightness": 1.06, "exposure": 1.1,
		"vignette": Color(0.04, 0.0, 0.06, 0.6),
	},
	{
		"sky": Color(0.05, 0.06, 0.1), "fog": Color(0.14, 0.17, 0.24), "fog_density": 0.02,
		"ambient": Color(0.48, 0.52, 0.7), "ambient_energy": 0.52,
		"moon": Color(0.85, 0.9, 1.0), "moon_energy": 1.15,
		"grass_a": Color(0.14, 0.17, 0.22), "grass_b": Color(0.25, 0.28, 0.34),
		"moss": Color(0.27, 0.34, 0.3), "litter": Color(0.36, 0.24, 0.26), "loam": Color(0.1, 0.11, 0.16),
		"dirt": Color(0.27, 0.26, 0.29), "trail": Color(0.27, 0.27, 0.31), "flower": Color(0.8, 0.85, 1.0),
		"leaf": Color(0.78, 0.86, 1.0), "tree_rim": Color(0.75, 0.85, 1.0), "top_light": Color(0.22, 0.26, 0.36),
		"saturation": 0.9, "contrast": 1.08, "brightness": 1.03, "exposure": 1.06,
		"vignette": Color(0.02, 0.02, 0.07, 0.55),
	},
]


## The act's gameplay dictionary with this act's look merged over it.
static func for_act(act: int, base: Dictionary = {}) -> Dictionary:
	var merged := base.duplicate()
	merged.merge(ACTS[clampi(act, 0, ACTS.size() - 1)], true)
	return merged
