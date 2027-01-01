// ============================================================
// Chapter 2: The Shadow Exam (Lv 40 to 60).
// Ren is gone "on a mission", the Veil is cracking the seal's anchor pillars, the Elder's Moon Wardens
// hunt anyone who asks questions, and the mask finally comes off. Ends with the Shadow Exam at Lv 60.
// Also here: the hidden quests for the Blood Lotus and Spirit Bond talents.
// ============================================================
import { D } from '../../shared/data';
import { learn, addItem, giveWeapon, giveCos, setFlag, getFlag, talentSlots, activePet, shadowLook } from '../../shared/progress';
import type { SaveState } from '../../shared/save';
import { audio } from '../core/audio';
import { openModal, fadeOut, fadeIn, $ } from '../core/app';
import { iconImg } from '../gfx/icons';
import { S, save } from '../game';
import type { BattleConfig } from '../battle/run';
import { play, choice, pickElements, rewardBox, crackOverlay } from './engine';
import { M, L, fight, won, addAlly } from './chapter1';
import { gl } from '../gfx/glyphs';

const flag = (k: string) => getFlag(S(), k);
/** The last fight of a chain hands its HP and chakra to the next one, with a little rest in between. */
function rest(carry: BattleConfig['carry'], k = 0.3): BattleConfig['carry'] {
  const next: Record<string, { hp: number; cp: number }> = {};
  for (const id in carry) next[id] = { hp: Math.min(1, carry[id]!.hp + k), cp: Math.min(1, carry[id]!.cp + k) };
  return next;
}
function giveTalent(st: SaveState, id: string) {
  if (!st.talents.includes(id)) st.talents.push(id);
  if (!st.talentEq.includes(id) && st.talentEq.length < talentSlots(st)) st.talentEq.push(id);
}

M('m13', 'Aftermath', 40, 'The arena is rubble, Sensei Ren is gone, and nobody will say where.', async () => {
  await play([
    ['bg', 'village_day'], ['music', 'sad'],
    ['narr', 'Three days after the Adept Exam. Carpenters hammer at the arena\'s broken stands. Nobody talks about the Moonwell.'],
    ['show', 'aoi', 'farleft', false], ['show', 'daichi', 'farright'], ['show', 'me', 'center', false],
    ['say', 'daichi', 'Adepts! Us! I keep waiting for someone to tell me it was a mistake.'],
    ['say', 'aoi', 'Nobody\'s taking it back, Daichi. You stood in front of three Veil scouts with a hammer. I saw it.'],
    ['say', 'aoi', '…{name}? You\'ve been quiet since the exam. Did something happen?'],
  ]);
  const c0 = await choice(['Tell them about the shrine', 'Say nothing. Not yet.']);
  if (c0 === 0) {
    await play([
      ['say', 'me', 'That night, at the Moonwell… someone broke the seal. They used Crescent Gale. Sensei\'s technique.'],
      ['say', 'daichi', 'What? No. No way. Sensei would never… right? Aoi, tell {name} that\'s crazy.'],
      ['say', 'aoi', '…It was dark. Lots of wind jutsu look alike. Let\'s not say this to anyone else until we\'re sure. Okay?'],
    ]);
    setFlag(S(), 'told_friends', true);
  } else {
    await play([['say', 'me', 'Just tired. It was a long exam.'], ['say', 'aoi', 'Mm. Liar. But okay. When you\'re ready.']]);
  }
  await play([
    ['show', 'gendo', 'midright'],
    ['say', 'gendo', 'Adepts. On your feet. Sensei Ren has been sent beyond the border on a long mission, by order of the Grand Elder.'],
    ['say', 'gendo', 'Until he returns, you answer to me. I am not as patient as Ren. I am also not as nice.'],
    ['say', 'daichi', 'A mission? He didn\'t even say goodbye…'],
    ['say', 'gendo', 'Ninja rarely do. Now listen. Veil tracks were found in the snow of the Frostveil Peaks, north of the Ridge.'],
    ['say', 'gendo', 'The pass is open. Scout the north road and report back. Don\'t be heroes.'],
    ['clear'],
    ['bg', 'frost'], ['music', 'battle'],
    ['narr', 'The north road. The wind turns sharp, then cruel. White cloaks move between the pines.'],
  ]);
  setFlag(S(), 'region_frost', true);
  const r = await fight({ title: 'The North Road', bg: 'frost', waves: [[L('veil_rimeblade', 40), L('frost_wolf', 40), L('veil_rimeblade', 40)]], canTame: false, bonusXp: 160 });
  if (!won(r)) return false;
  await play([
    ['bg', 'frost'], ['music', 'mystery'], ['show', 'me', 'left', false], ['show', 'kenji', 'right'],
    ['say', 'kenji', 'Rimeblades. The Veil\'s mountain cell. They came down from the peaks in a hurry.'],
    ['say', 'kenji', 'Something up there matters to them.'],
  ]);
  await rewardBox('New region: Frostveil Peaks', [`${gl('peak')} <b class="gold-t">Frostveil Peaks</b> (Lv 40–50) is open on the world map.`, 'New creatures to tame: <b>Snow Owl</b> and <b>Frost Pup</b>.', `${gl('spark')} New jutsu unlock at <b>Lv 44, 50 and 56</b> for every element.`]);
  return true;
});

