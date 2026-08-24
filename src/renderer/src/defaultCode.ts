/** What a child sees in the editor before they've written anything. */
export const DEFAULT_CODE = `# Welcome to Snippet!
# Ask the tutor on the right what you'd like to build,
# then paste this into MakeCode Python in Minecraft Education.

def go():
    agent.teleport_to_player()
    player.say("Hello from my code!")


player.on_chat("go", go)
`
