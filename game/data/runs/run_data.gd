# Author: Karl Bien Madrid
class_name RunData
extends Resource
## The shape of one run: its acts, and what the doors between rooms can offer.

@export var acts: Array[ActData] = []
## Rewards for ordinary combat rooms.
@export var reward_pool: Array[RewardData] = []
## Special doors: elite room (relic), shop, spring (rest) and mystery event.
@export var elite_reward: RewardData
@export var shop_reward: RewardData
@export var spring_reward: RewardData
@export var event_reward: RewardData
## Chances per door (the rest are ordinary rewards).
@export var elite_chance: float = 0.18
@export var shop_chance: float = 0.12
@export var spring_chance: float = 0.1
@export var event_chance: float = 0.14
## Each room deeper in an act adds this much to enemy counts (0.15 = +15% per room).
@export var difficulty_per_room: float = 0.15
@export var min_doors: int = 2
@export var max_doors: int = 3
@export var relic_pool: Array[RelicData] = []
@export var omen_pool: Array[OmenData] = []