M('m14', 'Tracks in the Snow', 42, 'Kenji found blood in the snow. Someone is being hunted.', async () => {
  await play([
    ['bg', 'frost'], ['music', 'mystery'], ['show', 'kenji', 'left', false], ['show', 'me', 'farleft', false],
    ['narr', 'Kenji kneels over a trail of red in the fresh snow. Drag marks. A broken mask.'],
    ['say', 'kenji', 'Veil blood. Whoever is chasing him isn\'t Veil. Their boots are too clean.'],
    ['show', 'shrike', 'right'],
    ['narr', 'Against a frozen boulder sits a man you know. Captain Shrike. His armor is cracked open, his breath shallow.'],
    ['say', 'shrike', 'The Elder\'s little lamb… Of course they\'d send you. Go on. Finish it.'],
  ]);
  const c = await choice(['"Who did this to you?"', '"Give me one reason not to."']);
  await play([
    ['say', 'shrike', c === 0 ? 'Your own people, lamb. The ones in white and gold.' : 'Because I\'m not the one you should be afraid of.'],
    ['say', 'shrike', 'You think the Veil are monsters. Ask your Elder what his Wardens bury under the Moonwell.'],
    ['show', 'kaguro', 'center'],
    ['say', 'kaguro', 'That\'s enough talking from the traitor.'],
    ['narr', 'Figures in white armor and fox masks fan out through the trees. Their leader wears gold, and one eye is hidden under a patch.'],
    ['say', 'kaguro', 'Warden Kaguro, of the Grand Elder\'s own guard. Stand aside, Adept. This one belongs to the Elder.'],
  ]);
  const c2 = await choice(['Stand aside', 'Stand in front of Shrike']);
  if (c2 === 0) {
    await play([
      ['say', 'me', '…He\'s yours.'],
      ['sfx', 'wind'], ['flash', '#ffffff', 0.5], ['hide', 'shrike'],
      ['narr', 'A burst of smoke. When it clears, Shrike is gone. Only a smear of blood on the rock.'],
      ['say', 'kaguro', 'You let him go. You stood right there and let him go.'],
      ['say', 'kaguro', 'Ren\'s pupil. I should have known. Wardens: take the Adept in for questioning. Alive, if convenient.'],
    ]);
  } else {
    await play([
      ['say', 'me', 'He\'s hurt. Nobody touches him until he\'s treated.'],
      ['say', 'kaguro', 'Ren\'s pupil, defending Veil filth. The Elder will be so disappointed.'],
      ['say', 'shrike', 'Heh. Brave lamb. Don\'t die for me, I\'d hate owing you.'],
      ['say', 'kaguro', 'Wardens. Remind the Adept who the law is.'],
    ]);
    setFlag(S(), 'saved_shrike', true);
  }
  const r = await fight({ title: 'Moon Wardens', bg: 'frost', waves: [[L('moon_warden', 42), L('moon_warden', 42)], [L('moon_warden', 43), L('frost_wolf', 42), L('moon_warden', 42)]], canTame: false, bonusXp: 200 });
  if (!won(r)) return false;
  await play([
    ['bg', 'frost'], ['music', 'mystery'], ['show', 'kaguro', 'right'], ['show', 'me', 'left', false], ['show', 'kenji', 'farleft', false],
    ['say', 'kaguro', 'Hm. You fight like him, too. That\'s not a compliment.'],
    ['say', 'kaguro', 'Go home, Adept. The Elder will hear about this, and so will you.'],
    ['hide', 'kaguro'],
  ]);
  if (c2 === 1) await play([['show', 'shrike', 'farright'], ['say', 'shrike', 'One thing, lamb, since you bled for me. We\'re not breaking the seal to free what\'s under it.'], ['say', 'shrike', 'We\'re breaking it to save someone. Think about who that could be.'], ['hide', 'shrike']]);
  await play([
    ['say', 'kenji', 'The Elder\'s guard attacking Adepts in the snow. Veil captains talking about saving people.'],
    ['say', 'kenji', 'Someone in this story is lying to us, {name}. I just don\'t know who yet.'],
  ]);
  return true;
});

