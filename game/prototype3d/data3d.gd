# Author: Karl Bien Madrid
class_name Data3D
## All the choices of the 3D run in one place: heroes, auto weapons, passive
## blessings, deity boons, anting-anting relics, omens, room twists and acts.
## Each entry is plain data; the code reads it by id. To add content, add an
## entry here (and, for a new effect, its few lines where the effect is used).

const HEROES := {
	"tikbalang": {
		"name": "Tikbalang", "model": "Barbarian", "weapon": "axe_2handed", "hand": "r",
		"attack": "slam", "special": "stampede", "special_name": "Stampede", "hp": 130.0, "speed": 6.4, "icon": "horn",
		"color": Color(1.0, 0.72, 0.35),
		"blurb": "Slams the ground: a ring that hits everything around you.\nSpecial: Stampede, a whirling charge.",
	},
	"santelmo": {
		"name": "Santelmo", "model": "Mage", "weapon": "staff", "hand": "r",
		"attack": "bolt", "special": "firestorm", "special_name": "Firestorm", "hp": 105.0, "speed": 6.8, "icon": "flame",
		"color": Color(1.0, 0.5, 0.25),
		"blurb": "Hurls fire wisps at the nearest foe.\nSpecial: Firestorm, a rain of falling flames.",
	},
	"sigbin": {
		"name": "Sigbin", "model": "Rogue_Hooded", "weapon": "dagger", "hand": "r", "offhand": "dagger",
		"attack": "slash", "special": "shadowstep", "special_name": "Shadowstep", "hp": 105.0, "speed": 7.4, "icon": "fang",
		"color": Color(0.75, 0.55, 1.0),
		"blurb": "Fast twin-dagger slashes in a cone.\nSpecial: Shadowstep, blinking strikes on many foes.",
	},
	"kapre": {
		"name": "Kapre", "model": "Knight", "weapon": "sword_1handed", "hand": "r", "offhand": "shield_round",
		"attack": "cleave", "special": "quake", "special_name": "Lindol", "hp": 160.0, "speed": 5.9, "icon": "tree",
		"color": Color(0.55, 0.85, 0.45),
		"blurb": "Wide sword cleaves and a sturdy body.\nSpecial: Lindol, an earthquake that stuns.",
	},
}

## Auto weapons: picked from level-up cards, then levelled up to 5.
const WEAPONS := {
	"balisong": {"name": "Balisong Orbit", "icon": "sword", "color": Color(0.85, 0.9, 1.0),
		"blurb": "Knives circle you, cutting what they touch.", "per_level": "+1 knife, more damage"},
	"kidlat": {"name": "Kidlat", "icon": "bolt", "color": Color(1.0, 0.95, 0.45),
		"blurb": "Lightning strikes a random foe every few seconds.", "per_level": "+1 bolt, faster"},
	"sibat": {"name": "Sibat", "icon": "fang", "color": Color(0.9, 0.75, 0.5),
		"blurb": "Throws a spear at the nearest foe. It pierces.", "per_level": "+1 spear, more damage"},
	"apoy": {"name": "Singsing ng Apoy", "icon": "flame", "color": Color(1.0, 0.5, 0.2),
		"blurb": "A ring of fire burns foes close to you.", "per_level": "Wider and hotter"},
	"tala": {"name": "Ulan ng Tala", "icon": "star", "color": Color(0.7, 0.85, 1.0),
		"blurb": "Stars fall on clusters of foes.", "per_level": "+1 star, bigger blasts"},
	"agimat": {"name": "Agimat Ward", "icon": "shield", "color": Color(0.5, 1.0, 0.85),
		"blurb": "A ward that blocks one hit, then recharges.", "per_level": "Recharges faster; bursts when broken"},
	"sipa": {"name": "Sipa", "icon": "whirl", "color": Color(0.95, 0.8, 0.45),
		"blurb": "A rattan ball bounces between foes.", "per_level": "+2 bounces, more damage"},
}

