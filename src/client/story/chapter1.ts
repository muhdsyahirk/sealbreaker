// ============================================================
// Chapter 1: The Breaking Seal (Lv 1 to 40). Same story, fights and rewards as the original game.
// ============================================================
import { D } from '../../shared/data';
import { learn, addItem, addPet, giveWeapon, giveCos, setFlag, getFlag, talentSlots } from '../../shared/progress';
import { audio } from '../core/audio';
import { dialogRoot, info, openModal, fadeOut, fadeIn, $ } from '../core/app';
import { iconImg } from '../gfx/icons';
import { S, save } from '../game';
import { runBattle, type BattleConfig, type BattleResult } from '../battle/run';
import { play, choice, pickElements, tutBattle, tutTame, quiz, rewardBox, crackOverlay, endScene } from './engine';
import { gl } from '../gfx/glyphs';

export interface Mission { id: string; name: string; lvl: number; blurb: string; run: () => Promise<boolean> }
export const STORY: Mission[] = [];
export const M = (id: string, name: string, lvl: number, blurb: string, run: () => Promise<boolean>) => STORY.push({ id, name, lvl, blurb, run });

export const L = (id: string, lv: number) => ({ id, lv });
export async function fight(cfg: BattleConfig) { dialogRoot.innerHTML = ''; return runBattle(cfg); }
export const won = (r: BattleResult) => r.result === 'win';
export function addAlly(id: string) { const st = S(); if (!st.allies.includes(id)) st.allies.push(id); if (st.team.length < 2 && !st.team.includes(id)) st.team.push(id); }
const flag = (k: string) => getFlag(S(), k);

M('m1', 'The Affinity Test', 1, 'Today the Academy discovers which elements answer your call.', async () => {
  await play([
    ['bg', 'training'], ['music', 'village'],
    ['show', 'ren', 'center'], ['show', 'aoi', 'farleft', false], ['show', 'daichi', 'farright'],
    ['say', 'ren', 'Good morning, Initiates. Today the Academy discovers which elements answer your call.'],
    ['say', 'daichi', 'Finally! Watch closely, everyone. The Iwabuchi stone runs in my veins!'],
    ['say', 'aoi', 'It runs through your head too, Daichi. Solid stone, all the way through.'],
    ['say', 'ren', 'Enough. {name}, step forward. Place your hand on the affinity crystal and let your chakra flow.'],
    ['narr', 'The crystal is cold under your palm. Then it hums… and not one, but two lights bloom inside it.'],
    ['sfx', 'gong'], ['flash', '#ffffff', 0.5],
    ['say', 'ren', 'Two affinities at once…? That hasn\'t happened in this village for a very long time.'],
  ]);
  const els = await pickElements(2);
  S().elements = els;
  els.forEach(e => learn(S(), e + '1'));
  await play([
    ['say', 'ren', '{el1} and {el2}. A rare pairing. Learn them well. I\'ve taught you the first jutsu of each.'],
    ['say', 'daichi', 'TWO?! That\'s not fair! I only got one!'],
    ['say', 'ren', 'Then you\'ll train twice as hard. Now, show me what you can do. I\'ll fight beside you, just this once.'],
  ]);
  await tutBattle();
  const r = await fight({ title: 'Training Grounds', bg: 'training', music: 'battle', waves: [[L('dummy', 1), L('dummy', 1), L('dummy', 1)]], solo: true, guests: ['ren'], guestLv: 1, guestSkills: { ren: ['wind1'] }, noPet: true, canTame: false, xpMul: 1.5, bonusXp: 45, intro: 'Tip: click a jutsu, then click a dummy!' });
  if (!won(r)) return false;
  await play([
    ['bg', 'training'], ['music', 'village'], ['show', 'ren', 'center'], ['show', 'aoi', 'farleft', false], ['show', 'daichi', 'farright'],
    ['say', 'ren', 'Well done. Remember, every jutsu costs chakra. When you run low, Strike or Focus to recover.'],
    ['say', 'ren', 'One more thing. The Moonwell Shrine on the hill… stay away from it at night. Elder\'s orders.'],
    ['say', 'aoi', 'He says that every year! Come on, {name}, dumplings are on me. Two affinities deserves two dumplings!'],
  ]);
  return true;
});