M('m15', 'The Frost Pillar', 44, 'The seal has anchors, and one of them stands on the highest peak.', async () => {
  await play([
    ['bg', 'village_dusk'], ['music', 'mystery'], ['show', 'gendo', 'center'], ['show', 'me', 'left', false], ['show', 'aoi', 'farleft', false],
    ['say', 'gendo', 'Kaguro filed a report. It says you let a Veil captain escape. I filed it… somewhere under my lunch.'],
    ['say', 'gendo', 'Listen closely. The Moonwell seal isn\'t only at the shrine. It\'s held in place by anchor pillars across the land.'],
    ['say', 'gendo', 'Old stone, older chakra. If the pillars fall, the seal has nothing to hold on to.'],
    ['say', 'aoi', 'And the Veil is going after them. That\'s what the Rimeblades were guarding up north.'],
    ['say', 'gendo', 'The Frost Pillar stands on the highest peak of Frostveil. A Veil lieutenant called Hoarfrost has been seen there.'],
    ['say', 'gendo', 'Stop him. And Adept… whatever he tells you, remember that he\'s trying to win.'],
    ['clear'], ['bg', 'frost'], ['music', 'battle'],
    ['narr', 'The climb. Sheer ice, screaming wind, and the Veil waiting at every switchback.'],
  ]);
  let r = await fight({ title: 'The Climb 1/2', bg: 'frost', waves: [[L('veil_rimeblade', 44), L('ice_wisp', 44), L('veil_rimeblade', 44)]], canTame: false, noResults: true });
  if (!won(r)) return false;
  r = await fight({ title: 'The Climb 2/2', bg: 'frost', waves: [[L('peak_yeti', 45), L('veil_rimeblade', 44), L('ice_wisp', 44)]], canTame: false, carry: rest(r.carry), noResults: true });
  if (!won(r)) return false;
  await play([
    ['bg', 'frost'], ['music', 'mystery'], ['show', 'hoarfrost', 'right'], ['show', 'me', 'left', false],
    ['narr', 'At the summit stands a pillar of black stone, carved with the same marks as the Moonwell. Frost creeps up a long crack in its side.'],
    ['narr', 'A man in a pale coat rests one hand on the pillar. Cold mist pours from his fingers into the crack.'],
    ['say', 'hoarfrost', 'The Elder\'s lamb. You climbed all this way to save a rock.'],
    ['say', 'hoarfrost', 'Tell me, Adept. Do you even know what the seal eats?'],
    ['say', 'me', 'It holds back a dragon. Everybody knows that.'],
    ['say', 'hoarfrost', 'Everybody knows what Sōen tells them. Fine. Let\'s see if his lamb has teeth.'],
  ]);
  r = await fight({ title: 'Hoarfrost', bg: 'frost', music: 'boss', waves: [[L('hoarfrost', 46)]], canTame: false, carry: rest(r.carry, 0.45), xpMul: 1.5, drops: [{ type: 'weapon', id: 'frost_fan', chance: 1 }] });
  if (!won(r)) return false;
  await play([
    ['bg', 'frost'], ['music', 'sad'], ['show', 'hoarfrost', 'right'], ['show', 'me', 'left', false],
    ['say', 'hoarfrost', 'Hah… hah… It eats people, Adept. It always has.'],
    ['say', 'hoarfrost', 'Ask Sōen how many. Ask him about the names nobody says.'],
    ['sfx', 'boom'], ['shake', 7, 700], ['overlay', crackOverlay(1.2)],
    ['narr', 'A sound like the mountain breaking its own bones. The crack races up the pillar. It doesn\'t fall… but it doesn\'t heal either.'],
    ['sfx', 'wind'], ['hide', 'hoarfrost'],
    ['narr', 'When the snow settles, Hoarfrost is gone. Your right palm burns, as if you had grabbed a coal.'],
    ['sfx', 'heart'], ['flash', '#c03a3a', 0.4],
    ['say', 'voice', 'One anchor weaker. Do you feel it, little spark? The chain is thinning.'],
    ['overlay', null],
  ]);
  setFlag(S(), 'pillar_frost', true);
  return true;
});

M('m16', 'Whispers in the Well', 46, 'A mark on your palm. A summons from the Grand Elder. And the seal is leaking.', async () => {
  await play([
    ['bg', 'village_night'], ['music', 'mystery'], ['show', 'aoi', 'right'], ['show', 'me', 'left', false],
    ['say', 'aoi', 'Hold still. I said HOLD STILL. …{name}, this isn\'t a burn.'],
    ['narr', 'In the lamplight, the mark on your palm is clear: a thin circle, with lines like the spokes of a wheel. It glows, faintly, when your heart beats.'],
    ['say', 'aoi', 'I\'ve seen this pattern. In a medical text about sealing jutsu. It\'s a seal mark. A tiny one.'],
    ['say', 'me', 'A seal… on me? Sealing what?'],
    ['say', 'aoi', 'I don\'t know. The page after it was torn out. …I\'m going to find out. Don\'t show this to anyone. Promise.'],
    ['clear'],
    ['bg', 'shrine'], ['music', 'mystery'], ['show', 'soen', 'center'], ['show', 'me', 'left', false], ['show', 'kaguro', 'farright'],
    ['narr', 'The next morning, a Warden escorts you up the hill to the Grand Elder.'],
    ['say', 'soen', 'Ah. Our brightest Adept. Come, sit. Kaguro tells me you had an adventure in the snow.'],
    ['say', 'kaguro', 'The Adept let a Veil captain escape, attacked my Wardens and—'],
    ['say', 'soen', 'And did the Adept also save the Frost Pillar, Kaguro? Yes. I thought so. Leave us.'],
    ['hide', 'kaguro'],
    ['say', 'soen', 'Tell me, child. Do you sleep well? Do you… dream?'],
  ]);
  const c = await choice(['Tell him about the voice', 'Lie: "I sleep fine."']);
  setFlag(S(), 'told_soen', c === 0);
  await play(c === 0 ? [
    ['say', 'me', 'There\'s a voice. It calls me "little spark". It says the chain is thinning.'],
    ['narr', 'For a heartbeat, something flickers behind the Elder\'s kind eyes. Then it is gone.'],
    ['say', 'soen', 'I see. Dreams are only dreams, child. But you were right to tell me. Come to me whenever it speaks again.'],
  ] : [
    ['say', 'me', 'I sleep fine, Elder.'],
    ['say', 'soen', 'Good. Good. The young should sleep well. But if you ever hear anything strange… come straight to me. Only to me.'],
  ]);
  await play([
    ['say', 'soen', 'Take this. A charm my own teacher gave me. It keeps bad dreams away.'],
    ['sfx', 'alarm'], ['shake', 5, 500], ['flash', '#8a5ad8', 0.5],
    ['narr', 'Behind the Elder, the Moonwell\'s crack flares violet. Shapes of light claw their way out of it.'],
    ['say', 'soen', 'The seal is bleeding. Adept! Protect the shrine!'],
  ]);
  addItem(S(), 'mooncharm', 1);
  const r = await fight({ title: 'The Leaking Seal', bg: 'shrine', waves: [[L('seal_wisp', 46), L('seal_wisp', 46), L('ice_wisp', 45)], [L('seal_wisp', 47), L('seal_wisp', 47), L('seal_wisp', 46)]], canTame: false, bonusXp: 240 });
  if (!won(r)) return false;
  await play([
    ['bg', 'shrine'], ['music', 'mystery'], ['show', 'soen', 'center'], ['show', 'me', 'left', false],
    ['say', 'soen', 'Well done. …The pillars are weakening. There is a second anchor, in the ruins of Moonfall, where the first seal was made.'],
    ['say', 'soen', 'The Veil will go there next. Go with your friends. And child… wear the charm. Always.'],
    ['narr', 'The charm is warm in your hand. When the Elder turns away, your palm stops hurting for the first time in days.'],
    ['narr', 'You don\'t know why that frightens you.'],
  ]);
  return true;
});

