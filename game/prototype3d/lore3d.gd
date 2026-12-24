# Author: Karl Bien Madrid
class_name Lore3D
## The story layer of the 3D game ("every run counts", after Hades): what the
## gods say in Kaluwalhatian, boss name cards and taunts, act legends, the
## ending after each win, and short lore for the Talaan. All text lives here;
## Dialogue3D (hub) and StoryCard3D (run) only draw it.
##
## How lines are chosen (Hades-style reactive barks):
##   every line has conditions ("if") on the saved story state and a priority
##   ("p"). Talking to a god picks the highest-priority line that matches and
##   has never been shown; once shown its id is saved in SaveData.story3d.seen.
##   When nothing new matches, a short "idle" line repeats instead.
##   Each god offers at most one new line per hub visit.
##
## Conditions ("if"):
##   first      - this speaker has never spoken to you
##   runs/wins  - [min] or [min, max] 3D runs played / won (SaveData.records)
##   last       - "won" or "died" (the last run)
##   act        - the act the last run ended in (0, 1, 2)
##   in_room    - true: the last run died in a normal room (not to a boss)
##   boss       - the boss that ended the last run ("kalansay", ...)
##   hero       - the hero picked now; last_hero - the hero of the last run
##   beat       - a story beat is saved (first_win, first_evo, lagim_win, ...)
##   not_beat   - that beat is not saved yet
##   heat       - Lagim heat picked now is at least this
##
## Cultural note: deity and creature details vary by region and source; see
## docs/lore_sources.md. Lines that retell a myth say "some tellings" or name
## the people whose telling it is. The boss lore marks what is this game's own.

const ROOMS_PER_ACT := 4 # mirrors Data3D.ROOMS_PER_ACT (boss room index)
const MOONS := 7

## Who can speak in the hub: name, a short Tagalog title with its meaning,
## medallion icon and colour.
const SPEAKERS := {
	"bathala": {"name": "Bathala", "title": "Maylikha  -  maker of all things", "icon": "eye", "color": Color(1.0, 0.85, 0.5)},
	"apolaki": {"name": "Apolaki", "title": "Diyos ng Araw  -  sun and war", "icon": "sun", "color": Color(1.0, 0.62, 0.22)},
	"mayari": {"name": "Mayari", "title": "Diyosa ng Buwan  -  the moon", "icon": "moon", "color": Color(0.7, 0.8, 1.0)},
	"anitun": {"name": "Anitun Tabu", "title": "Diyosa ng Hangin  -  wind and rain", "icon": "storm", "color": Color(1.0, 0.95, 0.5)},
	"amanikable": {"name": "Amanikable", "title": "Diyos ng Dagat  -  the sea", "icon": "wave", "color": Color(0.35, 0.8, 1.0)},
}

