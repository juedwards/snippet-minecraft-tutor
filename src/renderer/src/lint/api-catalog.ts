import type { RuleId, Severity } from './types'

/**
 * The MakeCode / Minecraft Education Python surface.
 *
 * This file is deliberately DATA, not logic. Our knowledge of MakeCode's exact
 * API is incomplete, so every rule that consults it is tuned to fail soft:
 * a name we don't recognise becomes a *warning*, and only a name that is a near
 * miss for something we do recognise becomes an *error*. A false error that
 * blocks a child is worse than a missed warning.
 */

export interface MemberSpec {
  /** Minimum accepted argument count. */
  min: number
  /** Maximum accepted argument count; Infinity when we aren't sure. */
  max: number
  /** Shown in the "how to use it" hint. */
  usage?: string
  /** Only report arity when we're confident of the signature. */
  checkArity?: boolean
}

export type NamespaceSpec = Record<string, MemberSpec>

const f = (min: number, max = min, usage?: string, checkArity = false): MemberSpec => ({
  min,
  max,
  usage,
  checkArity
})
/** Signature we are confident about: arity is enforced. */
const sure = (min: number, max: number, usage: string): MemberSpec => ({
  min,
  max,
  usage,
  checkArity: true
})

export const NAMESPACES: Record<string, NamespaceSpec> = {
  agent: {
    move: sure(2, 2, 'agent.move(FORWARD, 1)'),
    turn: sure(1, 1, 'agent.turn(TurnDirection.LEFT)'),
    turn_left: sure(0, 0, 'agent.turn_left()'),
    turn_right: sure(0, 0, 'agent.turn_right()'),
    place: sure(1, 1, 'agent.place(BACK)'),
    place_on_move: f(1, 1, 'agent.place_on_move(True)'),
    destroy: sure(1, 1, 'agent.destroy(FORWARD)'),
    detect: sure(2, 2, 'agent.detect(AgentDetection.BLOCK, FORWARD)'),
    inspect: f(2, 2, 'agent.inspect(AgentInspection.BLOCK, FORWARD)'),
    till: f(1, 1, 'agent.till(DOWN)'),
    attack: f(1, 1, 'agent.attack(FORWARD)'),
    interact: f(1, 1, 'agent.interact(FORWARD)'),
    collect: f(1, 1, 'agent.collect(STONE)'),
    collect_all: f(0, 0, 'agent.collect_all()'),
    drop: f(3, 3, 'agent.drop(FORWARD, 1, 1)'),
    drop_all: sure(1, 1, 'agent.drop_all(FORWARD)'),
    set_item: sure(3, 3, 'agent.set_item(STONE, 64, 1)'),
    set_slot: sure(1, 1, 'agent.set_slot(1)'),
    get_item_count: sure(1, 1, 'agent.get_item_count(1)'),
    get_item_detail: f(1, 1),
    get_item_space: f(1, 1, 'agent.get_item_space(1)'),
    teleport: sure(2, 2, 'agent.teleport(pos(0, 0, 0), WEST)'),
    teleport_to_player: sure(0, 0, 'agent.teleport_to_player()'),
    get_position: sure(0, 0, 'agent.get_position()'),
    get_orientation: sure(0, 0, 'agent.get_orientation()'),
    set_assist: f(2, 2),
    on_command: f(2, 2)
  },
  player: {
    on_chat: sure(2, 2, 'player.on_chat("go", my_function)'),
    say: sure(1, 1, 'player.say("Hello!")'),
    tell: f(2, 2),
    position: sure(0, 0, 'player.position()'),
    get_orientation: sure(0, 0, 'player.get_orientation()'),
    execute: f(1, 1),
    run_chat_command: f(1, Infinity),
    teleport: f(1, 2, 'player.teleport(pos(0, 0, 0))'),
    on_travelled: f(2, 2),
    on_item_interacted: f(2, 2),
    on_item_dropped: f(2, 2),
    on_item_crafted: f(2, 2),
    on_died: f(1, 1),
    on_teleported: f(1, 1),
    name: f(0, 0)
  },
  blocks: {
    place: sure(2, 2, 'blocks.place(STONE, pos(0, 0, 0))'),
    fill: f(3, 5, 'blocks.fill(STONE, pos(0,0,0), pos(4,4,4))'),
    replace: f(4, 5),
    clone: f(3, 5),
    print: sure(4, 4, 'blocks.print("1", REDSTONE_BLOCK, position, WEST)'),
    test_for_block: f(2, 2),
    block_by_id: f(1, 1),
    item: f(1, 2),
    block: f(1, 1),
    on_block_placed: f(2, 2),
    on_block_broken: f(2, 2)
  },
  builder: {
    teleport_to: sure(1, 1, 'builder.teleport_to(world(0, 0, 0))'),
    place: sure(1, 1, 'builder.place(STONE)'),
    move: sure(2, 2, 'builder.move(FORWARD, 1)'),
    turn: f(1, 1, 'builder.turn(TurnDirection.LEFT)'),
    shift: f(3, 3),
    mark: f(0, 0, 'builder.mark()'),
    line: f(0, 0, 'builder.line()'),
    fill: f(1, 2),
    trace_path: f(0, 0),
    face: f(1, 1),
    set_origin: f(0, 0)
  },
  gameplay: {
    set_weather: sure(1, 1, 'gameplay.set_weather(CLEAR)'),
    time_set: sure(1, 1, 'gameplay.time_set(DayTime.DAY)'),
    time_add: f(1, 1),
    day_time: f(1, 1),
    set_game_mode: sure(2, 2, 'gameplay.set_game_mode(CREATIVE, mobs.target(NEAREST_PLAYER))'),
    add_item_to_inventory: f(1, 2),
    spawn: f(2, 2),
    game_rule: f(2, 2),
    set_game_rule: f(2, 2),
    weather_change: f(1, 1),
    on_chat_command: f(2, 2)
  },
  mobs: {
    target: sure(1, 1, 'mobs.target(NEAREST_PLAYER)'),
    players_in_game_mode: sure(1, 1, 'mobs.players_in_game_mode(CREATIVE)'),
    spawn: f(2, 2, 'mobs.spawn(CHICKEN, pos(0, 0, 0))'),
    kill: f(1, 1),
    apply_effect: f(4, 5),
    give: f(3, 3),
    teleport_to_position: f(2, 2),
    on_mob_killed: f(2, 2),
    entity: f(1, 1)
  },
  loops: {
    pause: sure(1, 1, 'loops.pause(1000)'),
    forever: sure(1, 1, 'loops.forever(my_function)'),
    repeat: f(2, 2),
    every_interval: f(2, 2),
    after: f(2, 2)
  },
  positions: {
    to_compass_direction: sure(1, 1, 'positions.to_compass_direction(player.get_orientation())'),
    add: f(2, 2),
    create_world: f(3, 3),
    world: f(3, 3),
    local: f(3, 3),
    to_world: f(1, 1),
    normalize: f(1, 1)
  },
  Math: {
    random: sure(0, 0, 'Math.random()'),
    randint: sure(2, 2, 'Math.randint(1, 10)'),
    random_int: f(2, 2),
    abs: sure(1, 1, 'Math.abs(-3)'),
    floor: sure(1, 1, 'Math.floor(2.7)'),
    ceil: sure(1, 1, 'Math.ceil(2.1)'),
    round: sure(1, 1, 'Math.round(2.5)'),
    trunc: f(1, 1),
    sqrt: sure(1, 1, 'Math.sqrt(16)'),
    pow: f(2, 2),
    min: f(2, 2),
    max: f(2, 2),
    sin: sure(1, 1, 'Math.sin(1)'),
    cos: sure(1, 1, 'Math.cos(1)'),
    tan: f(1, 1),
    atan: f(1, 1),
    atan2: f(2, 2),
    log: f(1, 1),
    exp: f(1, 1),
    sign: f(1, 1),
    idiv: f(2, 2),
    constrain: f(3, 3),
    map: f(5, 5)
  },
  shapes: {
    line: f(3, 4),
    circle: f(4, 6),
    sphere: f(4, 5),
    cylinder: f(5, 6),
    ellipse: f(5, 7),
    rectangle: f(4, 5)
  },
  camera: { set_mode: f(1, 2), turn_to: f(1, 2), shake: f(2, 3) },
  entities: { entity: f(1, 1), item: f(1, 2), animal: f(1, 1) },
  records: { set: f(2, 2), get: f(1, 1) }
}