## Passive blessings: also from level-up cards, stack to 5.
const PASSIVES := {
	"lakas": {"name": "Lakas", "icon": "hammer", "color": Color(1.0, 0.45, 0.35), "blurb": "+15% damage"},
	"bilis": {"name": "Bilis ng Kamay", "icon": "hourglass", "color": Color(1.0, 0.85, 0.4), "blurb": "Attacks and weapons 10% faster"},
	"lawak": {"name": "Lawak", "icon": "expand", "color": Color(0.6, 0.85, 1.0), "blurb": "+15% area"},
	"tibay": {"name": "Tibay", "icon": "heart", "color": Color(1.0, 0.4, 0.45), "blurb": "+25 max HP and heal 25"},
	"liksi": {"name": "Liksi", "icon": "wing", "color": Color(0.8, 1.0, 0.8), "blurb": "+8% move speed"},
	"hatak": {"name": "Hatak", "icon": "magnet", "color": Color(0.55, 0.9, 1.0), "blurb": "+50% pickup range"},
	"talino": {"name": "Talino", "icon": "eye", "color": Color(0.6, 0.95, 1.0), "blurb": "+15% experience"},
	"suwerte": {"name": "Suwerte", "icon": "coin", "color": Color(1.0, 0.85, 0.3), "blurb": "+8% critical chance (x2 damage)"},
	"sigla": {"name": "Sigla", "icon": "drop", "color": Color(0.5, 1.0, 0.6), "blurb": "Regenerate 0.5 HP per second"},
}

## Deities offer boons behind boon doors. Every element stacks.
const DEITIES := {
	"apolaki": {"name": "Apolaki", "title": "Sun and war", "icon": "sun", "color": Color(1.0, 0.62, 0.22)},
	"mayari": {"name": "Mayari", "title": "Moon", "icon": "moon", "color": Color(0.7, 0.8, 1.0)},
	"anitun": {"name": "Anitun Tabu", "title": "Wind and storm", "icon": "storm", "color": Color(1.0, 0.95, 0.5)},
	"amanikable": {"name": "Amanikable", "title": "Sea", "icon": "wave", "color": Color(0.35, 0.8, 1.0)},
}

const BOONS := {
	"sunfire": {"deity": "apolaki", "name": "Sunfire", "icon": "sun", "blurb": "Your hits set foes on fire (burn over time)."},
	"solar_flare": {"deity": "apolaki", "name": "Solar Flare", "icon": "flame", "blurb": "Burning foes explode when they die."},
	"fury": {"deity": "apolaki", "name": "Warrior's Fury", "icon": "sword", "blurb": "Up to +50% damage the lower your HP."},
	"moonlit": {"deity": "mayari", "name": "Moonlit", "icon": "moon", "blurb": "Your hits slow foes by 40%."},
	"echo": {"deity": "mayari", "name": "Crescent Echo", "icon": "eclipse", "blurb": "Your main attack repeats a moment later at half power."},
	"veil": {"deity": "mayari", "name": "Lunar Veil", "icon": "shield", "blurb": "+1 dash, and dashing makes you safe a little longer."},
	"stormcall": {"deity": "anitun", "name": "Stormcall", "icon": "bolt", "blurb": "Your hits jump as lightning to 2 more foes."},
	"gale": {"deity": "anitun", "name": "Gale Step", "icon": "wind", "blurb": "Dashing releases a lightning burst around you."},
	"thunder": {"deity": "anitun", "name": "Thunderhead", "icon": "storm", "blurb": "Every 4th main attack calls 3 lightning strikes."},
	"tidal": {"deity": "amanikable", "name": "Tidal Force", "icon": "wave", "blurb": "Hits knock foes far back and deal +20% damage."},
	"undertow": {"deity": "amanikable", "name": "Undertow", "icon": "whirl", "blurb": "Every 5 s, nearby foes are pulled to you and hurt."},
	"riptide": {"deity": "amanikable", "name": "Riptide", "icon": "splash", "blurb": "Foes knocked into walls or each other take damage."},
	# Duo boons: offered once you own a boon from both deities.
	"eclipse": {"deity": "apolaki", "duo": "mayari", "name": "Eklipse", "icon": "eclipse", "blurb": "Slowed foes burn twice as hard."},
	"steam": {"deity": "apolaki", "duo": "amanikable", "name": "Singaw", "icon": "cyclone", "blurb": "Knocking back a burning foe makes a scalding blast."},
	"thunderstorm": {"deity": "anitun", "duo": "amanikable", "name": "Unos", "icon": "cyclone", "blurb": "Undertow pulls also call lightning on each foe."},
	"starfall": {"deity": "mayari", "duo": "anitun", "name": "Bulalakaw", "icon": "star", "blurb": "Lightning jumps 3 more times and slows."},
}

