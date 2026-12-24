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
	# Newer kits live in hero_kits3d.gd (HeroKits3D).
	"diwata": {
		"name": "Diwata", "model": "Rogue", "weapon": "", "hand": "r",
		"attack": "petal", "special": "grove", "special_name": "Halamanan", "hp": 100.0, "speed": 6.7, "icon": "flower",
		"color": Color(1.0, 0.62, 0.86), "tint": Color(0.86, 1.0, 0.9), "rim": Color(1.0, 0.7, 0.9),
		"blurb": "Homing petals that never miss.\nSpecial: Halamanan, a grove that roots foes and heals you inside.",
		"lore": "A spirit of the forest. She guards the old trees and the creatures who live among them.",
	},
	"aswang": {
		"name": "Aswang", "model": "Barbarian", "weapon": "", "hand": "r",
		"attack": "claw", "special": "lobo", "special_name": "Anyong Lobo", "hp": 95.0, "speed": 7.0, "icon": "claw",
		"color": Color(0.95, 0.3, 0.35), "tint": Color(0.98, 0.88, 0.82), "rim": Color(1.0, 0.45, 0.4),
		"blurb": "Fast claws in close. Every foe torn heals you.\nSpecial: Anyong Lobo, a huge wolf form that hits harder.",
		"lore": "A shapeshifter of the night, feared in every barrio. This one hunts the Corrupted instead.",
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
	"sumpit": {"name": "Sumpit", "icon": "drop", "color": Color(0.55, 1.0, 0.45),
		"blurb": "A blowgun spits poison darts. Poison hurts over time.", "per_level": "+1 dart, stronger poison"},
	"bolo": {"name": "Bolong Lipad", "icon": "sword", "color": Color(0.95, 0.85, 0.7),
		"blurb": "A thrown bolo flies out and comes back, cutting twice.", "per_level": "Faster, more damage"},
	"kulintang": {"name": "Kulintang", "icon": "bell", "color": Color(1.0, 0.75, 0.35),
		"blurb": "Gong pulses push foes away and hurt them.", "per_level": "Wider, stronger pulses"},
	"anito": {"name": "Anito", "icon": "crystal", "color": Color(0.55, 0.95, 1.0),
		"blurb": "An ancestor spirit circles you and shoots foes.", "per_level": "Shoots faster and harder"},
}

## Weapon evolutions: a Lv 5 weapon plus its paired blessing unlocks a special
## card that turns it into a much stronger form with a new look.
const EVOLUTIONS := {
	"balisong": {"with": "liksi", "name": "Bagyong Balisong", "icon": "cyclone", "color": Color(1.0, 0.8, 0.4),
		"blurb": "8 golden knives spiral out and back."},
	"kidlat": {"with": "bilis", "name": "Kulog ni Anitun", "icon": "storm", "color": Color(1.0, 1.0, 0.6),
		"blurb": "Rapid strikes that chain to nearby foes."},
	"sibat": {"with": "lakas", "name": "Sibat ng Bagani", "icon": "fang", "color": Color(1.0, 0.75, 0.35),
		"blurb": "Spears burst in every direction and pierce all."},
	"apoy": {"with": "tibay", "name": "Araw ni Apolaki", "icon": "sun", "color": Color(1.0, 0.55, 0.15),
		"blurb": "A huge sun ring that bursts in fiery waves."},
	"tala": {"with": "talino", "name": "Ulan ng Bulalakaw", "icon": "star", "color": Color(0.85, 0.7, 1.0),
		"blurb": "A meteor shower of big, fast stars."},
	"agimat": {"with": "sigla", "name": "Anting ng Diwata", "icon": "shield", "color": Color(0.5, 1.0, 0.75),
		"blurb": "Recharges in 3 s. Breaking it blasts and heals."},
	"sipa": {"with": "hatak", "name": "Sipa ng Bagyo", "icon": "whirl", "color": Color(1.0, 0.85, 0.4),
		"blurb": "Three storm balls that bounce 14 times."},
	"sumpit": {"with": "bagsik", "name": "Sumpit ng Mangkukulam", "icon": "drop", "color": Color(0.7, 1.0, 0.3),
		"blurb": "Dart fans that pierce. Poison spreads on death."},
	"bolo": {"with": "lawak", "name": "Bolong Ipu-ipo", "icon": "cyclone", "color": Color(1.0, 0.9, 0.6),
		"blurb": "Four giant bolos whirl out and return."},
	"kulintang": {"with": "kalasag", "name": "Agung ng Bundok", "icon": "bell", "color": Color(1.0, 0.65, 0.25),
		"blurb": "Double pulses, twice as often, that stun."},
	"anito": {"with": "dami", "name": "Hukbo ng Anito", "icon": "crystal", "color": Color(1.0, 0.9, 0.5),
		"blurb": "Three spirits with piercing shots."},
}