M('m17', 'Moonfall', 49, 'A temple city that fell the night the first seal was made.', async () => {
  setFlag(S(), 'region_moon', true);
  await play([
    ['bg', 'moon'], ['music', 'mystery'], ['show', 'kenji', 'right'], ['show', 'me', 'left', false], ['show', 'daichi', 'farright'],
    ['narr', 'Moonfall Ruins. The moon hangs so low here that it seems to rest on the broken temple roofs.'],
    ['say', 'daichi', 'My grandpa said Moonfall fell in one night. Every stone, every person. He said the moon did it.'],
    ['say', 'kenji', 'The records say it\'s where the Elders made the first seal over Yomikaze. Five hundred years ago.'],
    ['say', 'kenji', 'The records also say nobody has dug here since. Which is odd, for the most important place in our history.'],
    ['sfx', 'alarm'],
    ['say', 'daichi', 'Uh, guys? The statues are moving. The statues are DEFINITELY moving.'],
  ]);
  let r = await fight({ title: 'The Temple Road', bg: 'moon', waves: [[L('stone_sentinel', 49), L('fallen_samurai', 48)], [L('fallen_samurai', 49), L('moon_moth', 48), L('fallen_samurai', 48)]], canTame: false, noResults: true });
  if (!won(r)) return false;
  await play([
    ['bg', 'moon'], ['music', 'mystery'], ['show', 'kenji', 'right'], ['show', 'me', 'left', false],
    ['narr', 'Deep inside the ruins, a great mural covers the wall: a black dragon coiled under a full moon, and ninja in robes standing in a circle around it.'],
    ['narr', 'In the center of the circle, above the dragon, is a single small figure. Chains of light run from the figure into the dragon\'s heart.'],
    ['say', 'kenji', 'The sealers. And that one in the middle… a guardian? A sacrifice? The paint is scratched off right where the face should be.'],
    ['say', 'kenji', 'Not worn. Scratched. Someone did this on purpose.'],
    ['narr', 'Your palm throbs once, hard, when you look at the small figure. You look away.'],
    ['sfx', 'alarm'],
  ]);
  r = await fight({ title: 'Guardians of Moonfall', bg: 'moon', waves: [[L('stone_sentinel', 50), L('fallen_samurai', 49), L('stone_sentinel', 49)]], canTame: false, carry: rest(r.carry), bonusXp: 260 });
  if (!won(r)) return false;
  await rewardBox('New region: Moonfall Ruins', [`${gl('moon')} <b class="gold-t">Moonfall Ruins</b> (Lv 50–60) is open on the world map.`, 'New creatures to tame: <b>Moon Moth</b> and <b>Stone Komainu</b>.', 'Each new region has an optional boss and a co-op raid.']);
  return true;
});

