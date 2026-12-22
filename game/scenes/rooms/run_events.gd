# Author: Karl Bien Madrid
class_name RunEvents
## Mystery ("Hiwaga") events: a short story with choices. Built fresh each time
## so the choices can check the player's ginto and health.


## A random event: {"title", "text", "options"} for ChoiceMenu.open().
## `room` provides offer_relic_choice(), offer_boon() and show_banner().
static func random_event(room: Node, player: Player) -> Dictionary:
	var events := [_beggar, _riddle, _shrine, _sampaguita, _perya, _whisper]
	return events.pick_random().call(room, player)


static func _beggar(room: Node, player: Player) -> Dictionary:
	return {
		"title": "Ang Matandang Pulubi",
		"text": "An old beggar sits by the path, holding out a coconut shell. \"Spare a little ginto, child of the old ones?\"",
		"options": [
			{"text": "Give 30 ginto", "detail": "Kindness is rarely forgotten.", "enabled": RunState.ginto >= 30,
				"pick": func() -> void:
					RunState.ginto -= 30
					room.offer_relic_choice("The beggar smiles - and is gone. Something glints where he sat.")},
			{"text": "Walk on", "detail": "Keep your ginto.", "pick": func() -> void: pass},
		],
	}


static func _riddle(room: Node, player: Player) -> Dictionary:
	return {
		"title": "Bugtong ng Tikbalang",
		"text": "A grinning Tikbalang blocks the trail. \"Answer my riddle and be blessed. Fail, and I'll take a bite.\"",
		"options": [
			{"text": "Answer the riddle", "detail": "60%: a deity's blessing. 40%: lose 15 HP.", "pick": func() -> void:
				if randf() < 0.6:
					room.show_banner("Tama! The Tikbalang bows.", 1.5)
					room.offer_random_boon()
				else:
					room.show_banner("Mali! The Tikbalang laughs.", 1.5)
					player.take_damage(15)},
			{"text": "Walk away", "detail": "Never trust a Tikbalang.", "pick": func() -> void: pass},
		],
	}


static func _shrine(room: Node, player: Player) -> Dictionary:
	return {
		"title": "Nakalimutang Dambana",
		"text": "A forgotten shrine, wrapped in roots. Offerings of rice still sit at its feet.",
		"options": [
			{"text": "Pray", "detail": "Heal half of your health.", "pick": func() -> void:
				player.heal(player.character.max_health / 2)
				Fx.play("heal")},
			{"text": "Offer your blood (-15 max HP)", "detail": "Gain a rare anting-anting.", "enabled": player.character.max_health > 40,
				"pick": func() -> void:
					player.character.max_health -= 15
					player.health = mini(player.health, player.character.max_health)
					room.offer_relic_choice("The shrine drinks your offering.", true)},
		],
	}


static func _sampaguita(_room: Node, player: Player) -> Dictionary:
	return {
		"title": "Halimuyak ng Sampaguita",
		"text": "A field of sampaguita blooms in the dark, white and sweet. For a moment the corruption feels far away.",
		"options": [
			{"text": "Breathe in", "detail": "Heal 25 HP and gain 10 max HP.", "pick": func() -> void:
				player.character.max_health += 10
				player.heal(35)
				Fx.play("heal")},
		],
	}


static func _perya(room: Node, _player: Player) -> Dictionary:
	return {
		"title": "Perya ng Gabi",
		"text": "A ghostly carnival flickers between the trees. A barker waves you over: \"Color game! Double your ginto!\"",
		"options": [
			{"text": "Bet 30 ginto", "detail": "50%: win 80 ginto. 50%: lose it.", "enabled": RunState.ginto >= 30,
				"pick": func() -> void:
					RunState.ginto -= 30
					if randf() < 0.5:
						RunState.ginto += 80
						Fx.play("coin")
						room.show_banner("Panalo! +80 ginto", 1.5)
					else:
						room.show_banner("Talo... the carnival fades away.", 1.5)},
			{"text": "Walk away", "detail": "The house always wins.", "pick": func() -> void: pass},
		],
	}


static func _whisper(room: Node, _player: Player) -> Dictionary:
	return {
		"title": "Bulong ng Bakunawa",
		"text": "From the cracked moon, a voice like rolling waves: \"Take my gold. Let my children grow strong.\"",
		"options": [
			{"text": "Accept the gold", "detail": "+120 ginto, but enemies have 15% more health for the rest of the run.",
				"pick": func() -> void:
					RunState.ginto += 120
					RunState.curse_health += 0.15
					Fx.play("boss_roar", 0.1, -8.0)
					room.show_banner("The corruption deepens...", 1.5)},
			{"text": "Refuse", "detail": "Some gifts are traps.", "pick": func() -> void: pass},
		],
	}