M('m2', 'Into the Bamboo', 2, 'Aoi wants to help you find a partner creature in the Bamboo Grove.', async () => {
  await play([
    ['bg', 'village_day'], ['music', 'village'], ['show', 'aoi', 'left', false], ['show', 'me', 'right'],
    ['say', 'aoi', '{name}! Sensei says every ninja needs a partner creature, and the Bamboo Grove is full of them!'],
    ['say', 'aoi', 'What kind of partner do you want?'],
  ]);
  const c = await choice(['A fiery one!', 'A tough one!', 'A splashy one!']);
  const pick = ['w_ember_kit', 'w_mossfrog', 'w_puddle_newt'][c]!;
  const petId = D.ENEMIES[pick]!.tame!;
  await play([
    ['say', 'aoi', ['Ooh, Ember Kits live near the sunny clearings!', 'Mossfrogs nap in the shade. They\'re tougher than they look!', 'Puddle Newts love the stream by the grove!'][c]!],
    ['say', 'aoi', 'I\'ll come too. Somebody has to patch you up when you trip over a bamboo root.'],
  ]);
  await tutTame();
  addItem(S(), 'charm', 3);
  addAlly('aoi');
  const r = await fight({ title: 'Into the Bamboo', bg: 'bamboo', waves: [[L(pick, 2)]], team: ['aoi'], noPet: true, xpMul: 1.5, tameTutorial: true, canTame: true, intro: 'Weaken it below 60% HP, then press Tame!' });
  if (r.result === 'lose') return false;
  if (!S().pets.length) { addPet(S(), petId, 2); await info('A new friend', `<div>The ${D.PETS[petId]!.name} follows you home anyway. Looks like it likes you!</div>`); }
  await play([
    ['bg', 'bamboo'], ['music', 'village'], ['show', 'aoi', 'left', false], ['show', 'me', 'right'],
    ['say', 'aoi', 'Look at you two! A real team already.'],
    ['say', 'aoi', 'From now on I\'m on your squad. The Mission Hall posts jobs in the Bamboo Grove, so let\'s train there and get stronger together!'],
  ]);
  await rewardBox('Aoi joined your team!', [`${gl('drop')} <b>Aoi</b> (Water Medic) will fight beside you.`, `${gl('paw')} Manage pets at the <b>Pet Den</b>. Pick allies in <b>Team</b>.`, `${gl('map')} Head out through the <b>Village Gate</b> for missions in the Bamboo Grove.`]);
  return true;
});

M('m3', 'The Keeper\'s Lantern', 5, 'Old Haru the shrine keeper went into the grove last night and never came back.', async () => {
  await play([
    ['bg', 'village_day'], ['music', 'mystery'], ['show', 'ume', 'center'], ['show', 'aoi', 'farleft', false],
    ['say', 'ume', 'Urgent request! Old Haru, the shrine keeper, went into the grove last night to gather lantern oil. He hasn\'t come back.'],
    ['say', 'aoi', 'Grandpa Haru? He gives every kid in the village a candy on festival days!'],
    ['bg', 'bamboo'],
    ['narr', 'Deep in the grove the bamboo has been trampled flat. Huge tracks lead off the path.'],
  ]);
  let r = await fight({ title: 'The Keeper\'s Lantern', bg: 'bamboo', waves: [[L('wild_boar', 5), L('wild_boar', 5)], [L('bamboo_viper', 5), L('wild_boar', 5)]], intro: 'The boars are frenzied!' });
  if (!won(r)) return false;
  await play([
    ['bg', 'bamboo'], ['music', 'mystery'], ['show', 'haru', 'center'], ['show', 'aoi', 'farleft', false],
    ['say', 'haru', 'Ugh… children? Run… the great boar… its eyes were glowing purple…'],
    ['narr', 'Beyond the stalks, a figure in a blank white mask watches you. When you turn, it is gone.'],
    ['say', 'aoi', 'D-did you see that?! Who wears a mask like that?'],
    ['sfx', 'earth'], ['shake', 6, 600],
    ['narr', 'The ground trembles. Something enormous is coming.'],
  ]);
  r = await fight({ title: 'Elder Tusk', bg: 'bamboo', music: 'boss', waves: [[L('elder_tusk', 6)]], xpMul: 1.3 });
  if (!won(r)) return false;
  await play([
    ['bg', 'bamboo'], ['music', 'mystery'], ['show', 'haru', 'center'], ['show', 'aoi', 'farleft', false],
    ['say', 'haru', 'The Tusk was the gentlest beast in this forest. Something is poisoning the animals… something from the hill.'],
    ['say', 'haru', '…Ah. Never mind an old man\'s rambling. Thank you, {name}. Take this. It\'s not much.'],
  ]);
  giveWeapon(S(), 'iron_kunai'); S().gold += 200; addItem(S(), 'pill', 3);
  await rewardBox('Mission complete', [`${gl('sword')} <b>Iron Kunai</b> added to your weapons.`, '<span class="coin"></span> +200 gold, 3 Healing Pills.']);
  return true;
});