M('m18', 'Ashes Again', 52, 'Smoke over the ruins. An old enemy has come for the second pillar.', async () => {
  await play([
    ['bg', 'moon'], ['music', 'battle'],
    ['narr', 'Smoke rises from the heart of Moonfall. Veil zealots guard the great stair, torches in hand.'],
  ]);
  let r = await fight({ title: 'The Great Stair', bg: 'moon', waves: [[L('veil_zealot', 51), L('veil_zealot', 51), L('fallen_samurai', 51)]], canTame: false, noResults: true });
  if (!won(r)) return false;
  await play([
    ['bg', 'moon'], ['music', 'mystery'], ['show', 'ashmask', 'right'], ['show', 'me', 'left', false], ['show', 'aoi', 'farleft', false],
    ['narr', 'At the top of the stair, a second black pillar. Embers crawl over it like ants. And beside it, a cracked grey mask.'],
    ['say', 'ashmask', 'The Elder\'s lamb, all grown up. Adept now. Congratulations. Did Sōen give you a nice sword?'],
    ['say', 'me', 'Step away from the pillar.'],
    ['say', 'ashmask', 'Everyone always wants me to step away from things. Come and make me, lamb.'],
  ]);
  r = await fight({ title: 'Ash Mask', bg: 'moon', music: 'boss', waves: [[L('ash_mask', 53)]], canTame: false, carry: rest(r.carry, 0.4), xpMul: 1.5 });
  if (!won(r)) return false;
  await play([
    ['bg', 'moon'], ['music', 'sad'], ['show', 'homura', 'right'], ['show', 'me', 'left', false],
    ['sfx', 'hit'], ['flash', '#ffffff', 0.4],
    ['narr', 'The grey mask splits in two and falls. Underneath is a woman, not much older than Sensei Ren, with an old burn scar across one eye.'],
    ['say', 'homura', '…Well. Now you\'ve seen my face. I\'m Homura.'],
    ['say', 'homura', 'I was a Moon Warden once. Just like Kaguro\'s pretty dogs. I guarded the shrine.'],
    ['say', 'homura', 'I saw what goes into the Well. And I saw what never comes out.'],
    ['say', 'me', 'What does that mean?'],
    ['say', 'homura', 'It means the seal was never a wall, lamb. It\'s a mouth. Ask the one who keeps it fed.'],
    ['sfx', 'fire'], ['flash', '#ff6a2a', 0.6], ['hide', 'homura'],
    ['narr', 'A pillar of cinders, and she is gone. Behind you, the second pillar groans. A long crack opens across its face.'],
    ['sfx', 'heart'], ['flash', '#c03a3a', 0.4],
    ['say', 'voice', 'Two anchors weaker. Little spark, you are so close now.'],
  ]);
  setFlag(S(), 'pillar_moon', true);
  return true;
});

M('m19', 'The Crescent', 55, 'The Veil\'s leader has come to Moonfall in person.', async () => {
  await play([
    ['bg', 'moon'], ['music', 'mystery'],
    ['narr', 'Night. You couldn\'t sleep, so you came back to the sanctum. So did someone else.'],
    ['show', 'leader', 'right'], ['show', 'me', 'left', false],
    ['narr', 'A figure in a pure white mask stands before the last whole pillar of Moonfall. A teal sash. A long, curved blade.'],
    ['say', 'leader', 'You keep showing up where you shouldn\'t be.'],
    ['say', 'me', 'And you keep breaking things that hold back a dragon.'],
    ['say', 'leader', 'Yes. I do. Go home, {name}. Please.'],
    ['say', 'me', 'You know my name.'],
    ['say', 'leader', '…Draw your weapon, then. I\'ll make it quick.'],
  ]);
  const r = await fight({ title: 'The Crescent', bg: 'moon', music: 'boss', waves: [[L('the_crescent', 56)]], canTame: false, xpMul: 1.6, yieldLine: 'Enough… enough. You\'ve grown so strong.' });
  if (!won(r)) return false;
  await play([
    ['bg', 'moon'], ['music', 'sad'], ['show', 'leader', 'right'], ['show', 'me', 'left', false],
    ['narr', 'The masked figure drops to one knee. Your last strike catches the mask. It cracks, right down the middle.'],
    ['sfx', 'hit'], ['flash', '#ffffff', 0.6], ['hide', 'leader'], ['show', 'ren', 'right'],
    ['narr', 'Silver hair. Grey eyes. A tired, gentle smile you have seen every day for three years.'],
    ['say', 'me', 'Sensei…'],
    ['say', 'ren', 'Hello, {name}. I\'m sorry you had to find out like this.'],
  ]);
  const c = await choice(['"Why?!"', '"You lied to all of us."', '(Say nothing. Raise your weapon.)']);
  await play([
    ['say', 'ren', c === 0 ? 'Because the seal holds the dragon with a life. And it is hungry again.' : c === 1 ? 'I did. Every day. I\'m not asking you to forgive that.' : 'Good. Never lower your guard. Not even for me. I taught you that.'],
    ['say', 'ren', 'I can\'t tell you everything. If I do, they\'ll know you know, and then there\'s no more time at all.'],
    ['say', 'ren', 'So I\'ll tell you one thing. Ask Sōen why he watches you. Ask him why he gave you that charm.'],
    ['narr', 'Your hand goes to the charm at your neck. Ren sees it, and for a moment he looks terribly afraid.'],
    ['sfx', 'alarm'], ['show', 'kaguro', 'farright'],
    ['say', 'kaguro', 'Ren Asagiri! By order of the Grand Elder, you are under arrest. Adept: hold him!'],
    ['say', 'ren', 'Well, {name}? You have a choice to make. I won\'t fight you again.'],
  ]);
  const c2 = await choice(['Let him go', 'Hold him for the Wardens']);
  setFlag(S(), 'let_ren_go', c2 === 0);
  await play(c2 === 0 ? [
    ['say', 'me', 'Go. Before I change my mind.'],
    ['say', 'ren', 'Thank you. Stay alive, {name}. Whatever they tell you… stay alive.'],
    ['sfx', 'wind'], ['flash', '#d8ffe8', 0.7], ['hide', 'ren'],
    ['say', 'kaguro', 'You LET him… Ha. Ha ha. The Elder will love this.'],
  ] : [
    ['say', 'me', 'I\'m sorry, Sensei. You have to answer for this.'],
    ['say', 'ren', 'You\'re right. I\'m proud of you. …But not tonight.'],
    ['sfx', 'wind'], ['flash', '#d8ffe8', 0.8], ['shake', 6, 600], ['hide', 'ren'],
    ['narr', 'A crescent of wind splits the floor between you. When the dust settles, he is gone. He didn\'t aim at you. He never did.'],
    ['say', 'kaguro', 'Useless. You\'re all useless.'],
  ]);
  return true;
});

