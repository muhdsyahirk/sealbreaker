// ============================================================
// Game data: elements, jutsu, talents, pets, enemies, gear, regions.
// Pure data with no drawing code, shared by the game, the tests and the co-op server.
// Ported from the original JavaScript version (legacy/js/data.js); the numbers are unchanged.
// ============================================================

export type ElementId = 'fire' | 'water' | 'wind' | 'earth' | 'lightning';
export type StatKey = 'hp' | 'pow' | 'def' | 'agi' | 'crit' | 'evade';
export type StatMods = Partial<Record<StatKey, number>>;
/** [status id, chance 0..1, turns, value?] */
export type StatusRoll = [string, number, number, number?];
export type Target = 'enemy' | 'enemies' | 'random' | 'self' | 'ally' | 'allies' | 'lowally';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type Mults = { hp: number; pow: number; def: number; agi: number };

/** Everything a jutsu, pet move or enemy skill can do. */
export interface SkillEffects {
  mult?: number; hits?: number; crit?: number; pierce?: number; nodge?: boolean; drain?: number; melee?: boolean;
  st?: StatusRoll[]; self?: StatusRoll[]; buff?: StatusRoll[];
  heal?: number; teamHeal?: number; shield?: number; teamShield?: number; cpGain?: number; cleanse?: boolean;
  fx?: string; desc?: string;
  /** Chapter 2: remove harmful effects from the whole team; bring fallen allies back with this share of HP;
   *  the target ally acts next; extra damage against burning foes; pay a share of your HP to cast;
   *  more damage the lower your HP; turns it starts on cooldown; a talent's secret art (own menu and cut-in). */
  teamCleanse?: boolean; revive?: number; rush?: boolean; vsBurn?: number; hpCost?: number; desperate?: number; cd0?: number; secret?: boolean;
}
export interface JutsuDef extends SkillEffects { id: string; el: string; name: string; lvl: number; cp: number; cd: number; tgt: Target }
export interface PetMoveDef extends SkillEffects { id: string; name: string; lvl: number; cd: number; tgt: Target }
export interface EnemySkillDef extends SkillEffects { name: string; tgt: Target; el?: string; cd?: number }
export interface ElementDef { name: string; color: string; beats: ElementId; desc: string; passive: StatMods; ptext: string }
export interface StatusDef { name: string; color: string; bad?: boolean; sticky?: boolean; desc?: string }
export interface TalentDef { id: string; name: string; el: string; icon: string; jutsu: string[]; passive: StatMods; ptext: string; desc: string; color: string; how: string }
export interface ClothDef { main: string; pants: string; sash: string; vest?: string }
/** How a character looks. Players use a subset; story characters and enemies use the rest. */
export interface LookDef {
  skin?: number; hair?: string; hairColor?: string; eyes?: string; style?: number; cloth?: ClothDef; cloth2?: number;
  band?: boolean; bandColor?: string; weapon?: string; weaponColor?: [string, string]; outfitStyle?: string;
  acc?: string; accColor?: string; acc2?: string; back?: string; hoodColor?: string; redColor?: string;
}
export interface AllyDef { id: string; name: string; full: string; el: ElementId; role: string; guest?: boolean; m: Mults; skills: [string, number][]; ai: string; look: LookDef; bio?: string }
export interface PetRoleDef { name: string; color: string; desc: string }
export interface PetDef { name: string; el: ElementId; sp: string; rarity: Rarity; role: string; m: Mults; desc: string; gold?: number; moves: PetMoveDef[] }
export interface AddsDef { at: number; ids: string[]; line: string; at2?: number; ids2?: string[]; line2?: string }
export interface EnemyDef {
  id: string; name: string; el: string; sprite: { c?: string; h?: LookDef }; m: Mults; skills: string[];
  xp?: number; gold?: number; tame?: string; rareTame?: boolean; boss?: boolean; raid?: boolean; scale?: number; adds?: AddsDef; yieldAt?: number;
  /** On its own turn number `at`, the boss rages: it stops healing and shielding and hits harder every turn, so the fight always ends. */
  rage?: { at: number; line: string };
}
export interface WeaponDef {
  name: string; shape: string; dmg: number; lvl: number; price?: number; rarity: Rarity; desc?: string; color?: [string, string];
  fx?: Partial<Record<'burn' | 'poison' | 'slow' | 'stun', number>>; boost?: Partial<Record<ElementId, number>>; crit?: number; cpRegen?: number; def?: number;
}
export interface CosmeticDef {
  slot: 'outfit' | 'back' | 'acc'; name: string; price?: number; drop?: boolean; desc?: string;
  custom?: boolean; cloth?: ClothDef; style?: string; vest?: string; item?: string; accColor?: string;
}
export interface ItemDef {
  name: string; icon: string; price: number; desc: string; lvl?: number; key?: boolean;
  battle?: boolean; tgt?: Target; heal?: number; cp?: number; cleanse?: boolean; tame?: number;
}
export interface RegionDef {
  name: string; lv: [number, number]; bg: string; pos: [number, number]; unlock: string | null;
  pool: [string, number][]; wild: [string, number][]; boss: string; bossLv: number; desc: string;
}
export interface MissionDef { name: string; stars: number; text: string; waves: string[][] }
export interface DropDef { type: 'weapon' | 'cos' | 'item'; id: string; chance: number; n?: number }
export interface RaidDef { boss: string; lv: number; text: string; drops: DropDef[] }
export interface RankDef { id: string; name: string; lvl: number }