## Passive blessings: also from level-up cards, stack to 5 (or "max").
## The card text is "fmt" filled with "step" (bigger on Rare / Epic cards).
const PASSIVES := {
	"lakas": {"name": "Lakas", "icon": "hammer", "color": Color(1.0, 0.45, 0.35), "step": 15.0, "fmt": "+%s%% damage"},
	"bilis": {"name": "Bilis ng Kamay", "icon": "hourglass", "color": Color(1.0, 0.85, 0.4), "step": 10.0, "fmt": "Attacks and weapons %s%% faster"},
	"lawak": {"name": "Lawak", "icon": "expand", "color": Color(0.6, 0.85, 1.0), "step": 15.0, "fmt": "+%s%% area"},
	"tibay": {"name": "Tibay", "icon": "heart", "color": Color(1.0, 0.4, 0.45), "step": 25.0, "fmt": "+%s max HP (and heal it)"},
	"liksi": {"name": "Liksi", "icon": "wing", "color": Color(0.8, 1.0, 0.8), "step": 8.0, "fmt": "+%s%% move speed"},
	"hatak": {"name": "Hatak", "icon": "magnet", "color": Color(0.55, 0.9, 1.0), "step": 50.0, "fmt": "+%s%% pickup range"},
	"talino": {"name": "Talino", "icon": "eye", "color": Color(0.6, 0.95, 1.0), "step": 15.0, "fmt": "+%s%% experience"},
	"suwerte": {"name": "Suwerte", "icon": "coin", "color": Color(1.0, 0.85, 0.3), "step": 8.0, "fmt": "+%s%% crit chance; rarer cards"},
	"sigla": {"name": "Sigla", "icon": "drop", "color": Color(0.5, 1.0, 0.6), "step": 0.5, "fmt": "Regenerate %s HP per second"},
	"dami": {"name": "Dami", "icon": "plus", "color": Color(0.95, 0.75, 1.0), "step": 1.0, "fmt": "+%s projectile for weapons", "max": 2},
	"kalasag": {"name": "Kalasag", "icon": "shield", "color": Color(0.7, 0.8, 0.95), "step": 6.0, "fmt": "Take %s%% less damage"},
	"bagsik": {"name": "Bagsik", "icon": "fang", "color": Color(1.0, 0.55, 0.5), "step": 20.0, "fmt": "+%s%% auto-weapon damage"},
}

## Level-up card rarity: Common, Rare, Epic. Rare and Epic cards give more.
const RARITIES := [
	{"name": "Common", "frame": Color(0.75, 0.72, 0.66), "weapon": 0.0, "passive": 0.0},
	{"name": "Rare", "frame": Color(0.4, 0.75, 1.0), "weapon": 0.15, "passive": 0.5},
	{"name": "Epic", "frame": Color(0.85, 0.45, 1.0), "weapon": 0.3, "passive": 1.0},
]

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
	"bakas": {"name": "Bakas ng Apoy", "icon": "footprint", "blurb": "Dashing leaves a trail of fire."},
	"tari": {"name": "Tari ng Sabong", "icon": "fang", "blurb": "Every 8th hit is a sure critical hit."},
	"kampilan": {"name": "Kampilan ng Bagani", "icon": "sword", "blurb": "Carry 5 auto weapons instead of 4."},
	"bote": {"name": "Kidlat sa Bote", "icon": "bolt", "blurb": "Critical hits call down lightning."},
	"kayamanan": {"name": "Kayamanan ni Lakan", "icon": "coin", "blurb": "+1% damage per 5 ginto held (up to +40%)."},
	"pusa": {"name": "Matang Pusa", "icon": "eye", "blurb": "+40% damage to burning or slowed foes."},
	"diwata": {"name": "Laso ng Diwata", "icon": "star", "blurb": "Every level-up has a Rare or better card."},
	"balete": {"name": "Ugat ng Balete", "icon": "tree", "blurb": "Kills sprout roots that hold nearby foes."},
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
	"adarna": {"name": "Awit ng Adarna", "icon": "wing", "color": Color(0.6, 1.0, 0.85),
		"blurb": "Start with a random weapon.\nCards are often Rare or Epic.\n-20% max HP."},
	"tadhana": {"name": "Tadhana", "icon": "eye", "color": Color(0.85, 0.75, 1.0),
		"blurb": "Level-ups show 4 cards.\nNo rerolls to start."},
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