/** Free functions available without a namespace prefix. */
export const GLOBAL_FUNCTIONS: Record<string, MemberSpec> = {
  pos: sure(3, 3, 'pos(0, 0, 0)'),
  world: sure(3, 3, 'world(0, 0, 0)'),
  randint: sure(2, 2, 'randint(1, 10)'),
  range: sure(1, 3, 'range(10)'),
  len: sure(1, 1, 'len(my_list)'),
  str: sure(1, 1, 'str(5)'),
  int: sure(1, 2, 'int("5")'),
  float: f(1, 1),
  bool: f(1, 1),
  abs: sure(1, 1, 'abs(-3)'),
  min: f(1, Infinity),
  max: f(1, Infinity),
  round: f(1, 2),
  sum: f(1, 2),
  sorted: f(1, 2),
  print: f(0, Infinity),
  list: f(0, 1),
  reversed: f(1, 1),
  ord: f(1, 1),
  chr: f(1, 1)
}

/** Enum-style objects: `Axis.X`, `TurnDirection.LEFT`, … */
export const ENUMS: Record<string, string[]> = {
  Axis: ['X', 'Y', 'Z'],
  TurnDirection: ['LEFT', 'RIGHT'],
  AgentDetection: ['BLOCK', 'REDSTONE'],
  AgentInspection: ['BLOCK', 'DATA', 'ITEM'],
  DayTime: ['SUNRISE', 'DAY', 'NOON', 'SUNSET', 'NIGHT', 'MIDNIGHT'],
  GameMode: ['SURVIVAL', 'CREATIVE', 'ADVENTURE', 'SPECTATOR'],
  WeatherConditions: ['CLEAR', 'RAIN', 'THUNDER'],
  TimeOperator: ['ADD', 'SET'],
  Anchor: ['FEET', 'EYES'],
  ClotheSlot: ['HEAD', 'CHEST', 'LEGS', 'FEET'],
  Effect: ['SPEED', 'SLOWNESS', 'HASTE', 'STRENGTH', 'JUMP_BOOST', 'REGENERATION', 'INVISIBILITY'],
  GameRule: ['DO_DAYLIGHT_CYCLE', 'DO_MOB_SPAWNING', 'KEEP_INVENTORY', 'MOB_GRIEFING'],
  Direction: ['FORWARD', 'BACK', 'LEFT', 'RIGHT', 'UP', 'DOWN']
}