M('m20', 'Traitor\'s Pupil', 57, 'The whole village knows about Ren now. And Kaguro knows about you.', async () => {
  await play([
    ['bg', 'village_day'], ['music', 'mystery'], ['show', 'kaguro', 'right'], ['show', 'gendo', 'midright'], ['show', 'me', 'left', false], ['show', 'daichi', 'farleft', false],
    ['narr', 'By morning, everyone in Tsukimori knows. Sensei Ren is the leader of the Veil. People stop talking when you walk past.'],
    ['say', 'kaguro', 'The traitor\'s pupil. Trained by him, protected by him, and last night, face to face with him.'],
    ['say', 'kaguro', 'I\'m taking this Adept into custody. The Elder can ask questions later.'],
    ['say', 'gendo', 'You\'ll do no such thing. This Adept has bled for the village twice this month.'],
    ['say', 'daichi', 'Yeah! And if you want {name}, you go through me. I\'m very hard to go through. Ask anyone.'],
    ['show', 'soen', 'center'],
    ['say', 'soen', 'Enough. Kaguro, you embarrass us. Gendo, lower your voice.'],
    ['say', 'soen', 'The doubt must end. The Shadow Exam is in ten days. If the Adept passes, they are one of us beyond all question.'],
    ['say', 'kaguro', '…As the Elder wishes.'],
    ['clear'],
    ['bg', 'bamboo'], ['music', 'battle'],
    ['narr', 'That evening, on the path home through the bamboo, the fox masks are waiting.'],
    ['show', 'kaguro', 'right'], ['show', 'me', 'left', false], ['show', 'aoi', 'farleft', false], ['show', 'daichi', 'midleft', false],
    ['say', 'kaguro', 'The Elder wants you at his exam. He didn\'t say in what condition.'],
    ['say', 'aoi', 'You\'re a Warden. You\'re supposed to protect this village!'],
    ['say', 'kaguro', 'I am protecting it. From things you can\'t imagine. Step aside, medic.'],
  ]);
  const r = await fight({ title: 'Warden Kaguro', bg: 'bamboo', music: 'boss', waves: [[L('warden_kaguro', 58)]], canTame: false, xpMul: 1.6, drops: [{ type: 'cos', id: 'o_warden', chance: 1 }, { type: 'weapon', id: 'warden_spear', chance: 0.5 }] });
  if (!won(r)) return false;
  await play([
    ['bg', 'bamboo'], ['music', 'sad'], ['show', 'kaguro', 'right'], ['show', 'me', 'left', false],
    ['say', 'kaguro', 'You don\'t understand what you\'re protecting. Neither did Ren.'],
    ['say', 'kaguro', '…No. That\'s a lie. He understood it too well. That was his problem.'],
    ['say', 'kaguro', 'Pass the exam, Adept. Pass it, and then see if you still want the rank.'],
    ['hide', 'kaguro'],
    ['show', 'aoi', 'farleft', false],
    ['say', 'aoi', '{name}. I found the torn page. In the Elder\'s own archive. I had to bribe a clerk with six dumplings.'],
    ['say', 'aoi', 'It says the mark is called a… I can\'t read the old script. Kenji\'s translating it. Give him a few days.'],
  ]);
  addAlly('kenji');
  return true;
});