M('m4', 'Pride of Iwabuchi', 9, 'Daichi has been glaring at you all week. Something tells you a challenge is coming.', async () => {
  await play([
    ['bg', 'training'], ['music', 'village'], ['show', 'daichi', 'right'], ['show', 'me', 'left', false], ['show', 'aoi', 'farleft', false],
    ['say', 'daichi', '{name}! I challenge you to a duel! Ever since the Affinity Test it\'s been "two elements this", "two elements that"!'],
    ['say', 'aoi', 'Here we go…'],
  ]);
  const c = await choice(['You\'re on!', 'Do we really have to?']);
  await play([['say', 'daichi', c === 0 ? 'HA! That\'s the spirit! No holding back!' : 'Yes! Because I said so! Now fight me!']]);
  let r = await fight({ title: 'Duel: Daichi', bg: 'training', waves: [[L('daichi_rival', 9)]], solo: true, canTame: false, intro: 'A one-on-one duel (with your pet).' });
  if (!won(r)) return false;
  await play([
    ['bg', 'training'], ['show', 'daichi', 'right'], ['show', 'me', 'left', false], ['show', 'aoi', 'farleft', false],
    ['say', 'daichi', 'Hah… hah… not bad. Not bad at all. Fine! You\'re officially my RIVAL.'],
    ['sfx', 'alarm'], ['shake', 3, 300],
    ['narr', 'A bell rings from the east fields. Someone is shouting: "Bandits! Bandits at the rice paddies!"'],
    ['say', 'daichi', 'Bandits? In OUR village? Come on, rival. Let\'s crush them together!'],
  ]);
  r = await fight({ title: 'Bandits at the Paddies', bg: 'bamboo', waves: [[L('forest_bandit', 9), L('forest_bandit', 9)], [L('bandit_thug', 10), L('forest_bandit', 9), L('forest_bandit', 9)]], team: ['aoi'], guests: ['daichi'] });
  if (!won(r)) return false;
  addAlly('daichi');
  await play([
    ['bg', 'village_day'], ['music', 'village'], ['show', 'daichi', 'right'], ['show', 'me', 'left', false], ['show', 'aoi', 'farleft', false],
    ['say', 'daichi', 'From now on I\'m on your squad. To keep an eye on my rival, obviously.'],
    ['say', 'aoi', 'Obviously.'],
  ]);
  await rewardBox('Daichi joined your team!', [`${gl('rock')} <b>Daichi</b> (Earth Guardian) taunts enemies and shields the team.`, 'Choose your two allies from <b>Team</b> in the village.']);
  return true;
});

M('m5', 'Cracks in the Moonwell', 13, 'Sensei Ren asks your squad to meet him at the shrine. At night.', async () => {
  await play([
    ['bg', 'shrine'], ['music', 'mystery'], ['overlay', crackOverlay(1)],
    ['show', 'ren', 'center'], ['show', 'aoi', 'farleft', false], ['show', 'daichi', 'farright'],
    ['say', 'ren', 'I brought you here because you\'ve earned some truth.'],
    ['say', 'ren', 'Beneath this shrine sleeps Yomikaze, the Eclipse Dragon. Three hundred years ago our founders sealed it inside the Moonwell.'],
    ['narr', 'In the center of the stone circle, a thin violet crack glows like a vein.'],
    ['say', 'daichi', 'Is it… supposed to look like that?'],
    ['say', 'ren', 'No. The seal has been weakening for years. Lately… faster.'],
    ['sfx', 'heart'], ['wait', 500], ['sfx', 'heart'],
    ['narr', 'Your chest tightens. Somewhere far below, something breathes in time with you.'],
    ['show', 'soen', 'midright'],
    ['say', 'soen', 'Asagiri. You brought children to the Moonwell?'],
    ['say', 'ren', 'They\'re Initiates, Grand Elder. They deserve to know what they protect.'],
    ['say', 'soen', 'They deserve to know their place. The seal is the Elders\' concern. Return to the Academy, and speak of this to no one.'],
    ['narr', 'The Grand Elder\'s gaze settles on you. It lingers a moment too long.'],
    ['say', 'soen', '…You. The one with two affinities. Hm.'],
    ['hide', 'soen'],
    ['sfx', 'shadow'], ['flash', '#9a6aff', 0.6], ['shake', 4, 500],
    ['say', 'aoi', 'Sensei! Something\'s crawling out of the crack!'],
  ]);
  const r = await fight({ title: 'Seal Wisps', bg: 'shrine', music: 'boss', waves: [[L('seal_wisp', 13), L('seal_wisp', 13), L('seal_wisp', 14)]], guests: ['ren'], canTame: false });
  if (!won(r)) return false;
  await play([
    ['bg', 'shrine'], ['music', 'mystery'], ['overlay', crackOverlay(1)], ['show', 'ren', 'center'], ['show', 'aoi', 'farleft', false], ['show', 'daichi', 'farright'],
    ['say', 'ren', 'They\'re only echoes of the beast\'s chakra. But they shouldn\'t be able to get out at all.'],
    ['say', 'ren', 'Watch closely. If you ever face something you can\'t outrun, this may save you.'],
    ['sfx', 'wind'], ['flash', '#d8ffe8', 0.5],
    ['narr', 'Sensei Ren draws a slow arc through the air. A crescent of razor wind howls across the clearing and splits a stone lantern clean in two.'],
    ['say', 'ren', 'Crescent Gale. My sister taught it to me, a long time ago.'],
    ['say', 'aoi', 'You have a sister, Sensei?'],
    ['say', 'ren', '…Had.'],
    ['overlay', null],
  ]);
  setFlag(S(), 'region_marsh', true);
  await rewardBox('New region unlocked', [`${gl('map')} <b>Misty Marsh</b> (Lv 12 to 22) is now open on the world map.`, 'New creatures to tame: Puddle Newt, Mist Crane, Shock Eel.']);
  return true;
});