const LINES := {
	"apolaki": [
		{"id": "apo_first", "p": 10, "if": {"first": true}, "t": "Hah! A bayani with fire in the legs. I am Apolaki, of the sun and of war. The sun is swallowed, but my temper is not."},
		{"id": "apo_win", "p": 5, "if": {"last": "won"}, "t": "Ha! A moon is back in the sky! Mayari will pretend she isn't crying. Do not tell her I said so."},
		{"id": "apo_first_win", "p": 6, "if": {"beat": "first_win"}, "t": "The Pangasinan call me lord of the sun and of war. Tonight you made both of those words mean something."},
		{"id": "apo_evo", "p": 4, "if": {"beat": "first_evo"}, "t": "Your weapon changed shape in your hands. That is how war teaches: it breaks you, then it reforges you."},
		{"id": "apo_kalansay", "p": 4, "if": {"boss": "kalansay"}, "t": "That bone-king rattles too much for a dead thing. Strike after he finishes his charge, not before."},
		{"id": "apo_kalansay2", "p": 3, "if": {"boss": "kalansay", "runs": [3]}, "t": "Haring Kalansay again? Bones are brittle, bayani. Hit them harder than they hit you."},
		{"id": "apo_mangkukulam", "p": 4, "if": {"boss": "mangkukulam"}, "t": "The witch fights from far away. Close the distance. Fire does not ask permission."},
		{"id": "apo_hari", "p": 4, "if": {"boss": "hari"}, "t": "You reached the mountain and its cursed king. My blood sings for you, even in defeat."},
		{"id": "apo_act0", "p": 3, "if": {"act": 0, "in_room": true}, "t": "Fallen in the first forest? Even the sun stumbles at dawn. Get up. Again."},
		{"id": "apo_act1", "p": 3, "if": {"act": 1, "in_room": true}, "t": "The swamp drowned you before the witch could. Keep moving. Still water is where the curse breeds."},
		{"id": "apo_act2", "p": 3, "if": {"act": 2, "in_room": true}, "t": "So close to the summit. I could almost see you from here, a little spark against the dark."},
		{"id": "apo_tikbalang", "p": 2, "if": {"hero": "tikbalang"}, "t": "A tikbalang! Your kind led travellers in circles for fun. Now lead the curse in circles, and break it."},
		{"id": "apo_santelmo", "p": 2, "if": {"hero": "santelmo"}, "t": "Santelmo, little flame. Sailors feared your light on the water. Let the corrupted fear it now."},
		{"id": "apo_sigbin", "p": 2, "if": {"hero": "sigbin"}, "t": "A sigbin, walking backwards into battle. Strange. But I have seen stranger things win."},
		{"id": "apo_kapre", "p": 2, "if": {"hero": "kapre"}, "t": "Kapre, old tree-giant. Put down your tabako and raise your fists. The forest needs its guardian."},
		{"id": "apo_quarrel", "p": 1, "if": {"runs": [3]}, "t": "Mayari and I once fought over who would rule the sky. In some tellings I struck her eye, and that is why the moon shines softer. I am not proud of that story."},
		{"id": "apo_runs5", "p": 1, "if": {"runs": [5]}, "t": "Five times through the Lagusan, and still you go. Persistence is a weapon too, bayani. Sharpen it."},
		{"id": "apo_nowin", "p": 1, "if": {"runs": [4], "not_beat": "first_win"}, "t": "No victory yet? Good. It tastes better when you have earned it many times over."},
		{"id": "apo_runs10", "p": 1, "if": {"runs": [10]}, "t": "Ten runs. My sister says I should praise you more. Fine: you are almost as stubborn as me."},
		{"id": "apo_lagim", "p": 3, "if": {"heat": 1}, "t": "You took on the Lagim? More pain for more glory. Now that is a warrior's prayer."},
		{"id": "apo_wins3", "p": 2, "if": {"wins": [3]}, "t": "Three moons home. The sky is filling up, and I am running out of ways to be impressed."},
		{"id": "apo_wins6", "p": 6, "if": {"wins": [6]}, "t": "Seven moons in the sky again. I will tell this war in every sunrise from now until the end."},
		{"id": "apo_idle1", "idle": true, "t": "The sun is gone, but not my fire. Go, bayani."},
		{"id": "apo_idle2", "idle": true, "t": "Strike first. Strike true. Strike again."},
		{"id": "apo_idle3", "idle": true, "t": "Lakas ng loob, bayani. Courage first; the strength follows."},
	],
	"mayari": [
		{"id": "may_first", "p": 10, "if": {"first": true}, "t": "Welcome, little light. I am Mayari, and the moons were mine to keep. The serpent swallowed six of them, and the last one hangs by a thread."},
		{"id": "may_win", "p": 5, "if": {"last": "won"}, "t": "One of my moons came home tonight. I felt it, like a lost child running into my arms."},
		{"id": "may_first_win", "p": 6, "if": {"beat": "first_win"}, "t": "In the Kapampangan telling, my brother took my eye, and so my light is softer than his. Tonight you gave me back a little sight."},
		{"id": "may_evo", "p": 4, "if": {"beat": "first_evo"}, "t": "Your weapon grew into something new. Some things only bloom at night, anak."},
		{"id": "may_kalansay", "p": 4, "if": {"boss": "kalansay"}, "t": "Those bones were people once, before the curse wore them. Free them gently if you can, and swiftly if you cannot."},
		{"id": "may_mangkukulam", "p": 4, "if": {"boss": "mangkukulam"}, "t": "The witch's curses linger on the ground. When the earth turns crimson, anak, step away."},
		{"id": "may_hari", "p": 4, "if": {"boss": "hari"}, "t": "The King of the Curse drinks the moonlight I left on that mountain. I am sorry you had to see him so close."},
		{"id": "may_act0", "p": 3, "if": {"act": 0, "in_room": true}, "t": "The forest took you quickly tonight. Rest a moment. The dark is long, but so is my patience."},
		{"id": "may_act1", "p": 3, "if": {"act": 1, "in_room": true}, "t": "The marsh mist hides much. In my light, nothing hides for long. Carry a little of me with you."},
		{"id": "may_act2", "p": 3, "if": {"act": 2, "in_room": true}, "t": "You almost reached the summit. From up there you can see where my moons used to hang."},
		{"id": "may_tikbalang", "p": 2, "if": {"hero": "tikbalang"}, "t": "Tikbalang. They say three golden hairs in your mane bind you to whoever plucks them. Let no one pluck them tonight."},
		{"id": "may_santelmo", "p": 2, "if": {"hero": "santelmo"}, "t": "Santelmo, wandering flame. Some say you are a soul that never found its way home. Then let us find it together."},
		{"id": "may_sigbin", "p": 2, "if": {"hero": "sigbin"}, "t": "Sigbin. Many Visayan tellings bind you to the aswang as a servant. Tonight you serve no one but the light."},
		{"id": "may_kapre", "p": 2, "if": {"hero": "kapre"}, "t": "Kapre of the balete tree. You watched over the forest long before people had a name for you."},
		{"id": "may_eclipse", "p": 1, "if": {"runs": [3]}, "t": "In Visayan, 'bakunawa' is also the word for an eclipse. The serpent has been hungry for a very long time."},
		{"id": "may_gongs", "p": 1, "if": {"runs": [6]}, "t": "Below, the villages once beat pots and gongs to make the serpent spit out the moon. Every run you make is another drumbeat."},
		{"id": "may_nowin", "p": 1, "if": {"runs": [8], "not_beat": "first_win"}, "t": "Do not count the falls. Count how far you climbed each time. The moon waxes slowly, too."},
		{"id": "may_runs12", "p": 1, "if": {"runs": [12]}, "t": "So many returns. I have started counting your footsteps the way I used to count my moons."},
		{"id": "may_lagim", "p": 3, "if": {"heat": 1}, "t": "You chose the Lagim's weight. Be brave, but not careless. I cannot bear to lose more light."},
		{"id": "may_wins3", "p": 2, "if": {"wins": [3]}, "t": "Three moons back. When I look up now, I am not alone."},
		{"id": "may_wins6", "p": 6, "if": {"wins": [6]}, "t": "All seven moons shine again. I have no words, anak. Perhaps no language does."},
		{"id": "may_idle1", "idle": true, "t": "Walk softly, little light. The night is listening."},
		{"id": "may_idle2", "idle": true, "t": "Liwanag, anak. Even a sliver of light is enough to find the way."},
		{"id": "may_idle3", "idle": true, "t": "Come back to me. Always come back."},
	],
	"anitun": [
		{"id": "ani_first", "p": 10, "if": {"first": true}, "t": "Oh, a new one! I'm Anitun Tabu: wind, rain, and whatever I feel like today. Today I feel like helping you. Probably."},
		{"id": "ani_win", "p": 5, "if": {"last": "won"}, "t": "You won! I made it drizzle a little, an ambon, just for you. You didn't notice, did you? That's fine."},
		{"id": "ani_first_win", "p": 6, "if": {"beat": "first_win"}, "t": "People blame me when the ambon ruins their laundry. Tonight they danced in it. Because of you!"},
		{"id": "ani_evo", "p": 4, "if": {"beat": "first_evo"}, "t": "Your weapon changed! I love change. I change all the time. Yesterday I was a monsoon."},
		{"id": "ani_kalansay", "p": 4, "if": {"boss": "kalansay"}, "t": "The bone-king hates lightning. Well, I assume he does. Everyone does. It's very rude."},
		{"id": "ani_mangkukulam", "p": 4, "if": {"boss": "mangkukulam"}, "t": "That witch blinks around like a maya bird in a storm. Wait for her to land, then strike. Or don't. No, do."},
		{"id": "ani_hari", "p": 4, "if": {"boss": "hari"}, "t": "Up on that mountain the winds are mine, and still the King knocked you down. I'm annoyed. Not at you. Mostly."},
		{"id": "ani_act0", "p": 3, "if": {"act": 0, "in_room": true}, "t": "Ay naku, the very first forest? I sent a breeze your way and everything. Never mind, try again!"},
		{"id": "ani_act1", "p": 3, "if": {"act": 1, "in_room": true}, "t": "That swamp smells of old candles and bad decisions. I'd blow the mist away, but it keeps coming back."},
		{"id": "ani_act2", "p": 3, "if": {"act": 2, "in_room": true}, "t": "So high up! You were nearly in my clouds. Next time, wave."},
		{"id": "ani_tikbalang", "p": 2, "if": {"hero": "tikbalang"}, "t": "A tikbalang! If you get lost, it's only fair. Travellers turn their shirts inside out to escape your kind, you know."},
		{"id": "ani_santelmo", "p": 2, "if": {"hero": "santelmo"}, "t": "Santelmo! Please don't set my clouds on fire. Again."},
		{"id": "ani_sigbin", "p": 2, "if": {"hero": "sigbin"}, "t": "A sigbin! You walk backwards, did you know? Of course you know. I just think it's charming."},
		{"id": "ani_kapre", "p": 2, "if": {"hero": "kapre"}, "t": "Kapre, your tabako smoke keeps getting into my breezes. Never mind. Smoke away, big one."},
		{"id": "ani_family", "p": 1, "if": {"runs": [4]}, "t": "Some say I'm the daughter of Idiyanale and Dimangan. Some say other things. I like having options."},
		{"id": "ani_storm", "p": 1, "if": {"runs": [7]}, "t": "A storm is just wind that has made up its mind. Make up yours, bayani."},
		{"id": "ani_runs11", "p": 1, "if": {"runs": [11]}, "t": "You keep coming back, like the habagat every year! I like reliable things. Sometimes."},
		{"id": "ani_lagim", "p": 3, "if": {"heat": 1}, "t": "Lagim! Oh, that's exciting. Terrible, but exciting. Mostly terrible."},
		{"id": "ani_lagim_win", "p": 5, "if": {"beat": "lagim_win"}, "t": "You won with the Lagim on! I take back every fickle thing I ever said about you. Well. Most of them."},
		{"id": "ani_wins2", "p": 2, "if": {"wins": [2]}, "t": "Two moons! The sky looks much less lonely. My clouds have something to hide behind again."},
		{"id": "ani_wins6", "p": 6, "if": {"wins": [6]}, "t": "Seven moons! I'm going to make a rainbow at night. Can I even do that? Let's find out!"},
		{"id": "ani_idle1", "idle": true, "t": "Whoosh! That was me. Hello again."},
		{"id": "ani_idle2", "idle": true, "t": "The wind changes. So can your luck."},
		{"id": "ani_idle3", "idle": true, "t": "Rain or shine? Ask me later."},
	],
	"amanikable": [
		{"id": "ama_first", "p": 10, "if": {"first": true}, "t": "I am Amanikable, of the sea. The Bakunawa rose from my waters, and I did not stop it. Now you will have to."},
		{"id": "ama_win", "p": 5, "if": {"last": "won"}, "t": "The sea is calmer tonight. The serpent stirs less. That was your doing."},
		{"id": "ama_first_win", "p": 6, "if": {"beat": "first_win"}, "t": "Hunters prayed to me before the chase, and sailors before the storm. Tonight I said a prayer for you."},
		{"id": "ama_evo", "p": 4, "if": {"beat": "first_evo"}, "t": "Your weapon took a new form, like a wave that breaks into foam and gathers into tide again."},
		{"id": "ama_kalansay", "p": 4, "if": {"boss": "kalansay"}, "t": "Bones on land, bones beneath the waves. I have seen far more than that king. Do not let him frighten you."},
		{"id": "ama_mangkukulam", "p": 4, "if": {"boss": "mangkukulam"}, "t": "The witch's swamp is my water gone foul. Cleanse it, hunter, and I will owe you."},
		{"id": "ama_hari", "p": 4, "if": {"boss": "hari"}, "t": "That king opened the serpent's mouth to the moons. Reach him again, and close it."},
		{"id": "ama_act0", "p": 3, "if": {"act": 0, "in_room": true}, "t": "The tide goes out. The tide comes in. So will you."},
		{"id": "ama_act1", "p": 3, "if": {"act": 1, "in_room": true}, "t": "Swamp water. Nothing good grows where water forgets to move. Remember that when you fight."},
		{"id": "ama_act2", "p": 3, "if": {"act": 2, "in_room": true}, "t": "The mountain is far from my shores, but I felt your fall, like a stone dropped into a deep well."},
		{"id": "ama_tikbalang", "p": 2, "if": {"hero": "tikbalang"}, "t": "Tikbalang. A creature of the hills, far from my sea. Still, every river runs to me in the end."},
		{"id": "ama_santelmo", "p": 2, "if": {"hero": "santelmo"}, "t": "Santelmo. Sailors saw your light on their masts and prayed. Some say you warned them. Some say you were the danger."},
		{"id": "ama_sigbin", "p": 2, "if": {"hero": "sigbin"}, "t": "The sigbin hunts at night. So did I, once. Hunt well."},
		{"id": "ama_kapre", "p": 2, "if": {"hero": "kapre"}, "t": "Kapre. You are rooted, and I am restless. Together we would make a decent coastline."},
		{"id": "ama_grief", "p": 1, "if": {"runs": [3]}, "t": "Some tellings say I was refused in love, and my grief made the sea violent. Grief is like that. It needs somewhere to go."},
		{"id": "ama_guilt", "p": 1, "if": {"runs": [6]}, "t": "I watched the serpent grow in my deep places and called it beautiful. That mistake is mine to carry, not yours."},
		{"id": "ama_nowin", "p": 1, "if": {"runs": [5], "not_beat": "first_win"}, "t": "The sea does not win in a day. It wins over centuries. You have time."},
		{"id": "ama_runs10", "p": 1, "if": {"runs": [10]}, "t": "Ten tides. You are wearing down the curse the way the sea wears down stone."},
		{"id": "ama_lagim", "p": 3, "if": {"heat": 1}, "t": "The Lagim. You let the curse bite harder for more Diwa. The sea respects a fair trade."},
		{"id": "ama_wins3", "p": 2, "if": {"wins": [3]}, "t": "Three moons. The tides remember how to move again. The fisherfolk will be glad."},
		{"id": "ama_wins6", "p": 6, "if": {"wins": [6]}, "t": "Seven moons, and the serpent sleeps in my depths once more. This time I will watch it. I swear it on every tide."},
		{"id": "ama_idle1", "idle": true, "t": "The sea is patient. So am I."},
		{"id": "ama_idle2", "idle": true, "t": "Go. The current is with you."},
		{"id": "ama_idle3", "idle": true, "t": "Listen. The waves are counting your steps."},
	],
	"bathala": [
		{"id": "bat_first", "p": 10, "if": {"first": true}, "t": "Anak. I am Bathala, who made the sky and hung its moons. Bring me Diwa, the light the curse cannot keep, and I will make you stronger."},
		{"id": "bat_win", "p": 5, "if": {"last": "won"}, "t": "A moon returns. I hung seven once, and I had forgotten how bright even one can be."},
		{"id": "bat_first_win", "p": 6, "if": {"beat": "first_win"}, "t": "The old Tagalog records call me maker and keeper of all things. Tonight you kept something I could not."},
		{"id": "bat_fell", "p": 2, "if": {"last": "died", "runs": [1, 2]}, "t": "You fell, and you returned. That is the first gift of Kaluwalhatian. Your Diwa is safe with me."},
		{"id": "bat_evo", "p": 3, "if": {"beat": "first_evo"}, "t": "Your weapons are learning, anak. So are you."},
		{"id": "bat_kalansay", "p": 4, "if": {"boss": "kalansay"}, "t": "Do not fear the bone-king. I knew every one of those bones when they still had names."},
		{"id": "bat_hari", "p": 4, "if": {"boss": "hari"}, "t": "You have seen the Curse's king. Even he was something else once, before the serpent's hunger reached him."},
		{"id": "bat_names", "p": 1, "if": {"runs": [3]}, "t": "They call me by many names: Bathala, Maykapal, Lumikha. Call me whichever helps you sleep, anak."},
		{"id": "bat_diwa", "p": 1, "if": {"runs": [5]}, "t": "Every Diwa you bring is a little light the curse could not keep. Spend it well."},
		{"id": "bat_lagim", "p": 3, "if": {"heat": 1}, "t": "You chose to carry the Lagim. I will not stop you. I will only weigh your Diwa more generously."},
		{"id": "bat_runs10", "p": 1, "if": {"runs": [10]}, "t": "Ten times through the gate. The anito whisper your name now. Some of them even approve."},
		{"id": "bat_wins6", "p": 6, "if": {"wins": [6]}, "t": "Seven moons. I made them, but you returned them. Perhaps that is the greater work."},
		{"id": "bat_idle1", "idle": true, "t": "Rest, anak. Then go."},
		{"id": "bat_idle2", "idle": true, "t": "Your Diwa is safe here. Spend it, or save it. Both are wisdom."},
	],
}

