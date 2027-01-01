'use strict';
// ============================================================
// Story: dialogue engine, cast, and Chapter 1 missions
// ============================================================
(() => {
  const D = SB.data, G = SB.gfx;

  // ---------------- cast ----------------
  const CAST = {
    ren: { name: 'Sensei Ren', look: D.ALLIES.ren.look },
    aoi: { name: 'Aoi', look: D.ALLIES.aoi.look },
    daichi: { name: 'Daichi', look: D.ALLIES.daichi.look },
    kenji: { name: 'Kenji', look: D.ALLIES.kenji.look },
    gendo: { name: 'Proctor Gendo', look: D.ALLIES.gendo.look },
    soen: { name: 'Grand Elder Sōen', look: { skin: 1, hair: 'long', hairColor: 'white', eyes: 'grey', cloth: { main: 'maroon', pants: 'maroon', sash: 'yellow' }, outfitStyle: 'robe', acc: 'beard', weapon: 'staff' } },
    haru: { name: 'Old Haru', look: { skin: 2, hair: 'topknot', hairColor: 'white', eyes: 'brown', cloth: { main: 'brown', pants: 'tan', sash: 'crimson' }, outfitStyle: 'robe', acc: 'beard', weapon: 'none' } },
    ume: { name: 'Clerk Ume', look: { skin: 1, hair: 'bob', hairColor: 'black', eyes: 'brown', style: 1, cloth: { main: 'sky', pants: 'navy', sash: 'white' }, acc: 'goggles', weapon: 'none' } },
    tama: { name: 'Granny Tama', look: { skin: 2, hair: 'buns', hairColor: 'white', eyes: 'grey', style: 1, cloth: { main: 'brown', pants: 'black', sash: 'orange' }, outfitStyle: 'vest', weapon: 'hammer' } },
    mei: { name: 'Mei the Tailor', look: { skin: 0, hair: 'bob', hairColor: 'pink', eyes: 'purple', style: 1, cloth: { main: 'pink', pants: 'white', sash: 'purple' }, outfitStyle: 'kimono', weapon: 'none' } },
    brine: { name: 'Old Brine', look: D.HL.brine },
    crow: { name: 'Crow', look: D.HL.crow },
    shrike: { name: 'Captain Shrike', look: D.HL.shrike },
    ashmask: { name: 'Ash Mask', look: D.HL.ashmask },
    leader: { name: '???', look: D.HL.leader },
    hermit: { name: 'The Hermit', look: D.HL.hermit },
    monk: { name: 'The Iron Monk', look: D.HL.monk },
    veil: { name: 'Masked Figure', look: D.HL.veil },
    voice: { name: '???', look: null, color: '#ff6a5a' },
  };
  SB.CAST = CAST;
  const castOf = id => id === 'me' ? { name: SB.state.name, look: SB.playerLook(SB.state, { noWeapon: true }) } : CAST[id];
  const fill = t => t.replace(/\{name\}/g, SB.state ? SB.state.name : 'you')
    .replace(/\{el1\}/g, SB.state && SB.state.elements[0] ? D.ELEMENTS[SB.state.elements[0]].name : '')
    .replace(/\{el2\}/g, SB.state && SB.state.elements[1] ? D.ELEMENTS[SB.state.elements[1]].name : '');

  // ---------------- story scene ----------------
  const POS = { left: 128, right: 352, center: 240, farleft: 60, farright: 420, midleft: 180, midright: 300 };
  class StoryScene {
    constructor() { this.bgName = 'village_day'; this.actors = {}; this.overlay = null; }
    enter() { }
    update() { }
    draw(ctx) {
      ctx.drawImage(SB.bg.get(this.bgName), 0, 0);
      SB.bg.ambient(ctx, this.bgName, 16);
      const list = Object.values(this.actors).sort((a, b) => a.x - b.x);
      for (const a of list) {
        const img = a.img, s = 3, w = img.width * s;
        const bob = (Math.floor(SB.time / 480 + a.phase) % 2);
        ctx.globalAlpha = 0.25 * a.alpha; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(a.x, 186, 26, 5, 0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
        G.draw(ctx, img, a.x - w / 2, 186 - 31 * s + a.oy + bob, s, a.flip, a.alpha);
        if (a.speaking && a.alpha > 0.9) { ctx.fillStyle = '#ffd860'; const y = 186 - 31 * s + a.oy - 4 + Math.sin(SB.time / 160) * 2; ctx.fillRect(a.x - 2, y, 5, 3); ctx.fillRect(a.x, y + 3, 1, 2); }
      }
      if (this.overlay) this.overlay(ctx);
    }
    exit() { }
  }
  SB.StoryScene = StoryScene;

  // ---------------- dialogue engine ----------------
  let scene = null, skipping = false;
  async function ensureScene(bg) {
    if (!(SB.scene instanceof StoryScene)) { scene = new StoryScene(); scene.bgName = bg || 'village_day'; await SB.go(scene); }
    else { scene = SB.scene; if (bg && bg !== scene.bgName) { await SB.fadeOut(); scene.bgName = bg; scene.actors = {}; await SB.fadeIn(); } }
    return scene;
  }
  function showActor(id, pos, flip) {
    const c = castOf(id); if (!c || !c.look) return;
    const x = POS[pos] != null ? POS[pos] : pos;
    const ex = scene.actors[id];
    const look = c.look;
    const img = G.human(look);
    const f = flip != null ? flip : x > 240;
    if (ex) { ex.img = img; ex.flip = f; if (ex.hiding) { ex.hiding = false; SB.tween(ex, { alpha: 1 }, 200); } SB.tween(ex, { x }, 300); return; }
    const a = { id, img, x, flip: f, alpha: 0, oy: 0, phase: Math.random() * 2 };
    scene.actors[id] = a; SB.tween(a, { alpha: 1 }, 260);
  }
  function hideActor(id) { const sc = scene, a = sc.actors[id]; if (!a) return; a.hiding = true; SB.tween(a, { alpha: 0 }, 220).then(() => { if (a.hiding && sc.actors[id] === a) delete sc.actors[id]; }); }

  function dialogBox(who, text, opts = {}) {
    return new Promise(resolve => {
      SB.dialogRoot.innerHTML = '';
      const c = who ? castOf(who) : null;
      const port = c && c.look ? `<img class="pix" src="${G.url(G.portrait(c.look, 24), 4, 'dp:' + (who === 'me' ? JSON.stringify(c.look) : who))}" style="width:96px;height:96px;background:#0a0d22;border:3px solid var(--edge);flex:none">` : '';
      const box = SB.h(`<div class="dlg panel ${who ? '' : 'narr'}">
        ${c ? `<div class="who" style="${c.color ? 'color:' + c.color : ''}">${SB.esc(c.name)}</div>` : ''}
        <div class="row" style="align-items:flex-start;gap:16px">${port}<div class="txt grow"></div></div>
        <div class="nxt">▼</div><button class="btn tiny dlg-skip">Skip ▸▸</button></div>`);
      SB.dialogRoot.appendChild(box);
      const txt = box.querySelector('.txt');
      Object.values(scene ? scene.actors : {}).forEach(a => a.speaking = a.id === who);
      const full = fill(text);
      let i = 0, done = false;
      const finish = () => { done = true; txt.textContent = full; };
      const step = () => {
        if (done) return;
        i += 1; txt.textContent = full.slice(0, i);
        if (i % 3 === 0) SB.audio.sfx('blip');
        if (i >= full.length) { done = true; return; }
        setTimeout(step, full[i - 1] === '.' || full[i - 1] === '!' || full[i - 1] === '?' ? 140 : 22);
      };
      const advance = () => {
        if (!done) { finish(); return; }
        off(); box.remove(); Object.values(scene ? scene.actors : {}).forEach(a => a.speaking = false); resolve();
      };
      const off = SB.onKey(e => { if (e.key === ' ' || e.key === 'Enter') { advance(); return true; } return false; });
      box.addEventListener('click', e => { if (e.target.closest('.dlg-skip')) { skipping = true; finish(); advance(); return; } advance(); });
      if (skipping) { finish(); setTimeout(advance, 0); } else step();
    });
  }
  function choice(options) {
    return new Promise(resolve => {
      SB.dialogRoot.innerHTML = '';
      const wrap = SB.h(`<div class="choices">${options.map((o, i) => `<button class="btn" data-i="${i}">▸ ${SB.esc(fill(o))}</button>`).join('')}</div>`);
      SB.dialogRoot.appendChild(wrap);
      wrap.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { wrap.remove(); SB.audio.sfx('select'); resolve(+b.dataset.i); });
      setTimeout(() => { const b = wrap.querySelector('.btn'); b && b.focus(); }, 30);
    });
  }

  // script runner: commands are arrays
  async function play(script) {
    skipping = false;
    for (const cmd of script) {
      if (typeof cmd === 'function') { const r = await cmd(); if (r === 'stop') return 'stop'; continue; }
      const [op, a, b, c] = cmd;
      switch (op) {
        case 'bg': await ensureScene(a); break;
        case 'music': SB.audio.play(a); break;
        case 'show': showActor(a, b, c); if (!skipping) await SB.wait(120); break;
        case 'hide': hideActor(a); break;
        case 'clear': Object.keys(scene.actors).forEach(hideActor); break;
        case 'say': await dialogBox(a, b); break;
        case 'narr': await dialogBox(null, a); break;
        case 'wait': if (!skipping) await SB.wait(a); break;
        case 'sfx': SB.audio.sfx(a); break;
        case 'shake': SB.doShake(a || 4, b || 400); break;
        case 'flash': SB.doFlash(a || '#fff', b || 0.8); break;
        case 'hop': { const ac = scene.actors[a]; if (ac) { await SB.tween(ac, { oy: -10 }, 120); await SB.tween(ac, { oy: 0 }, 160); } break; }
        case 'move': { const ac = scene.actors[a]; if (ac) await SB.tween(ac, { x: POS[b] != null ? POS[b] : b }, c || 400); break; }
        case 'face': { const ac = scene.actors[a]; if (ac) ac.flip = b; break; }
        case 'overlay': scene.overlay = a; break;
      }
    }
    SB.dialogRoot.innerHTML = '';
    return 'ok';
  }
  SB.play = play;
  SB.choice = choice;
  const endScene = () => { SB.dialogRoot.innerHTML = ''; };

  // ---------------- helpers ----------------
  const L = (id, lv) => ({ id, lv });
  async function fight(cfg) {
    SB.dialogRoot.innerHTML = '';
    const res = await SB.battle(cfg);
    return res;
  }
  const won = r => r.result === 'win';
  function addAlly(id) { const st = SB.state; if (!st.allies.includes(id)) st.allies.push(id); if (st.team.length < 2 && !st.team.includes(id)) st.team.push(id); }
  async function rewardBox(title, lines) {
    SB.audio.sfx('levelup');
    await SB.info(title, `<div class="col" style="gap:6px;font-size:17px">${lines.map(l => `<div>${l}</div>`).join('')}</div>`, 'Continue');
  }
  function crackOverlay(intensity = 1) {
    return ctx => {
      const t = SB.time / 1000;
      ctx.globalAlpha = 0.15 + 0.1 * Math.sin(t * 3) * intensity; ctx.fillStyle = '#9a6aff';
      ctx.beginPath(); ctx.ellipse(240, 158, 60 * intensity, 14 * intensity, 0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
      for (let i = 0; i < 3 * intensity; i++) { ctx.fillStyle = '#e0d0ff'; ctx.fillRect(220 + Math.random() * 40, 150 + Math.random() * 14, 1, 1); }
    };
  }

  // ---------------- element picker ----------------
  function pickElements(count, taken = [], title = 'Choose your elements') {
    return new Promise(resolve => {
      const sel = [];
      const m = SB.openModal(title, '', { cls: 'wide', noClose: true, noBackdrop: true });
      const draw = () => {
        m.body.innerHTML = `<div class="col" style="gap:12px"><div class="muted">${count > 1 ? `Pick <b class="gold-t">${count}</b> elements. You'll learn their jutsu at the Academy and earn more elements by passing rank exams.` : 'Pick <b class="gold-t">1</b> new element to master.'}
          Counter cycle: <span class="el-water">Water</span> › <span class="el-fire">Fire</span> › <span class="el-wind">Wind</span> › <span class="el-earth">Earth</span> › <span class="el-lightning">Lightning</span> › <span class="el-water">Water</span></div>
          <div class="elem-pick">${D.EL_ORDER.map(e => { const E = D.ELEMENTS[e]; return `<div class="elem-card ${sel.includes(e) ? 'sel' : ''} ${taken.includes(e) ? 'taken' : ''}" data-e="${e}">
            ${G.iconImg(e, 5)}<div class="nm el-${e}">${E.name}</div><div class="ds">${E.desc}</div><div class="small-t gold-t">Passive: ${E.ptext}</div>
            <div class="small-t muted">Strong vs ${D.ELEMENTS[E.beats].name}</div></div>`; }).join('')}</div>
          <div class="row" style="justify-content:flex-end"><button class="btn gold go" ${sel.length === count ? '' : 'disabled'}>Confirm${sel.length ? ': ' + sel.map(e => D.ELEMENTS[e].name).join(' + ') : ''}</button></div></div>`;
        m.body.querySelectorAll('[data-e]').forEach(c => c.onclick = () => {
          const e = c.dataset.e;
          if (sel.includes(e)) sel.splice(sel.indexOf(e), 1); else { if (sel.length >= count) sel.shift(); sel.push(e); }
          SB.audio.sfx(e === 'fire' ? 'fire' : e === 'water' ? 'water' : e === 'wind' ? 'wind' : e === 'earth' ? 'earth' : 'lightning');
          draw();
        });
        m.body.querySelector('.go').onclick = () => { m.close(); resolve(sel.slice()); };
      };
      draw();
    });
  }
  SB.pickElements = pickElements;

  // ---------------- tutorials ----------------
  const tutBattle = () => SB.info('How battles work', `<div class="col" style="gap:8px;font-size:16px">
    <div>⏳ The <b class="gold-t">turn bar</b> at the top shows who acts next. Faster ninja act more often.</div>
    <div>🌀 <b class="gold-t">Jutsu</b> cost <span style="color:var(--blue)">chakra (CP)</span> and have cooldowns. Pick one, then click a target.</div>
    <div>⚔ <b class="gold-t">Strike</b> is free and restores 8 CP. <b class="gold-t">Focus</b> restores 30% CP and guards.</div>
    <div>🔥 Hit an enemy's <b class="el-wind">weakness</b> for +50% damage: <span class="el-water">Water</span> › <span class="el-fire">Fire</span> › <span class="el-wind">Wind</span> › <span class="el-earth">Earth</span> › <span class="el-lightning">Lightning</span> › <span class="el-water">Water</span>.</div>
    <div>⚙ Top right: <b>Auto</b> battle, <b>Speed</b> and whether allies act on their own.</div></div>`, 'Got it!', 'narrow');
  const tutTame = () => SB.info('Taming wild creatures', `<div class="col" style="gap:8px;font-size:16px">
    <div>🐾 Wild creatures can join you as <b class="gold-t">pets</b>. A small mark next to their HP bar means they can be tamed.</div>
    <div>1. Weaken the creature below <b>60% HP</b> (don't knock it out!).</div>
    <div>2. Press <b class="gold-t">Tame</b> and throw a <b>Spirit Charm</b>. The lower its HP, the better your odds.</div>
    <div>Pets fight beside you, level up and learn new moves. Buy more charms at the Smithy.</div></div>`, 'Got it!', 'narrow');

  // ---------------- quiz ----------------
  const QUIZ = [
    ['Which element is strong against Fire?', ['Water', 'Wind', 'Earth', 'Lightning']],
    ['Earth jutsu are strong against which element?', ['Lightning', 'Water', 'Fire', 'Wind']],
    ['Which status makes a target skip its next turn?', ['Stun', 'Slow', 'Weaken', 'Burn']],
    ['What is the name of the shrine on the hill?', ['The Moonwell', 'The Sunwell', 'The Starfall', 'The Mistgate']],
    ['A wild creature is easiest to tame when…', ['Its HP is low', 'Its HP is full', 'It is asleep', 'You ask nicely']],
    ['Lightning is strong against which element?', ['Water', 'Earth', 'Wind', 'Fire']],
    ['Wind is strong against which element?', ['Earth', 'Fire', 'Water', 'Lightning']],
  ];
  async function quiz() {
    const qs = SB.shuffle(QUIZ).slice(0, 5); let score = 0;
    for (let i = 0; i < qs.length; i++) {
      const [q, opts] = qs[i]; const shuffled = SB.shuffle(opts);
      const m = SB.openModal(`Written Exam: Question ${i + 1}/5`, `<div class="col quiz" style="gap:10px"><div style="font-size:20px">${q}</div>${shuffled.map((o, k) => `<button class="btn" data-k="${k}">${String.fromCharCode(65 + k)}. ${o}</button>`).join('')}</div>`, { cls: 'narrow', noClose: true, noBackdrop: true });
      m.body.querySelectorAll('[data-k]').forEach(b => b.onclick = () => m.close(shuffled[+b.dataset.k]));
      const ans = await m.done;
      if (ans === opts[0]) { score++; SB.audio.sfx('coin'); } else SB.audio.sfx('error');
    }
    return score;
  }

  // ---------------- missions ----------------
  const STORY = [];
  const M = (id, name, lvl, blurb, run, where) => STORY.push({ id, name, lvl, blurb, run, where });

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
    SB.state.elements = els;
    els.forEach(e => SB.learn(e + '1'));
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
    const pick = ['w_ember_kit', 'w_mossfrog', 'w_puddle_newt'][c];
    const petId = D.ENEMIES[pick].tame;
    await play([
      ['say', 'aoi', ['Ooh, Ember Kits live near the sunny clearings!', 'Mossfrogs nap in the shade. They\'re tougher than they look!', 'Puddle Newts love the stream by the grove!'][c]],
      ['say', 'aoi', 'I\'ll come too. Somebody has to patch you up when you trip over a bamboo root.'],
    ]);
    await tutTame();
    SB.addItem('charm', 3);
    addAlly('aoi');
    const r = await fight({ title: 'Into the Bamboo', bg: 'bamboo', waves: [[L(pick, 2)]], team: ['aoi'], noPet: true, xpMul: 1.5, tameTutorial: true, intro: 'Weaken it below 60% HP, then press Tame!' });
    if (r.result === 'lose') return false;
    if (!SB.state.pets.length) { SB.addPet(petId, 2); await SB.info('A new friend', `<div>The ${D.PETS[petId].name} follows you home anyway. Looks like it likes you!</div>`); }
    await play([
      ['bg', 'bamboo'], ['music', 'village'], ['show', 'aoi', 'left', false], ['show', 'me', 'right'],
      ['say', 'aoi', 'Look at you two! A real team already.'],
      ['say', 'aoi', 'From now on I\'m on your squad. The Mission Hall posts jobs in the Bamboo Grove, so let\'s train there and get stronger together!'],
    ]);
    await rewardBox('Aoi joined your team!', ['💧 <b>Aoi</b> (Water Medic) will fight beside you.', '🐾 Manage pets at the <b>Pet Den</b>. Pick allies in <b>Team</b>.', '🗺 Head out through the <b>Village Gate</b> for missions in the Bamboo Grove.']);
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
    SB.giveWeapon('iron_kunai'); SB.state.gold += 200; SB.addItem('pill', 3);
    await rewardBox('Mission complete', ['⚔ <b>Iron Kunai</b> added to your weapons.', '<span class="coin"></span> +200 gold, 3 Healing Pills.']);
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
    await rewardBox('Daichi joined your team!', ['🪨 <b>Daichi</b> (Earth Guardian) taunts enemies and shields the team.', 'Choose your two allies from <b>Team</b> in the village.']);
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
    let r = await fight({ title: 'Seal Wisps', bg: 'shrine', music: 'boss', waves: [[L('seal_wisp', 13), L('seal_wisp', 13), L('seal_wisp', 14)]], guests: ['ren'], canTame: false });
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
    SB.flag('region_marsh', true);
    await rewardBox('New region unlocked', ['🗺 <b>Misty Marsh</b> (Lv 12 to 22) is now open on the world map.', 'New creatures to tame: Puddle Newt, Mist Crane, Shock Eel.']);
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
    SB.flag('hermit_hint', true);
    SB.addItem('mooncharm', 1); SB.state.gold += 600;
    await rewardBox('Clue found: the Split Crescent', ['Someone is buying the very stone the seal is made of.', '<span class="coin"></span> +600 gold, 1 Moon Charm.', '📜 <b>Hidden quest:</b> Shadow Scrolls may now drop from missions. Collect 3.']);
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
    SB.flag('region_caverns', true);
    await rewardBox('Kenji joined your team!', ['⚡ <b>Kenji</b> (Lightning Striker) hits hard and stuns.', '🗺 <b>Echo Caverns</b> (Lv 20 to 31) is now open.', 'You have 3 allies now. Pick your 2 favorites in <b>Team</b>.']);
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
    SB.state.gold += 900; SB.addItem('cpill', 3);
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
    SB.flag('region_ridge', true);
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
    await rewardBox('New region unlocked', ['🌋 <b>Ashen Ridge</b> (Lv 30 to 40) is now open.', 'A legendary fighter, the Iron Monk, is said to train at the summit…']);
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
    SB.giveWeapon('moonlit_tanto');
    const r = await fight({ title: 'Spar: Sensei Ren', bg: 'training', waves: [[L('ren_spar', 40)]], canTame: false, yieldLine: 'Enough. Ha… you\'ve truly grown.', xpMul: 1.3 });
    if (!won(r)) return false;
    await play([
      ['bg', 'village_dusk'], ['music', 'sad'], ['show', 'ren', 'right'], ['show', 'me', 'left', false],
      ['say', 'ren', 'Good. Very good.'],
      ['say', 'ren', 'Whatever happens tomorrow, protect yourself, {name}. Even from the people you trust.'],
    ]);
    await rewardBox('A gift from Sensei Ren', ['⚔ <b class="r-epic">Moonlit Tanto</b>: +40 damage, +8% crit, and restores 4 CP every turn.', 'Equip it from the <b>Ninja</b> menu.']);
    return true;
  });

  M('m12', 'The Adept Exam', 40, 'The day has come. Pass the exam and become an Adept.', async () => {
    await play([
      ['bg', 'arena'], ['music', 'village'], ['show', 'gendo', 'center'], ['show', 'aoi', 'farleft', false], ['show', 'daichi', 'farright'], ['show', 'kenji', 'left', false],
      ['say', 'gendo', 'Candidates! I am Gendo Kurogane, your examiner. The Adept Exam has three stages.'],
      ['say', 'gendo', 'Stage one: the written exam. A ninja who doesn\'t understand chakra is just a thug with a knife.'],
      ['say', 'daichi', 'A… written test? Nobody said there\'d be READING.'],
    ]);
    for (;;) {
      const score = await quiz();
      if (score >= 4) { await SB.info('Written exam', `<div style="font-size:20px">Score: <b class="gold-t">${score}/5</b>. You pass!</div>`); break; }
      await SB.info('Written exam', `<div style="font-size:20px">Score: <b class="el-fire">${score}/5</b>. You need 4 to pass. Proctor Gendo sighs and hands you a new sheet.</div>`, 'Try again');
    }
    await play([
      ['bg', 'forest'], ['music', 'battle'], ['show', 'gendo', 'center'],
      ['say', 'gendo', 'Stage two: the Forest of Trials. Three battles, back to back. No rest in between. Only the strong make it out.'],
    ]);
    let carry = null;
    const forest = [
      [L('cand_fire', 39), L('cand_water', 39)],
      [L('cand_earth', 40), L('ash_boar', 39), L('cand_water', 39)],
      [L('cand_fire', 40), L('cand_earth', 40), L('cand_water', 40)],
    ];
    for (let i = 0; i < 3; i++) {
      const r = await fight({ title: `Forest of Trials ${i + 1}/3`, bg: 'forest', waves: [forest[i]], carry, canTame: false, noResults: i < 2 });
      if (!won(r)) return false;
      carry = {}; for (const k in r.carry) carry[k] = { hp: Math.min(1, r.carry[k].hp + 0.3), cp: Math.min(1, r.carry[k].cp + 0.3) };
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
    const st = SB.state;
    st.rank = 'adept'; if (!st.badges.includes('adept')) st.badges.push('adept');
    SB.giveCos('o_adept'); SB.giveWeapon('adept_blade'); SB.addItem('mooncharm', 2);
    const ne = await pickElements(1, st.elements, 'Adept reward: a new element');
    st.elements.push(ne[0]);
    Object.values(D.JUTSU).filter(j => j.el === ne[0] && j.lvl <= st.level).forEach(j => st.notices.push({ t: 'jutsu', id: j.id }));
    SB.learn(ne[0] + '1');
    SB.save();
    await rewardBox('🏅 ADEPT RANK ACHIEVED', [`${G.iconImg('crest', 4)} <b class="gold-t">Adept Crest</b> badge earned!`, `New element: <b class="el-${ne[0]}">${D.ELEMENTS[ne[0]].name}</b>. Learn its jutsu at the Academy.`, '✦ Second <b>talent slot</b> unlocked.', '⚔ <b class="r-epic">Adept\'s Blade</b> and the <b>Adept Jacket</b> outfit.', '2 Moon Charms.']);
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
    SB.flag('ch1_done', true);
    await SB.fadeOut();
    SB.audio.play('title');
    const m = SB.openModal(null, `<div class="col" style="gap:16px;text-align:center;padding:16px">
      <div class="logo" style="font-size:52px">END OF CHAPTER 1</div>
      <div style="font:700 26px 'Pixelify Sans';color:#cfd6ff">The Breaking Seal</div>
      <div class="muted" style="font-size:17px">Thank you for playing.<br>Your journey continues in <b class="gold-t">Chapter 2: The Shadow Exam</b> (Lv 60).</div>
      <div class="muted small-t">You can keep playing: hunt rare pets, find hidden talents, and beat the optional bosses.</div>
      <div><button class="btn gold ok">Return to the village</button></div></div>`, { cls: 'narrow', noClose: true, noBackdrop: true });
    SB.fadeIn();
    m.body.querySelector('.ok').onclick = () => m.close();
    await m.done;
    return true;
  });

  // ---------------- prologue ----------------
  SB.prologue = async () => {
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
  };

  // ---------------- hidden quest & optional bosses ----------------
  SB.hermitQuest = async () => {
    await play([
      ['bg', 'bamboo'], ['music', 'mystery'], ['show', 'hermit', 'right'], ['show', 'me', 'left', false],
      ['narr', 'Deep in the grove, the three Shadow Scrolls grow warm in your pack. The bamboo parts. A man in a straw hat sits where no path leads.'],
      ['say', 'hermit', 'Three scrolls, gathered by one with two affinities. The old ink chose well.'],
      ['say', 'hermit', 'Shadow Step is not taught. It is survived. Show me you can find me.'],
    ]);
    const r = await fight({ title: 'The Hermit\'s Trial', bg: 'bamboo', music: 'boss', waves: [[L('hermit', Math.max(22, SB.state.level))]], canTame: false, drops: [{ type: 'cos', id: 'o_shadow' }] });
    if (!won(r)) return false;
    const st = SB.state;
    if (!st.talents.includes('shadow')) st.talents.push('shadow');
    if (st.talentEq.length < SB.talentSlots()) st.talentEq.push('shadow');
    st.quest.scrolls = 0; st.items.shadow_scroll = 0; SB.flag('hermit_done', true); SB.save();
    await play([['bg', 'bamboo'], ['show', 'hermit', 'right'], ['say', 'hermit', 'Good. Walk where the light forgets to look. And {name}… the moon has a dark side too. Remember that.']]);
    await rewardBox('Secret Talent: Shadow Step', [`${G.iconImg('shadow', 4)} <b class="el-shadow">Shadow Step</b> learned!`, 'Passive: +12% evasion, +5% crit.', 'Jutsu: Shadow Strike, Phantom Clone, Night Ambush.', 'Equip talents in the <b>Ninja</b> menu.']);
    return true;
  };
  SB.ironMonkFirst = async () => {
    const st = SB.state;
    if (!st.talents.includes('iron')) st.talents.push('iron');
    if (st.talentEq.length < SB.talentSlots()) st.talentEq.push('iron');
    SB.giveCos('o_monk'); SB.giveWeapon('monk_staff'); SB.flag('monk_done', true); SB.save();
    await play([['bg', 'ridge'], ['music', 'mystery'], ['show', 'monk', 'right'], ['show', 'me', 'left', false],
      ['say', 'monk', 'Hm. You struck true, and you did not break. Then my discipline is yours.'],
      ['say', 'monk', 'A body of iron. A heart of fire. Do not waste either.']]);
    await rewardBox('Secret Talent: Iron Body', [`${G.iconImg('iron', 4)} <b class="el-iron">Iron Body</b> learned!`, 'Passive: +12% defense, +8% max HP.', 'Jutsu: Iron Skin, Steel Breaker, Unbreakable Will.', 'Also: <b>Staff of the Iron Monk</b> and <b>Iron Monk Robes</b>.']);
  };

  SB.STORY = STORY;
  SB.nextStory = () => STORY.find(m => !SB.storyDone(m.id));
  SB.runStory = async id => {
    const m = STORY.find(x => x.id === id);
    const ok = await m.run();
    endScene();
    if (ok) { if (!SB.state.story.done.includes(id)) SB.state.story.done.push(id); }
    SB.save();
    return ok;
  };
})();