M('m6', 'Smoke on the Marsh', 17, 'Smugglers in the Misty Marsh have been seen carrying strange talismans.', async () => {
  await play([
    ['bg', 'village_day'], ['music', 'village'], ['show', 'ume', 'center'], ['show', 'daichi', 'farright'],
    ['say', 'ume', 'Smugglers in Misty Marsh have been trading with masked buyers. The Elders want them stopped. Quietly.'],
    ['say', 'daichi', '"Quietly" isn\'t really my style, but okay.'],
    ['bg', 'marsh'], ['narr', 'The fog swallows the boardwalk. Somewhere ahead, crates scrape against wood.'],
  ]);
  let r = await fight({ title: 'Smoke on the Marsh', bg: 'marsh', waves: [[L('smuggler', 17), L('smuggler', 17), L('marsh_toad', 16)], [L('smuggler', 18), L('mist_wraith', 17)]] });
  if (!won(r)) return false;
  r = await fight({ title: 'Old Brine', bg: 'marsh', music: 'boss', waves: [[L('old_brine', 18)]], xpMul: 1.2 });
  if (!won(r)) return false;
  await play([
    ['bg', 'marsh'], ['music', 'mystery'], ['show', 'brine', 'right'], ['show', 'daichi', 'farleft', false], ['show', 'aoi', 'left', false],
    ['say', 'brine', 'Bah! I just move the crates, kid! Masked folk pay in gold. They wanted moonstone dust. Buckets of it!'],
    ['say', 'daichi', 'Moonstone dust? What for?'],
    ['say', 'aoi', 'Moonstone… that\'s what the Moonwell seal is carved from.'],
    ['narr', 'Among the crates you find a paper talisman, marked with a crescent moon split cleanly in two.'],
    ['say', 'brine', 'And if you lot want REAL trouble, go bother the Hermit in the bamboo. They say he guards scrolls of shadow. Ha!'],
  ]);
  setFlag(S(), 'hermit_hint', true);
  addItem(S(), 'mooncharm', 1); S().gold += 600;
  await rewardBox('Clue found: the Split Crescent', ['Someone is buying the very stone the seal is made of.', '<span class="coin"></span> +600 gold, 1 Moon Charm.', `${gl('scroll')} <b>Hidden quest:</b> Shadow Scrolls may now drop from missions. Collect 3.`]);
  return true;
});

M('m7', 'The Silent Spark', 21, 'A lone Academy agent vanished in the Echo Caverns three days ago.', async () => {
  await play([
    ['bg', 'village_day'], ['music', 'mystery'], ['show', 'ume', 'center'], ['show', 'daichi', 'farright'], ['show', 'aoi', 'farleft', false],
    ['say', 'ume', 'Kenji Raimon was sent alone to survey the Echo Caverns. He hasn\'t reported in three days.'],
    ['say', 'daichi', 'Raimon? The genius who graduated two years early? He doesn\'t talk to anyone.'],
    ['say', 'aoi', 'Then we\'ll do the talking. Let\'s go!'],
    ['bg', 'caverns'], ['narr', 'Crystal light flickers through the tunnels. Somewhere deep below: the crackle of lightning, and voices.'],
  ]);
  let r = await fight({ title: 'The Silent Spark', bg: 'caverns', waves: [[L('rogue_ninja', 21), L('rogue_ninja', 21)], [L('spark_wisp', 21), L('rogue_ninja', 22), L('w_echo_bat', 20)]] });
  if (!won(r)) return false;
  await play([
    ['bg', 'caverns'], ['music', 'boss'], ['show', 'kenji', 'center'],
    ['say', 'kenji', '…Behind you. It\'s waking up again.'],
    ['sfx', 'earth'], ['shake', 6, 600],
  ]);
  r = await fight({ title: 'Cavern Guardian', bg: 'caverns', music: 'boss', waves: [[L('cavern_guardian', 22)]], guests: ['kenji'], xpMul: 1.2 });
  if (!won(r)) return false;
  addAlly('kenji');
  await play([
    ['bg', 'caverns'], ['music', 'mystery'], ['show', 'kenji', 'center'], ['show', 'aoi', 'farleft', false], ['show', 'daichi', 'farright'],
    ['say', 'kenji', '…You didn\'t have to come.'],
    ['say', 'aoi', 'Yes, we did.'],
    ['say', 'kenji', '…Thank you.'],
    ['say', 'kenji', 'I was mapping the deep tunnels. There are murals down there. Very old. About the dragon.'],
    ['say', 'kenji', 'I\'ll join your squad. Your formation has a gap on the left flank.'],
    ['say', 'daichi', 'Was that a compliment?'],
    ['say', 'kenji', 'No.'],
  ]);
  setFlag(S(), 'region_caverns', true);
  await rewardBox('Kenji joined your team!', [`${gl('bolt')} <b>Kenji</b> (Lightning Striker) hits hard and stuns.`, `${gl('map')} <b>Echo Caverns</b> (Lv 20 to 31) is now open.`, 'You have 3 allies now. Pick your 2 favorites in <b>Team</b>.']);
  return true;
});