## Act intro cards: [header, legend].
const ACT_CARDS := [
	["Unang Yugto", "Here the tikbalang once led travellers astray for sport. Now the whole forest leads astray, and the dead walk under the balete."],
	["Ikalawang Yugto", "The marsh drank the curse first. Kulam hangs in the mist like smoke from a hundred candles."],
	["Ikatlong Yugto", "The last moonlight pools on this mountain, and the King of the Curse sits upon it, gnawing on the dark."],
]

## Boss name cards: epithet, first taunt, repeat taunts, taunt after you
## have already won a run, and the line at the half-health phase change.
const BOSSES := {
	"kalansay": {"epithet": "King of the Bone Forest", "color": Color(0.95, 0.85, 0.65),
		"first": "Another little light, wandering into my forest. Sit. Stay. Everyone stays, eventually.",
		"again": ["You again? The roots remember your bones. So will I.",
			"Back for more, bayani? My forest is patient. It eats slowly.",
			"Each time you come, you rattle a little less. Good."],
		"after_win": "You passed through here once and stole a moon. The forest has not forgiven you.",
		"phase": "Enough! Rise, my brothers. Let the bones fall like rain!"},
	"mangkukulam": {"epithet": "The Curse in a Witch's Shape", "color": Color(0.7, 1.0, 0.45),
		"first": "Look at you, burning so bright. I have a candle with your name on it, little one.",
		"again": ["The mist told me you'd come back. The mist never lies. Only I do.",
			"Again? Then let the swamp take its second taste.",
			"Every time you die, I learn your name a little better."],
		"after_win": "You think one moon frightens me? I have a hundred candles still burning.",
		"phase": "You think the curse ends with me? I am only the needle. Feel the thread!"},
	"hari": {"epithet": "King of the Curse, Herald of the Bakunawa", "color": Color(1.0, 0.35, 0.4),
		"first": "The moons were too bright, and the serpent was hungry. I only opened its mouth. Kneel in the dark you came for.",
		"again": ["Again you climb. Again you fall. The night is longer than your courage.",
			"You bring Bathala's light with you. Let me wash it off in starlight.",
			"Every step up this mountain is a step into the serpent's throat."],
		"after_win": "You stole a moon from my master. The Bakunawa has a long memory, and longer teeth.",
		"phase": "Then let the stars fall too! If the sky cannot be dark, let it be empty!"},
}

