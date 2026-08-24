export interface LessonStep {
  /** What the child is trying to achieve in this step. */
  goal: string
  /** The nudge the tutor works towards if they're really stuck. */
  hint: string
  /**
   * A cheap heuristic for "they've done it". Deliberately loose — it's used to
   * offer a "next step" button, never to block progress.
   */
  check: (code: string) => boolean
}

export interface Lesson {
  id: string
  title: string
  difficulty: 'First steps' | 'Getting going' | 'Trickier'
  blurb: string
  starterCode: string
  steps: LessonStep[]
}

const has =
  (...needles: string[]) =>
  (code: string): boolean =>
    needles.every((n) => code.includes(n))

/** What a child sees in the editor before they pick a project. */
export const DEFAULT_CODE = `# Welcome to Snippet!
# Ask the tutor on the right what you'd like to build,
# then paste this into MakeCode Python in Minecraft Education.

def go():
    agent.teleport_to_player()
    player.say("Hello from my code!")


player.on_chat("go", go)
`

const STARTER_HEADER = `# Type "go" in the Minecraft chat to run this.\n`

export const LESSONS: Lesson[] = [
  {
    id: 'first-steps',
    title: 'Make the Agent Move',
    difficulty: 'First steps',
    blurb: 'Meet the Agent — your robot helper — and get it to walk and place a block.',
    starterCode: `${STARTER_HEADER}
def go():
    agent.teleport_to_player()
    # Your code goes here!


player.on_chat("go", go)
`,
    steps: [
      {
        goal: 'Bring the Agent to you',
        hint: 'agent.teleport_to_player() makes the Agent appear right next to you.',
        check: has('teleport_to_player')
      },
      {
        goal: 'Make the Agent walk forward',
        hint: 'agent.move(FORWARD, 1) moves it one step. The 1 is how far.',
        check: has('agent.move')
      },
      {
        goal: 'Give the Agent a block and place it',
        hint: 'agent.set_item(STONE, 64, 1) fills slot 1, then agent.set_slot(1) picks it up, then agent.place(BACK).',
        check: has('agent.set_item', 'agent.place')
      },
      {
        goal: 'Do it five times with a loop',
        hint: 'for i in range(5): repeats everything indented under it five times.',
        check: has('range')
      }
    ]
  },
  {
    id: 'tower',
    title: 'Build a Tower',
    difficulty: 'First steps',
    blurb: 'Stack blocks straight up using a loop, and choose how tall it gets.',
    starterCode: `${STARTER_HEADER}
def go():
    agent.teleport_to_player()
    agent.set_item(STONE, 64, 1)
    agent.set_slot(1)
    # Build upwards here


player.on_chat("go", go)
`,
    steps: [
      {
        goal: 'Place one block below the Agent',
        hint: 'agent.place(DOWN) puts a block underneath.',
        check: has('agent.place')
      },
      {
        goal: 'Move up, then place again',
        hint: 'agent.move(UP, 1) then agent.place(DOWN) — that is one layer of the tower.',
        check: has('UP')
      },
      {
        goal: 'Use a loop so you do not repeat yourself',
        hint: 'for i in range(10): wraps the move-and-place so it happens ten times.',
        check: has('range')
      },
      {
        goal: 'Store the height in a variable',
        hint: 'height = 10 at the top, then for i in range(height): — now one number changes everything.',
        check: (code) => /\bheight\s*=/.test(code)
      }
    ]
  },
  {
    id: 'stairs',
    title: 'Build a Staircase',
    difficulty: 'Getting going',
    blurb: 'Go down and forward at the same time to carve a staircase into the ground.',
    starterCode: `${STARTER_HEADER}
def go():
    agent.teleport_to_player()
    agent.set_item(STONE_BRICK_STAIRS, 64, 1)
    agent.set_slot(1)
    # One step at a time...


player.on_chat("go", go)
`,
    steps: [
      {
        goal: 'Make one single step',
        hint: 'A step is: move DOWN 1, move FORWARD 1, then place a stair block.',
        check: has('DOWN', 'FORWARD')
      },
      {
        goal: 'Repeat the step with a loop',
        hint: 'Wrap your step in for i in range(8): to get eight steps.',
        check: has('range')
      },
      {
        goal: 'Clear blocks that are in the way',
        hint: 'if agent.detect(AgentDetection.BLOCK, FORWARD): then agent.destroy(FORWARD)',
        check: has('agent.detect')
      },
      {
        goal: 'Light the way with torches',
        hint: 'Put TORCH in slot 2, and every few steps switch slot and place one.',
        check: has('TORCH')
      }
    ]
  },
  {
    id: 'house',
    title: 'Build a House',
    difficulty: 'Getting going',
    blurb: 'Four walls made with a loop inside a loop, then a roof on top.',
    starterCode: `${STARTER_HEADER}
def go():
    size = 5
    agent.teleport_to_player()
    agent.set_item(STONE, 64, 1)
    agent.set_slot(1)
    # Walls first, roof later


player.on_chat("go", go)
`,
    steps: [
      {
        goal: 'Build one wall',
        hint: 'A loop that does agent.move(FORWARD, 1) then agent.place(BACK), size times.',
        check: has('agent.place')
      },
      {
        goal: 'Turn the corner and build all four walls',
        hint: 'After each wall, agent.turn(TurnDirection.LEFT). Put that inside another loop that runs 4 times.',
        check: has('turn')
      },
      {
        goal: 'Make the walls taller',
        hint: 'A third loop around the outside: move UP 1 after each full ring of four walls.',
        check: has('UP')
      },
      {
        goal: 'Add a roof',
        hint: 'Switch to OAK_WOOD_STAIRS and build smaller and smaller rings as you go up.',
        check: has('STAIRS')
      }
    ]
  },
  {
    id: 'pixel-art',
    title: 'Draw Pixel Art',
    difficulty: 'Trickier',
    blurb: 'Store a picture in a list of lists, then let the Agent paint it block by block.',
    starterCode: `${STARTER_HEADER}
def go():
    agent.teleport_to_player()
    agent.set_item(RED_CONCRETE, 64, 1)
    agent.set_item(BLUE_CONCRETE, 64, 2)

    picture = [[1, 2, 1],
               [2, 1, 2],
               [1, 2, 1]]

    # Now walk through the picture...


player.on_chat("go", go)
`,
    steps: [
      {
        goal: 'Understand the grid',
        hint: 'picture is a list of rows. Each row is a list of numbers, and each number is a colour slot.',
        check: has('picture')
      },
      {
        goal: 'Loop through one row',
        hint: 'for item in row: gives you each number in turn.',
        check: has('for')
      },
      {
        goal: 'Place the right colour',
        hint: 'agent.set_slot(item) picks the colour, then agent.place(BACK) puts it down.',
        check: has('set_slot')
      },
      {
        goal: 'Move up and start the next row',
        hint: 'After a row: move UP 1, turn_left() twice to face back, then move FORWARD 1.',
        check: has('turn_left')
      }
    ]
  },
  {
    id: 'timer',
    title: 'Redstone Number Display',
    difficulty: 'Trickier',
    blurb: 'Build a screen out of redstone lamps and count from 0 to 9 on it.',
    starterCode: `${STARTER_HEADER}
seconds = 0

def go():
    global seconds
    agent.teleport_to_player()
    agent.set_item(REDSTONE_LAMP, 64, 1)
    agent.set_slot(1)
    # Build the screen, then count on it


player.on_chat("go", go)
`,
    steps: [
      {
        goal: 'Build a 5 by 5 screen of lamps',
        hint: 'A loop inside a loop: place across, then move UP and turn around for the next row.',
        check: has('range')
      },
      {
        goal: 'Remember where the screen is',
        hint: 'screen_pos = agent.get_position() saves the spot so you can draw there later.',
        check: has('get_position')
      },
      {
        goal: 'Count up once a second',
        hint: 'A while loop with loops.pause(1000) inside, adding 1 to seconds each time.',
        check: has('loops.pause')
      },
      {
        goal: 'Show the number on the screen',
        hint: 'blocks.print(str(seconds), REDSTONE_BLOCK, screen_pos, WEST) draws it. Clear with AIR first.',
        check: has('blocks.print')
      }
    ]
  }
]

export function findLesson(id: string | null): Lesson | null {
  if (!id) return null
  return LESSONS.find((l) => l.id === id) ?? null
}