M('m8', 'Echoes Below', 25, 'Kenji wants to show you the murals deep in the caverns.', async () => {
  await play([
    ['bg', 'caverns'], ['music', 'mystery'], ['show', 'kenji', 'center'], ['show', 'me', 'left', false],
    ['narr', 'Torchlight crawls across an ancient mural: a black dragon swallowing the moon. Beneath it, a small figure stands inside a circle of light.'],
    ['say', 'kenji', 'The inscription. "Each eclipse, the Vessel feeds the Well, so that the moon stays whole."'],
    ['show', 'aoi', 'farleft', false],
    ['say', 'aoi', 'A vessel? Like… a jar?'],
    ['say', 'kenji', '…Or a person.'],
    ['sfx', 'heart'], ['wait', 400], ['sfx', 'heart'], ['flash', '#c03a3a', 0.3],
    ['say', 'voice', '…You see it now, little spark.'],
    ['narr', 'Nobody else heard it. Only you.'],
    ['sfx', 'earth'], ['shake', 5, 500],
    ['say', 'kenji', 'The crystals are resonating. Get back!'],
  ]);
  const r = await fight({ title: 'Crystal Titan', bg: 'caverns', music: 'boss', waves: [[L('crystal_titan', 26)]], xpMul: 1.2 });
  if (!won(r)) return false;
  await play([
    ['bg', 'caverns'], ['music', 'mystery'], ['show', 'kenji', 'center'], ['show', 'daichi', 'farright'], ['show', 'aoi', 'farleft', false],
    ['say', 'daichi', 'Okay. Creepy murals. Creepier rock monster. We tell Sensei Ren, right?'],
    ['say', 'kenji', 'We tell no one. Not yet. Someone in the village already knows all of this… and chose to keep it hidden.'],
  ]);
  S().gold += 900; addItem(S(), 'cpill', 3);
  await rewardBox('Clue found: the Vessel', ['"Each eclipse, the Vessel feeds the Well."', '<span class="coin"></span> +900 gold, 3 Chakra Pills.']);
  return true;
});

M('m9', 'Night of Masks', 29, 'Something is wrong in the village tonight. The bells won\'t stop ringing.', async () => {
  await play([
    ['bg', 'night_village'], ['music', 'boss'], ['sfx', 'alarm'],
    ['narr', 'The bells of Tsukimori ring in the dead of night. Smoke rises from the east road.'],
    ['show', 'veil', 'right'], ['show', 'daichi', 'left', false],
    ['say', 'daichi', 'Masks! The same white masks from the grove!'],
  ]);
  let r = await fight({ title: 'Night of Masks', bg: 'night_village', waves: [[L('veil_scout', 29), L('veil_scout', 29)], [L('veil_scout', 30), L('seal_wisp', 29), L('veil_scout', 29)]] });
  if (!won(r)) return false;
  await play([['bg', 'night_village'], ['show', 'crow', 'right'], ['say', 'crow', 'So YOU\'RE the one the Grand Elder watches so closely. Let\'s see why.']]);
  r = await fight({ title: 'Crow of the Veil', bg: 'night_village', music: 'boss', waves: [[L('veil_crow', 30)]], drops: [{ type: 'cos', id: 'b_wings' }], xpMul: 1.2 });
  if (!won(r)) return false;
  await play([
    ['bg', 'night_village'], ['music', 'mystery'], ['show', 'crow', 'right'], ['show', 'kenji', 'left', false],
    ['say', 'crow', 'Heh. Tell your Grand Elder this: the Veil sees what he hides.'],
    ['sfx', 'wind'], ['hide', 'crow'],
    ['narr', 'In a gust of black feathers, Crow is gone. A scroll lies where they stood.'],
    ['say', 'kenji', '"…the eclipse comes in the season of ash. The Vessel must NOT reach the Well…"'],
    ['say', 'kenji', 'The Veil isn\'t trying to feed the seal. They\'re trying to stop it from feeding.'],
    ['show', 'aoi', 'farleft', false],
    ['say', 'aoi', 'Then… who are the bad guys here?'],
  ]);
  return true;
});

M('m10', 'The Ashen Trail', 33, 'Scouts tracked the masked ones to the volcano. Time to strike back.', async () => {
  setFlag(S(), 'region_ridge', true);
  await play([
    ['bg', 'village_dusk'], ['music', 'mystery'], ['show', 'ume', 'center'],
    ['say', 'ume', 'Our scouts followed the Veil to Ashen Ridge. There\'s a camp near the caldera.'],
    ['bg', 'ridge'], ['narr', 'Ash falls like grey snow. The air tastes of iron and smoke.'],
  ]);
  let r = await fight({ title: 'The Ashen Trail', bg: 'ridge', waves: [[L('veil_scout', 33), L('ash_golem', 33)], [L('veil_scout', 34), L('veil_scout', 33), L('ember_wisp', 33)]] });
  if (!won(r)) return false;
  await play([['bg', 'veilcamp'], ['music', 'boss'], ['show', 'shrike', 'right'], ['say', 'shrike', 'Academy pups, this far from home? Bold. Stupid, but bold.']]);
  r = await fight({ title: 'Captain Shrike', bg: 'veilcamp', music: 'boss', waves: [[L('veil_captain', 35)]], xpMul: 1.2 });
  if (!won(r)) return false;
  await play([
    ['bg', 'veilcamp'], ['music', 'mystery'], ['show', 'shrike', 'right'], ['show', 'me', 'left', false],
    ['say', 'shrike', 'Kill me if you want. You don\'t even know whose side you\'re on.'],
    ['say', 'shrike', 'Ask your precious Grand Elder what happened to the last Vessel. Ask him her NAME.'],
    ['sfx', 'wind'], ['flash', '#ffffff', 0.5], ['hide', 'shrike'],
    ['narr', 'Smoke. When it clears, Shrike is gone. In the command tent, a letter is pinned under a dagger:'],
    ['narr', '"To every cell: the Adept Exam will draw every eye in Tsukimori. We move then. Signed: the Crescent."'],
    ['show', 'kenji', 'center'],
    ['say', 'kenji', 'The exam. They\'re planning something during the exam.'],
  ]);
  await rewardBox('New region unlocked', [`${gl('volcano')} <b>Ashen Ridge</b> (Lv 30 to 40) is now open.`, 'A legendary fighter, the Iron Monk, is said to train at the summit…']);
  return true;
});