## Endings after a win, by moons returned (= 3D wins, the last entry repeats).
const ENDINGS := [
	{"title": "Bumalik ang Unang Buwan", "sub": "The first moon returns",
		"lines": ["The King of the Curse falls, and far below the Bakunawa coughs up a stolen moon.",
			"In the villages, people beat their pots and gongs the way their grandparents did, and the moon rises.",
			"Five more wait in the serpent's belly. Kaluwalhatian waits for you."]},
	{"title": "Ang Ikalawang Buwan", "sub": "The second moon returns",
		"lines": ["Two moons now. Fisherfolk push their bangka out by moonlight again.",
			"In the deep, the serpent turns in its sleep, hungry and angry.",
			"Four remain."]},
	{"title": "Ang Ikatlong Buwan", "sub": "The third moon returns",
		"lines": ["The forest of night grows quiet. Somewhere a kapre lights a tabako and watches the sky.",
			"The dead under the balete lie down, and rest.",
			"Three remain."]},
	{"title": "Ang Ikaapat na Buwan", "sub": "The fourth moon returns",
		"lines": ["The swamp mist thins. The hundred candles of the curse gutter out, one by one.",
			"Mayari laughs for the first time in an age. Anitun Tabu says she saw it first.",
			"Two remain."]},
	{"title": "Ang Ikalimang Buwan", "sub": "The fifth moon returns",
		"lines": ["Moonlight reaches the mountain again. The cursed throne stands half in shadow.",
			"Amanikable stands at the shore all night, watching the deep water.",
			"One remains."]},
	{"title": "Pitong Buwan", "sub": "Seven moons shine",
		"lines": ["The last swallowed moon breaks free, and seven moons hang in the sky as Bathala first set them.",
			"The Bakunawa sinks back into Amanikable's deep, and the night is only night again.",
			"The gods will remember your name. So will the people, in the stories they tell their children."]},
	{"title": "Alamat", "sub": "A legend, told again",
		"lines": ["The seven moons shine on. Still, the serpent dreams, and curses never fully sleep.",
			"Every telling of a legend is a little different.",
			"Walk the night again, bayani, and make this one yours."]},
]