/** Bare ALL_CAPS constants we are confident exist. */
export const CONSTANTS = new Set<string>([
  // Directions and compass points
  'FORWARD',
  'BACK',
  'BACKWARD',
  'LEFT',
  'RIGHT',
  'UP',
  'DOWN',
  'NORTH',
  'SOUTH',
  'EAST',
  'WEST',
  // Weather / game mode / targets
  'CLEAR',
  'RAIN',
  'THUNDER',
  'CREATIVE',
  'SURVIVAL',
  'ADVENTURE',
  'SPECTATOR',
  'NEAREST_PLAYER',
  'RANDOM_PLAYER',
  'ALL_PLAYERS',
  'ALL_ENTITIES',
  'ALL_MOBS',
  'MYSELF',
  // Common building blocks
  'AIR',
  'STONE',
  'COBBLESTONE',
  'MOSSY_COBBLESTONE',
  'SMOOTH_STONE',
  'STONE_BRICKS',
  'STONE_BRICK_STAIRS',
  'STONE_SLAB',
  'BRICK_BLOCK',
  'BRICK_STAIRS',
  'DIRT',
  'GRASS',
  'GRASS_BLOCK',
  'PODZOL',
  'SAND',
  'RED_SAND',
  'GRAVEL',
  'CLAY',
  'SANDSTONE',
  'RED_SANDSTONE',
  'SANDSTONE_STAIRS',
  'SANDSTONE_SLAB',
  'BEDROCK',
  'OBSIDIAN',
  'NETHERRACK',
  'END_STONE',
  'QUARTZ_BLOCK',
  'OAK_PLANKS',
  'SPRUCE_PLANKS',
  'BIRCH_PLANKS',
  'JUNGLE_PLANKS',
  'ACACIA_PLANKS',
  'PLANKS_OAK',
  'PLANKS_SPRUCE',
  'PLANKS_BIRCH',
  'PLANKS_JUNGLE',
  'PLANKS_ACACIA',
  'LOG_OAK',
  'LOG_SPRUCE',
  'LOG_BIRCH',
  'LEAVES_OAK',
  'OAK_WOOD_STAIRS',
  'SPRUCE_WOOD_STAIRS',
  'BIRCH_WOOD_STAIRS',
  'JUNGLE_WOOD_STAIRS',
  'OAK_LOG',
  'SPRUCE_LOG',
  'BIRCH_LOG',
  'JUNGLE_LOG',
  'OAK_LEAVES',
  'GLASS',
  'GLASS_PANE',
  'GLOWSTONE',
  'SEA_LANTERN',
  'TORCH',
  'REDSTONE_TORCH',
  'LADDER',
  'RAIL',
  'POWERED_RAIL',
  'DETECTOR_RAIL',
  'ACTIVATOR_RAIL',
  'REDSTONE_BLOCK',
  'REDSTONE_LAMP',
  'REDSTONE_WIRE',
  'LEVER',
  'STONE_BUTTON',
  'PISTON',
  'STICKY_PISTON',
  'OBSERVER',
  'HOPPER',
  'DISPENSER',
  'DROPPER',
  'TNT',
  'CHEST',
  'FURNACE',
  'CRAFTING_TABLE',
  'BOOKSHELF',
  'JUKEBOX',
  'WATER',
  'FLOWING_WATER',
  'LAVA',
  'FLOWING_LAVA',
  'ICE',
  'PACKED_ICE',
  'SNOW',
  'WATER_BUCKET',
  'LAVA_BUCKET',
  'BUCKET',
  'IRON_BLOCK',
  'GOLD_BLOCK',
  'DIAMOND_BLOCK',
  'EMERALD_BLOCK',
  'COAL_BLOCK',
  'LAPIS_BLOCK',
  'IRON_ORE',
  'GOLD_ORE',
  'DIAMOND_ORE',
  'COAL_ORE',
  'REDSTONE_ORE',
  'WOOL',
  'CARPET',
  'HAY_BLOCK',
  'MELON_BLOCK',
  'PUMPKIN',
  'JACK_O_LANTERN',
  'CACTUS',
  'SUGAR_CANE',
  'FLOWER_POT',
  'RED_FLOWER',
  'YELLOW_FLOWER',
  'DOOR',
  'OAK_DOOR',
  'IRON_DOOR',
  'OAK_FENCE',
  'OAK_FENCE_GATE',
  'COBBLESTONE_WALL',
  'BEACON',
  'ANVIL',
  'ENCHANTING_TABLE',
  'END_PORTAL_FRAME',
  'SPONGE',
  'SLIME_BLOCK',
  'BONE_BLOCK',
  'PRISMARINE',
  'PURPUR_BLOCK',
  'MAGMA',
  // Mobs
  'CHICKEN',
  'COW',
  'PIG',
  'SHEEP',
  'WOLF',
  'VILLAGER',
  'ZOMBIE',
  'SKELETON',
  'CREEPER',
  'SPIDER',
  'ENDERMAN',
  'HORSE',
  'CAT',
  'PARROT',
  'BEE',
  'FOX'
])