M('m11', 'Eve of the Exam', 37, 'Sensei Ren asks you to take a walk with him.', async () => {
  await play([
    ['bg', 'village_dusk'], ['music', 'sad'], ['show', 'ren', 'right'], ['show', 'me', 'left', false],
    ['say', 'ren', '{name}. Walk with me.'],
    ['say', 'ren', 'You\'ve grown. All four of you. Even the noisy one.'],
    ['say', 'ren', 'This belonged to someone very dear to me. I think she\'d want you to have it.'],
    ['sfx', 'learn'],
    ['narr', 'He places a slender blade in your hands. Its edge glows faintly, like moonlight on water.'],
  ]);
  const c = await choice(['Sensei… what happened to her?', 'Thank you, Sensei.']);
  await play([
    ['say', 'ren', c === 0 ? 'She protected this village in a way no one ever thanked her for.' : 'Don\'t thank me yet.'],
    ['say', 'ren', 'Now. Spar with me. One last lesson before the exam. Bring everyone, you\'ll need them.'],
  ]);
  giveWeapon(S(), 'moonlit_tanto');
  const r = await fight({ title: 'Spar: Sensei Ren', bg: 'training', waves: [[L('ren_spar', 40)]], canTame: false, yieldLine: 'Enough. Ha… you\'ve truly grown.', xpMul: 1.3 });
  if (!won(r)) return false;
  await play([
    ['bg', 'village_dusk'], ['music', 'sad'], ['show', 'ren', 'right'], ['show', 'me', 'left', false],
    ['say', 'ren', 'Good. Very good.'],
    ['say', 'ren', 'Whatever happens tomorrow, protect yourself, {name}. Even from the people you trust.'],
  ]);
  await rewardBox('A gift from Sensei Ren', [`${gl('sword')} <b class="r-epic">Moonlit Tanto</b>: +40 damage, +8% crit, and restores 4 CP every turn.`, 'Equip it from the <b>Ninja</b> menu.']);
  return true;
});