## Talaan lore: this game's telling of each entry (1-3 sentences).
const CODEX_LORE := {
	"heroes": {
		"tikbalang": "A tall horse-headed trickster of the forest edges who leads travellers astray in many Tagalog tellings. Here he turns that wild strength against the curse.",
		"santelmo": "The floating fire seen over fields and seas, named after Saint Elmo's fire; some say it is a wandering soul. Here it burns the dark from within.",
		"sigbin": "A shadowy Visayan creature that walks backwards with its head between its legs, said to drink from shadows. In this game it hunts the corruption instead.",
		"kapre": "A giant tree-dweller who smokes a huge cigar in the balete and acacia trees. Here the gentle giant rises from his branches to fight.",
		"diwata": "Spirits of nature in many Visayan and Mindanao traditions, guardians of forests and mountains. This Diwata wakes the flowers to bind and heal.",
		"aswang": "A feared shapeshifter of the Visayas, told in many forms. This game imagines one who turns the hunger of the curse back on itself.",
	},
	"weapons": {
		"balisong": "The folding balisong is tied in popular memory to Batangas, where smiths still make it. Here, a ring of them circles you like loyal fireflies.",
		"kidlat": "Kidlat means lightning. Tagalog tellings give the storm to Anitun Tabu; here she lends a spark to anyone brave enough to hold it.",
		"sibat": "The sibat, the spear, armed hunters across the islands long before steel arrived. This one flies true because someone still remembers how to throw it.",
		"apoy": "Apoy is fire. In this telling the ring is Apolaki's promise: the sun may be swallowed, but its heat lives on in those who fight.",
		"tala": "Tala is the bright star of Tagalog tellings, the morning and evening star. While the moons are gone, she rains her light on the corrupted.",
		"agimat": "An agimat, or anting-anting, is an amulet believed to protect its bearer. This ward is woven from your own will, which makes it hard to break.",
		"sipa": "Sipa is the old game of keeping a rattan ball in the air with your feet. Here the same footwork sends foes flying instead.",
		"sumpit": "The sumpit is a hunting blowgun known in many parts of the archipelago. In this telling its darts carry the swamp's own poison back to it.",
		"bolo": "The bolo is the everyday blade of farm and forest. Thrown here, it spins back as if it knows the way home.",
		"kulintang": "The kulintang is a row of tuned gongs played in Mindanao and Sulu. In this game every beat sends out a ripple the corrupted cannot stand.",
		"anito": "Anito is an old word for ancestor spirits and lesser gods. Here a small anito answers your call and fights at your side.",
	},
	"relics": {
		"mutya": "A mutya is a charm-pearl or gem believed to hold power, sometimes said to be found in fruit or in the sea. This one holds one more life.",
		"buwaya": "Crocodile teeth were worn as amulets in parts of the islands, where the buwaya was both feared and respected. Its bite still remembers.",
		"salakot": "The salakot is the wide hat of farmers and, in gold and silver, of the old nobility. This one seems to attract coins.",
		"habagat": "The habagat is the southwest monsoon that brings the rainy season. Its charm keeps your feet light and quick.",
		"aswang": "The aswang is a shapeshifting eater of the living in many regional tellings. In this game a drop of its blood mends you as foes fall.",
		"bato": "'Pusong bato', a heart of stone, is said of the unmoved. Here it simply means the blows hurt less.",
		"lampara": "An oil lamp that should light the way, cursed to burst instead. In this game the curse turns on those who carry it.",
		"balintataw": "The balintataw is the pupil of the eye. With it, more paths show themselves at every level-up.",
		"tabak": "Tabak is an old word for a short blade, and lakan a title of the old Tagalog nobility. Power, at the price of blood.",
		"bagwis": "Bagwis are the long flight feathers of a wing. They carry you faster and gather more.",
		"hiyas": "Hiyas means jewel. This king's jewel shines only while you stand unhurt.",
		"kabibe": "A kabibe is a seashell, from Amanikable's shore. Hold it to your ear and you hear more chances.",
		"tambuli": "The tambuli is a horn, often of carabao horn, blown to call people together. Here it calls your special sooner.",
		"anino": "Anino means shadow. In this game it walks ahead of you into each new act and weakens the first foes.",
		"bakas": "Bakas are footprints. Some tellings speak of spirit fire that follows travellers; this one follows you, and burns.",
		"tari": "The tari is the small blade tied to a fighting cock's leg in sabong. Every eighth strike lands true.",
		"kampilan": "The kampilan is the long single-edged sword of Mindanao and the Visayas, remembered in the story of Lapulapu. It lets you carry one more weapon.",
		"bote": "Kidlat sa bote: lightning in a bottle. Anitun Tabu swears she did not lose it on purpose.",
		"kayamanan": "Kayamanan means treasure. The richer you are, the harder you hit, as the lakan always believed.",
		"pusa": "Matang pusa: cat's eye. It finds the foes already weakened by fire or cold.",
		"diwata": "Diwata are the spirits and minor gods of many Philippine tellings. A ribbon from one makes every gift a finer one.",
		"balete": "The balete tree is said in many tellings to be a home of spirits, kapre among them. Its roots rise to hold your foes.",
	},
	"foes": {
		"minion": "Kalansay means skeleton. In this game these are the curse-raised dead of the night forest, not any one creature of old tellings.",
		"rogue": "Magnanakaw means thief. The curse found them first, and gave their quick hands blades.",
		"mage": "A skeleton the curse taught a little kulam. In this game it fights from afar, as the witch does.",
		"warrior": "A mandirigma is a warrior. In this game, the corrupted dead of old battles, still marching.",
		"tiyanak": "In many tellings the tiyanak cries like a lost baby in the forest to lure travellers. Here, corrupted, it splits when struck.",
		"kabayo": "Wild tikbalang, horse-headed tricksters of the hills, corrupted and charging. Your own tikbalang hero remembers them as kin.",
		"liyab": "Liyab means blaze. Wisps of spirit fire the curse made hungry, like a santelmo gone wrong.",
		"bungisngis": "The bungisngis of Tagalog folklore is a one-eyed giant known for its laughter. Here it shields the corrupted with its great bulk.",
		"mambabarang": "In Visayan belief a mambabarang curses through insects. In this game it is a corrupted spirit that heals and hastens the curse's creatures.",
		"nuno": "The nuno sa punso is the old spirit of the anthill; people say 'tabi-tabi po' as they pass. Disturbed by the curse, it burrows up to strike.",
	},
	"bosses": {
		"kalansay": "Kalansay simply means skeleton. Haring Kalansay is this game's own creation: the forest's dead, bound by the curse into one crowned body of bone.",
		"mangkukulam": "In Tagalog folk belief a mangkukulam casts kulam through dolls, candles and spells. Here it is not a person at all but the curse itself, wearing the shape people feared.",
		"hari": "Hari ng Sumpa, King of the Curse, is this game's own creation: the herald who opened the Bakunawa's mouth to the moons. Some say he guarded the mountain once.",
	},
	"deities": {
		"bathala": "In Tagalog belief Bathala is the supreme creator, written Batala, Badhala or Bachtala in the Spanish accounts of the 1580s and 1590s. Here he keeps the Diwa of fallen heroes in Kaluwalhatian.",
		"apolaki": "Apolaki is honoured as god of the sun and war, especially among the Pangasinan; a Kapampangan telling makes him Mayari's brother and rival. In this game his fire burns in every Apolaki boon.",
		"mayari": "Mayari is a moon goddess of Tagalog and Kapampangan tellings; one says she lost an eye quarrelling with Apolaki, so the moon shines softer than the sun. Here the swallowed moons were hers.",
		"anitun": "Anitun Tabu is the fickle Tagalog goddess of wind and rain, blamed or thanked for the light rain called ambon. In this game her storms leap from foe to foe.",
		"amanikable": "Amanikable is the Tagalog god of the sea and of hunters; one telling says a refused love made him raise the waves. In this game the Bakunawa rose from his waters.",
	},
}

