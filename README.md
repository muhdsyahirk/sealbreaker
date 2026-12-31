# SEALBREAKER

**Chapter 1: The Breaking Seal.** A turn-based, pixel-art ninja RPG you play in your browser.

### [▶ Play it here](https://muhdsyahirk.github.io/sealbreaker/)

![Sealbreaker title screen](screenshots/title.jpg)

Every sprite, background, song and sound effect is drawn or synthesized in code. The game has no image or audio files and needs no install, no account and no money. It's free to play from start to finish.

---

## The story (no spoilers)

Something sleeps beneath the Moonwell Shrine. Every year, the seal that holds it grows a little weaker. Lately, masked strangers have been spotted in the hills around the village.

You're a fresh academy student with two elements, a sensei, a rival and a lot to prove. Train, form a squad, tame wild creatures and climb your way to the **Adept Exam**. Along the way, find out who is breaking the seal, and why.

|                                                                 |                                                         |
| :-------------------------------------------------------------: | :-----------------------------------------------------: |
| ![A story scene at the training grounds](screenshots/story.jpg) |    ![The village at night](screenshots/village.jpg)     |
|      ![Choosing a jutsu in battle](screenshots/battle.jpg)      | ![Flame Fan hitting every enemy](screenshots/jutsu.jpg) |

## Features

- **Turn-based battles**: agility decides who moves next. Manage chakra, cooldowns and status effects like burn, stun and poison.
- **Five elements** with weaknesses: 🌊 Water › 🔥 Fire › 🌪️ Wind › 🪨 Earth › ⚡ Lightning › 🌊 Water. Pick **two** at the start and earn a **third** at the Adept Exam.
- **35 elemental jutsu**, 7 per element, learned at the Academy as you level up. Each has its own animation, and every element's ultimate gets a full-screen cut-in.
- **A squad of four**: you, two ally ninjas and your pet. Allies and pet each fight on their own, or you can switch either one to manual control.
- **13 creatures to tame**, each with a battle role: Striker, Guardian, Healer, Disruptor, Booster, Hexer or Mystic. Weaken one, then throw a Spirit Charm. Some are rare, and one only shows up at night, by your real clock.
- **Secret talents**: hidden powers with their own exclusive jutsu. You won't find them by accident.
- **Exams and badges**: a three-part Adept Exam caps off Chapter 1 at level 40.
- **Your ninja, your look**: a full character creator, 23 weapons (each adds damage) and 39 cosmetic outfits, back items and accessories.
- **Things to do between story missions**: 4 regions with repeatable missions, patrols for taming, and an optional boss in each.
- **Co-op with a friend**: team up online for missions, patrols, region bosses and 4 co-op raid bosses with exclusive gear. No server needed.
- **Auto battle** and **1× / 2× / 3× speed** for grinding.

## How to play

Everything works with the mouse. In battle you can also use the keyboard:

| Key               | Action                          |
| ----------------- | ------------------------------- |
| `1` – `8`         | Use the jutsu in that slot      |
| `A`               | Strike                          |
| `Esc`             | Go back (when picking a target) |
| `Space` / `Enter` | Next line of dialogue           |

**Tips**

- Hit enemies with the element they're weak to for **×1.5 damage**. Hitting a resistant one only does ×0.75.
- Stuck on a story fight? Play a few region missions first, buy a better weapon at the Smithy, or try a different squad.
- Taming works best when the creature is under 60% HP, and even better if it's stunned.

## Co-op

Play free-play battles with one friend. Story missions and exams stay solo.

1. **Host:** in the village, press **👥 Co-op → Host a room**. You get a 5-character room code like `KZ7Q2`. Send it to your friend.
2. **Friend:** press **👥 Co-op → Join**, type the code, and wait a few seconds. You'll land in the host's lobby.
3. **Host:** go to the World Map. Missions, patrols, region bosses and raids are now co-op. Your friend jumps in automatically.

How it works in battle:

- **Your squad:** both ninjas, the host's first ally and both pets. Enemies get tougher to match.
- **The host's world:** missions use the host's regions and enemy levels.
- **Rewards:** each player gets full XP, gold and their own loot rolls in their own save, plus a **10% co-op bonus**.
- **Taming:** whoever lands the charm gets the pet, using their own charms.
- **Turn timer:** each turn has 60 seconds, then the AI plays it.
- **Emotes:** Nice!, Heal me!, Go for the boss! and GG.
- **Dropouts:** if someone drops out, the AI plays their ninja. They reconnect automatically, or can rejoin with the same code.
- **Raids:** each region has one. It unlocks once the **host** beats that region's boss, and it drops exclusive legendary weapons and outfits.

**Under the hood:** the two browsers connect directly with WebRTC, and the connection is encrypted. A free public WebTorrent tracker only helps them find each other at the start. After that, no game data goes through it. The host's game runs the battle and checks every move the friend sends. Like most online games, each player can see the other's IP address.

**If you can't connect:**

- Make sure you're both on the GitHub Pages version and have refreshed it recently (Ctrl+F5). Both players need the same version.
- Some strict networks (school, work, some mobile data) block direct connections. Try another network.
- Co-op doesn't work in the claude.ai preview copy.

## Saving

The game **autosaves in your browser**. Each browser and device keeps its own save.

- To back up or move a save, open **⚙ Settings → Copy save code**, then paste it into **Load save code** on the title screen.
- Clearing your browser's site data will delete your save, so keep a save code somewhere safe.

## Run it on your own computer

There's nothing to build. Any simple web server will do. With Python installed, run this from the project folder:

```
python -m http.server 8000
```

Then open <http://localhost:8000> in your browser.

## Project layout

```
index.html          the page that loads everything
css/game.css        menus, dialogue boxes and battle UI
js/core.js          game loop, scenes, timers, pop-ups
js/audio.js         chiptune music and sound effects (Web Audio)
js/sprites.js       characters, creatures and icons, drawn pixel by pixel
js/backgrounds.js   village, regions and battle backdrops
js/data.js          jutsu, enemies, pets, weapons, regions and missions
js/state.js         saving, loading, levels and stats
js/battle.js        the battle system
js/net.js           peer-to-peer connection for co-op (WebRTC + room codes)
js/coop.js          co-op lobby, the friend's battle view, rewards and reconnecting
js/story.js         dialogue engine and the Chapter 1 story
js/screens.js       title, character creator, village, menus and world map
js/main.js          starts the game
screenshots/        images for this README
```

## Roadmap

- [x] **Chapter 1**: Lv 1–40 · The Adept Exam
- [x] **Co-op**: team up with a friend, peer to peer, for missions and raid bosses
- [ ] **Chapter 2**: Lv 41–60 · The next exam
- [ ] **Chapter 3**: Lv 61–80
- [ ] **Chapter 4**: Lv 81–100 · A legendary summon
- [ ] Phone-friendly version

## Credits

- Made with [Claude](https://claude.ai) as a love letter to the Flash-era browser ninja RPGs of the early 2010s.
- Fonts: [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) and [DotGothic16](https://fonts.google.com/specimen/DotGothic16) from Google Fonts (SIL Open Font License).
- All characters, story, art and music are made by me and Claude.