M('m12', 'The Adept Exam', 40, 'The day has come. Pass the exam and become an Adept.', async () => {
  await play([
    ['bg', 'arena'], ['music', 'village'], ['show', 'gendo', 'center'], ['show', 'aoi', 'farleft', false], ['show', 'daichi', 'farright'], ['show', 'kenji', 'left', false],
    ['say', 'gendo', 'Candidates! I am Gendo Kurogane, your examiner. The Adept Exam has three stages.'],
    ['say', 'gendo', 'Stage one: the written exam. A ninja who doesn\'t understand chakra is just a thug with a knife.'],
    ['say', 'daichi', 'A… written test? Nobody said there\'d be READING.'],
  ]);
  dialogRoot.innerHTML = '';
  for (;;) {
    const score = await quiz();
    if (score >= 4) { await info('Written exam', `<div style="font-size:20px">Score: <b class="gold-t">${score}/5</b>. You pass!</div>`); break; }
    await info('Written exam', `<div style="font-size:20px">Score: <b class="el-fire">${score}/5</b>. You need 4 to pass. Proctor Gendo sighs and hands you a new sheet.</div>`, 'Try again');
  }
  await play([
    ['bg', 'forest'], ['music', 'battle'], ['show', 'gendo', 'center'],
    ['say', 'gendo', 'Stage two: the Forest of Trials. Three battles, back to back. No rest in between. Only the strong make it out.'],
  ]);
  let carry: BattleConfig['carry'];
  const forest = [
    [L('cand_fire', 39), L('cand_water', 39)],
    [L('cand_earth', 40), L('ash_boar', 39), L('cand_water', 39)],
    [L('cand_fire', 40), L('cand_earth', 40), L('cand_water', 40)],
  ];
  for (let i = 0; i < 3; i++) {
    const r = await fight({ title: `Forest of Trials ${i + 1}/3`, bg: 'forest', waves: [forest[i]!], carry, canTame: false, noResults: i < 2 });
    if (!won(r)) return false;
    const next: Record<string, { hp: number; cp: number }> = {};
    for (const k in r.carry) next[k] = { hp: Math.min(1, r.carry[k]!.hp + 0.3), cp: Math.min(1, r.carry[k]!.cp + 0.3) };
    carry = next;
  }
  await play([
    ['bg', 'arena'], ['music', 'mystery'], ['show', 'gendo', 'right'], ['show', 'me', 'left', false],
    ['say', 'gendo', 'Impressive. Stage three is the final duel. Your opponent is… me.'],
    ['sfx', 'boom'], ['shake', 8, 700], ['flash', '#ff6a2a', 0.8],
    ['narr', 'The east stands explode in fire. Screams. Through the smoke walks a figure in a cracked grey mask, trailing a cape of embers.'],
    ['show', 'ashmask', 'center'],
    ['say', 'ashmask', 'Sorry to interrupt. We\'re here for the Elder\'s little lamb.'],
    ['say', 'gendo', 'Candidates, behind me! …No. Beside me. You\'ve earned that much.'],
  ]);
  const r = await fight({ title: 'Ash Mask', bg: 'arena', music: 'boss', waves: [[L('ash_mask', 42)]], guests: ['gendo'], guestLv: 42, canTame: false, xpMul: 1.5 });
  if (!won(r)) return false;
  await play([
    ['bg', 'arena'], ['music', 'mystery'], ['show', 'ashmask', 'right'], ['show', 'gendo', 'left', false],
    ['say', 'ashmask', 'Hah… This was never about you, lamb. It\'s about the Well. It\'s ALWAYS been about the Well.'],
    ['sfx', 'fire'], ['flash', '#ff6a2a', 0.6], ['hide', 'ashmask'],
    ['narr', 'Ash Mask vanishes in a pillar of cinders. The arena falls silent.'],
    ['clear'],
    ['bg', 'arena'], ['music', 'village'], ['show', 'soen', 'center'], ['show', 'me', 'left', false], ['show', 'ren', 'farright'],
    ['say', 'soen', 'In the face of an enemy, you stood your ground. By the authority of the Elders of Tsukimori…'],
    ['sfx', 'gong'],
    ['say', 'soen', '…I name you Adept.'],
  ]);
  const st = S();
  st.rank = 'adept'; if (!st.badges.includes('adept')) st.badges.push('adept');
  giveCos(st, 'o_adept'); giveWeapon(st, 'adept_blade'); addItem(st, 'mooncharm', 2);
  const ne = (await pickElements(1, st.elements, 'Adept reward: a new element'))[0]!;
  st.elements.push(ne);
  Object.values(D.JUTSU).filter(j => j.el === ne && j.lvl <= st.level).forEach(j => st.notices.push({ t: 'jutsu', id: j.id }));
  learn(st, ne + '1');
  save();
  await rewardBox('Adept Rank Achieved', [`${iconImg('crest', 4)} <b class="gold-t">Adept Crest</b> badge earned!`, `New element: <b class="el-${ne}">${D.ELEMENTS[ne]!.name}</b>. Learn its jutsu at the Academy.`, `${gl('spark')} Second <b>talent slot</b> unlocked.`, `${gl('sword')} <b class="r-epic">Adept's Blade</b> and the <b>Adept Jacket</b> outfit.`, '2 Moon Charms.']);
  // cliffhanger
  await play([
    ['bg', 'shrine'], ['music', 'mystery'], ['overlay', crackOverlay(1.6)],
    ['narr', 'That night.'],
    ['sfx', 'heart'], ['wait', 500], ['sfx', 'heart'], ['wait', 400], ['sfx', 'heart'],
    ['narr', 'You wake with your heart pounding and a pull in your chest, like a hook, dragging you up the hill. To the Moonwell.'],
    ['show', 'leader', 'center'], ['show', 'me', 'farleft', false],
    ['narr', 'A figure in a pure white mask kneels on the seal. Pale cloth. A teal sash that flickers in the violet light.'],
    ['say', 'leader', 'You shouldn\'t be here.'],
  ]);
  const c = await choice(['Who are you?!', 'Step away from the seal!']);
  await play([
    ['say', 'leader', c === 0 ? 'Someone who made a promise. A long time ago.' : 'I can\'t. Not this time.'],
    ['narr', 'The figure rises and draws a slow arc through the air.'],
    ['sfx', 'wind'], ['flash', '#d8ffe8', 0.8], ['shake', 8, 800], ['overlay', crackOverlay(2.4)],
    ['narr', 'A crescent of razor wind howls across the clearing and strikes the seal. The crack tears wide open.'],
    ['narr', 'You know that technique. You watched it split a stone lantern clean in two.'],
    ['say', 'me', 'That move… no. No, it can\'t be…'],
    ['say', 'leader', 'Forgive me, {name}. The seal must break… before it takes you.'],
    ['sfx', 'wind'], ['hide', 'leader'],
    ['sfx', 'heart'], ['flash', '#c03a3a', 0.5],
    ['say', 'voice', 'Soon, little spark. Soon.'],
    ['overlay', null],
  ]);
  setFlag(st, 'ch1_done', true);
  await fadeOut();
  audio.play('title');
  const m = openModal(null, `<div class="col" style="gap:16px;text-align:center;padding:16px">
    <div class="logo" style="font-size:52px">END OF CHAPTER 1</div>
    <div style="font:800 26px var(--display);color:#cfd6ff">The Breaking Seal</div>
    <div class="muted" style="font-size:17px">Your journey continues in <b class="gold-t">Chapter 2: The Shadow Exam</b>.<br>Its first mission is waiting at the Mission Hall.</div>
    <div class="muted small-t">New: levels up to 60, two new regions, new jutsu for every element, and two more secret talents to find.</div>
    <div><button class="btn gold ok">Return to the village</button></div></div>`, { cls: 'narrow', noClose: true, noBackdrop: true });
  void fadeIn();
  $('.ok', m.body).onclick = () => m.close();
  await m.done;
  return true;
});

