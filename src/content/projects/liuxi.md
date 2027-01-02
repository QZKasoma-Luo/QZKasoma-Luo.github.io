---
title: "Liuxi: The Wind Cloister"
summary: "A 3D action adventure for the Mac: floating islands, a town whose wind stopped twelve years ago, and a bell that rings by itself. I direct it and play every build; Claude Code agents write the code. Build 14 holds the whole first chapter."
year: 2026
kind: independent
status: in-progress
role: Director and playtester
team: Me, with Claude Code agents
tags:
  - Godot
  - GDScript
  - Metal
  - macOS
  - Blender
  - Claude Code
shots:
  - name: glide
    alt: "Ling gliding high above Cloudroost Isle on pale blue wings. The red roofs of Harkwind sit below, and more islands float in the sea of clouds."
    caption: "A gust lifts Ling high above Cloudroost Isle. The town below is Harkwind."
  - name: bell
    alt: "Ling facing Murk Bell, a robed figure with a bronze bell for a head, in a field of lavender. Its health bar runs along the bottom of the screen."
    caption: "Murk Bell. The hint reads: “Hold right mouse to raise your blade and block.”"
  - name: wingrest
    alt: "Ling in the yard at Wing Rest, a cluster of thatched cottages, with two villagers by the houses and a long wooden table."
    caption: "Wing Rest on Dewmorn Isle, one in the afternoon. Everyone on the islands keeps a daily routine."
  - name: valley
    alt: "A steel tower and an old Ferris wheel strung with lights in a misty valley at dusk, with factory buildings on the horizon."
    caption: "KASOMA Valley, the industrial ground under the sea of clouds."
  - name: cliff
    alt: "Ling sitting cross-legged in tall grass in the evening sun, with a stone windmill and the town's bell tower behind her."
    caption: "Windwatch Cliff, one of twelve places worth sitting down at. Ling can sit anywhere."
  - name: soundbox
    alt: "A tall wooden hall inside the island, with thick copper strings running down from the ceiling into a round well."
    caption: "The Soundbox, the hollow inside Cloudroost Isle. Twelve strings run through it."
  - name: sketchbook
    alt: "An open sketchbook with four watercolour drawings of townspeople, each with a handwritten line underneath."
    caption: "Ling's sketchbook. Every drawing is painted from the real scene, stroke by stroke."
  - name: rim
    alt: "Floating islands at dusk above a rolling sea of clouds, with small pieces of land and orange persimmon trees drifting off the edge."
    caption: "The Rim at dusk: a ring of land falling away from the island's edge."
video:
  youtube: F-Z-w8qD9Mo
  title: "Liuxi: The Wind Cloister | An Open World Above the Clouds (Godot, In Development)"
lead: true
featured: true
order: 0
draft: false
verified: true
---

Liuxi: The Wind Cloister is a game I've been making since November 2026. It's a third-person
action adventure set on islands that float above a sea of clouds. Build 14, from
28 December 2026, holds the whole first chapter.

## The story, without spoilers

In the town of Harkwind the wind has been still for twelve years. This morning the little
bell at the top of the tower, which nobody touches, rang once by itself.

The people in town are kind. The mill bakes one extra loaf every day, the apothecary warms one
extra bowl of medicine every night, a few lamps by the bridge are never put out, and nobody may
take down the silent wind chime at the inn. Ask about any of it and they say, "Let it be. Why
bring that up?"

Ling goes from island to island to bring back a broken melody. On the way she picks up things
nobody recognises: a black cord that will not rot, a yellow metal tag stamped with a number, a
red lamp that needs no oil. Each comes with a line or two. Show one to the right person and
another line appears, and it often says something different from the first.

In the end the wind comes back and the whole town laughs. You will too. Then you remember that
something seemed wrong.

## What's in build 14

- **Places.** Cloudroost Isle and its town, Harkwind. Four more islands: Wing Rest on Dewmorn
  Isle, Mutebell Foundry on Duskbell Reef, Stopgap Camp on Halfmoon Isle, and the Village of
  No One in the Silent Deep. The Soundbox inside the main island, the Rim around its edge, and
  KASOMA Valley on the ground below the clouds.
- **Story.** Chapter 1, *The Day the Wind Stopped*: 11 main quests and 23 side quests, with
  keepsakes to find and show around.
- **Fights.** Souls-like combat: roll, parry, and a counter called Resound. Under each enemy's
  health runs a string of stamina; empty it and the enemy is stunned, open to an execution.
  17 kinds of enemy, each fought its own way, six two-handed blades, and four difficulty
  settings.
- **Slow things.** Fishing, cloud fishing, swings, sledding, ringing bells, plucking strings
  and a sketchbook. Ling can sit down anywhere, and twelve places are worth sitting at.
- **Languages.** Text in Chinese, English and Korean, with 3,421 lines of Japanese voice.

## How it's made

I don't write the code. Claude Code agents do: the game, the engine patches, the scripts that
build the models, textures and sounds, and the writing. My part is direction. I decide what the
game should be, play every build, and say what stays and what goes. In the busiest round,
seventeen lines of work ran at once, each on its own branch. From 21 November to 28 December
2026 that came to 3,796 commits.

A few parts I'm glad of:

- **The engine.** The game runs on Godot 4.7.2 with our own patches for Apple's Metal: hardware
  ray queries, which the official Metal backend doesn't have, and ray-traced soft shadows from
  the sun, off by default. The first launch on a new Mac used to take three to four minutes
  while the shaders compiled. The game now ships them ready-made: in our test, the first launch
  of build 14 took about 77 seconds.
- **The sketchbook.** Ling raises a drawing board, and the game renders the view five times
  (colour, flat colour, depth and direction, grass, leaves). From those it works out a few hundred
  to a thousand pencil strokes and as many lines of hatching, then draws and paints them on the
  page in about six and a half seconds.
- **The tests.** Before build 14 went out, 112 test suites ran 9,160 checks, all passing. Some of
  them are bots that play a quest from start to finish with real key presses.

It runs only on Macs with Apple silicon. There is no public download, and the repository is
private.

## Generative AI, and what comes from elsewhere

- **Code and writing:** Claude Code agents, as above.
- **Music:** some of it was generated on my own machine with MiniMax-Music3, from prompts we
  wrote. The rest is composed in code and played with CC0 instrument samples (VCSL, and VSCO 2 CE
  by Versilian Studios and Ivy Audio).
- **Voices:** the Japanese lines were generated locally with Irodori-TTS. Its voices were
  designed from text descriptions, so no one's recording was used and no real voice was
  imitated. Short sounds such as laughs and gasps come from Sound Effect Lab and from CC0 voice
  packs on OpenGameArt.
- **Motion:** much of it was generated locally with NVIDIA's Kimodo, and some comes from
  Quaternius's CC0 animation library.
- **Models and textures:** Poly Haven (CC0), pixiv's VRM sample models (VRM Public License 1.0)
  and CC0 VRM base bodies. Faces, clothes, hair, trees and buildings are made by the project's
  own scripts.
- A few concept pictures were made with image generators as modelling references. None of them
  is in the game.