const COLOURS = [
  'WHITE',
  'ORANGE',
  'MAGENTA',
  'LIGHT_BLUE',
  'YELLOW',
  'LIME',
  'PINK',
  'GRAY',
  'LIGHT_GRAY',
  'CYAN',
  'PURPLE',
  'BLUE',
  'BROWN',
  'GREEN',
  'RED',
  'BLACK'
]
for (const colour of COLOURS) {
  for (const suffix of [
    'CONCRETE',
    'CONCRETE_POWDER',
    'WOOL',
    'CARPET',
    'TERRACOTTA',
    'STAINED_GLASS',
    'GLAZED_TERRACOTTA',
    'SHULKER_BOX'
  ]) {
    CONSTANTS.add(`${colour}_${suffix}`)
  }
}

/** Type names usable in MakeCode annotations, e.g. `def f(n: number):`. */
export const TYPE_NAMES = new Set([
  'number',
  'string',
  'boolean',
  'str',
  'int',
  'float',
  'bool',
  'Position',
  'Player',
  'Block',
  'Direction',
  'any',
  'List',
  'Array'
])

/** Python features MakeCode's Static Python subset does not support. */
export interface UnsupportedFeature {
  label: string
  alternative: string
}

export const UNSUPPORTED_FEATURES: Record<string, UnsupportedFeature> = {
  class: {
    label: 'Classes',
    alternative: 'MakeCode has no classes. Use functions with `def` and plain variables instead.'
  },
  try: {
    label: 'try / except',
    alternative: "MakeCode can't catch errors. Check values with `if` before you use them."
  },
  except: { label: 'try / except', alternative: 'Use an `if` check instead.' },
  finally: { label: 'try / except', alternative: 'Use an `if` check instead.' },
  raise: { label: 'raise', alternative: 'Use `player.say(...)` to report a problem instead.' },
  yield: { label: 'yield / generators', alternative: 'Build a list and return it instead.' },
  await: { label: 'await', alternative: 'MakeCode code runs top to bottom — no await needed.' },
  async: { label: 'async', alternative: 'MakeCode code runs top to bottom — no async needed.' },
  with: { label: 'with', alternative: 'MakeCode has no files or resources to open.' },
  assert: { label: 'assert', alternative: 'Use an `if` and `player.say(...)` instead.' },
  del: { label: 'del', alternative: 'Set the variable to 0 or None instead.' },
  nonlocal: {
    label: 'nonlocal',
    alternative: 'Use `global` for a variable defined outside the function.'
  },
  lambda: { label: 'lambda', alternative: 'Give the function a name with `def` instead.' }
}

/**
 * Per-rule severity. Tunable in one place as we confirm real MakeCode behaviour.
 *
 * Note: makecode.com/language lists `global` as unsupported, but the shipped
 * timer example uses it successfully — so `global` is deliberately NOT listed
 * in UNSUPPORTED_FEATURES above.
 */
export const RULE_SEVERITY: Record<RuleId, Severity | 'off'> = {
  syntax: 'error',
  'unterminated-string': 'error',
  'unbalanced-brackets': 'error',
  'missing-colon': 'error',
  'bad-indent': 'error',
  'mixed-tabs': 'warning',
  'empty-block': 'error',
  'assign-in-condition': 'error',
  'no-import': 'error',
  'unsupported-syntax': 'error',
  // These two self-downgrade to 'warning' when there's no near-miss suggestion,
  // so the ceiling here is the confident (typo-detected) case.
  'unknown-namespace': 'error',
  'unknown-member': 'error',
  'unknown-constant': 'warning',
  arity: 'error',
  'undefined-name': 'warning',
  'no-event-handler': 'info'
}