// ---------------------------------------------------------------- prologue
export async function prologue() {
  await play([
    ['bg', 'dream'], ['music', 'mystery'],
    ['narr', 'Darkness. Then a heartbeat that isn\'t yours.'],
    ['sfx', 'heart'], ['wait', 600], ['sfx', 'heart'],
    ['say', 'voice', '…Little spark. Can you hear me?'],
    ['say', 'voice', 'They chained me beneath the moon. Every year the chain grows thinner… and every year, it feeds.'],
    ['narr', 'An enormous eye opens in the dark. It is the color of an eclipse.'],
    ['say', 'voice', 'When the seal breaks, they will come for you. Remember that you were warned.'],
    ['flash', '#c03a3a', 0.6], ['shake', 6, 500],
    ['say', 'voice', 'Wake up, {name}.'],
    ['bg', 'village_day'], ['music', 'village'],
    ['narr', 'Tsukimori Village. The morning of the Affinity Test.'],
  ]);
}

// ---------------------------------------------------------------- hidden quest & optional bosses
export async function hermitQuest() {
  await play([
    ['bg', 'bamboo'], ['music', 'mystery'], ['show', 'hermit', 'right'], ['show', 'me', 'left', false],
    ['narr', 'Deep in the grove, the three Shadow Scrolls grow warm in your pack. The bamboo parts. A man in a straw hat sits where no path leads.'],
    ['say', 'hermit', 'Three scrolls, gathered by one with two affinities. The old ink chose well.'],
    ['say', 'hermit', 'Shadow Step is not taught. It is survived. Show me you can find me.'],
  ]);
  const r = await fight({ title: 'The Hermit\'s Trial', bg: 'bamboo', music: 'boss', waves: [[L('hermit', Math.max(22, S().level))]], canTame: false, drops: [{ type: 'cos', id: 'o_shadow' }] });
  if (!won(r)) return false;
  const st = S();
  if (!st.talents.includes('shadow')) st.talents.push('shadow');
  if (!st.talentEq.includes('shadow') && st.talentEq.length < talentSlots(st)) st.talentEq.push('shadow');
  st.quest.scrolls = 0; st.items.shadow_scroll = 0; setFlag(st, 'hermit_done', true); save();
  await play([['bg', 'bamboo'], ['show', 'hermit', 'right'], ['say', 'hermit', 'Good. Walk where the light forgets to look. And {name}… the moon has a dark side too. Remember that.']]);
  await rewardBox('Secret Talent: Shadow Step', [`${iconImg('shadow', 4)} <b class="el-shadow">Shadow Step</b> learned!`, `Passive: ${D.TALENTS.shadow!.ptext}`, `Secret Arts: <b>Eclipse Requiem</b> and <b>Thousand Shadows</b>. Find them under the <b>Secret</b> button in battle.`, 'Equip talents in the <b>Ninja</b> menu.']);
  return true;
}
export async function ironMonkFirst() {
  const st = S();
  if (!st.talents.includes('iron')) st.talents.push('iron');
  if (!st.talentEq.includes('iron') && st.talentEq.length < talentSlots(st)) st.talentEq.push('iron');
  giveCos(st, 'o_monk'); giveWeapon(st, 'monk_staff'); setFlag(st, 'monk_done', true); save();
  await play([['bg', 'ridge'], ['music', 'mystery'], ['show', 'monk', 'right'], ['show', 'me', 'left', false],
    ['say', 'monk', 'Hm. You struck true, and you did not break. Then my discipline is yours.'],
    ['say', 'monk', 'A body of iron. A heart of fire. Do not waste either.']]);
  await rewardBox('Secret Talent: Iron Body', [`${iconImg('iron', 4)} <b class="el-iron">Iron Body</b> learned!`, `Passive: ${D.TALENTS.iron!.ptext}`, 'Secret Arts: <b>Vajra Colossus</b> and <b>Adamant Fist</b>. Find them under the <b>Secret</b> button in battle.', 'Also: <b>Staff of the Iron Monk</b> and <b>Iron Monk Robes</b>.']);
}

export const nextStory = () => STORY.find(m => !S().story.done.includes(m.id));
export async function runStory(id: string) {
  const m = STORY.find(x => x.id === id)!;
  const ok = await m.run();
  endScene();
  if (ok && !S().story.done.includes(id)) S().story.done.push(id);
  save();
  return ok;
}
export { flag };
