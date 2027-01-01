# SEALBREAKER

**The Breaking Seal, Chapters 1–2.** A turn-based ninja RPG with Flash-era anime art, played in your browser.

### [▶ Play it here](https://muhdsyahirk.github.io/sealbreaker/)

![Sealbreaker title screen](screenshots/title.jpg)

Every character, background, song and sound effect is drawn or synthesized in code. The game has no image or audio files, loads nothing from other websites, and needs no install, no account and no money. It's free to play from start to finish.

---

## The story (no spoilers)

Something sleeps beneath the Moonwell Shrine. Every year, the seal that holds it grows a little weaker. Lately, masked strangers have been spotted in the hills around the village.

You're a fresh academy student with two elements, a sensei, a rival and a lot to prove. Train, form a squad, tame wild creatures and climb your way through the **Adept Exam** and, beyond the frozen peaks, the **Shadow Exam**. Along the way, find out who is breaking the seal, and why.

|                                                                 |                                                         |
| :-------------------------------------------------------------: | :-----------------------------------------------------: |
| ![A story scene at the training grounds](screenshots/story.jpg) |    ![The village at night](screenshots/village.jpg)     |
|      ![Choosing a jutsu in battle](screenshots/battle.jpg)      | ![Flame Fan hitting every enemy](screenshots/jutsu.jpg) |

## Features

- **Turn-based battles**: agility decides who moves next. Manage chakra, cooldowns and status effects like burn, stun and poison.
- **Five elements** with weaknesses: 🌊 Water › 🔥 Fire › 🌪️ Wind › 🪨 Earth › ⚡ Lightning › 🌊 Water. Pick **two** at the start and earn another at each rank exam. Each element plays its own way: Fire burns one foe down, Lightning strikes them all, Water heals, Wind dodges, Earth defends.
- **50 elemental jutsu**, 10 per element, learned at the Academy as you level up. Each has its own animation, and every element's ultimate gets a full-screen cut-in.
- **A squad of four**: you, two ally ninjas and your pet. Allies and pet each fight on their own, or you can switch either one to manual control.
- **17 creatures to tame**, each with a battle role: Striker, Guardian, Healer, Disruptor, Booster, Hexer or Mystic. Weaken one, then throw a Spirit Charm. Some are rare, and one only shows up at night, by your real clock.
- **Secret talents**: four hidden powers, each with a passive and two **Secret Arts**, the strongest moves in the game, with their own cinematic cut-ins. You won't find them by accident.
- **Exams and badges**: the Adept Exam at level 40 and the Shadow Exam at level 60, each in several parts.
- **Your ninja, your look**: a full character creator, 35 weapons (each adds damage) and 50 cosmetic outfits, back items and accessories.
- **Things to do between story missions**: 6 regions with repeatable missions, patrols for taming, and an optional boss in each.
- **Co-op**: squads of up to 6 friends for missions, patrols, region bosses and raid bosses with exclusive gear.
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

Up to **6 friends** fight together, each with their own ninja and pet.

1. One player opens **Co-op → Create room** in the village and shares the 5-letter code.
2. Everyone else picks **Co-op → Join** and types the code.
3. The host opens the **World Map** and picks a mission, patrol, region boss or one of the 4 **raid bosses**. The whole squad jumps in.

- Turns go **one player at a time**, with a 30-second timer, so the squad can plan. Each pet acts right after its owner.
- Everyone gets their **own rewards**, plus a 10% co-op bonus. Whoever throws the charm keeps a tamed pet.
- If your connection drops or the page reloads, you get your seat back: press **Rejoin squad** on the title screen. While you're away, the computer plays your turns.
- Battles run on a small server, so co-op works on any network, and nobody can cheat by editing their browser.

Story missions and exams stay solo.

## Saving

The game **autosaves in your browser**. Each browser and device keeps its own save.

- To back up or move a save, open **⚙ Settings → Copy save code**, then paste it into **Load save code** on the title screen.
- Clearing your browser's site data will delete your save, so keep a save code somewhere safe.

## Run it on your own computer

You need [Node.js](https://nodejs.org) (version 20 or newer). From the project folder:

```
npm install
npm run dev
```

Then open <http://127.0.0.1:5173>. Other commands:

| Command         | What it does                                          |
| --------------- | ----------------------------------------------------- |
| `npm test`      | Runs the automatic tests (battles, saves, old saves)   |
| `npm run build` | Checks the code and builds the game into `dist/`       |
| `npm run server:dev` | Runs the co-op server on this computer, for testing (port 8787) |

## Project layout

The game is written in TypeScript. [Vite](https://vite.dev) turns it into the plain files a browser runs.

```
index.html              the page that loads everything
src/shared/             game rules, the same in every browser and on the co-op server
  data.ts               jutsu, enemies, pets, weapons, regions and missions
  battle/               the battle system, rewards and squad setup
  save.ts               saving, loading, save codes and upgrading old saves
  progress.ts           levels, stats, learning jutsu and taming
src/client/             everything you see and hear
  gfx/                  characters, creatures, backgrounds and effects, drawn in code
  battle/               the battle screen and its animations
  story/                the dialogue engine and the story chapters
  screens/              title, character creator, village, menus and world map
  core/                 game loop, pop-ups, music and sound effects
  coop/                 co-op rooms: connecting, the lobby and squad battles
server/                 the co-op server (a Cloudflare Worker): rooms, turns and rewards
tests/                  automatic tests, including real saves from the first version
legacy/                 the first version of the game, kept for reference
screenshots/            images for this README
```

## Roadmap

- [x] **Chapter 1**: Lv 1–40 · The Adept Exam
- [x] **Co-op**: team up with a friend, peer to peer, for missions and raid bosses
- [x] **Rebuild**: anime-style art, TypeScript, old saves still work
- [x] **6-player co-op**: squads, turn timer, raid bosses (going online soon)
- [x] **Chapter 2**: Lv 41–60 · The Shadow Exam
- [ ] **Chapter 3**: Lv 61–80
- [ ] **Chapter 4**: Lv 81–100 · A legendary summon
- [ ] Phone-friendly version

## Credits

- Made with [Claude](https://claude.ai) as a love letter to the Flash-era browser ninja RPGs of the early 2010s.
- Fonts: the ones already on your device, so nothing is downloaded from other websites.
- All characters, story, art and music are made by me and Claude.