## Anting-anting: rare, strong relics from elite rooms, treasure and the store.
const RELICS := {
	"mutya": {"name": "Mutya ng Buhay", "icon": "pearl", "blurb": "Once per run, rise again with half HP."},
	"buwaya": {"name": "Ngipin ng Buwaya", "icon": "fang", "blurb": "Critical hits deal x3 instead of x2. +5% crit."},
	"salakot": {"name": "Gintong Salakot", "icon": "crown", "blurb": "+60% ginto from every source."},
	"habagat": {"name": "Habagat Charm", "icon": "wind", "blurb": "+1 dash charge; dashes refill faster."},
	"aswang": {"name": "Dugo ng Aswang", "icon": "drop", "blurb": "Heal 1 HP for every foe slain."},
	"bato": {"name": "Pusong Bato", "icon": "gem", "blurb": "Take 20% less damage."},
	"lampara": {"name": "Lamparang Sumpa", "icon": "flame", "blurb": "Slain foes burst, hurting those nearby."},
	"balintataw": {"name": "Balintataw", "icon": "eye", "blurb": "Level-ups show 4 choices instead of 3."},
	"tabak": {"name": "Tabak ng Lakan", "icon": "sword", "blurb": "+30% damage, but -20 max HP."},
	"bagwis": {"name": "Bagwis", "icon": "wing", "blurb": "+15% move speed and +25% pickup range."},
	"hiyas": {"name": "Hiyas ng Hari", "icon": "crown", "blurb": "+35% damage while at full HP."},
	"kabibe": {"name": "Kabibe ng Dagat", "icon": "shell", "blurb": "+3 rerolls, and +1 reroll each new act."},
	"tambuli": {"name": "Tambuli", "icon": "horn", "blurb": "Your special charges 50% faster."},
	"anino": {"name": "Anino", "icon": "skull", "blurb": "Each act's first room: foes start at half HP."},
}

## Omens: pick one before a run. Each bends the rules of the whole run.
const OMENS := {
	"pula": {"name": "Gabi ng Pulang Buwan", "icon": "moon", "color": Color(1.0, 0.3, 0.3),
		"blurb": "Foes have +40% HP.\nYou gain +50% experience and ginto."},
	"bathala": {"name": "Biyaya ni Bathala", "icon": "sun", "color": Color(1.0, 0.85, 0.45),
		"blurb": "Start with a random boon.\nOne fewer door choice each room."},
	"maliit": {"name": "Sumpa ng Maliit", "icon": "egg", "color": Color(0.7, 0.9, 1.0),
		"blurb": "You are small: harder to hit, +20% speed.\n-25% max HP."},
	"kaguluhan": {"name": "Kaguluhan", "icon": "question", "color": Color(1.0, 0.45, 0.9),
		"blurb": "Every room has a wild twist.\nDouble ginto."},
	"bagyo": {"name": "Bagyo", "icon": "storm", "color": Color(1.0, 0.95, 0.5),
		"blurb": "Lightning strikes foes at random all run.\nFoes move 10% faster."},
	"higante": {"name": "Higante", "icon": "hammer", "color": Color(1.0, 0.6, 0.35),
		"blurb": "You are giant: +50% HP, +30% area.\n-15% move speed."},
	"sugarol": {"name": "Sugarol", "icon": "coin", "color": Color(1.0, 0.8, 0.3),
		"blurb": "Start with a random relic and 6 rerolls.\n-30% max HP."},
}