M('m21', 'The Shadow Exam', 60, 'Pass, and become a Shadow. The whole village is watching.', async () => {
  await play([
    ['bg', 'arena'], ['music', 'village'], ['show', 'gendo', 'center'], ['show', 'aoi', 'farleft', false], ['show', 'daichi', 'farright'], ['show', 'kenji', 'left', false],
    ['narr', 'The rebuilt arena is full. Every seat. Half the village came to watch you pass. The other half came to watch you fail.'],
    ['say', 'gendo', 'Candidates. The Shadow Exam has two stages, and no written test. You\'re welcome, Daichi.'],
    ['say', 'daichi', 'I take back everything bad I ever said about you, Proctor.'],
    ['say', 'gendo', 'Stage one: the Gauntlet. Three battles, no rest. Enemies from the peaks and the ruins, captured for the occasion.'],
    ['say', 'gendo', 'Stage two happens at the Moonwell. The Grand Elder will examine you himself.'],
  ]);
  let carry: BattleConfig['carry'];
  const gauntlet = [
    [L('frost_wolf', 58), L('veil_rimeblade', 58), L('ice_wisp', 58)],
    [L('fallen_samurai', 59), L('stone_sentinel', 59), L('veil_zealot', 58)],
    [L('moon_warden', 60), L('peak_yeti', 59), L('moon_warden', 60)],
  ];
  for (let i = 0; i < 3; i++) {
    const r = await fight({ title: `The Gauntlet ${i + 1}/3`, bg: 'arena', waves: [gauntlet[i]!], carry, canTame: false, noResults: i < 2 });
    if (!won(r)) return false;
    carry = rest(r.carry);
  }
  const st = S();
  D.ENEMIES.shadow_self!.sprite = { h: shadowLook(st) };
  D.ENEMIES.shadow_self!.el = st.elements[0] || 'none';
  D.ENEMIES.shadow_self!.name = st.name + '\'s Shadow';
  await play([
    ['bg', 'shrine'], ['music', 'mystery'], ['show', 'soen', 'center'], ['show', 'me', 'left', false],
    ['narr', 'The Moonwell, at dusk. The crack in the seal is wider than ever, and the light that spills out of it is almost beautiful.'],
    ['say', 'soen', 'A Shadow must know the dark, child. Not the enemy\'s dark. Their own.'],
    ['say', 'soen', 'Look into the Well.'],
    ['narr', 'In the violet light, your reflection looks back at you. Then it smiles. You aren\'t smiling.'],
    ['sfx', 'shadow'], ['flash', '#8a5ad8', 0.7], ['shake', 5, 500],
    ['show', 'shadow', 'right'],
    ['say', 'shadow', 'Hello, {name}. I\'ve been in here the whole time. Every time you were afraid. Every time you ran.'],
    ['say', 'shadow', 'I know every jutsu you know. I know the one you\'ll pick before you pick it.'],
    ['say', 'shadow', 'Let\'s find out which of us deserves to walk out of here.'],
  ]);
  const r = await fight({ title: 'Your Shadow', bg: 'shrine', music: 'boss', waves: [[L('shadow_self', 61)]], canTame: false, carry: rest(carry, 0.5), xpMul: 1.6 });
  if (!won(r)) return false;
  await play([
    ['bg', 'shrine'], ['music', 'sad'], ['show', 'shadow', 'right'], ['show', 'me', 'left', false],
    ['say', 'shadow', 'Heh. Fine. You win. …For now.'],
    ['say', 'shadow', 'But I\'m not the darkest thing in this Well, {name}. Not even close.'],
    ['sfx', 'shadow'], ['hide', 'shadow'],
    ['clear'],
    ['bg', 'arena'], ['music', 'village'], ['show', 'soen', 'center'], ['show', 'me', 'left', false], ['show', 'gendo', 'farright'],
    ['say', 'soen', 'You faced your own dark, and you did not break. By the authority of the Elders of Tsukimori…'],
    ['sfx', 'gong'],
    ['say', 'soen', '…I name you Shadow.'],
    ['narr', 'The arena roars. Somewhere in the crowd, Daichi is crying and pretending he isn\'t.'],
  ]);
  st.rank = 'shadow'; if (!st.badges.includes('shadow')) st.badges.push('shadow');
  giveCos(st, 'o_shadowrank'); giveWeapon(st, 'shadow_edge'); addItem(st, 'mooncharm', 3);
  const ne = (await pickElements(1, st.elements, 'Shadow reward: a fourth element'))[0]!;
  st.elements.push(ne);
  Object.values(D.JUTSU).filter(j => j.el === ne && j.lvl <= st.level).forEach(j => st.notices.push({ t: 'jutsu', id: j.id }));
  learn(st, ne + '1');
  save();
  await rewardBox('Shadow Rank Achieved', [`${iconImg('crest', 4)} <b class="gold-t">Shadow Crest</b> badge earned!`, `New element: <b class="el-${ne}">${D.ELEMENTS[ne]!.name}</b>. Learn its jutsu at the Academy.`, `${gl('sword')} <b class="r-epic">Shadow's Edge</b> and the <b>Shadow Rank Coat</b> outfit.`, '3 Moon Charms.']);
  // cliffhanger
  await play([
    ['bg', 'village_night'], ['music', 'mystery'],
    ['narr', 'That night, the village bells ring. Not the festival bells. The old iron ones, that only ring for one reason.'],
    ['show', 'kaguro', 'right'], ['show', 'ren', 'midright'], ['show', 'me', 'left', false], ['show', 'soen', 'center'],
    ['narr', 'Wardens march through the main street. Between them, in chains of glowing seal-script, walks Sensei Ren. His face is bruised. His eyes find yours.'],
    ['say', 'kaguro', 'Captured at Moonfall, at the last pillar. He didn\'t even run.'],
    ['say', 'soen', 'People of Tsukimori. Ren Asagiri has betrayed the seal that protects us all.'],
    ['say', 'soen', 'In nine days, when the moon goes dark, he will be executed at the Moonwell. Under the eclipse.'],
    ['narr', 'Ren says nothing. But as he passes, his lips move. One word, only for you.'],
    ['say', 'ren', '…Run.'],
    ['sfx', 'heart'], ['wait', 400], ['sfx', 'heart'], ['overlay', crackOverlay(2.2)],
    ['narr', 'The mark on your palm blazes through the charm\'s cold. For a moment, the whole village is violet, and you can hear something enormous breathing under the hill.'],
    ['say', 'voice', 'Nine days, little spark. Then come to me. Come home.'],
    ['flash', '#c03a3a', 0.7], ['shake', 8, 800],
    ['overlay', null],
  ]);
  setFlag(st, 'ch2_done', true); save();
  await fadeOut();
  audio.play('title');
  const m = openModal(null, `<div class="col" style="gap:16px;text-align:center;padding:16px">
    <div class="logo" style="font-size:52px">END OF CHAPTER 2</div>
    <div style="font:800 26px var(--display);color:#cfd6ff">The Shadow Exam</div>
    <div class="muted" style="font-size:17px">Thank you for playing.<br>Your journey continues in <b class="gold-t">Chapter 3: The Eclipse</b> (Lv 80).</div>
    <div class="muted small-t">You can keep playing: tame the new pets, beat Rimefang and the Forgotten Warden, raid with friends, and find every secret talent.</div>
    <div><button class="btn gold ok">Return to the village</button></div></div>`, { cls: 'narrow', noClose: true, noBackdrop: true });
  void fadeIn();
  $('.ok', m.body).onclick = () => m.close();
  await m.done;
  return true;
});

