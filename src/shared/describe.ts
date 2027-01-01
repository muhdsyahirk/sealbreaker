// ============================================================
// Plain-language descriptions built from a skill's numbers, so every pet move (and any jutsu
// without a hand-written line) can explain itself in menus and battle tooltips.
// ============================================================
import { D, type SkillEffects, type Target, type StatusRoll } from './data';

const WHO: Record<Target, string> = {
  enemy: 'one enemy', enemies: 'all enemies', random: 'random enemies', self: 'yourself',
  ally: 'one ally', allies: 'your whole team', lowally: 'the most hurt ally',
};
const pct = (v: number) => Math.round(v * 100) + '%';
const turns = (n: number) => `${n} turn${n === 1 ? '' : 's'}`;
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** What a buff does, in words: "+30% speed", "halves the next hit"... */
function buffText(k: string, v?: number): string {
  switch (k) {
    case 'haste': return `+${pct(v || 0)} speed`;
    case 'evade': return `+${pct(v || 0)} evasion`;
    case 'power': return `+${pct(v || 0)} damage`;
    case 'critup': return `+${pct(v || 0)} crit chance`;
    case 'regen': return `heals ${pct(v || 0)} HP every turn`;
    case 'guard': return 'halves the next hit';
    case 'taunt': return 'draws enemy attacks';
    case 'clone': return `${v || 1} clones absorb attacks`;
    default: return D.STATUS[k]?.name || k;
  }
}
const buffs = (list: StatusRoll[]) => list.map(([k, , n, v]) => `${buffText(k, v)} (${turns(n)})`).join(', ');

export function describeSkill(s: SkillEffects & { tgt: Target }): string {
  const out: string[] = [];
  if (s.mult) {
    const many = (s.hits || 1) > 1;
    out.push(`${many ? `${s.hits} hits on ${WHO[s.tgt]}` : `Hits ${WHO[s.tgt]}`} for ${pct(s.mult)} power${many ? ' each' : ''}.`);
    if (s.crit) out.push(`+${pct(s.crit)} crit chance.`);
    if (s.pierce) out.push(`Ignores ${pct(s.pierce)} of defense.`);
    if (s.nodge) out.push('Cannot miss.');
    if (s.drain) out.push(`Heals you for ${pct(s.drain)} of the damage.`);
  }
  for (const [k, ch, n] of s.st || []) out.push(`${ch >= 1 ? 'Inflicts' : pct(ch) + ' chance of'} ${D.STATUS[k]?.name || k} (${turns(n)}).`);
  if (s.heal && !s.mult) out.push(`Heals ${WHO[s.tgt]} for ${pct(s.heal)} HP.`);
  if (s.shield && !s.mult) out.push(`Shields ${WHO[s.tgt]} for ${pct(s.shield)} of your max HP.`);
  if (s.buff) out.push(`${cap(WHO[s.tgt])}: ${buffs(s.buff)}.`);
  if (s.cleanse) out.push('Removes harmful effects.');
  if (s.self) out.push(`${s.mult || s.buff ? 'You' : 'Yourself'}: ${buffs(s.self)}.`);
  if (s.teamHeal) out.push(`Also heals your whole team for ${pct(s.teamHeal)} HP.`);
  if (s.teamShield) out.push(`Also shields your whole team for ${pct(s.teamShield)} of your max HP.`);
  if (s.cpGain) out.push(`Restores ${pct(s.cpGain)} chakra.`);
  return out.join(' ');
}