## Talaan glossary (Salita): Tagalog and Visayan words used in the game.
const GLOSSARY := [
	["anak", "Child. How the older gods address you, with affection."],
	["anito", "Ancestor spirits and lesser gods of the old Tagalog faith."],
	["ambon", "A light, misty rain. Anitun Tabu's favourite kind."],
	["ay naku", "\"Oh my!\" An everyday sigh of surprise or dismay."],
	["bakunawa", "The great sea serpent of Visayan myth; also a Visayan word for an eclipse."],
	["bayani", "Hero. Today it also means a selfless helper of others."],
	["buwan", "Moon. Pitong buwan: seven moons."],
	["Diwa", "Spirit, essence. In this game, the light you bring back from each run."],
	["ginto", "Gold. Spent at the sari-sari store during a run."],
	["habagat", "The southwest monsoon that brings the rainy season."],
	["Kaluwalhatian", "Glory; in old Tagalog belief, the sky realm where the gods dwell."],
	["kulam", "Folk sorcery said to curse through dolls, candles and spells."],
	["Lagim", "Dread, gloom. The curses you may take on for more Diwa."],
	["Lagusan", "A passage or gateway. The gate where every run begins."],
	["lakas ng loob", "Courage; literally \"strength of the inside\"."],
	["liwanag", "Light, brightness."],
	["sumpa", "Curse. Hari ng Sumpa: King of the Curse."],
	["tabi-tabi po", "\"Excuse me, please\", said when passing places where spirits may dwell."],
	["tabako", "Tobacco. Kapre are said to smoke huge cigars in their trees."],
	["Talaan", "A record or list. The book of everything you have met."],
	["yugto", "A stage or chapter. Unang Yugto: the first stage."],
]