// ---------------------------------------------------------------- hidden quests
/** Blood Lotus: it only blooms for someone who has won a fight on the peaks with death at their throat. */
export const lotusReady = (st: SaveState) => !!getFlag(st, 'lotus_sign') && !getFlag(st, 'lotus_done') && !st.talents.includes('lotus');
export async function lotusQuest() {
  await play([
    ['bg', 'frost'], ['music', 'mystery'], ['show', 'tsubaki', 'right'], ['show', 'me', 'left', false],
    ['narr', 'Where you nearly fell, a single crimson lotus has opened in the snow. It should not exist. Its petals are warm.'],
    ['narr', 'A woman in white robes kneels beside it. A red cloth is tied over her eyes.'],
    ['say', 'tsubaki', 'I heard your heartbeat from the other side of the mountain. So slow. So stubborn. It almost stopped.'],
    ['say', 'tsubaki', 'I am Tsubaki, last keeper of the Blood Lotus. It opens only for those who refuse to fall.'],
    ['say', 'tsubaki', 'Show me again. I will take you back to the edge, and you will fight your way home. Alone.'],
  ]);
  const r = await fight({ title: 'The Blood Lotus', bg: 'frost', music: 'boss', waves: [[L('lotus_keeper', Math.max(46, S().level))]], solo: true, canTame: false, carry: { player: { hp: 0.3, cp: 1 } }, intro: 'Tsubaki takes you to the edge: you start at 30% HP.' });
  if (!won(r)) return false;
  const st = S();
  giveTalent(st, 'lotus'); setFlag(st, 'lotus_done', true); save();
  await play([['bg', 'frost'], ['show', 'tsubaki', 'right'], ['say', 'tsubaki', 'There. Feel it? The lotus has rooted in your blood. The closer you come to death, the brighter it burns.'], ['say', 'tsubaki', 'Only… be careful who you show it to. The Elders burned the last garden. I was there.']]);
  await rewardBox('Secret Talent: Blood Lotus', [`${gl('spark')} <b style="color:#e0304a">Blood Lotus</b> learned!`, `Passive: ${D.TALENTS.lotus!.ptext}`, 'Secret Arts: <b>Crimson Pyre</b> and <b>Thousand Petal Requiem</b>.', 'Equip talents in the <b>Ninja</b> menu.']);
  return true;
}
/** Spirit Bond: a story the Pet Den keeper tells, for someone whose partner has grown strong. */
export const bondHintReady = (st: SaveState) => st.story.done.includes('m17') && !getFlag(st, 'bond_done') && !st.talents.includes('bond');
export const bondReady = (st: SaveState) => { const p = activePet(st); return bondHintReady(st) && !!p && p.level >= 48 && new Set(st.pets.map(x => x.id)).size >= 6; };
export async function bondQuest() {
  const pet = activePet(S())!;
  await play([
    ['bg', 'moon'], ['music', 'mystery'], ['show', 'me', 'left', false],
    ['narr', `Behind the fallen sanctum, a path you never noticed. ${pet.nick} runs ahead, as if it knows the way.`],
    ['narr', 'The path ends in a grove of silver trees where the moonlight pools like water. Something huge opens its eyes in the light.'],
    ['say', 'grove', 'A ninja and their partner. It has been a long time since one of you found this place.'],
    ['say', 'grove', 'The old oath cannot be taught. It is earned, by two hearts fighting as one. Only you two. No one else.'],
  ]);
  const r = await fight({ title: 'The Spirit Grove', bg: 'moon', music: 'boss', waves: [[L('grove_spirit', Math.max(50, S().level))]], solo: true, canTame: false });
  if (!won(r)) return false;
  const st = S();
  giveTalent(st, 'bond'); setFlag(st, 'bond_done', true); save();
  await play([['bg', 'moon'], ['say', 'grove', 'Then it is sworn. Where one of you falls, the other will stand. Go, and do not break it.']]);
  await rewardBox('Secret Talent: Spirit Bond', [`${gl('paw')} <b style="color:#5ad8c0">Spirit Bond</b> learned!`, `Passive: ${D.TALENTS.bond!.ptext}`, 'Secret Arts: <b>Soul Union</b> and <b>Kindred Ward</b>.', 'Equip talents in the <b>Ninja</b> menu.']);
  return true;
}
export { flag as ch2flag };
