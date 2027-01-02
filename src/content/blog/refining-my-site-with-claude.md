---
title: "After the rebuild: refining my site with Claude"
description: "DeepSeek rebuilt my site in November. Since December, Claude Opus 5.5 and 5.6 have refined it and filled it in: a new look, twelve live Explore pages, music, an opening, and my game Liuxi."
date: 2027-01-01
tags: [Astro, Claude, WebGL, Workflow]
category: project
draft: false
---

## Where the last post stopped

In November, DeepSeek V4.1 Flash, called through the DeepSeek API from an isolated Mac mini, rebuilt the personal site I had left alone since 2023. That story is in [the last project post](/blog/rebuilding-my-site-with-local-deepseek/). It left a solid foundation: Astro, content collections, translations cached in the repository, and a set of checks that run before anything ships.

From December 19 the work moved to Claude Code, with Claude Opus 5.5 and 5.6. The way of working stayed the same. The rules live in the repository’s docs, the agent makes a change and runs the checks, and I decide what is true and whether it ships. What changed is how much got built on that foundation. (Claude does not need coffee either.)

## A new look

The warm paper and the burnt orange are gone. The site is now a field terminal: paper white, graphite, and signal yellow, with very wide display type, contour lines, halftone, and survey marks. The visual language follows [YHMX](https://github.com/Yhmx6/YHMX), but none of its artwork is used here. Every picture on the site is drawn by code in the repository.

The top of the front page is a model drawn live in WebGL: a headland with a lighthouse, a shore lab and a pier, and under the water a buoy, an inspection vehicle, and a network of sensors on the seabed. It stands for the IoUT paper I co-authored and for my work at the SOLIDS Lab. Across the water stands Zhuhai, where I worked at Flextronics in 2023: the sail towers of the Hong Kong–Zhuhai–Macao Bridge, the Grand Theatre, the Fisher Girl, and the buildings along Lovers’ Road. The model sits over pre-rendered stills, so a phone, a slow machine, or a browser without WebGL still gets the picture.

Project posters are drawn at build time, the navigation became a dial, and About now has a lanyard card with my name on it.

## Twelve live pages

The biggest addition is [Explore](/explore/): a hub and twelve live pages, each about a part of my work or a place in it.

- **Orbital hangar:** my car, a 2024 Mazda3 GT in pearl white, parked in a spaceship. Six cabins hold my résumé, and the car drives to each. Its doors, hood, and trunk open.
- **Ring Road:** the UVic campus on a turntable. One lap is seven years.
- **Two coasts** and **the bridge:** the Pearl River and Victoria at one scale, and a coach ride from Zhuhai to Hong Kong.
- **Six machines**, a **sea network** to flood and then try to save, a **production line** to change over, and **nearest digits**: draw a digit, and 4,096 others are sorted on the graphics chip by how close they are.
- **Posters**, nine of them in two inks; a **viewfinder** that sees all of it through one camera; and a **teleprinter** that types my latest posts at telex speed. This post is now one of them.
- **Earth Online:** a globe you can turn, with the places I have explored so far and the routes between them.

On the hub, 26,581 dots form a globe and then, row by row, the model of each page.

Every page also works as a still. On a slow machine, with reduced motion, or without scripts, you still get a picture and the words. Under each stage, notes say what is measured, what is simplified, and where the facts come from; anything simulated is called a toy or invented.

My résumé lives in one place. The front page, the six cabins, the section under each live page, and the teleprinter all read the same source, so nothing is written twice and nothing drifts apart.

## Music, an opening, and an arrival

The site has its own music now: one minute in C minor at 120 beats, written in code, with no samples. Every second falls on a beat, and the loop starts at the second of the clock, so a refresh or another tab stays in step. Somewhere in the middle, a telegraph key sends QZ in Morse code, three times. It starts with your first click, and a key in the header turns it off for good.

The opening is a ship cruising towards a point of light. It waits for a click, which also starts the music, then counts 3, 2, 1 on the beat, goes on the fourth, and nears the speed of light until the page comes out of the flash. It plays once per visit, and Escape skips it. On the way into the hangar, the same ship drops out of warp in front of the earth, the windows in its bow light up pane by pane, and the camera flies in through them.

For the music to keep playing, pages now change in place instead of loading a new document.

## Liuxi, and a small thing

[Liuxi: The Wind Cloister](/projects/liuxi/) is my game: a 3D action adventure for the Mac. I direct it and play every build; Claude Code agents write the code. It now leads the projects on the front page with its drawn poster, hangs first on the posters line in Explore, and has a place in the hangar’s projects cabin. Its screenshots stay on its own page.

The small thing: I’m now looking for a <span class="nb">co-op</span> starting in May 2027. [My contact details are on the front page.](/#contact)

## A few traps along the way

- **Safari and premultiplied colour.** The lamp beams on the front page turned blue, but only in Safari. The last pass wrote colour brighter than its alpha; Chromium and Firefox quietly clamp that, while Safari wraps it around to blue. The rule is in the docs now: colour never exceeds alpha.
- **Click like a reader.** The Explore tests click every key the way a person would, never forced, so a key that something else covers fails the test. The viewfinder had exactly that bug: the chosen film covered the other film keys, so you could not pick another one without a reload.
- **No reload, no free cleanup.** When pages change in place, nothing gets cleaned up by a reload. Every page script now starts and stops with its page and lets go of its WebGL, frame loops, listeners, and workers when you leave. A test walks the whole site twice round in Chromium, Firefox, and WebKit to make sure nothing is left behind.
- **Words still need a reader.** DeepSeek still translates new strings at build time, and new translations are checked before they ship. When a line on the Explore hub said the posters hung “with my game Liuxi in front”, the translation misread what was in front, so the English was reworded until it could not be misread. And the button at the top of the front page now keeps “<span class="nb">co-op</span>” in one piece, so a phone no longer breaks it into “co-” and “op”.

## Summary

- **DeepSeek built the foundation.** In November it rebuilt a site untouched since 2023: Astro, content collections, cached translations, and the habit of checking everything before it ships.
- **Claude refined it and filled it in.** Since December 19, Claude Opus 5.5 and 5.6 have given it a new look, twelve live Explore pages, countdown music, an opening and a hangar arrival, and a place for my game Liuxi, along with many small fixes.
- **The rules stayed the same.** The facts come from my résumé or from me, changes are checked before they ship, and nothing is pushed until I say yes.

Two rounds, one way of working: the agent builds and checks, and the judgement stays mine.
