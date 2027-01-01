// Who joins a fight: turning saves, allies and pets into fighters.
import { D } from '../data';
import type { PetSave, SaveState } from '../save';
import { activePet, allySkills, allyStats, petMoves, petStats, playerStats } from '../progress';
import type { Stats } from '../progress';
import { jutsuSkill, norm, type UnitInit } from './engine';

export const playerSkillIds = (st: SaveState) => st.loadout.concat(st.talentEq.flatMap(t => D.TALENTS[t]!.jutsu));

export function playerUnit(st: SaveState, owner: string, slot: string, id = 'player'): UnitInit {
  return { kind: 'player', id, name: st.name, owner, el: st.elements[0] || 'none', level: st.level, stats: playerStats(st), skills: playerSkillIds(st).map(jutsuSkill), slot, ...(st.talentEq.length ? { tal: st.talentEq.slice() } : {}) };
}
export function allyUnit(id: string, level: number, owner: string, slot: string, skills = allySkills(id, level), guest = false): UnitInit {
  const a = D.ALLIES[id]!;
  return { kind: 'ally', id, name: a.name, owner, el: a.el, level, stats: allyStats(id, level), skills: skills.map(jutsuSkill), slot, ...(guest ? { guest: true } : {}) };
}
/** `bond`: its owner has the Spirit Bond talent, which makes the pet 20% tougher and stronger. */
export function petUnit(pet: PetSave, owner: string, slot: string, bond = false): UnitInit {
  const P = D.PETS[pet.id]!;
  let stats: Stats = petStats(pet);
  if (bond) stats = { ...stats, hp: Math.round(stats.hp * 1.2), pow: Math.round(stats.pow * 1.2), def: Math.round(stats.def * 1.2) };
  return { kind: 'pet', id: pet.id, name: pet.nick || P.name, owner, el: P.el, level: pet.level, stats, skills: petMoves(pet).map(m => norm(m, P.el)), slot, petUid: pet.uid };
}

export interface SoloOptions {
  solo?: boolean; team?: string[]; guests?: string[]; guestLv?: number; guestSkills?: Record<string, string[]>;
  noPet?: boolean; carry?: Record<string, { hp: number; cp: number }>;
}
/** A one-player party: you, up to two allies, story guests and your active pet. Slots: player, a0, a1, g0, pet. */
export function soloParty(st: SaveState, cfg: SoloOptions, owner = 'p0'): UnitInit[] {
  const party: UnitInit[] = [playerUnit(st, owner, 'player')];
  const team = cfg.solo ? [] : (cfg.team || st.team).slice(0, 2);
  team.forEach((id, i) => party.push(allyUnit(id, st.level, owner, i === 0 ? 'a0' : 'a1')));
  (cfg.guests || []).forEach((id, i) => {
    const L = Math.max(st.level, cfg.guestLv || 0);
    const skills = (cfg.guestSkills && cfg.guestSkills[id]) || D.ALLIES[id]!.skills.map(s => s[0]);
    party.push(allyUnit(id, L, owner, team.length === 0 && i === 0 ? 'a0' : team.length < 2 && i === 0 ? 'a1' : 'g0', skills, true));
  });
  const pet = !cfg.noPet && activePet(st);
  if (pet) party.push(petUnit(pet, owner, 'pet', st.talentEq.includes('bond')));
  // HP and chakra carried over from the previous fight of a story chain
  const carry = cfg.carry || {};
  for (const u of party) {
    const c = carry[u.id];
    if (c) { u.hp = Math.max(1, Math.round(u.stats.hp * c.hp)); u.cp = Math.round(u.stats.cp * c.cp); }
  }
  return party;
}