## Each god offers at most one new line per hub visit.
static var spoken_this_visit := {}


# --- Saved story state -----------------------------------------------------------

## SaveData.story3d, with every key present (old saves have none of them).
static func story() -> Dictionary:
	var s: Dictionary = SaveData.story3d
	for key in ["seen", "beats"]:
		if not s.get(key) is Array:
			s[key] = []
	for key in ["last", "boss_meets"]:
		if not s.get(key) is Dictionary:
			s[key] = {}
	if not s.has("pending_ending"):
		s["pending_ending"] = false
	return s


static func has_beat(beat: String) -> bool:
	return beat in (story()["beats"] as Array)


static func add_beat(beat: String) -> bool:
	if has_beat(beat):
		return false
	(story()["beats"] as Array).append(beat)
	return true


static func seen(id: String) -> bool:
	return id in (story()["seen"] as Array)


static func mark_seen(id: String) -> void:
	if not seen(id):
		(story()["seen"] as Array).append(id)


static func moons() -> int:
	return mini(MOONS, 1 + int(SaveData.records.get("wins", 0)))


## Called once when a 3D run ends (proto_room results), before Run3D.end().
static func record_run(won: bool) -> void:
	var s := story()
	var boss_room := Run3D.room >= ROOMS_PER_ACT
	s["last"] = {"won": won, "act": Run3D.act, "room": Run3D.room, "hero": Run3D.hero_id, "heat": Meta3D.heat(),
		"boss": Data3D.ACTS[Run3D.act]["boss"] if boss_room and not won else ""}
	add_beat("first_run")
	if not Run3D.evolved.is_empty():
		add_beat("first_evo")
	for i in mini(Run3D.bosses, Corrupted3D.BOSSES.size()):
		add_beat("beat_" + str(Corrupted3D.BOSSES[i]))
	if Run3D.act >= 1:
		add_beat("act2")
	if Run3D.act >= 2:
		add_beat("act3")
	if won:
		add_beat("first_win")
		s["pending_ending"] = true
		if Meta3D.heat() > 0:
			add_beat("lagim_win")
	spoken_this_visit = {}
	SaveData.save_game()


# --- Hub dialogue -----------------------------------------------------------------

## What the lines react to, read from the save.
static func context(speaker: String) -> Dictionary:
	var s := story()
	var last: Dictionary = s["last"]
	var talked := 0
	for line: Dictionary in LINES.get(speaker, []):
		if seen(line["id"]):
			talked += 1
	return {
		"runs": int(SaveData.records.get("runs", 0)), "wins": int(SaveData.records.get("wins", 0)),
		"has_last": not last.is_empty(), "won": bool(last.get("won", false)), "act": int(last.get("act", -1)),
		"room": int(last.get("room", -1)), "boss": str(last.get("boss", "")), "last_hero": str(last.get("hero", "")),
		"hero": Meta3D.chosen_hero(), "heat": Meta3D.heat_of(Meta3D.chosen_lagim()), "talked": talked,
	}