## Room twists (shown on the door). Every run mixes them differently.
const TWISTS := {
	"swarm": {"name": "Swarm", "icon": "skull", "blurb": "Twice the foes, half their HP."},
	"giants": {"name": "Giants", "icon": "hammer", "blurb": "Fewer, bigger, tougher foes."},
	"bombers": {"name": "Bombers", "icon": "flame", "blurb": "Foes burst when they die. Mind the blast!"},
	"haste": {"name": "Haste", "icon": "wind", "blurb": "Everyone moves 30% faster, you included."},
	"goldrush": {"name": "Gold Rush", "icon": "coin", "blurb": "Foes drop ginto."},
	"meteors": {"name": "Meteors", "icon": "star", "blurb": "Falling stars hit anyone under them."},
	"cursed": {"name": "Cursed Ground", "icon": "eye", "blurb": "Crimson pools hurt you; foes are frail (-30% HP)."},
	"champions": {"name": "Champions", "icon": "crown", "blurb": "Golden champions join the fight."},
}

## Door rewards.
const REWARDS := {
	"boon": {"name": "Boon", "icon": "sun"},
	"relic": {"name": "Anting-anting", "icon": "pearl", "color": Color(1.0, 0.6, 0.9)},
	"ginto": {"name": "Ginto", "icon": "coin", "color": Color(1.0, 0.85, 0.3)},
	"heal": {"name": "Heal", "icon": "heart", "color": Color(1.0, 0.4, 0.45)},
	"power": {"name": "Level up", "icon": "plus", "color": Color(0.5, 0.95, 1.0)},
	"store": {"name": "Sari-sari Store", "icon": "bag", "color": Color(1.0, 0.8, 0.45)},
	"spring": {"name": "Bukal", "icon": "drop", "color": Color(0.45, 0.95, 0.85)},
	"chaos": {"name": "Kaguluhan Gate", "icon": "question", "color": Color(1.0, 0.45, 0.9)},
}

## Three acts, each 4 rooms then a boss.
const ACTS := [
	{"name": "Gubat ng Gabi", "boss": "kalansay", "boss_name": "Haring Kalansay",
		"enemies": ["minion", "rogue", "tiyanak", "kabayo", "liyab"], # themed waves: Waves3D
		"ambient": Color(0.3, 0.32, 0.6), "fog": Color(0.06, 0.1, 0.12), "sky": Color(0.03, 0.05, 0.07),
		"grass_a": Color(0.10, 0.20, 0.15), "grass_b": Color(0.20, 0.31, 0.18), "leaf": Color(1, 1, 1), "hp": 1.0, "dmg": 1.0},
	{"name": "Latian ng Sumpa", "boss": "mangkukulam", "boss_name": "Mangkukulam",
		"enemies": ["minion", "rogue", "mage", "tiyanak", "nuno", "liyab", "mambabarang"],
		"ambient": Color(0.32, 0.5, 0.42), "fog": Color(0.08, 0.14, 0.09), "sky": Color(0.03, 0.06, 0.04),
		"grass_a": Color(0.12, 0.18, 0.10), "grass_b": Color(0.22, 0.26, 0.12), "leaf": Color(0.85, 1.05, 0.7), "hp": 2.0, "dmg": 1.4},
	{"name": "Bundok ng Buwan", "boss": "hari", "boss_name": "Hari ng Sumpa",
		"enemies": ["minion", "rogue", "mage", "warrior", "bungisngis", "kabayo", "nuno", "liyab", "mambabarang"],
		"ambient": Color(0.42, 0.36, 0.72), "fog": Color(0.1, 0.08, 0.16), "sky": Color(0.05, 0.03, 0.08),
		"grass_a": Color(0.14, 0.15, 0.22), "grass_b": Color(0.24, 0.24, 0.32), "leaf": Color(0.85, 0.8, 1.2), "hp": 3.25, "dmg": 1.8},
]
const ROOMS_PER_ACT := 4