export const D = (() => {
  const LEVEL_CAP = 60; // Chapter 2 (your rank also caps you: see levelCap)
  const xpNeeded = (L: number) => Math.round(40 + 22 * L + 0.9 * L * L);
  const petXpNeeded = (L: number) => Math.round(xpNeeded(L) * 0.55);

  // Counter cycle: Water > Fire > Wind > Earth > Lightning > Water
  const ELEMENTS: Record<string, ElementDef> = {
    fire: { name: 'Fire', color: '#ff6a3d', beats: 'wind', desc: 'Raw destructive power. Burns enemies over time.', passive: { pow: 0.06 }, ptext: '+6% power' },
    water: { name: 'Water', color: '#3fa7ff', beats: 'fire', desc: 'Healing and control. Slows enemies down.', passive: { hp: 0.08 }, ptext: '+8% max HP' },
    wind: { name: 'Wind', color: '#7be0a8', beats: 'earth', desc: 'Speed and precision. Multi-hits and critical strikes.', passive: { agi: 0.10 }, ptext: '+10% agility' },
    earth: { name: 'Earth', color: '#d2a265', beats: 'lightning', desc: 'Endurance. Shields allies and weakens foes.', passive: { def: 0.10 }, ptext: '+10% defense' },
    lightning: { name: 'Lightning', color: '#ffe14d', beats: 'water', desc: 'Burst damage. Stuns enemies in their tracks.', passive: { crit: 0.05 }, ptext: '+5% crit chance' },
  };
  const EL_ORDER: ElementId[] = ['fire', 'water', 'wind', 'earth', 'lightning'];
  function elMult(atk: string, def: string) {
    if (!ELEMENTS[atk] || !ELEMENTS[def]) return 1;
    if (ELEMENTS[atk].beats === def) return 1.5;
    if (ELEMENTS[def].beats === atk) return 0.75;
    return 1;
  }

  const STATUS: Record<string, StatusDef> = {
    burn: { name: 'Burn', color: '#ff6a3d', bad: true }, poison: { name: 'Poison', color: '#9ad84a', bad: true },
    stun: { name: 'Stun', color: '#ffe14d', bad: true }, slow: { name: 'Slow', color: '#7ab8ff', bad: true },
    weaken: { name: 'Weaken', color: '#c99a5b', bad: true }, haste: { name: 'Haste', color: '#7be0a8' },
    shield: { name: 'Shield', color: '#d8e0ff' }, evade: { name: 'Evasion', color: '#b8f0ff' }, power: { name: 'Power', color: '#ff9a5a' },
    regen: { name: 'Regen', color: '#5bd16b' }, taunt: { name: 'Taunt', color: '#ff5a5a' }, guard: { name: 'Guard', color: '#c8ced8' },
    critup: { name: 'Focus', color: '#ffd860' }, clone: { name: 'Clone', color: '#b07cff' },
    rage: { name: 'Rage', color: '#ff3b3b' },
    // Chapter 2
    pyre: { name: 'Black Flame', color: '#c02040', bad: true, sticky: true }, exposed: { name: 'Exposed', color: '#ff8a4a', bad: true },
    fortify: { name: 'Fortify', color: '#e8c890' },
  };

  // ---------- jutsu ----------
  // tgt: enemy | enemies | random | self | ally | allies   st: [[status, chance, turns, value]]
  const J = (id: string, el: string, name: string, lvl: number, cp: number, cd: number, tgt: Target, o: SkillEffects = {}): JutsuDef => Object.assign({ id, el, name, lvl, cp, cd, tgt }, o);
  const JUTSU: Record<string, JutsuDef> = {};
  [
    // Every element has a job (Chapter 2 rework, asked for by the player):
    // Fire = big single hits and burns · Lightning = hits every enemy and stuns · Water = heals, cleanses, revives
    // Wind = dodge, speed and turn control · Earth = shields, guard, taunts and damage reduction.
    // FIRE
    J('fire1', 'fire', 'Ember Shot', 1, 8, 0, 'enemy', { mult: 1.25, st: [['burn', .2, 3]], fx: 'fireball', desc: 'A quick bolt of flame. May burn.' }),
    J('fire2', 'fire', 'Searing Brand', 4, 12, 2, 'enemy', { mult: 1.2, st: [['burn', 1, 3]], fx: 'fireball', desc: 'Brands one foe with fire. Always burns.' }),
    J('fire3', 'fire', 'Blazing Fist', 9, 16, 2, 'enemy', { mult: 1.75, st: [['burn', .6, 3]], fx: 'firepunch', melee: true, desc: 'A burning punch. Often burns.' }),
    J('fire4', 'fire', 'Kindled Spirit', 15, 14, 4, 'self', { self: [['power', 1, 3, 0.35]], fx: 'aura_fire', desc: 'Ignite your chakra: +35% damage for 3 turns.' }),
    J('fire5', 'fire', 'Inferno Pillar', 22, 26, 3, 'enemy', { mult: 2.5, st: [['burn', 1, 3]], fx: 'firepillar', desc: 'A towering column of flame. Always burns.' }),
    J('fire6', 'fire', 'Sunfall', 30, 34, 4, 'enemy', { mult: 2.5, vsBurn: 0.6, st: [['burn', .5, 3]], fx: 'sunfall', desc: 'Drops a burning star on one foe. +60% damage if it is already burning.' }),
    J('fire7', 'fire', 'Crimson Dragon', 38, 50, 5, 'enemy', { mult: 3.5, pierce: 0.2, vsBurn: 0.4, st: [['burn', 1, 3]], fx: 'firedragon', desc: 'ULTIMATE. A dragon of flame devours one foe. Always burns, and hits burning foes even harder.' }),
    J('fire8', 'fire', 'Cinder Lance', 44, 34, 3, 'enemy', { mult: 2.9, pierce: 0.4, st: [['burn', 1, 3]], fx: 'lance', desc: 'A spear of white-hot cinders. Ignores 40% of defense and always burns.' }),
    J('fire9', 'fire', 'Soulfire Mark', 50, 30, 4, 'enemy', { mult: 1.6, st: [['exposed', 1, 3, 0.3], ['burn', .6, 3]], fx: 'mark', desc: 'Burns a mark into one foe: it takes 30% more damage from everyone for 3 turns.' }),
    J('fire10', 'fire', 'Solar Nova', 56, 62, 5, 'enemy', { mult: 4.2, vsBurn: 0.5, st: [['burn', 1, 3]], fx: 'nova', desc: 'ULTIMATE. A small sun forms above one foe and detonates. Burning foes take 50% more.' }),
    // WATER
    J('water1', 'water', 'Water Bullet', 1, 7, 0, 'enemy', { mult: 1.15, st: [['slow', .2, 2]], fx: 'waterball', desc: 'A pressurized water shot. May slow.' }),
    J('water2', 'water', 'Healing Rain', 4, 16, 3, 'allies', { heal: 0.2, fx: 'heal_rain', desc: 'Restores 20% HP to your whole team.' }),
    J('water3', 'water', 'Purifying Stream', 9, 14, 3, 'allies', { heal: 0.12, cleanse: true, fx: 'heal_rain', desc: 'Washes your team clean: removes harmful effects and heals 12%.' }),
    J('water4', 'water', 'Bubble Ward', 15, 16, 3, 'lowally', { shield: 0.3, buff: [['regen', 1, 3, 0.06]], fx: 'bubble', desc: 'Wraps the most hurt ally in a bubble: a shield of 30% of your max HP, and heals 6% every turn.' }),
    J('water5', 'water', 'Riptide Prison', 22, 24, 4, 'enemy', { mult: 2.0, st: [['stun', .5, 1]], fx: 'bind', desc: 'Traps a foe in a sphere of water. May stun.' }),
    J('water6', 'water', 'Great Wave', 30, 34, 4, 'enemies', { mult: 1.25, st: [['slow', .6, 2]], teamHeal: 0.1, fx: 'wave', desc: 'A wave crashes over every enemy (often slows) and washes over your team, healing 10%.' }),
    J('water7', 'water', 'Abyssal Maelstrom', 38, 48, 5, 'enemies', { mult: 1.7, st: [['stun', .2, 1]], teamHeal: 0.25, teamCleanse: true, fx: 'maelstrom', desc: 'ULTIMATE. A whirlpool crushes every foe, then heals your team 25% and removes harmful effects.' }),
    J('water8', 'water', 'Moonwell Blessing', 44, 30, 4, 'allies', { heal: 0.25, buff: [['regen', 1, 3, 0.06]], fx: 'heal_rain', desc: 'Heals your team 25%, then 6% every turn for 3 turns.' }),
    J('water9', 'water', 'Tidal Embrace', 50, 26, 3, 'lowally', { heal: 0.5, cleanse: true, fx: 'heal_one', desc: 'Heals the most hurt ally 50% and removes harmful effects.' }),
    J('water10', 'water', 'Ocean\'s Rebirth', 56, 65, 7, 'allies', { heal: 0.35, revive: 0.35, teamCleanse: true, fx: 'rebirth', desc: 'ULTIMATE. A tide of light: fallen allies stand back up with 35% HP, everyone heals 35% and is cleansed.' }),
    // WIND
    J('wind1', 'wind', 'Gale Slice', 1, 7, 0, 'enemy', { mult: 1.15, crit: 0.15, fx: 'slash', desc: 'A razor of wind. High crit chance.' }),
    J('wind2', 'wind', 'Swift Current', 4, 14, 4, 'allies', { buff: [['haste', 1, 3, 0.35]], fx: 'breeze', desc: 'Your team acts 35% faster for 3 turns.' }),
    J('wind3', 'wind', 'Twin Cyclone', 9, 15, 2, 'random', { hits: 2, mult: 1.0, fx: 'cyclone', desc: 'Two cyclones strike random enemies.' }),
    J('wind4', 'wind', 'Vacuum Blade', 15, 18, 3, 'enemy', { mult: 2.0, pierce: 0.5, crit: 0.2, fx: 'bigslash', desc: 'Ignores half of the target\'s defense.' }),
    J('wind5', 'wind', 'Tempest Dance', 22, 26, 3, 'random', { hits: 4, mult: 0.8, self: [['evade', 1, 2, 0.3]], fx: 'tempest', desc: 'Four rapid wind strikes on random enemies, then +30% evasion for 2 turns.' }),
    J('wind6', 'wind', 'Zephyr Veil', 30, 30, 5, 'allies', { buff: [['evade', 1, 3, 0.3], ['haste', 1, 3, 0.2]], fx: 'mist', desc: 'Your team moves like the wind: +30% evasion and +20% speed for 3 turns.' }),
    J('wind7', 'wind', 'Eye of the Storm', 38, 48, 5, 'enemies', { mult: 2.0, crit: 0.2, self: [['haste', 1, 3, 0.4], ['evade', 1, 3, 0.3]], fx: 'storm', desc: 'ULTIMATE. Become the storm: hits every enemy, then +40% speed and +30% evasion.' }),
    J('wind8', 'wind', 'Tailwind', 44, 22, 4, 'ally', { rush: true, buff: [['haste', 1, 2, 0.3]], fx: 'breeze', desc: 'The wind carries one ally: they act right away, and 30% faster for 2 turns.' }),
    J('wind9', 'wind', 'Flash Gale', 50, 30, 3, 'enemy', { mult: 2.4, crit: 0.3, self: [['evade', 1, 2, 0.4]], fx: 'bigslash', desc: 'Strike faster than sight, then +40% evasion for 2 turns.' }),
    J('wind10', 'wind', 'Thousand Gales', 56, 60, 5, 'random', { hits: 7, mult: 0.75, crit: 0.2, self: [['haste', 1, 3, 0.4]], fx: 'tempest', desc: 'ULTIMATE. Seven blades of wind on random enemies, then +40% speed for 3 turns.' }),
    // EARTH
    J('earth1', 'earth', 'Stone Fist', 1, 8, 0, 'enemy', { mult: 1.2, st: [['weaken', .15, 2]], fx: 'rock', desc: 'A rock-hard strike. May weaken.' }),
    J('earth2', 'earth', 'Stone Skin', 4, 14, 3, 'self', { shield: 0.3, fx: 'shield', desc: 'Shield yourself for 30% of your max HP.' }),
    J('earth3', 'earth', 'Rockslide', 9, 16, 2, 'enemies', { mult: 0.85, st: [['weaken', .3, 2]], fx: 'rockslide', desc: 'Boulders rain on all enemies and may weaken them.' }),
    J('earth4', 'earth', 'Earth Wall', 15, 20, 4, 'allies', { shield: 0.18, fx: 'wall', desc: 'Shields your whole team.' }),
    J('earth5', 'earth', 'Mountain Crush', 22, 26, 3, 'enemy', { mult: 2.4, st: [['weaken', .6, 2]], fx: 'boulder', desc: 'Drops a mountain on one foe. Often weakens.' }),
    J('earth6', 'earth', 'Stone Bastion', 30, 28, 5, 'allies', { buff: [['guard', 1, 2]], self: [['taunt', 1, 2]], fx: 'wall', desc: 'Everyone\'s next hit is halved, and you draw the enemy\'s attacks for 2 turns.' }),
    J('earth7', 'earth', 'World Pillar', 38, 48, 5, 'enemies', { mult: 1.8, teamShield: 0.22, fx: 'pillar', desc: 'ULTIMATE. Pillars crush every foe while shielding your team (22% of your max HP).' }),
    J('earth8', 'earth', 'Granite Oath', 44, 30, 5, 'allies', { buff: [['fortify', 1, 3, 0.25]], fx: 'shield', desc: 'Your team swears on stone: they take 25% less damage for 3 turns.' }),
    J('earth9', 'earth', 'Titan\'s Grip', 50, 32, 3, 'enemy', { mult: 2.6, st: [['stun', .5, 1]], self: [['guard', 1, 2]], fx: 'boulder', desc: 'A stone hand crushes one foe (may stun) and your next hit taken is halved.' }),
    J('earth10', 'earth', 'Heart of the Mountain', 56, 62, 7, 'allies', { shield: 0.3, buff: [['fortify', 1, 3, 0.3]], self: [['taunt', 1, 2]], fx: 'mountain', desc: 'ULTIMATE. A mountain rises behind your team: shields (30% of your max HP), 30% less damage for 3 turns, and you draw attacks.' }),
    // LIGHTNING
    J('lightning1', 'lightning', 'Spark Needle', 1, 7, 0, 'enemy', { mult: 1.15, st: [['stun', .12, 1]], fx: 'spark', desc: 'A needle of lightning. May stun.' }),
    J('lightning2', 'lightning', 'Static Field', 4, 15, 2, 'enemies', { mult: 0.7, st: [['stun', .15, 1]], fx: 'static', desc: 'Electrifies all enemies. May stun.' }),
    J('lightning3', 'lightning', 'Thunder Palm', 9, 16, 2, 'enemy', { mult: 1.8, st: [['stun', .35, 1]], fx: 'palm', melee: true, desc: 'A crackling palm strike. Often stuns.' }),
    J('lightning4', 'lightning', 'Overcharge', 15, 0, 5, 'self', { cpGain: 0.35, self: [['critup', 1, 3, 0.25]], fx: 'charge', desc: 'Restore 35% chakra and +25% crit for 3 turns.' }),
    J('lightning5', 'lightning', 'Chain Lightning', 22, 26, 3, 'random', { hits: 3, mult: 1.1, st: [['stun', .15, 1]], fx: 'chain', desc: 'Lightning arcs between three targets.' }),
    J('lightning6', 'lightning', 'Thunderclap', 30, 36, 4, 'enemies', { mult: 1.6, st: [['stun', .3, 1]], fx: 'thunder', desc: 'A deafening strike on all enemies. Often stuns.' }),
    J('lightning7', 'lightning', 'Heaven\'s Judgment', 38, 50, 5, 'enemies', { mult: 2.4, st: [['stun', .45, 1]], fx: 'judgment', desc: 'ULTIMATE. Pillars of lightning fall on every enemy. Often stuns.' }),
    J('lightning8', 'lightning', 'Storm Net', 44, 32, 3, 'enemies', { mult: 1.3, st: [['stun', .3, 1], ['slow', .5, 2]], fx: 'stormnet', desc: 'A web of lightning catches every enemy: may stun, often slows.' }),
    J('lightning9', 'lightning', 'Thunder Cage', 50, 34, 5, 'enemies', { mult: 1.0, st: [['stun', .6, 1]], fx: 'cage', desc: 'Bars of lightning close around every enemy. Usually stuns.' }),
    J('lightning10', 'lightning', 'Sovereign Storm', 56, 62, 5, 'enemies', { mult: 2.8, st: [['stun', .5, 1]], fx: 'sovereign', desc: 'ULTIMATE. The sky opens and a storm of lightning buries every enemy. Often stuns.' }),
    // SECRET ARTS: each secret talent has two. They are the strongest jutsu in the game, start on cooldown
    // and take a while to come back, so a fight builds up to them.
    J('shadow1', 'shadow', 'Eclipse Requiem', 1, 60, 7, 'enemies', { mult: 2.7, nodge: true, crit: 0.25, st: [['weaken', .5, 2]], cd0: 2, secret: true, fx: 'eclipse', desc: 'SECRET ART. The sun goes black and a thousand shadow blades cut every enemy. Cannot miss; may weaken.' }),
    J('shadow2', 'shadow', 'Thousand Shadows', 1, 40, 7, 'self', { self: [['clone', 1, 4, 4], ['critup', 1, 3, 0.35], ['power', 1, 3, 0.25]], cd0: 1, secret: true, fx: 'legion', desc: 'SECRET ART. An army of your shadows rises: 4 clones take hits for you, +35% crit and +25% damage for 3 turns.' }),
    J('iron1', 'iron', 'Vajra Colossus', 1, 65, 8, 'enemies', { mult: 1.9, st: [['stun', .4, 1]], teamShield: 0.28, self: [['taunt', 1, 2]], cd0: 2, secret: true, fx: 'colossus', desc: 'SECRET ART. A giant spirit warrior of iron rises behind you, smashes every enemy (may stun) and shields your team.' }),
    J('iron2', 'iron', 'Adamant Fist', 1, 50, 6, 'enemy', { mult: 4.6, pierce: 0.6, st: [['weaken', 1, 2]], cd0: 1, secret: true, fx: 'colossusfist', desc: 'SECRET ART. The colossus brings its fist down on one foe. Ignores 60% of defense and always weakens.' }),
    J('lotus1', 'lotus', 'Crimson Pyre', 1, 45, 6, 'enemy', { mult: 2.4, st: [['pyre', 1, 4], ['exposed', 1, 3, 0.25]], cd0: 1, secret: true, fx: 'pyre', desc: 'SECRET ART. Black flames no cleanse can put out: they burn hard for 4 turns, and the foe takes 25% more damage.' }),
    J('lotus2', 'lotus', 'Thousand Petal Requiem', 1, 55, 7, 'enemies', { mult: 2.2, desperate: 1.2, hpCost: 0.25, cd0: 2, secret: true, fx: 'petals', desc: 'SECRET ART. Pay 25% of your HP. A storm of blood-red petals tears through every enemy: the lower your HP, the deadlier (up to +120%).' }),
    J('bond1', 'bond', 'Soul Union', 1, 55, 7, 'enemies', { mult: 2.5, st: [['slow', .6, 2]], cd0: 2, secret: true, fx: 'spiritbeast', desc: 'SECRET ART. Your pet\'s spirit swells into a giant beast and charges through every enemy. Often slows.' }),
    J('bond2', 'bond', 'Kindred Ward', 1, 45, 7, 'allies', { heal: 0.3, cleanse: true, buff: [['regen', 1, 3, 0.08]], cd0: 1, secret: true, fx: 'spiritward', desc: 'SECRET ART. You and your pet link souls: your team heals 30%, is cleansed, and heals 8% every turn for 3 turns.' }),
    // ally / special skills
    J('provoke', 'earth', 'Provoke', 1, 10, 4, 'self', { self: [['taunt', 1, 2], ['guard', 1, 1]], fx: 'taunt', desc: 'Draws enemy attacks.' }),
    J('crescent', 'wind', 'Crescent Gale', 1, 30, 3, 'enemies', { mult: 2.0, crit: 0.2, fx: 'crescent', desc: 'A crescent moon of razor wind.' }),
    J('proctor_quake', 'earth', 'Proctor\'s Quake', 1, 30, 3, 'enemies', { mult: 1.6, st: [['stun', .3, 1]], fx: 'quake', desc: 'An examiner\'s earth technique.' }),
    J('shrike_storm', 'wind', 'Shrike\'s Talons', 1, 28, 3, 'random', { hits: 3, mult: 1.0, crit: 0.2, fx: 'tempest', desc: 'Three diving strikes of wind.' }),
  ].forEach(j => JUTSU[j.id] = j);
  const jutsuPrice = (j: JutsuDef) => j.lvl <= 1 ? 0 : Math.round(30 + j.lvl * j.lvl);

  // Secret talents: a passive with its own rule, plus two secret arts (see above). Found through hidden quests.
  const TALENTS: Record<string, TalentDef> = {
    shadow: { id: 'shadow', name: 'Shadow Step', el: 'shadow', icon: 'shadow', color: '#b07cff', jutsu: ['shadow1', 'shadow2'], passive: { evade: 0.12, crit: 0.05 },
      ptext: '+12% evasion, +5% crit. Afterimage: the first attack aimed at you each battle hits a shadow instead.',
      desc: 'An outlawed art of moving between shadows, passed down by a hermit of the bamboo.', how: 'Three torn scrolls hide in the Bamboo Grove.' },
    iron: { id: 'iron', name: 'Iron Body', el: 'iron', icon: 'iron', color: '#c8ced8', jutsu: ['iron1', 'iron2'], passive: { def: 0.12, hp: 0.08 },
      ptext: '+12% defense, +8% max HP. Unbreakable: once per battle, a knockout blow leaves you standing at 1 HP.',
      desc: 'The wandering monk\'s discipline: a body that refuses to break.', how: 'A monk trains at the top of Ashen Ridge.' },
    lotus: { id: 'lotus', name: 'Blood Lotus', el: 'lotus', icon: 'lotus', color: '#e0304a', jutsu: ['lotus1', 'lotus2'], passive: { crit: 0.05 },
      ptext: '+5% crit. Bloodbloom: the lower your HP, the harder you hit (up to +50%).',
      desc: 'A forbidden bloom that feeds on the will to live. It only opens for those who refuse to fall.', how: 'It blooms in the snow, for those who win with death at their throat.' },
    bond: { id: 'bond', name: 'Spirit Bond', el: 'bond', icon: 'bond', color: '#5ad8c0', jutsu: ['bond1', 'bond2'], passive: { hp: 0.05 },
      ptext: '+5% max HP. Kindred: your pet gets +20% HP, power and defense; when you are below 40% HP it may leap in and take a blow for you.',
      desc: 'An oath between a ninja and a creature, sworn in the old spirit groves.', how: 'The Pet Den keeper knows a tale about the old spirit groves…' },
  };

  // ---------- allies ----------
  const ALLIES: Record<string, AllyDef> = {
    aoi: { id: 'aoi', name: 'Aoi', full: 'Aoi Minase', el: 'water', role: 'Medic', m: { hp: 0.95, pow: 0.9, def: 0.9, agi: 1.05 },
      skills: [['water1', 1], ['water2', 1], ['water3', 9], ['water4', 15], ['water5', 22], ['water6', 30], ['water7', 38], ['water9', 44], ['water8', 50], ['water10', 56]], ai: 'healer',
      look: { skin: 0, hair: 'ponytail', hairColor: 'blue', eyes: 'blue', style: 1, cloth: { main: 'white', pants: 'sky', sash: 'sky' }, band: true, bandColor: 'sky', weapon: 'tanto' },
      bio: 'Cheerful medic-in-training. Patches up everyone, scolds everyone, fears nothing except Daichi\'s cooking.' },
    daichi: { id: 'daichi', name: 'Daichi', full: 'Daichi Iwabuchi', el: 'earth', role: 'Guardian', m: { hp: 1.2, pow: 1.0, def: 1.25, agi: 0.85 },
      skills: [['earth1', 1], ['provoke', 1], ['earth2', 4], ['earth3', 9], ['earth4', 15], ['earth5', 22], ['earth6', 30], ['earth7', 38], ['earth8', 44], ['earth9', 50], ['earth10', 56]], ai: 'tank',
      look: { skin: 2, hair: 'short', hairColor: 'brown', eyes: 'gold', cloth: { main: 'brown', pants: 'black', sash: 'orange', vest: 'olive' }, outfitStyle: 'vest', band: true, bandColor: 'orange', weapon: 'hammer' },
      bio: 'Proud son of the Iwabuchi stonemasons. Loud, stubborn, and the first to stand in front of a friend.' },
    kenji: { id: 'kenji', name: 'Kenji', full: 'Kenji Raimon', el: 'lightning', role: 'Striker', m: { hp: 0.9, pow: 1.15, def: 0.85, agi: 1.2 },
      skills: [['lightning1', 1], ['lightning3', 1], ['lightning2', 4], ['lightning5', 22], ['lightning6', 30], ['lightning7', 38], ['lightning8', 44], ['lightning9', 50], ['lightning10', 56]], ai: 'striker',
      look: { skin: 1, hair: 'messy', hairColor: 'black', eyes: 'gold', cloth: { main: 'purple', pants: 'black', sash: 'yellow' }, acc: 'goggles', weapon: 'claws' },
      bio: 'A quiet genius who graduated early and works alone. Speaks rarely. Means every word.' },
    ren: { id: 'ren', name: 'Sensei Ren', full: 'Ren Asagiri', el: 'wind', role: 'Sensei', guest: true, m: { hp: 1.6, pow: 1.4, def: 1.3, agi: 1.3 },
      skills: [['wind1', 1], ['wind3', 1], ['crescent', 1], ['wind5', 22]], ai: 'striker',
      look: { skin: 1, hair: 'messy', hairColor: 'silver', eyes: 'grey', cloth: { main: 'teal', pants: 'black', sash: 'white' }, acc: 'scarf', accColor: 'forest', band: true, bandColor: 'teal', weapon: 'sword' } },
    gendo: { id: 'gendo', name: 'Proctor Gendo', full: 'Gendo Kurogane', el: 'earth', role: 'Examiner', guest: true, m: { hp: 1.7, pow: 1.3, def: 1.4, agi: 0.95 },
      skills: [['earth1', 1], ['earth4', 1], ['proctor_quake', 1], ['earth5', 1]], ai: 'tank',
      look: { skin: 3, hair: 'topknot', hairColor: 'black', eyes: 'black', cloth: { main: 'grey', pants: 'black', sash: 'black' }, outfitStyle: 'armor', acc2: 'eyepatch', weapon: 'nodachi' } },
  };

  // ---------- pets ----------
  const M = (id: string, name: string, lvl: number, cd: number, tgt: Target, o: SkillEffects = {}): PetMoveDef => Object.assign({ id, name, lvl, cd, tgt }, o);
  // Every pet has a role. Move 1 is always a free basic attack; more moves unlock at Lv 6, 14 and 24.
  const PET_ROLES: Record<string, PetRoleDef> = {
    striker: { name: 'Striker', color: '#ff6a3d', desc: 'Hits hard' },
    guardian: { name: 'Guardian', color: '#e8c890', desc: 'Shields the team and draws attacks' },
    healer: { name: 'Healer', color: '#5bd16b', desc: 'Heals the team' },
    disruptor: { name: 'Disruptor', color: '#ffe14d', desc: 'Stuns and slows enemies' },
    booster: { name: 'Booster', color: '#7be0a8', desc: 'Powers up the team' },
    hexer: { name: 'Hexer', color: '#b07cff', desc: 'Burns, poisons and weakens enemies' },
    mystic: { name: 'Mystic', color: '#8ad8ff', desc: 'Heals the team and hits hard' },
  };
  const PETS: Record<string, PetDef> = {
    mossfrog: { name: 'Mossfrog', el: 'earth', sp: 'mossfrog', rarity: 'common', role: 'guardian', m: { hp: 1.2, pow: .85, def: 1.15, agi: .8 }, desc: 'A sleepy frog with a garden growing on its back.',
      moves: [M('p_lash', 'Tongue Lash', 1, 0, 'enemy', { mult: 1.0, fx: 'bite' }), M('p_lily', 'Lily Guard', 6, 3, 'lowally', { shield: 0.18, fx: 'shield' }),
        M('p_croak', 'Stubborn Croak', 14, 4, 'self', { self: [['taunt', 1, 2], ['guard', 1, 1]], fx: 'taunt', desc: 'Draws enemy attacks and halves the next hit.' }), M('p_moss', 'Moss Barrier', 24, 5, 'allies', { shield: 0.14, fx: 'wall' })] },
    crystal_beetle: { name: 'Crystal Beetle', el: 'earth', sp: 'crystal_beetle', rarity: 'uncommon', role: 'guardian', m: { hp: 1.2, pow: .9, def: 1.3, agi: .8 }, desc: 'Grows a new gem on its shell every winter.',
      moves: [M('p_horn', 'Horn Jab', 1, 0, 'enemy', { mult: 1.0, fx: 'rock' }), M('p_shell', 'Crystal Shell', 6, 4, 'allies', { shield: 0.12, fx: 'wall' }),
        M('p_shard', 'Shard Burst', 14, 3, 'enemies', { mult: .8, st: [['weaken', .3, 2]], fx: 'rockslide' }), M('p_fort', 'Diamond Fortress', 24, 5, 'allies', { shield: 0.2, fx: 'wall' })] },
    ember_kit: { name: 'Ember Kit', el: 'fire', sp: 'ember_kit', rarity: 'common', role: 'striker', m: { hp: .9, pow: 1.15, def: .9, agi: 1.1 }, desc: 'Its tail flickers like a candle when it purrs.',
      moves: [M('p_scratch', 'Scratch', 1, 0, 'enemy', { mult: 1.0, fx: 'claw' }), M('p_pounce', 'Ember Pounce', 6, 2, 'enemy', { mult: 1.45, st: [['burn', .4, 3]], fx: 'fireball' }),
        M('p_flare', 'Flare Dance', 14, 3, 'enemies', { mult: .8, st: [['burn', .3, 2]], fx: 'flamewave' }), M('p_blaze', 'Blaze Rush', 24, 3, 'enemy', { mult: 2.1, st: [['burn', .5, 3]], fx: 'firepunch', melee: true })] },
    ash_hawk: { name: 'Ash Hawk', el: 'fire', sp: 'ash_hawk', rarity: 'uncommon', role: 'striker', m: { hp: .9, pow: 1.2, def: .85, agi: 1.25 }, desc: 'Rides the volcano\'s heat high above the clouds.',
      moves: [M('p_dive2', 'Dive', 1, 0, 'enemy', { mult: 1.1, fx: 'claw' }), M('p_rake', 'Talon Rake', 6, 2, 'random', { hits: 2, mult: .8, crit: .15, fx: 'claw' }),
        M('p_feath', 'Ember Feathers', 14, 3, 'enemies', { mult: .75, st: [['burn', .3, 2]], fx: 'flamewave' }), M('p_meteor', 'Meteor Dive', 24, 3, 'enemy', { mult: 2.2, crit: .25, fx: 'sunfall' })] },
    shock_eel: { name: 'Shock Eel', el: 'lightning', sp: 'shock_eel', rarity: 'uncommon', role: 'disruptor', m: { hp: .95, pow: 1.1, def: .9, agi: 1.05 }, desc: 'Do not pet. Seriously.',
      moves: [M('p_zap', 'Zap', 1, 0, 'enemy', { mult: 1.0, st: [['stun', .1, 1]], fx: 'spark' }), M('p_coil', 'Coil Shock', 6, 3, 'enemy', { mult: 1.2, st: [['stun', .45, 1]], fx: 'palm' }),
        M('p_dis', 'Discharge', 14, 3, 'enemies', { mult: .7, st: [['stun', .2, 1]], fx: 'static' }), M('p_estorm', 'Eel Storm', 24, 4, 'random', { hits: 3, mult: .75, st: [['stun', .2, 1], ['slow', .3, 2]], fx: 'chain' })] },
    storm_lynx: { name: 'Storm Lynx', el: 'lightning', sp: 'storm_lynx', rarity: 'rare', role: 'disruptor', m: { hp: 1.05, pow: 1.2, def: 1, agi: 1.25 }, desc: 'Appears only before thunderstorms. A rare, proud hunter.',
      moves: [M('p_sclaw', 'Shock Claw', 1, 0, 'enemy', { mult: 1.1, st: [['stun', .1, 1]], fx: 'claw' }), M('p_tpounce', 'Thunder Pounce', 6, 3, 'enemy', { mult: 1.4, st: [['stun', .4, 1]], fx: 'palm' }),
        M('p_roar', 'Paralyzing Roar', 14, 4, 'enemies', { mult: .5, st: [['stun', .3, 1], ['slow', .5, 2]], fx: 'thunder' }), M('p_fang', 'Storm Fang', 24, 3, 'enemy', { mult: 2.0, st: [['stun', .55, 1]], fx: 'judgment' })] },
    puddle_newt: { name: 'Puddle Newt', el: 'water', sp: 'puddle_newt', rarity: 'common', role: 'healer', m: { hp: 1.05, pow: .85, def: 1, agi: 1 }, desc: 'Lives in rain barrels. Loves being splashed.',
      moves: [M('p_spit', 'Spit', 1, 0, 'enemy', { mult: 1.0, st: [['slow', .2, 2]], fx: 'waterball' }), M('p_splash', 'Splash Heal', 6, 2, 'lowally', { heal: 0.2, fx: 'heal_one' }),
        M('p_bubble', 'Bubble Shield', 14, 3, 'lowally', { shield: 0.15, fx: 'bubble' }), M('p_soothe', 'Soothing Mist', 24, 4, 'allies', { heal: 0.15, fx: 'heal_rain' })] },
    mist_crane: { name: 'Mist Crane', el: 'wind', sp: 'mist_crane', rarity: 'uncommon', role: 'healer', m: { hp: .95, pow: .95, def: .95, agi: 1.15 }, desc: 'Dances at dawn on the marsh. Bringer of good omens.',
      moves: [M('p_peck', 'Peck', 1, 0, 'enemy', { mult: 1.05, fx: 'claw' }), M('p_calm', 'Calm Dance', 6, 4, 'allies', { heal: 0.1, cleanse: true, fx: 'heal_rain' }),
        M('p_hbreeze', 'Healing Breeze', 14, 5, 'allies', { buff: [['regen', 1, 3, 0.06]], fx: 'breeze' }), M('p_bless', 'Crane\'s Blessing', 24, 5, 'allies', { heal: 0.18, cleanse: true, fx: 'heal_rain' })] },
    gale_fox: { name: 'Gale Fox', el: 'wind', sp: 'gale_fox', rarity: 'rare', role: 'booster', m: { hp: 1, pow: 1.1, def: .95, agi: 1.3 }, desc: 'Said to carry messages for the mountain spirits.',
      moves: [M('p_qbite', 'Quick Bite', 1, 0, 'enemy', { mult: 1.1, crit: .15, fx: 'bite' }), M('p_swift', 'Swift Aura', 6, 5, 'allies', { buff: [['haste', 1, 3, 0.3]], fx: 'breeze' }),
        M('p_gust', 'Gust Tail', 14, 2, 'random', { hits: 2, mult: .8, fx: 'cyclone' }), M('p_howl', 'Spirit Howl', 24, 5, 'allies', { buff: [['power', 1, 3, 0.25]], fx: 'howl' })] },
    jade_tanuki: { name: 'Jade Tanuki', el: 'earth', sp: 'jade_tanuki', rarity: 'rare', role: 'booster', m: { hp: 1.2, pow: 1, def: 1.1, agi: .9 }, gold: 0.15, desc: 'A lucky trickster. Your team finds 15% more gold.',
      moves: [M('p_bop', 'Belly Bop', 1, 0, 'enemy', { mult: 1.0, st: [['stun', .1, 1]], fx: 'rock' }), M('p_leaf', 'Leaf Trick', 6, 4, 'allies', { buff: [['evade', 1, 3, 0.2]], fx: 'mist' }),
        M('p_lucky', 'Lucky Charm', 14, 5, 'allies', { buff: [['critup', 1, 3, 0.2]], fx: 'charge' }), M('p_lstrike', 'Lucky Strike', 24, 3, 'enemy', { mult: 1.9, crit: .4, fx: 'claw' })] },
    cinder_sala: { name: 'Cinder Salamander', el: 'fire', sp: 'cinder_sala', rarity: 'common', role: 'hexer', m: { hp: 1.05, pow: 1.05, def: 1, agi: .95 }, desc: 'Bathes in lava. Warm to hug, briefly.',
      moves: [M('p_lick', 'Flame Lick', 1, 0, 'enemy', { mult: 1.0, st: [['burn', .25, 2]], fx: 'fireball' }), M('p_magma', 'Magma Spit', 6, 2, 'enemy', { mult: 1.15, st: [['burn', .7, 3]], fx: 'fireball' }),
        M('p_smolder', 'Smolder', 14, 3, 'enemies', { mult: .45, st: [['burn', .6, 3]], fx: 'flamewave' }), M('p_ash', 'Ash Cloud', 24, 4, 'enemies', { mult: .4, st: [['weaken', .6, 2], ['slow', .4, 2]], fx: 'ashcloud' })] },
    echo_bat: { name: 'Echo Bat', el: 'wind', sp: 'echo_bat', rarity: 'common', role: 'hexer', m: { hp: .9, pow: 1.05, def: .9, agi: 1.2 }, desc: 'Hunts by singing. Its song can shatter glass.',
      moves: [M('p_bite', 'Leech Bite', 1, 0, 'enemy', { mult: 1.0, drain: .3, fx: 'bite' }), M('p_screech', 'Sonic Screech', 6, 3, 'enemies', { mult: .55, st: [['slow', .5, 2]], fx: 'screech' }),
        M('p_venom', 'Venom Fang', 14, 2, 'enemy', { mult: 1.1, st: [['poison', .7, 3]], fx: 'bite' }), M('p_vdive', 'Vampiric Dive', 24, 3, 'enemy', { mult: 1.6, drain: .5, fx: 'claw' })] },
    moon_hare: { name: 'Moon Hare', el: 'water', sp: 'moon_hare', rarity: 'epic', role: 'mystic', m: { hp: 1.15, pow: 1.2, def: 1.05, agi: 1.35 }, desc: 'A legend from bedtime stories: the hare that pounds the moon\'s rice cakes.',
      moves: [M('p_hop', 'Moon Hop', 1, 0, 'enemy', { mult: 1.1, nodge: true, fx: 'claw' }), M('p_lunar', 'Lunar Heal', 6, 3, 'allies', { heal: 0.2, fx: 'heal_rain' }),
        M('p_crescent', 'Crescent Kick', 14, 3, 'enemy', { mult: 2.0, crit: .2, fx: 'bigslash' }), M('p_eclipse', 'Lunar Tide', 24, 5, 'enemies', { mult: 1.5, teamHeal: 0.1, fx: 'maelstrom' })] },
    // Chapter 2
    frost_pup: { name: 'Frost Pup', el: 'water', sp: 'frost_pup', rarity: 'uncommon', role: 'disruptor', m: { hp: 1.0, pow: 1.05, def: .95, agi: 1.2 }, desc: 'A wolf cub born in a blizzard. Its breath freezes puddles solid.',
      moves: [M('p_nip', 'Ice Nip', 1, 0, 'enemy', { mult: 1.0, st: [['slow', .3, 2]], fx: 'bite' }), M('p_fbreath', 'Frost Breath', 6, 3, 'enemies', { mult: .5, st: [['slow', .6, 2]], fx: 'blizzard' }),
        M('p_ffreeze', 'Flash Freeze', 14, 3, 'enemy', { mult: 1.2, st: [['stun', .35, 1]], fx: 'bind' }), M('p_hblizz', 'Howling Blizzard', 24, 4, 'enemies', { mult: .75, st: [['stun', .2, 1]], fx: 'blizzard' })] },
    snow_owl: { name: 'Snow Owl', el: 'wind', sp: 'snow_owl', rarity: 'common', role: 'booster', m: { hp: .95, pow: 1.0, def: .9, agi: 1.25 }, desc: 'Sees through fog, snow and lies. Judges you silently.',
      moves: [M('p_talon', 'Talon Swipe', 1, 0, 'enemy', { mult: 1.05, crit: .15, fx: 'claw' }), M('p_tailw', 'Tailwind Wings', 6, 4, 'allies', { buff: [['haste', 1, 3, 0.3]], fx: 'breeze' }),
        M('p_keen', 'Keen Eyes', 14, 5, 'allies', { buff: [['critup', 1, 3, 0.25]], fx: 'charge' }), M('p_sdive', 'Silent Dive', 24, 3, 'enemy', { mult: 1.8, nodge: true, fx: 'bigslash' })] },
    moon_moth: { name: 'Moon Moth', el: 'wind', sp: 'moon_moth', rarity: 'rare', role: 'healer', m: { hp: 1.0, pow: .95, def: .95, agi: 1.15 }, desc: 'Drinks moonlight. The dust from its wings closes wounds.',
      moves: [M('p_dust', 'Dust Flutter', 1, 0, 'enemy', { mult: 1.0, st: [['slow', .2, 2]], fx: 'mist' }), M('p_mlight', 'Moonlight', 6, 3, 'allies', { heal: 0.2, fx: 'heal_rain' }),
        M('p_lveil', 'Lunar Veil', 14, 4, 'allies', { buff: [['evade', 1, 3, 0.25]], fx: 'mist' }), M('p_mbeam', 'Moonbeam', 24, 3, 'enemy', { mult: 1.9, fx: 'judgment' })] },
    stone_komainu: { name: 'Stone Komainu', el: 'earth', sp: 'stone_komainu', rarity: 'rare', role: 'guardian', m: { hp: 1.3, pow: .95, def: 1.35, agi: .8 }, desc: 'A shrine guardian statue that decided to follow you home.',
      moves: [M('p_sbite', 'Stone Bite', 1, 0, 'enemy', { mult: 1.1, fx: 'bite' }), M('p_sguard', 'Shrine Guard', 6, 3, 'lowally', { shield: 0.25, fx: 'shield' }),
        M('p_wroar', 'Warding Roar', 14, 4, 'self', { self: [['taunt', 1, 2], ['guard', 1, 1]], fx: 'taunt', desc: 'Draws enemy attacks and halves the next hit.' }), M('p_swall', 'Sacred Wall', 24, 5, 'allies', { shield: 0.16, buff: [['fortify', 1, 2, 0.15]], fx: 'wall', desc: 'Shields the team and cuts damage taken by 15% for 2 turns.' })] },
  };

  // ---------- enemy skills ----------
  const ES: Record<string, EnemySkillDef> = {
    hit: { name: 'Strike', mult: 1.0, tgt: 'enemy', fx: 'claw', el: 'self' },
    bite: { name: 'Bite', mult: 1.05, tgt: 'enemy', fx: 'bite', el: 'self' },
    charge: { name: 'Tusk Charge', mult: 1.45, tgt: 'enemy', fx: 'rock', el: 'self', cd: 2, melee: true },
    venom: { name: 'Venom Fang', mult: 0.9, tgt: 'enemy', fx: 'bite', el: 'self', st: [['poison', .6, 3]], cd: 2 },
    slash: { name: 'Blade Slash', mult: 1.1, tgt: 'enemy', fx: 'slash', el: 'none' },
    firebomb: { name: 'Fire Bomb', mult: 0.85, tgt: 'enemies', fx: 'flamewave', el: 'fire', st: [['burn', .25, 2]], cd: 3 },
    smoke: { name: 'Smoke Screen', tgt: 'self', fx: 'mist', self: [['evade', 1, 2, 0.3]], cd: 4 },
    croak: { name: 'Bellow', mult: 0.7, tgt: 'enemies', fx: 'static', el: 'self', st: [['slow', .3, 2]], cd: 3 },
    splash: { name: 'Water Jet', mult: 1.15, tgt: 'enemy', fx: 'waterball', el: 'water', st: [['slow', .25, 2]] },
    chill: { name: 'Chilling Touch', mult: 1.0, tgt: 'enemy', fx: 'mist', el: 'water', st: [['slow', .5, 2]], cd: 2 },
    wail: { name: 'Wail', mult: 0.75, tgt: 'enemies', fx: 'static', el: 'self', st: [['weaken', .3, 2]], cd: 3 },
    screech: { name: 'Screech', mult: 0.6, tgt: 'enemies', fx: 'static', el: 'wind', st: [['slow', .3, 2]], cd: 3 },
    slam: { name: 'Rock Slam', mult: 1.4, tgt: 'enemy', fx: 'boulder', el: 'earth', st: [['stun', .15, 1]], cd: 2 },
    quake: { name: 'Tremor', mult: 0.85, tgt: 'enemies', fx: 'quake', el: 'earth', cd: 3 },
    maul: { name: 'Maul', mult: 1.35, tgt: 'enemy', fx: 'claw', el: 'self', st: [['weaken', .3, 2]], cd: 2 },
    zap: { name: 'Zap', mult: 1.1, tgt: 'enemy', fx: 'spark', el: 'lightning', st: [['stun', .15, 1]] },
    thunder: { name: 'Thunder Crash', mult: 0.9, tgt: 'enemies', fx: 'thunder', el: 'lightning', st: [['stun', .15, 1]], cd: 3 },
    flame: { name: 'Flame Breath', mult: 1.2, tgt: 'enemy', fx: 'fireball', el: 'fire', st: [['burn', .4, 3]] },
    eruption: { name: 'Eruption', mult: 1.0, tgt: 'enemies', fx: 'sunfall', el: 'fire', st: [['burn', .35, 2]], cd: 3 },
    windcut: { name: 'Wind Cutter', mult: 1.15, tgt: 'enemy', fx: 'slash', el: 'wind', crit: .15 },
    gust: { name: 'Gale Burst', mult: 0.8, tgt: 'enemies', fx: 'cyclone', el: 'wind', cd: 3 },
    shadowbolt: { name: 'Seal Bolt', mult: 1.15, tgt: 'enemy', fx: 'shadow', el: 'none', st: [['weaken', .25, 2]] },
    drain: { name: 'Chakra Drain', mult: 0.9, tgt: 'enemy', fx: 'shadow', el: 'none', drain: .5, cd: 2 },
    heal_self: { name: 'Mend', tgt: 'self', heal: 0.18, fx: 'heal_rain', cd: 4 },
    harden: { name: 'Harden', tgt: 'self', shield: 0.2, fx: 'shield', cd: 4 },
    rally: { name: 'Battle Cry', tgt: 'allies', buff: [['power', 1, 3, 0.25]], fx: 'aura_fire', cd: 5 },
    kunai: { name: 'Kunai Barrage', mult: 0.6, tgt: 'random', hits: 3, fx: 'slash', el: 'none', cd: 2 },
    ash_wave: { name: 'Ash Wave', mult: 1.05, tgt: 'enemies', fx: 'flamewave', el: 'fire', st: [['burn', .5, 3]], cd: 3 },
    ash_spear: { name: 'Cinder Spear', mult: 1.7, tgt: 'enemy', fx: 'firepillar', el: 'fire', st: [['burn', .8, 3]], cd: 2 },
    crescent: { name: 'Crescent Gale', mult: 1.4, tgt: 'enemies', fx: 'crescent', el: 'wind', cd: 3 },
    shadow_strike: { name: 'Shadow Strike', mult: 1.6, tgt: 'enemy', fx: 'shadow', el: 'none', nodge: true, cd: 2 },
    iron_fist: { name: 'Iron Fist', mult: 1.5, tgt: 'enemy', fx: 'ironhit', el: 'none', st: [['stun', .25, 1]], cd: 2 },
    iron_skin: { name: 'Iron Skin', tgt: 'self', shield: 0.25, fx: 'ironshield', cd: 4 },
    gendo_quake: { name: 'Proctor\'s Quake', mult: 1.0, tgt: 'enemies', fx: 'quake', el: 'earth', st: [['stun', .2, 1]], cd: 3 },
    gale_slash: { name: 'Gale Slice', mult: 1.1, tgt: 'enemy', fx: 'slash', el: 'wind', crit: .15 },
    spar_hold: { name: 'Feint', tgt: 'self', self: [['evade', 1, 2, 0.4]], fx: 'mist', cd: 4 },
    // co-op raid bosses' signature moves
    grave_stomp: { name: 'Grave Stampede', mult: 1.2, tgt: 'enemies', fx: 'quake', el: 'earth', st: [['stun', .2, 1]], cd: 3 },
    tidal_maw: { name: 'Tidal Maw', mult: 1.15, tgt: 'enemies', fx: 'wave', el: 'water', st: [['slow', .45, 2]], cd: 3 },
    void_roar: { name: 'Void Roar', mult: 0.85, tgt: 'enemies', fx: 'screech', el: 'lightning', st: [['weaken', .45, 2]], cd: 3 },
    magma_fist: { name: 'Magma Fist', mult: 1.75, tgt: 'enemy', fx: 'firepunch', el: 'fire', st: [['burn', .7, 3]], cd: 2, melee: true },
    // Chapter 2
    frost_fang: { name: 'Frost Fang', mult: 1.25, tgt: 'enemy', fx: 'bite', el: 'water', st: [['slow', .4, 2]], cd: 2 },
    avalanche: { name: 'Avalanche', mult: 0.95, tgt: 'enemies', fx: 'rockslide', el: 'water', st: [['slow', .35, 2]], cd: 3 },
    blizzard: { name: 'Blizzard', mult: 0.85, tgt: 'enemies', fx: 'blizzard', el: 'water', st: [['slow', .35, 2]], cd: 3 },
    ice_kunai: { name: 'Ice Kunai', mult: 0.6, tgt: 'random', hits: 3, fx: 'slash', el: 'water', st: [['slow', .2, 2]], cd: 2 },
    pack_howl: { name: 'Pack Howl', tgt: 'allies', buff: [['power', 1, 3, 0.3]], fx: 'howl', cd: 5 },
    frost_prison: { name: 'Frost Prison', mult: 1.6, tgt: 'enemy', fx: 'bind', el: 'water', st: [['stun', .35, 1]], cd: 3 },
    warden_seal: { name: 'Binding Seal', mult: 1.0, tgt: 'enemy', fx: 'shadow', el: 'none', st: [['weaken', .5, 2]], cd: 2 },
    iai_slash: { name: 'Iai Draw', mult: 1.7, tgt: 'enemy', fx: 'bigslash', el: 'none', crit: .25, cd: 2 },
    moon_dust: { name: 'Moon Dust', mult: 0.7, tgt: 'enemies', fx: 'mist', el: 'self', st: [['slow', .4, 2], ['weaken', .25, 2]], cd: 3 },
    moon_beam: { name: 'Moonbeam', mult: 0.95, tgt: 'enemies', fx: 'thunder', el: 'lightning', st: [['weaken', .3, 2]], cd: 3 },
    warden_guard: { name: 'Sentinel Stance', tgt: 'self', shield: 0.22, self: [['fortify', 1, 2, 0.25]], fx: 'ironshield', cd: 4 },
    crescent_moon: { name: 'Crescent Moon Cut', mult: 1.9, tgt: 'enemy', fx: 'crescent', el: 'wind', crit: .2, cd: 3 },
    mirror_strike: { name: 'Mirror Strike', mult: 1.7, tgt: 'enemy', fx: 'bigslash', el: 'self', crit: .2, cd: 2 },
    mirror_blast: { name: 'Mirror Art', mult: 1.2, tgt: 'enemies', fx: 'storm', el: 'self', cd: 3 },
    mirror_guard: { name: 'Shadow Guard', tgt: 'self', shield: 0.2, self: [['evade', 1, 2, 0.3]], fx: 'clone', cd: 4 },
    glacier_breath: { name: 'Glacier Breath', mult: 1.15, tgt: 'enemies', fx: 'blizzard', el: 'water', st: [['stun', .2, 1], ['slow', .5, 2]], cd: 3 },
    eclipse_wing: { name: 'Eclipse Wing', mult: 1.1, tgt: 'enemies', fx: 'screech', el: 'lightning', st: [['stun', .2, 1], ['weaken', .35, 2]], cd: 3 },
  };

  // ---------- human enemy looks ----------
  const HL: Record<string, LookDef> = {
    bandit: { skin: 2, hair: 'short', hairColor: 'black', eyes: 'brown', cloth: { main: 'olive', pants: 'brown', sash: 'red' }, acc: 'bandana', accColor: 'crimson', weapon: 'kunai' },
    thug: { skin: 3, hair: 'bald', eyes: 'black', cloth: { main: 'brown', pants: 'black', sash: 'red' }, outfitStyle: 'vest', cloth2: 1, acc: 'clothmask', accColor: 'crimson', weapon: 'hammer' },
    chief: { skin: 3, hair: 'messy', hairColor: 'red', eyes: 'gold', cloth: { main: 'crimson', pants: 'black', sash: 'yellow' }, acc: 'bandana', accColor: 'black', back: 'cape', weapon: 'nodachi', outfitStyle: 'armor' },
    smuggler: { skin: 1, hair: 'short', hairColor: 'brown', eyes: 'grey', cloth: { main: 'teal', pants: 'black', sash: 'tan' }, acc: 'strawhat', weapon: 'harpoon' },
    brine: { skin: 4, hair: 'long', hairColor: 'white', eyes: 'teal', cloth: { main: 'navy', pants: 'teal', sash: 'yellow' }, acc: 'beard', back: 'gourd', weapon: 'harpoon', outfitStyle: 'coat' },
    rogue: { skin: 1, hair: 'spiky', hairColor: 'black', eyes: 'red', cloth: { main: 'black', pants: 'black', sash: 'purple' }, acc: 'clothmask', accColor: 'black', back: 'sword', weapon: 'sai' },
    veil: { skin: 1, hair: 'hood', hoodColor: 'grey', acc: 'veilmask', eyes: 'red', cloth: { main: 'grey', pants: 'black', sash: 'black' }, weapon: 'kama' },
    crow: { skin: 1, hair: 'hood', hoodColor: 'black', acc: 'veilmask', eyes: 'red', cloth: { main: 'black', pants: 'black', sash: 'crimson' }, back: 'wings', weapon: 'claws' },
    shrike: { skin: 1, hair: 'hood', hoodColor: 'navy', acc: 'veilmask', eyes: 'red', cloth: { main: 'navy', pants: 'black', sash: 'white' }, outfitStyle: 'armor', weapon: 'nodachi' },
    ashmask: { skin: 1, hair: 'hood', hoodColor: 'maroon', acc: 'ashmask', eyes: 'red', cloth: { main: 'maroon', pants: 'black', sash: 'orange' }, back: 'cape', redColor: '#ff6a2a', weapon: 'sword', weaponColor: ['#ff9a5a', '#c04a1a'] },
    leader: { skin: 1, hair: 'hood', hoodColor: 'white', acc: 'veilmask', eyes: 'grey', cloth: { main: 'white', pants: 'grey', sash: 'teal' }, back: 'cape', redColor: '#2c9690', weapon: 'sword' },
    candidate1: { skin: 0, hair: 'buns', hairColor: 'red', eyes: 'green', style: 1, cloth: { main: 'crimson', pants: 'black', sash: 'yellow' }, band: true, bandColor: 'crimson', weapon: 'fan' },
    candidate2: { skin: 2, hair: 'spiky', hairColor: 'green', eyes: 'brown', cloth: { main: 'forest', pants: 'brown', sash: 'tan' }, band: true, bandColor: 'forest', weapon: 'kama' },
    candidate3: { skin: 1, hair: 'bob', hairColor: 'purple', eyes: 'purple', style: 1, cloth: { main: 'navy', pants: 'white', sash: 'purple' }, band: true, bandColor: 'navy', weapon: 'sai' },
    hermit: { skin: 1, hair: 'long', hairColor: 'silver', eyes: 'purple', cloth: { main: 'black', pants: 'black', sash: 'purple' }, acc: 'strawhat', outfitStyle: 'robe', weapon: 'staff' },
    monk: { skin: 3, hair: 'bald', eyes: 'brown', cloth: { main: 'orange', pants: 'orange', sash: 'maroon' }, outfitStyle: 'robe', weapon: 'staff' },
    // Chapter 2
    rimeblade: { skin: 1, hair: 'hood', hoodColor: 'white', acc: 'veilmask', eyes: 'red', cloth: { main: 'white', pants: 'grey', sash: 'sky' }, weapon: 'kama' },
    zealot: { skin: 2, hair: 'hood', hoodColor: 'maroon', acc: 'veilmask', eyes: 'red', cloth: { main: 'black', pants: 'black', sash: 'orange' }, weapon: 'sai' },
    hoarfrost: { skin: 0, hair: 'hood', hoodColor: 'sky', acc: 'veilmask', eyes: 'teal', cloth: { main: 'white', pants: 'sky', sash: 'navy' }, back: 'cape', redColor: '#7fe0ff', outfitStyle: 'coat', weapon: 'fan', weaponColor: ['#d8f4ff', '#6ab8e0'] },
    warden: { skin: 1, hair: 'short', hairColor: 'black', eyes: 'grey', cloth: { main: 'white', pants: 'grey', sash: 'yellow' }, outfitStyle: 'armor', acc: 'foxmask', weapon: 'harpoon' },
    kaguro: { skin: 2, hair: 'long', hairColor: 'black', eyes: 'gold', cloth: { main: 'black', pants: 'white', sash: 'yellow' }, outfitStyle: 'armor', back: 'cape', redColor: '#e6c444', acc2: 'eyepatch', weapon: 'sword', weaponColor: ['#fff0b0', '#b09628'] },
    tsubaki: { skin: 0, hair: 'long', hairColor: 'black', eyes: 'grey', style: 1, cloth: { main: 'white', pants: 'white', sash: 'crimson' }, outfitStyle: 'robe', acc: 'clothmask', accColor: 'crimson', weapon: 'tanto', weaponColor: ['#ff8a9a', '#a01030'] },
    samurai: { skin: 4, hair: 'topknot', hairColor: 'silver', eyes: 'grey', cloth: { main: 'grey', pants: 'black', sash: 'crimson' }, outfitStyle: 'armor', acc: 'clothmask', accColor: 'black', weapon: 'nodachi' },
  };

  // ---------- enemies ----------
  // m: stat multipliers; tame: pet id; adds: reinforcement {at, ids, line}
  type EnemyExtra = Omit<EnemyDef, 'id' | 'name' | 'el' | 'sprite' | 'm' | 'skills'>;
  const E = (id: string, name: string, el: string, sprite: EnemyDef['sprite'], m: Mults, skills: string[], o: EnemyExtra = {}): EnemyDef => Object.assign({ id, name, el, sprite, m, skills }, o);
  const C = (sp: string) => ({ c: sp }), Hu = (look: LookDef) => ({ h: look });
  const ENEMIES: Record<string, EnemyDef> = {};
  [
    E('dummy', 'Training Dummy', 'none', C('dummy'), { hp: 0.8, pow: 0.4, def: 0.5, agi: 0.6 }, ['hit'], { xp: 0.6, gold: 0.3 }),
    // Bamboo Grove
    E('wild_boar', 'Wild Boar', 'earth', C('wild_boar'), { hp: 1.2, pow: 1.0, def: 1.1, agi: 0.8 }, ['bite', 'charge']),
    E('bamboo_viper', 'Bamboo Viper', 'wind', C('bamboo_viper'), { hp: 0.85, pow: 1.0, def: 0.8, agi: 1.25 }, ['bite', 'venom']),
    E('forest_bandit', 'Forest Bandit', 'fire', Hu(HL.bandit), { hp: 1.0, pow: 1.05, def: 0.95, agi: 1.05 }, ['slash', 'firebomb', 'smoke'], { gold: 1.4 }),
    E('bandit_thug', 'Bandit Brute', 'earth', Hu(HL.thug), { hp: 1.35, pow: 1.1, def: 1.2, agi: 0.8 }, ['slash', 'slam'], { gold: 1.4 }),
    E('w_mossfrog', 'Wild Mossfrog', 'earth', C('mossfrog'), { hp: 0.9, pow: 0.85, def: 1.0, agi: 0.8 }, ['bite', 'croak'], { tame: 'mossfrog' }),
    E('w_ember_kit', 'Wild Ember Kit', 'fire', C('ember_kit'), { hp: 0.8, pow: 1.0, def: 0.85, agi: 1.15 }, ['bite', 'flame'], { tame: 'ember_kit' }),
    E('w_gale_fox', 'Wild Gale Fox', 'wind', C('gale_fox'), { hp: 0.95, pow: 1.1, def: 0.9, agi: 1.4 }, ['bite', 'windcut', 'gust'], { tame: 'gale_fox', xp: 1.5 }),
    E('w_jade_tanuki', 'Wild Jade Tanuki', 'earth', C('jade_tanuki'), { hp: 1.2, pow: 0.95, def: 1.15, agi: 0.95 }, ['bite', 'smoke', 'slam'], { tame: 'jade_tanuki', xp: 1.5, gold: 3 }),
    E('elder_tusk', 'Elder Tusk', 'earth', C('elder_tusk'), { hp: 4.2, pow: 1.25, def: 1.3, agi: 0.8 }, ['bite', 'charge', 'quake'], { boss: true, scale: 4, xp: 4, gold: 4 }),
    E('bandit_chief', 'Chief Redband', 'fire', Hu(HL.chief), { hp: 5.2, pow: 1.45, def: 1.2, agi: 1.0 }, ['slash', 'firebomb', 'rally', 'flame'], { boss: true, scale: 3, xp: 4, gold: 6, adds: { at: 0.5, ids: ['forest_bandit', 'bandit_thug'], line: 'Boys! Get out here and earn your rice!' } }),
    // Misty Marsh
    E('marsh_toad', 'Marsh Toad', 'water', C('marsh_toad'), { hp: 1.3, pow: 0.95, def: 1.1, agi: 0.75 }, ['bite', 'croak', 'splash']),
    E('mist_wraith', 'Mist Wraith', 'water', C('mist_wraith'), { hp: 0.9, pow: 1.1, def: 0.8, agi: 1.15 }, ['chill', 'wail']),
    E('smuggler', 'Smuggler', 'water', Hu(HL.smuggler), { hp: 1.05, pow: 1.05, def: 1.0, agi: 1.0 }, ['slash', 'splash', 'kunai'], { gold: 1.5 }),
    E('w_puddle_newt', 'Wild Puddle Newt', 'water', C('puddle_newt'), { hp: 0.85, pow: 0.9, def: 0.9, agi: 1.0 }, ['bite', 'splash'], { tame: 'puddle_newt' }),
    E('w_mist_crane', 'Wild Mist Crane', 'wind', C('mist_crane'), { hp: 0.95, pow: 1.0, def: 0.9, agi: 1.2 }, ['windcut', 'gust'], { tame: 'mist_crane', xp: 1.2 }),
    E('w_shock_eel', 'Wild Shock Eel', 'lightning', C('shock_eel'), { hp: 0.95, pow: 1.1, def: 0.9, agi: 1.05 }, ['zap', 'bite'], { tame: 'shock_eel', xp: 1.2 }),
    E('bog_king', 'The Bog King', 'water', C('bog_king'), { hp: 5.8, pow: 1.4, def: 1.25, agi: 0.75 }, ['bite', 'croak', 'splash', 'heal_self'], { boss: true, scale: 4, xp: 4.5, gold: 5, adds: { at: 0.5, ids: ['marsh_toad', 'marsh_toad'], line: 'GRRROOOAAK!' } }),
    E('old_brine', 'Old Brine', 'water', Hu(HL.brine), { hp: 4.5, pow: 1.25, def: 1.15, agi: 0.95 }, ['slash', 'splash', 'kunai', 'heal_self'], { boss: true, scale: 3, xp: 4, gold: 6, adds: { at: 0.5, ids: ['smuggler', 'smuggler'], line: 'Lads! Pull these brats into the mud!' } }),
    // Echo Caverns
    E('w_echo_bat', 'Wild Echo Bat', 'wind', C('echo_bat'), { hp: 0.85, pow: 1.0, def: 0.85, agi: 1.3 }, ['bite', 'screech'], { tame: 'echo_bat' }),
    E('w_crystal_beetle', 'Wild Crystal Beetle', 'earth', C('crystal_beetle'), { hp: 1.2, pow: 0.95, def: 1.35, agi: 0.8 }, ['bite', 'harden'], { tame: 'crystal_beetle', xp: 1.2 }),
    E('rock_golem', 'Rock Golem', 'earth', C('rock_golem'), { hp: 1.5, pow: 1.1, def: 1.4, agi: 0.6 }, ['slam', 'harden']),
    E('cave_bear', 'Cave Bear', 'earth', C('cave_bear'), { hp: 1.4, pow: 1.2, def: 1.0, agi: 0.85 }, ['maul', 'bite']),
    E('spark_wisp', 'Spark Wisp', 'lightning', C('spark_wisp'), { hp: 0.8, pow: 1.15, def: 0.8, agi: 1.3 }, ['zap', 'thunder']),
    E('rogue_ninja', 'Rogue Ninja', 'lightning', Hu(HL.rogue), { hp: 1.05, pow: 1.15, def: 0.95, agi: 1.2 }, ['slash', 'zap', 'kunai', 'smoke'], { gold: 1.5 }),
    E('cavern_guardian', 'Cavern Guardian', 'earth', C('cavern_guardian'), { hp: 5.0, pow: 1.3, def: 1.5, agi: 0.65 }, ['slam', 'quake', 'harden'], { boss: true, scale: 4, xp: 4.5, gold: 5 }),
    E('crystal_titan', 'Crystal Titan', 'water', C('crystal_titan'), { hp: 5.2, pow: 1.3, def: 1.4, agi: 0.7 }, ['slam', 'chill', 'quake', 'harden'], { boss: true, scale: 4, xp: 5, gold: 6, adds: { at: 0.45, ids: ['w_crystal_beetle', 'spark_wisp'], line: 'The crystals hum... something is waking up!' } }),
    E('thunderhide', 'Thunderhide', 'lightning', C('thunderhide'), { hp: 6.0, pow: 1.5, def: 1.2, agi: 0.95 }, ['maul', 'thunder', 'zap'], { boss: true, scale: 4, xp: 5, gold: 6 }),
    // Ashen Ridge
    E('w_cinder_sala', 'Wild Cinder Salamander', 'fire', C('cinder_sala'), { hp: 1.0, pow: 1.1, def: 1.0, agi: 0.95 }, ['bite', 'flame'], { tame: 'cinder_sala' }),
    E('w_ash_hawk', 'Wild Ash Hawk', 'fire', C('ash_hawk'), { hp: 0.9, pow: 1.2, def: 0.85, agi: 1.3 }, ['bite', 'eruption'], { tame: 'ash_hawk', xp: 1.2 }),
    E('w_storm_lynx', 'Wild Storm Lynx', 'lightning', C('storm_lynx'), { hp: 1.05, pow: 1.25, def: 1.0, agi: 1.35 }, ['bite', 'zap', 'thunder'], { tame: 'storm_lynx', xp: 1.6 }),
    E('ash_golem', 'Ash Golem', 'fire', C('ash_golem'), { hp: 1.5, pow: 1.15, def: 1.35, agi: 0.6 }, ['slam', 'eruption']),
    E('ash_boar', 'Ash Boar', 'fire', C('ash_boar'), { hp: 1.25, pow: 1.15, def: 1.1, agi: 0.85 }, ['charge', 'flame']),
    E('ember_wisp', 'Ember Wisp', 'fire', C('ember_wisp'), { hp: 0.8, pow: 1.2, def: 0.8, agi: 1.25 }, ['flame', 'eruption']),
    E('veil_scout', 'Veil Scout', 'wind', Hu(HL.veil), { hp: 1.0, pow: 1.1, def: 1.0, agi: 1.2 }, ['windcut', 'kunai', 'smoke'], { gold: 1.5 }),
    E('veil_captain', 'Captain Shrike', 'wind', Hu(HL.shrike), { hp: 5.0, pow: 1.35, def: 1.25, agi: 1.15 }, ['windcut', 'gust', 'kunai', 'rally'], { boss: true, scale: 3, xp: 5, gold: 7, adds: { at: 0.5, ids: ['veil_scout', 'veil_scout'], line: 'Veil! To me! Nobody leaves this ridge!' } }),
    E('iron_monk', 'The Iron Monk', 'earth', Hu(HL.monk), { hp: 6.8, pow: 1.55, def: 1.6, agi: 0.9 }, ['iron_fist', 'iron_skin', 'quake', 'heal_self'], { boss: true, scale: 3, xp: 6, gold: 8,
      rage: { at: 30, line: 'My patience is stone... but even stone breaks. NO MORE MERCY!' } }),
    // co-op raid bosses: one per region, unlocked when the host beats that region's boss
    E('raid_gravetusk', 'Gravetusk', 'earth', C('gravetusk'), { hp: 11, pow: 1.5, def: 1.3, agi: 0.85 }, ['charge', 'grave_stomp', 'bite', 'rally'], { boss: true, raid: true, scale: 4, xp: 7, gold: 8,
      adds: { at: 0.66, ids: ['wild_boar', 'wild_boar'], line: 'The ground splits. More tusks burst out of the bamboo!', at2: 0.33, ids2: ['bamboo_viper', 'wild_boar'], line2: 'SKREEEEE!' } }),
    E('raid_drowned_king', 'The Drowned King', 'water', C('drowned_king'), { hp: 11.5, pow: 1.5, def: 1.3, agi: 0.75 }, ['bite', 'tidal_maw', 'croak', 'heal_self'], { boss: true, raid: true, scale: 4, xp: 7, gold: 8,
      adds: { at: 0.66, ids: ['marsh_toad', 'mist_wraith'], line: 'The black water bubbles. Something rises with him…', at2: 0.33, ids2: ['marsh_toad', 'marsh_toad'], line2: 'GRRRBLLLOOOAAK!' } }),
    E('raid_voidhide', 'Voidhide', 'lightning', C('voidhide'), { hp: 12, pow: 1.6, def: 1.25, agi: 0.95 }, ['maul', 'thunder', 'void_roar', 'zap'], { boss: true, raid: true, scale: 4, xp: 7.5, gold: 9,
      adds: { at: 0.66, ids: ['spark_wisp', 'spark_wisp'], line: 'Violet sparks crawl out of the cave walls!', at2: 0.33, ids2: ['cave_bear', 'spark_wisp'], line2: 'The whole cavern roars with it!' } }),
    E('raid_cinder_colossus', 'Cinder Colossus', 'fire', C('cinder_colossus'), { hp: 12.5, pow: 1.6, def: 1.5, agi: 0.65 }, ['slam', 'magma_fist', 'ash_wave', 'harden'], { boss: true, raid: true, scale: 4, xp: 8, gold: 10,
      adds: { at: 0.66, ids: ['ember_wisp', 'ash_golem'], line: 'Magma pours from its chest and takes shape!', at2: 0.33, ids2: ['ember_wisp', 'ember_wisp'], line2: 'The ridge itself is burning!' } }),
    // Village / shrine / story
    E('seal_wisp', 'Seal Wisp', 'none', C('seal_wisp'), { hp: 0.9, pow: 1.1, def: 0.9, agi: 1.15 }, ['shadowbolt', 'drain']),
    E('veil_crow', 'Crow of the Veil', 'wind', Hu(HL.crow), { hp: 5.0, pow: 1.3, def: 1.15, agi: 1.3 }, ['windcut', 'kunai', 'gust', 'smoke'], { boss: true, scale: 3, xp: 5, gold: 6, adds: { at: 0.5, ids: ['veil_scout', 'veil_scout'], line: 'Scouts! Cover me!' } }),
    E('daichi_rival', 'Daichi', 'earth', Hu(ALLIES.daichi.look), { hp: 2.4, pow: 1.0, def: 1.2, agi: 0.9 }, ['slash', 'slam', 'harden'], { boss: true, scale: 2, xp: 2.5, gold: 1 }),
    E('ren_spar', 'Sensei Ren', 'wind', Hu(ALLIES.ren.look), { hp: 4.0, pow: 0.9, def: 1.3, agi: 1.4 }, ['gale_slash', 'crescent', 'spar_hold'], { boss: true, scale: 2, xp: 3, gold: 1, yieldAt: 0.45 }),
    E('hermit', 'The Hermit', 'none', Hu(HL.hermit), { hp: 4.5, pow: 1.3, def: 1.1, agi: 1.4 }, ['shadow_strike', 'shadowbolt', 'smoke'], { boss: true, scale: 2, xp: 4, gold: 2, adds: { at: 0.5, ids: ['hermit_clone', 'hermit_clone'], line: 'Which of us is real, child?' } }),
    E('hermit_clone', 'Shadow Clone', 'none', Hu(Object.assign({}, HL.hermit, { cloth: { main: 'purple', pants: 'black', sash: 'black' } })), { hp: 0.6, pow: 1.0, def: 0.7, agi: 1.3 }, ['shadow_strike'], { xp: 0.3, gold: 0 }),
    // Exam
    E('cand_fire', 'Candidate Hotaru', 'fire', Hu(HL.candidate1), { hp: 1.3, pow: 1.15, def: 1.0, agi: 1.1 }, ['flame', 'firebomb', 'slash'], { xp: 1.3 }),
    E('cand_earth', 'Candidate Gonta', 'earth', Hu(HL.candidate2), { hp: 1.5, pow: 1.1, def: 1.2, agi: 0.9 }, ['slam', 'harden', 'quake'], { xp: 1.3 }),
    E('cand_water', 'Candidate Shizuku', 'water', Hu(HL.candidate3), { hp: 1.25, pow: 1.1, def: 1.0, agi: 1.15 }, ['splash', 'chill', 'heal_self'], { xp: 1.3 }),
    E('ash_mask', 'Ash Mask', 'fire', Hu(HL.ashmask), { hp: 6.3, pow: 1.38, def: 1.3, agi: 1.2 }, ['ash_spear', 'ash_wave', 'kunai', 'rally'], { boss: true, scale: 3, xp: 8, gold: 10,
      adds: { at: 0.6, ids: ['veil_scout', 'veil_scout'], line: 'Veil, cut them down!', at2: 0.3, ids2: ['veil_scout', 'ember_wisp'], line2: 'You fight well... for a lamb of the Elder!' } }),
    // Frostveil Peaks (Chapter 2)
    E('frost_wolf', 'Frost Wolf', 'water', C('frost_wolf'), { hp: 1.1, pow: 1.15, def: 0.95, agi: 1.3 }, ['bite', 'frost_fang', 'pack_howl']),
    E('peak_yeti', 'Peak Yeti', 'earth', C('peak_yeti'), { hp: 1.55, pow: 1.2, def: 1.25, agi: 0.7 }, ['maul', 'avalanche', 'harden']),
    E('ice_wisp', 'Ice Wisp', 'water', C('ice_wisp'), { hp: 0.85, pow: 1.2, def: 0.85, agi: 1.25 }, ['chill', 'blizzard']),
    E('veil_rimeblade', 'Veil Rimeblade', 'wind', Hu(HL.rimeblade), { hp: 1.1, pow: 1.2, def: 1.0, agi: 1.25 }, ['windcut', 'ice_kunai', 'smoke'], { gold: 1.5 }),
    E('moon_warden', 'Moon Warden', 'lightning', Hu(HL.warden), { hp: 1.25, pow: 1.15, def: 1.2, agi: 1.0 }, ['slash', 'zap', 'warden_seal'], { gold: 1.5 }),
    E('w_frost_pup', 'Wild Frost Pup', 'water', C('frost_pup'), { hp: 0.9, pow: 1.0, def: 0.9, agi: 1.2 }, ['bite', 'chill'], { tame: 'frost_pup', xp: 1.2 }),
    E('w_snow_owl', 'Wild Snow Owl', 'wind', C('snow_owl'), { hp: 0.9, pow: 1.0, def: 0.85, agi: 1.3 }, ['windcut', 'gust'], { tame: 'snow_owl' }),
    E('rimefang', 'Rimefang', 'water', C('rimefang'), { hp: 6.2, pow: 1.5, def: 1.3, agi: 1.2 }, ['bite', 'frost_fang', 'blizzard', 'pack_howl'], { boss: true, scale: 4, xp: 5.5, gold: 7,
      adds: { at: 0.5, ids: ['frost_wolf', 'frost_wolf'], line: 'AROOOOOOO!' }, rage: { at: 34, line: 'The wind goes silent. Rimefang\'s eyes burn white...' } }),
    E('hoarfrost', 'Hoarfrost', 'water', Hu(HL.hoarfrost), { hp: 7.2, pow: 1.5, def: 1.3, agi: 1.2 }, ['ice_kunai', 'blizzard', 'frost_prison', 'smoke'], { boss: true, scale: 3, xp: 7, gold: 9,
      adds: { at: 0.55, ids: ['veil_rimeblade', 'ice_wisp'], line: 'Rimeblades! Hold them while I finish the pillar!', at2: 0.25, ids2: ['veil_rimeblade', 'veil_rimeblade'], line2: 'You don\'t even know what you\'re protecting!' }, rage: { at: 36, line: 'Enough! The pillar falls, with or without me!' } }),
    E('warden_kaguro', 'Warden Kaguro', 'lightning', Hu(HL.kaguro), { hp: 7.0, pow: 1.5, def: 1.35, agi: 1.15 }, ['slash', 'thunder', 'warden_seal', 'rally'], { boss: true, scale: 3, xp: 7, gold: 9,
      adds: { at: 0.5, ids: ['moon_warden', 'moon_warden'], line: 'Wardens! The Elder wants the child unharmed. The rest, I don\'t care.' } }),
    // Moonfall Ruins (Chapter 2)
    E('stone_sentinel', 'Stone Sentinel', 'earth', C('stone_sentinel'), { hp: 1.6, pow: 1.15, def: 1.45, agi: 0.6 }, ['slam', 'quake', 'warden_guard']),
    E('fallen_samurai', 'Fallen Samurai', 'wind', Hu(HL.samurai), { hp: 1.2, pow: 1.3, def: 1.1, agi: 1.15 }, ['slash', 'iai_slash', 'spar_hold'], { gold: 1.6 }),
    E('moon_moth', 'Moon Moth', 'wind', C('moon_moth'), { hp: 0.95, pow: 1.15, def: 0.9, agi: 1.3 }, ['screech', 'moon_dust']),
    E('veil_zealot', 'Veil Zealot', 'fire', Hu(HL.zealot), { hp: 1.1, pow: 1.25, def: 1.0, agi: 1.15 }, ['slash', 'firebomb', 'kunai'], { gold: 1.6 }),
    E('w_moon_moth', 'Wild Moon Moth', 'wind', C('moon_moth'), { hp: 0.9, pow: 1.0, def: 0.9, agi: 1.25 }, ['screech', 'heal_self'], { tame: 'moon_moth', xp: 1.3 }),
    E('w_stone_komainu', 'Wild Stone Komainu', 'earth', C('stone_komainu'), { hp: 1.3, pow: 1.0, def: 1.4, agi: 0.8 }, ['bite', 'harden', 'slam'], { tame: 'stone_komainu', xp: 1.6, gold: 2 }),
    E('forgotten_warden', 'The Forgotten Warden', 'earth', C('forgotten_warden'), { hp: 7.0, pow: 1.55, def: 1.6, agi: 0.7 }, ['slam', 'quake', 'moon_beam', 'warden_guard'], { boss: true, scale: 4, xp: 6, gold: 8,
      adds: { at: 0.5, ids: ['stone_sentinel', 'moon_moth'], line: 'The ruins shake. Old stone wakes to defend its master.' }, rage: { at: 34, line: 'THE MOON... FORGETS... NOTHING.' } }),
    E('the_crescent', 'The Crescent', 'wind', Hu(HL.leader), { hp: 7.6, pow: 1.5, def: 1.35, agi: 1.45 }, ['crescent_moon', 'crescent', 'gale_slash', 'spar_hold'], { boss: true, scale: 3, xp: 8, gold: 6, yieldAt: 0.3 }),
    E('shadow_self', 'Your Shadow', 'none', Hu(HL.rogue), { hp: 7.0, pow: 1.5, def: 1.3, agi: 1.3 }, ['mirror_strike', 'mirror_blast', 'mirror_guard', 'drain'], { boss: true, scale: 3, xp: 10, gold: 10,
      rage: { at: 32, line: 'You can\'t win against yourself. But I can.' } }),
    // Chapter 2 hidden quests
    E('lotus_keeper', 'Sister Tsubaki', 'fire', Hu(HL.tsubaki), { hp: 3.6, pow: 1.3, def: 1.1, agi: 1.35 }, ['ash_spear', 'slash', 'drain', 'spar_hold'], { boss: true, scale: 2, xp: 5, gold: 3 }),
    E('grove_spirit', 'Grove Spirit', 'wind', C('grove_spirit'), { hp: 3.8, pow: 1.25, def: 1.15, agi: 1.2 }, ['bite', 'windcut', 'gust', 'heal_self'], { boss: true, scale: 4, xp: 5, gold: 3, rage: { at: 30, line: 'The grove holds its breath. The spirit\'s light turns fierce.' } }),
    // Chapter 2 co-op raids
    E('raid_glacier_wyrm', 'Glacier Wyrm', 'water', C('glacier_wyrm'), { hp: 13, pow: 1.65, def: 1.4, agi: 0.85 }, ['bite', 'glacier_breath', 'frost_fang', 'harden'], { boss: true, raid: true, scale: 4, xp: 8.5, gold: 11,
      adds: { at: 0.66, ids: ['ice_wisp', 'frost_wolf'], line: 'The glacier cracks open. Things crawl out of the ice!', at2: 0.33, ids2: ['frost_wolf', 'frost_wolf'], line2: 'The whole peak howls!' } }),
    E('raid_eclipse_moth', 'Eclipse Moth', 'lightning', C('eclipse_moth'), { hp: 13.5, pow: 1.7, def: 1.35, agi: 1.0 }, ['eclipse_wing', 'thunder', 'moon_dust', 'heal_self'], { boss: true, raid: true, scale: 4, xp: 9, gold: 12,
      adds: { at: 0.66, ids: ['moon_moth', 'moon_moth'], line: 'Its wings blot out the moon. The swarm answers!', at2: 0.33, ids2: ['stone_sentinel', 'moon_moth'], line2: 'The ruins themselves rise against you!' } }),
    E('w_moon_hare', 'Moon Hare', 'water', C('moon_hare'), { hp: 1.2, pow: 1.1, def: 1.0, agi: 1.6 }, ['bite', 'chill', 'heal_self'], { tame: 'moon_hare', xp: 3, gold: 3, rareTame: true }),
  ].forEach(e => ENEMIES[e.id] = e);

  // ---------- weapons ----------
  const WEAPONS: Record<string, WeaponDef> = {
    training_kunai: { name: 'Training Kunai', shape: 'kunai', dmg: 3, lvl: 1, price: 0, rarity: 'common', desc: 'Blunt, but yours.' },
    iron_kunai: { name: 'Iron Kunai', shape: 'kunai', dmg: 6, lvl: 3, price: 120, rarity: 'common' },
    bamboo_bo: { name: 'Bamboo Bo', shape: 'staff', dmg: 9, lvl: 6, price: 300, rarity: 'common' },
    steel_tanto: { name: 'Steel Tanto', shape: 'tanto', dmg: 13, lvl: 10, price: 600, rarity: 'common' },
    twin_sai: { name: 'Twin Sai', shape: 'sai', dmg: 17, lvl: 14, price: 950, rarity: 'common' },
    kusarigama: { name: 'Kusarigama', shape: 'kama', dmg: 22, lvl: 18, price: 1400, rarity: 'uncommon', fx: { slow: 0.12 }, desc: '12% chance to Slow on Strike.' },
    ninjato: { name: 'Ninjato', shape: 'sword', dmg: 27, lvl: 22, price: 2000, rarity: 'common' },
    storm_fans: { name: 'Storm Fans', shape: 'fan', dmg: 31, lvl: 26, price: 2800, rarity: 'uncommon', boost: { wind: 0.1 }, color: ['#7be0a8', '#3a9a6a'], desc: '+10% Wind jutsu damage.' },
    nodachi: { name: 'Nodachi', shape: 'nodachi', dmg: 37, lvl: 30, price: 3600, rarity: 'common' },
    kamaitachi: { name: 'Kamaitachi Claws', shape: 'claws', dmg: 43, lvl: 34, price: 4600, rarity: 'uncommon', crit: 0.05, desc: '+5% crit chance.' },
    // drops & rewards
    viper_fang: { name: 'Viper Fang', shape: 'tanto', dmg: 14, lvl: 8, rarity: 'rare', fx: { poison: 0.2 }, color: ['#9ad84a', '#4a8a24'], desc: '20% chance to Poison on Strike.' },
    redband_blade: { name: 'Redband Nodachi', shape: 'nodachi', dmg: 18, lvl: 10, rarity: 'rare', boost: { fire: 0.1 }, color: ['#ff9a6a', '#c04a2a'], desc: '+10% Fire jutsu damage.' },
    marsh_harpoon: { name: 'Marsh Harpoon', shape: 'harpoon', dmg: 25, lvl: 16, rarity: 'rare', boost: { water: 0.1 }, color: ['#8ad8ff', '#3a80b0'], desc: '+10% Water jutsu damage.' },
    geode_hammer: { name: 'Geode Hammer', shape: 'hammer', dmg: 33, lvl: 24, rarity: 'rare', fx: { stun: 0.15 }, color: ['#9ac8ff', '#4a6490'], desc: '15% chance to Stun on Strike.' },
    thunder_claws: { name: 'Thunderhide Claws', shape: 'claws', dmg: 36, lvl: 28, rarity: 'rare', boost: { lightning: 0.1 }, color: ['#ffe14d', '#b09628'], desc: '+10% Lightning jutsu damage.' },
    cinder_blade: { name: 'Cinder Blade', shape: 'sword', dmg: 42, lvl: 32, rarity: 'rare', fx: { burn: 0.2 }, boost: { fire: 0.1 }, color: ['#ff7a3a', '#a0321c'], desc: '20% Burn on Strike, +10% Fire damage.' },
    moonlit_tanto: { name: 'Moonlit Tanto', shape: 'tanto', dmg: 40, lvl: 35, rarity: 'epic', crit: 0.08, cpRegen: 4, color: ['#d8d0ff', '#8a7ac8'], desc: 'A gift from Sensei Ren. +8% crit, restores 4 CP each turn.' },
    monk_staff: { name: 'Staff of the Iron Monk', shape: 'staff', dmg: 46, lvl: 36, rarity: 'epic', def: 0.1, color: ['#c8ced8', '#6a7080'], desc: '+10% defense.' },
    adept_blade: { name: 'Adept\'s Blade', shape: 'sword', dmg: 50, lvl: 40, rarity: 'epic', crit: 0.05, color: ['#ffd860', '#b07a1a'], desc: 'Awarded to new Adepts. +5% crit.' },
    // Chapter 2 shop
    glacier_tanto: { name: 'Glacier Tanto', shape: 'tanto', dmg: 55, lvl: 42, price: 6500, rarity: 'common', color: ['#e0f4ff', '#7ab0d8'] },
    moonsteel_sai: { name: 'Moonsteel Sai', shape: 'sai', dmg: 60, lvl: 46, price: 8200, rarity: 'common', color: ['#e8e4ff', '#8a84c0'] },
    wyvern_kama: { name: 'Wyvern Kusarigama', shape: 'kama', dmg: 66, lvl: 50, price: 10500, rarity: 'uncommon', fx: { slow: 0.15 }, desc: '15% chance to Slow on Strike.' },
    starfall_sword: { name: 'Starfall Sword', shape: 'sword', dmg: 72, lvl: 54, price: 13000, rarity: 'uncommon', crit: 0.04, color: ['#fff4d0', '#c0a050'], desc: '+4% crit chance.' },
    dusk_nodachi: { name: 'Dusk Nodachi', shape: 'nodachi', dmg: 78, lvl: 58, price: 16000, rarity: 'common' },
    // Chapter 2 drops & rewards
    rimefang_claws: { name: 'Rimefang Claws', shape: 'claws', dmg: 62, lvl: 46, rarity: 'rare', boost: { water: 0.12 }, fx: { slow: 0.15 }, color: ['#c8f0ff', '#4a90c0'], desc: '+12% Water damage, 15% Slow on Strike.' },
    frost_fan: { name: 'Hoarfrost Fans', shape: 'fan', dmg: 64, lvl: 48, rarity: 'rare', boost: { wind: 0.1, water: 0.1 }, color: ['#d8f4ff', '#6ab8e0'], desc: 'Taken from Hoarfrost. +10% Wind and Water damage.' },
    warden_spear: { name: 'Warden\'s Spear', shape: 'harpoon', dmg: 68, lvl: 52, rarity: 'rare', fx: { stun: 0.12 }, color: ['#fff0b0', '#b09628'], desc: '12% Stun on Strike.' },
    sentinel_maul: { name: 'Sentinel Maul', shape: 'hammer', dmg: 74, lvl: 55, rarity: 'rare', def: 0.08, boost: { earth: 0.1 }, color: ['#c8c4b8', '#6e685e'], desc: '+8% defense, +10% Earth damage.' },
    shadow_edge: { name: 'Shadow\'s Edge', shape: 'sword', dmg: 82, lvl: 60, rarity: 'epic', crit: 0.07, cpRegen: 4, color: ['#d0b0ff', '#4a2a7a'], desc: 'Awarded to new Shadows. +7% crit, restores 4 CP each turn.' },
    // co-op raid exclusives
    gravetusk_fang: { name: 'Gravetusk Fang', shape: 'tanto', dmg: 24, lvl: 15, rarity: 'legendary', fx: { stun: 0.12 }, crit: 0.04, color: ['#d8b0ff', '#6a4a7a'], desc: 'Co-op raid drop. 12% Stun on Strike, +4% crit.' },
    tidebreaker: { name: 'Tidebreaker Hammer', shape: 'hammer', dmg: 34, lvl: 24, rarity: 'legendary', boost: { water: 0.15 }, fx: { slow: 0.2 }, color: ['#7ad8e8', '#1e4a5a'], desc: 'Co-op raid drop. +15% Water damage, 20% Slow on Strike.' },
    voidstorm_claws: { name: 'Voidstorm Claws', shape: 'claws', dmg: 45, lvl: 32, rarity: 'legendary', boost: { lightning: 0.15 }, crit: 0.06, color: ['#b09aff', '#4a2ad0'], desc: 'Co-op raid drop. +15% Lightning damage, +6% crit.' },
    rimeheart: { name: 'Rimeheart Nodachi', shape: 'nodachi', dmg: 72, lvl: 50, rarity: 'legendary', boost: { water: 0.15 }, fx: { slow: 0.25 }, color: ['#e0f8ff', '#3a7ab0'], desc: 'Co-op raid drop. +15% Water damage, 25% Slow on Strike.' },
    eclipse_fans: { name: 'Eclipse Fans', shape: 'fan', dmg: 86, lvl: 60, rarity: 'legendary', boost: { lightning: 0.15 }, crit: 0.06, color: ['#f0e0a0', '#2a2444'], desc: 'Co-op raid drop. +15% Lightning damage, +6% crit.' },
    sunderflame: { name: 'Sunderflame Nodachi', shape: 'nodachi', dmg: 54, lvl: 40, rarity: 'legendary', boost: { fire: 0.15 }, fx: { burn: 0.25 }, color: ['#ffd03a', '#c0401a'], desc: 'Co-op raid drop. +15% Fire damage, 25% Burn on Strike.' },
  };

  // ---------- cosmetics ----------
  const COSMETICS: Record<string, CosmeticDef> = {
    // outfits
    o_custom: { slot: 'outfit', name: 'Academy Gi', custom: true, price: 0 },
    o_ranger: { slot: 'outfit', name: 'Forest Ranger', cloth: { main: 'forest', pants: 'brown', sash: 'tan' }, style: 'vest', vest: 'olive', price: 400 },
    o_night: { slot: 'outfit', name: 'Night Shinobi', cloth: { main: 'black', pants: 'black', sash: 'purple' }, style: 'gi', price: 600 },
    o_crimson: { slot: 'outfit', name: 'Crimson Vest', cloth: { main: 'crimson', pants: 'black', sash: 'yellow' }, style: 'vest', vest: 'maroon', price: 700 },
    o_tide: { slot: 'outfit', name: 'Tide Robe', cloth: { main: 'sky', pants: 'white', sash: 'navy' }, style: 'robe', price: 900 },
    o_storm: { slot: 'outfit', name: 'Storm Coat', cloth: { main: 'grey', pants: 'black', sash: 'yellow' }, style: 'coat', price: 1200 },
    o_stone: { slot: 'outfit', name: 'Stone Armor', cloth: { main: 'brown', pants: 'black', sash: 'grey' }, style: 'armor', price: 1500 },
    o_sakura: { slot: 'outfit', name: 'Sakura Kimono', cloth: { main: 'pink', pants: 'white', sash: 'crimson' }, style: 'kimono', vest: 'white', price: 1800 },
    o_ash: { slot: 'outfit', name: 'Ash Wanderer', cloth: { main: 'grey', pants: 'maroon', sash: 'orange' }, style: 'coat', price: 2400 },
    o_shadow: { slot: 'outfit', name: 'Shadow Garb', cloth: { main: 'purple', pants: 'black', sash: 'black' }, style: 'coat', drop: true, desc: 'Earned from the Hermit.' },
    o_monk: { slot: 'outfit', name: 'Iron Monk Robes', cloth: { main: 'orange', pants: 'orange', sash: 'maroon' }, style: 'robe', drop: true, desc: 'Earned from the Iron Monk.' },
    o_gravetusk: { slot: 'outfit', name: 'Gravetusk Hide', cloth: { main: 'purple', pants: 'black', sash: 'crimson' }, style: 'armor', drop: true, desc: 'Co-op raid drop: Gravetusk.' },
    o_drowned: { slot: 'outfit', name: 'Drowned Regalia', cloth: { main: 'teal', pants: 'navy', sash: 'sky' }, style: 'robe', drop: true, desc: 'Co-op raid drop: the Drowned King.' },
    o_voidstorm: { slot: 'outfit', name: 'Voidstorm Kimono', cloth: { main: 'black', pants: 'purple', sash: 'yellow' }, style: 'kimono', vest: 'purple', drop: true, desc: 'Co-op raid drop: Voidhide.' },
    o_colossus: { slot: 'outfit', name: 'Colossus Plate', cloth: { main: 'maroon', pants: 'black', sash: 'orange' }, style: 'armor', drop: true, desc: 'Co-op raid drop: the Cinder Colossus.' },
    o_frost: { slot: 'outfit', name: 'Frostveil Cloak', cloth: { main: 'white', pants: 'sky', sash: 'navy' }, style: 'coat', price: 3200 },
    o_moon: { slot: 'outfit', name: 'Moonfall Robe', cloth: { main: 'navy', pants: 'white', sash: 'yellow' }, style: 'robe', price: 3800 },
    o_ronin: { slot: 'outfit', name: 'Ronin Armor', cloth: { main: 'grey', pants: 'black', sash: 'crimson' }, style: 'armor', price: 4500 },
    o_warden: { slot: 'outfit', name: 'Warden Plate', cloth: { main: 'white', pants: 'grey', sash: 'yellow' }, style: 'armor', drop: true, desc: 'Taken from Warden Kaguro.' },
    o_shadowrank: { slot: 'outfit', name: 'Shadow Rank Coat', cloth: { main: 'black', pants: 'black', sash: 'purple' }, style: 'coat', drop: true, desc: 'Worn by those who pass the Shadow Exam.' },
    o_glacier: { slot: 'outfit', name: 'Glacier Scale', cloth: { main: 'sky', pants: 'navy', sash: 'white' }, style: 'armor', drop: true, desc: 'Co-op raid drop: the Glacier Wyrm.' },
    o_eclipse: { slot: 'outfit', name: 'Eclipse Kimono', cloth: { main: 'black', pants: 'navy', sash: 'yellow' }, style: 'kimono', vest: 'navy', drop: true, desc: 'Co-op raid drop: the Eclipse Moth.' },
    o_adept: { slot: 'outfit', name: 'Adept Jacket', cloth: { main: 'navy', pants: 'black', sash: 'yellow' }, style: 'vest', vest: 'forest', drop: true, desc: 'Worn by those who pass the Adept Exam.' },
    // back
    b_none: { slot: 'back', name: 'Nothing', item: 'none', price: 0 },
    b_scroll: { slot: 'back', name: 'Great Scroll', item: 'scroll', price: 300 },
    b_sword: { slot: 'back', name: 'Back Katana', item: 'sword', price: 500 },
    b_basket: { slot: 'back', name: 'Bamboo Basket', item: 'basket', price: 250 },
    b_gourd: { slot: 'back', name: 'Sand Gourd', item: 'gourd', price: 700 },
    b_shuriken: { slot: 'back', name: 'Giant Shuriken', item: 'shuriken', price: 900 },
    b_cape: { slot: 'back', name: 'Red Cape', item: 'cape', price: 1100 },
    b_flag: { slot: 'back', name: 'Clan Banner', item: 'flag', price: 800 },
    b_mothwings: { slot: 'back', name: 'Moth Wings', item: 'wings', drop: true, desc: 'Co-op raid drop: the Eclipse Moth.' },
    b_wings: { slot: 'back', name: 'Crow Wings', item: 'wings', drop: true, desc: 'Dropped by the Crow of the Veil.' },
    // accessories
    a_none: { slot: 'acc', name: 'Nothing', item: 'none', price: 0 },
    a_mask: { slot: 'acc', name: 'Cloth Mask', item: 'clothmask', accColor: 'black', price: 200 },
    a_scarf: { slot: 'acc', name: 'Long Scarf', item: 'scarf', accColor: 'crimson', price: 350 },
    a_goggles: { slot: 'acc', name: 'Goggles', item: 'goggles', price: 300 },
    a_fox: { slot: 'acc', name: 'Fox Mask', item: 'foxmask', price: 600 },
    a_hat: { slot: 'acc', name: 'Straw Hat', item: 'strawhat', price: 450 },
    a_bandana: { slot: 'acc', name: 'Bandana', item: 'bandana', accColor: 'navy', price: 250 },
    a_horns: { slot: 'acc', name: 'Oni Horns', item: 'horns', accColor: 'crimson', price: 1300 },
    a_eyepatch: { slot: 'acc', name: 'Eyepatch', item: 'eyepatch', price: 400 },
    a_frostmask: { slot: 'acc', name: 'Frost Fox Mask', item: 'foxmask', price: 2200 },
    a_samurai: { slot: 'acc', name: 'Ronin Mask', item: 'clothmask', accColor: 'crimson', price: 1800 },
    a_glacierhorns: { slot: 'acc', name: 'Glacier Horns', item: 'horns', accColor: 'sky', drop: true, desc: 'Co-op raid drop: the Glacier Wyrm.' },
    a_crown: { slot: 'acc', name: 'Golden Circlet', item: 'crown', drop: true, desc: 'From the Bog King\'s treasure.' },
    a_gravehorns: { slot: 'acc', name: 'Grave Horns', item: 'horns', accColor: 'purple', drop: true, desc: 'Co-op raid drop: Gravetusk.' },
    a_tidescarf: { slot: 'acc', name: 'Tide Scarf', item: 'scarf', accColor: 'teal', drop: true, desc: 'Co-op raid drop: the Drowned King.' },
    a_stormveil: { slot: 'acc', name: 'Stormveil Mask', item: 'clothmask', accColor: 'purple', drop: true, desc: 'Co-op raid drop: Voidhide.' },
    a_cinderband: { slot: 'acc', name: 'Cinder Band', item: 'bandana', accColor: 'orange', drop: true, desc: 'Co-op raid drop: the Cinder Colossus.' },
  };

  // ---------- items ----------
  const ITEMS: Record<string, ItemDef> = {
    pill: { name: 'Healing Pill', icon: 'pill', price: 30, desc: 'Restore 35% HP to one ally.', battle: true, tgt: 'ally', heal: 0.35 },
    cpill: { name: 'Chakra Pill', icon: 'cpill', price: 35, desc: 'Restore 40% chakra.', battle: true, tgt: 'self', cp: 0.4 },
    tea: { name: 'Cleansing Tea', icon: 'tea', price: 25, desc: 'Remove harmful effects and heal 10%.', battle: true, tgt: 'ally', heal: 0.1, cleanse: true },
    ration: { name: 'Team Ration', icon: 'ration', price: 120, lvl: 12, desc: 'Restore 25% HP to your whole team.', battle: true, tgt: 'allies', heal: 0.25 },
    charm: { name: 'Spirit Charm', icon: 'charm', price: 40, desc: 'Used to tame a weakened wild creature.', tame: 1 },
    mooncharm: { name: 'Moon Charm', icon: 'mooncharm', price: 300, lvl: 18, desc: 'A powerful taming charm: much better odds.', tame: 1.6 },
    shadow_scroll: { name: 'Shadow Scroll', icon: 'scroll', price: 0, key: true, desc: 'A torn scroll covered in shifting ink. Collect 3.' },
  };

  // ---------- regions ----------
  const REGIONS: Record<string, RegionDef> = {
    bamboo: { name: 'Bamboo Grove', lv: [1, 13], bg: 'bamboo', pos: [100, 196], unlock: null,
      pool: [['wild_boar', 3], ['bamboo_viper', 3], ['forest_bandit', 2], ['bandit_thug', 1], ['w_mossfrog', 2], ['w_ember_kit', 2]],
      wild: [['w_mossfrog', 4], ['w_ember_kit', 4], ['w_gale_fox', 1], ['w_jade_tanuki', 0.6]], boss: 'bandit_chief', bossLv: 15,
      desc: 'Endless green stalks that whisper in the wind. Boars, vipers and bandits roam the trails.' },
    marsh: { name: 'Misty Marsh', lv: [12, 22], bg: 'marsh', pos: [258, 212], unlock: 'marsh',
      pool: [['marsh_toad', 3], ['mist_wraith', 2], ['smuggler', 3], ['w_puddle_newt', 2], ['w_shock_eel', 1]],
      wild: [['w_puddle_newt', 4], ['w_mist_crane', 2.5], ['w_shock_eel', 2.5]], boss: 'bog_king', bossLv: 25,
      desc: 'Fog that never lifts. Smugglers use its hidden channels, and something big croaks in the deep water.' },
    caverns: { name: 'Echo Caverns', lv: [20, 31], bg: 'caverns', pos: [336, 100], unlock: 'caverns',
      pool: [['rock_golem', 2], ['cave_bear', 2], ['spark_wisp', 2], ['rogue_ninja', 2], ['w_echo_bat', 2], ['w_crystal_beetle', 1]],
      wild: [['w_echo_bat', 4], ['w_crystal_beetle', 3]], boss: 'thunderhide', bossLv: 34,
      desc: 'Glowing crystal tunnels under the mountains. Every sound returns to you twice.' },
    ridge: { name: 'Ashen Ridge', lv: [30, 40], bg: 'ridge', pos: [426, 150], unlock: 'ridge',
      pool: [['ash_golem', 2], ['ash_boar', 2], ['ember_wisp', 2], ['veil_scout', 3], ['w_cinder_sala', 2]],
      wild: [['w_cinder_sala', 4], ['w_ash_hawk', 3], ['w_storm_lynx', 1]], boss: 'iron_monk', bossLv: 42,
      desc: 'A smoking volcano where ash falls like snow. The Veil has been seen here.' },
    // Chapter 2
    frost: { name: 'Frostveil Peaks', lv: [40, 50], bg: 'frost', pos: [262, 52], unlock: 'frost',
      pool: [['frost_wolf', 3], ['peak_yeti', 2], ['ice_wisp', 2], ['veil_rimeblade', 3], ['w_snow_owl', 2]],
      wild: [['w_snow_owl', 4], ['w_frost_pup', 3]], boss: 'rimefang', bossLv: 52,
      desc: 'White peaks above the clouds, where the wind bites and the snow hides old Veil tracks.' },
    moon: { name: 'Moonfall Ruins', lv: [50, 60], bg: 'moon', pos: [370, 212], unlock: 'moon',
      pool: [['stone_sentinel', 2], ['fallen_samurai', 3], ['moon_moth', 2], ['veil_zealot', 3], ['w_moon_moth', 1]],
      wild: [['w_moon_moth', 4], ['w_stone_komainu', 2]], boss: 'forgotten_warden', bossLv: 62,
      desc: 'A temple city that fell from grace the night the first seal was made. The moon looks closer here.' },
  };

  // ---------- repeatable missions ----------
  const MISSIONS: Record<string, MissionDef[]> = {
    bamboo: [
      { name: 'Boar Trouble', stars: 1, text: 'Wild boars are trampling the rice paddies near the grove.', waves: [['wild_boar', 'wild_boar']] },
      { name: 'Snake in the Grass', stars: 1, text: 'Vipers bit two woodcutters. Clear the trail.', waves: [['bamboo_viper', 'bamboo_viper'], ['bamboo_viper', 'wild_boar']] },
      { name: 'Bandit Toll', stars: 2, text: 'Bandits are charging travelers a "toll". Teach them manners.', waves: [['forest_bandit', 'forest_bandit'], ['forest_bandit', 'bandit_thug']] },
      { name: 'Escort the Herbalist', stars: 2, text: 'Granny Fuki needs moonmint from deep in the grove.', waves: [['bamboo_viper', 'wild_boar'], ['forest_bandit', 'bamboo_viper', 'wild_boar']] },
      { name: 'The Brute\'s Camp', stars: 3, text: 'A bandit camp has grown too bold. Break it up.', waves: [['forest_bandit', 'bandit_thug'], ['bandit_thug', 'forest_bandit', 'forest_bandit'], ['bandit_thug', 'bandit_thug']] },
      { name: 'Stalks and Shadows', stars: 1, text: 'Something is spooking the wildlife. Investigate.', waves: [['w_ember_kit', 'bamboo_viper', 'w_mossfrog']] },
    ],
    marsh: [
      { name: 'Toad Chorus', stars: 1, text: 'The toads are so loud nobody in the ferry house can sleep.', waves: [['marsh_toad', 'marsh_toad']] },
      { name: 'Lights in the Fog', stars: 2, text: 'Wraiths lure travelers off the boardwalk. Stop them.', waves: [['mist_wraith', 'mist_wraith'], ['mist_wraith', 'marsh_toad', 'mist_wraith']] },
      { name: 'Contraband', stars: 2, text: 'Smugglers are moving crates through the channels at night.', waves: [['smuggler', 'smuggler'], ['smuggler', 'smuggler', 'marsh_toad']] },
      { name: 'Ferry Guard', stars: 1, text: 'Protect the ferry as it crosses the deep channel.', waves: [['marsh_toad', 'w_shock_eel'], ['mist_wraith', 'smuggler']] },
      { name: 'The Drowned Shrine', stars: 3, text: 'An old shrine sank into the marsh. Something guards it.', waves: [['mist_wraith', 'mist_wraith', 'smuggler'], ['marsh_toad', 'mist_wraith', 'mist_wraith'], ['smuggler', 'smuggler', 'smuggler']] },
    ],
    caverns: [
      { name: 'Batty', stars: 1, text: 'The miners want their tunnel back from the bats.', waves: [['w_echo_bat', 'w_echo_bat', 'spark_wisp']] },
      { name: 'Living Stone', stars: 2, text: 'Golems have walled off the crystal mine.', waves: [['rock_golem', 'spark_wisp'], ['rock_golem', 'rock_golem']] },
      { name: 'Den of the Bear', stars: 2, text: 'A cave bear is guarding a lost miner\'s pack.', waves: [['cave_bear', 'w_echo_bat'], ['cave_bear', 'cave_bear']] },
      { name: 'Rogue Hunt', stars: 2, text: 'Rogue ninjas hide in the tunnels. Bring them out.', waves: [['rogue_ninja', 'rogue_ninja'], ['rogue_ninja', 'spark_wisp', 'rogue_ninja']] },
      { name: 'Into the Deep Vein', stars: 3, text: 'Map the deepest vein. Expect resistance.', waves: [['spark_wisp', 'spark_wisp', 'rock_golem'], ['cave_bear', 'rogue_ninja', 'w_crystal_beetle'], ['rock_golem', 'rogue_ninja', 'rogue_ninja']] },
    ],
    ridge: [
      { name: 'Embers', stars: 1, text: 'Ember wisps are setting the dry slopes on fire.', waves: [['ember_wisp', 'ember_wisp', 'w_cinder_sala']] },
      { name: 'Ashen Stampede', stars: 2, text: 'Ash boars are stampeding toward the hot springs.', waves: [['ash_boar', 'ash_boar'], ['ash_boar', 'ash_boar', 'ember_wisp']] },
      { name: 'Veil Patrol', stars: 2, text: 'Intercept a Veil patrol before it reaches the pass.', waves: [['veil_scout', 'veil_scout'], ['veil_scout', 'veil_scout', 'ash_golem']] },
      { name: 'Molten Guardians', stars: 2, text: 'Golems of cooled lava block the old road.', waves: [['ash_golem', 'ember_wisp'], ['ash_golem', 'ash_golem']] },
      { name: 'Heart of the Volcano', stars: 3, text: 'Something is stirring in the caldera. Find out what.', waves: [['ember_wisp', 'ember_wisp', 'ash_boar'], ['veil_scout', 'ash_golem', 'veil_scout'], ['ash_golem', 'ash_boar', 'veil_scout']] },
    ],
    frost: [
      { name: 'Wolves at the Pass', stars: 1, text: 'A wolf pack has cut off the supply road to the mountain shrine.', waves: [['frost_wolf', 'frost_wolf', 'frost_wolf']] },
      { name: 'Lights on the Glacier', stars: 2, text: 'Ice wisps lure climbers onto thin ice. Put them out.', waves: [['ice_wisp', 'ice_wisp'], ['ice_wisp', 'frost_wolf', 'ice_wisp']] },
      { name: 'Footprints', stars: 2, text: 'Something huge walks the ridge at night. The herders want it gone.', waves: [['peak_yeti', 'frost_wolf'], ['peak_yeti', 'peak_yeti']] },
      { name: 'White Cloaks', stars: 2, text: 'Veil Rimeblades were seen near the old watchtower.', waves: [['veil_rimeblade', 'veil_rimeblade'], ['veil_rimeblade', 'ice_wisp', 'veil_rimeblade']] },
      { name: 'The Frozen Tower', stars: 3, text: 'The Veil has taken the watchtower. Take it back, floor by floor.', waves: [['veil_rimeblade', 'frost_wolf', 'veil_rimeblade'], ['peak_yeti', 'ice_wisp', 'veil_rimeblade'], ['veil_rimeblade', 'veil_rimeblade', 'peak_yeti']] },
    ],
    moon: [
      { name: 'Moth Swarm', stars: 1, text: 'Moon moths are draining the lamps of the pilgrims\' camp.', waves: [['moon_moth', 'moon_moth', 'moon_moth']] },
      { name: 'Stone That Walks', stars: 2, text: 'Sentinels have woken and wall off the temple road.', waves: [['stone_sentinel', 'moon_moth'], ['stone_sentinel', 'stone_sentinel']] },
      { name: 'The Last Samurai Road', stars: 2, text: 'Fallen samurai still guard a lord who died centuries ago.', waves: [['fallen_samurai', 'fallen_samurai'], ['fallen_samurai', 'stone_sentinel', 'fallen_samurai']] },
      { name: 'Zealots', stars: 2, text: 'Veil zealots are digging up something under the great stair.', waves: [['veil_zealot', 'veil_zealot'], ['veil_zealot', 'fallen_samurai', 'veil_zealot']] },
      { name: 'The Sunken Sanctum', stars: 3, text: 'Reach the sanctum before the Veil does.', waves: [['veil_zealot', 'moon_moth', 'veil_zealot'], ['stone_sentinel', 'fallen_samurai', 'moon_moth'], ['fallen_samurai', 'veil_zealot', 'stone_sentinel']] },
    ],
  };

  // co-op raids, one per region (the host must have beaten that region's boss)
  const raidDrops = (w: string, o: string, a: string): DropDef[] => [{ type: 'weapon', id: w, chance: 0.3 }, { type: 'cos', id: o, chance: 0.25 }, { type: 'cos', id: a, chance: 0.25 }, { type: 'item', id: 'mooncharm', n: 1, chance: 0.6 }, { type: 'item', id: 'cpill', n: 2, chance: 0.5 }];
  const RAIDS: Record<string, RaidDef> = {
    bamboo: { boss: 'raid_gravetusk', lv: 19, text: 'A monstrous boar with tusks like gravestones has made the deep grove its den.', drops: raidDrops('gravetusk_fang', 'o_gravetusk', 'a_gravehorns') },
    marsh: { boss: 'raid_drowned_king', lv: 29, text: 'Something older than the Bog King sleeps under the black water. It is waking up.', drops: raidDrops('tidebreaker', 'o_drowned', 'a_tidescarf') },
    caverns: { boss: 'raid_voidhide', lv: 38, text: 'Deep in the caverns, violet lightning crackles around a beast nobody has seen and lived to describe.', drops: raidDrops('voidstorm_claws', 'o_voidstorm', 'a_stormveil') },
    frost: { boss: 'raid_glacier_wyrm', lv: 55, text: 'A wyrm of living ice coils around the highest peak. Its breath freezes the sky.', drops: raidDrops('rimeheart', 'o_glacier', 'a_glacierhorns') },
    moon: { boss: 'raid_eclipse_moth', lv: 64, text: 'On moonless nights, a moth the size of a temple blots out the stars over the ruins.', drops: raidDrops('eclipse_fans', 'o_eclipse', 'b_mothwings') },
    ridge: { boss: 'raid_cinder_colossus', lv: 45, text: 'The volcano has given birth to a giant of living magma. It walks toward the pass.', drops: raidDrops('sunderflame', 'o_colossus', 'a_cinderband') },
  };

  const RANKS: RankDef[] = [{ id: 'initiate', name: 'Initiate', lvl: 1 }, { id: 'adept', name: 'Adept', lvl: 40 }, { id: 'shadow', name: 'Shadow', lvl: 60 }, { id: 'master', name: 'Master', lvl: 80 }, { id: 'legend', name: 'Legend', lvl: 100 }];

  return { LEVEL_CAP, xpNeeded, petXpNeeded, ELEMENTS, EL_ORDER, elMult, STATUS, JUTSU, jutsuPrice, TALENTS, ALLIES, PETS, PET_ROLES, ES, ENEMIES, WEAPONS, COSMETICS, ITEMS, REGIONS, MISSIONS, RAIDS, RANKS, HL };
})();

export type GameData = typeof D;