static func matches(cond: Dictionary, ctx: Dictionary) -> bool:
	for key: String in cond:
		var want: Variant = cond[key]
		match key:
			"first":
				if (int(ctx["talked"]) == 0) != bool(want):
					return false
			"runs", "wins":
				var have := int(ctx[key])
				var range_: Array = want
				if have < int(range_[0]) or (range_.size() > 1 and have > int(range_[1])):
					return false
			"last":
				if not ctx["has_last"] or (want == "won") != bool(ctx["won"]):
					return false
			"act":
				if not ctx["has_last"] or bool(ctx["won"]) or int(ctx["act"]) != int(want):
					return false
			"in_room":
				var died_in_room: bool = ctx["has_last"] and not ctx["won"] and str(ctx["boss"]) == ""
				if died_in_room != bool(want):
					return false
			"boss":
				if not ctx["has_last"] or str(ctx["boss"]) != str(want):
					return false
			"hero", "last_hero":
				if str(ctx[key]) != str(want):
					return false
			"beat":
				if not has_beat(str(want)):
					return false
			"not_beat":
				if has_beat(str(want)):
					return false
			"heat":
				if int(ctx["heat"]) < int(want):
					return false
	return true


## The best unseen line this speaker can say now, or {} if none.
static func fresh_line(speaker: String) -> Dictionary:
	var ctx := context(speaker)
	var best: Dictionary = {}
	for line: Dictionary in LINES.get(speaker, []):
		if line.get("idle", false) or seen(line["id"]):
			continue
		if not matches(line.get("if", {}), ctx):
			continue
		if best.is_empty() or int(line.get("p", 0)) > int(best.get("p", 0)):
			best = line
	return best


## True when talking to this speaker now would give a new line.
static func has_fresh(speaker: String) -> bool:
	return not spoken_this_visit.has(speaker) and not fresh_line(speaker).is_empty()


## Pick what the speaker says now and remember it: a new line (saved as seen)
## or, if none or already spoken this visit, an idle line. Returns the text.
static func speak(speaker: String) -> String:
	if not spoken_this_visit.has(speaker):
		var line := fresh_line(speaker)
		if not line.is_empty():
			mark_seen(line["id"])
			spoken_this_visit[speaker] = true
			Meta3D.discover("deities", speaker)
			SaveData.save_game()
			return line["t"]
	var idle: Array = (LINES.get(speaker, []) as Array).filter(func(l: Dictionary) -> bool: return l.get("idle", false))
	if idle.is_empty():
		return ""
	Meta3D.discover("deities", speaker)
	return idle[randi() % idle.size()]["t"]


static func speaker_name(id: String) -> String:
	return SPEAKERS[id]["name"] if SPEAKERS.has(id) else id


static func speaker_color(id: String) -> Color:
	return SPEAKERS[id]["color"] if SPEAKERS.has(id) else Color(1.0, 0.85, 0.5)


# --- In the run (never blocks: cards fade by themselves) ---------------------------

## Story cards show only in real play; the headless bot and tests (hit-stop
## off) get the plain banner instead.
static func cards_on() -> bool:
	return Fx.hitstop_enabled


## The taunt for meeting this boss now (meets = times met before).
static func boss_line(kind: String, meets: int, wins: int) -> String:
	var b: Dictionary = BOSSES.get(kind, {})
	if b.is_empty():
		return ""
	if meets <= 0:
		return b["first"]
	var pool: Array = (b["again"] as Array).duplicate()
	if wins > 0:
		pool.push_front(b["after_win"])
	return pool[(meets - 1) % pool.size()]


static func boss_name(kind: String) -> String:
	for act: Dictionary in Data3D.ACTS:
		if act["boss"] == kind:
			return act["boss_name"]
	return kind


## Boss enters: a name card with an epithet and one taunt. Counts the meeting.
static func boss_intro(room: Node, kind: String) -> String:
	var meets_dict: Dictionary = story()["boss_meets"]
	var meets := int(meets_dict.get(kind, 0))
	var line := boss_line(kind, meets, int(SaveData.records.get("wins", 0)))
	meets_dict[kind] = meets + 1
	if cards_on() and room.is_inside_tree():
		room.banner("", 0.0)
		var b: Dictionary = BOSSES.get(kind, {})
		StoryCard3D.boss(room, boss_name(kind), b.get("epithet", ""), line, b.get("color", Color(1, 0.4, 0.4)))
	else:
		room.banner(boss_name(kind), 2.5)
	return line


## Boss at half health: one line under the "enraged" banner.
static func boss_phase(room: Node, kind: String) -> String:
	var line: String = BOSSES.get(kind, {}).get("phase", "")
	if line != "" and cards_on() and room.is_inside_tree():
		StoryCard3D.quote(room, boss_name(kind), line, BOSSES[kind]["color"])
	return line


## First room of an act: the act card with its legend (the banner keeps
## only the room twist, if any).
static func act_intro(room: Node) -> bool:
	if Run3D.room != 0 or Run3D.act >= ACT_CARDS.size() or not cards_on() or not room.is_inside_tree():
		return false
	var card: Array = ACT_CARDS[Run3D.act]
	StoryCard3D.act(room, "%s   -   Act %d" % [card[0], Run3D.act + 1], Data3D.ACTS[Run3D.act]["name"], card[1])
	var twist := ""
	if Run3D.twist != "" and Data3D.TWISTS.has(Run3D.twist):
		twist = "Twist: %s - %s" % [Data3D.TWISTS[Run3D.twist]["name"], Data3D.TWISTS[Run3D.twist]["blurb"]]
	room.banner(twist, 3.5 if twist != "" else 0.0)
	return true


## The ending after the nth win (1-based; past the list, the last repeats).
static func ending(win_number: int) -> Dictionary:
	return ENDINGS[clampi(win_number - 1, 0, ENDINGS.size() - 1)]


# --- Talaan ---------------------------------------------------------------------

## This game's telling of a Talaan entry, or "" if none is written.
static func codex_lore(category: String, id: String) -> String:
	if category == "evolutions":
		return CODEX_LORE["weapons"].get(id, "")
	return CODEX_LORE.get(category, {}).get(id, "")
