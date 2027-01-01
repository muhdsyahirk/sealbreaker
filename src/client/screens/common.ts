// Small pieces of HTML shared by the village menus and the world map.
import { D } from '../../shared/data';
import { fmt } from '../core/app';

export const coin = (n: number) => `<span class="gold-t"><span class="coin"></span> ${fmt(n)}</span>`;
export const elName = (e: string) => D.ELEMENTS[e]?.name || (e === 'shadow' ? 'Shadow' : e === 'iron' ? 'Iron' : '—');
export const elTag = (e: string) => `<span class="tag el-${e}">${elName(e)}</span>`;
/** A pet's job in battle, e.g. "Guardian: Shields the team and draws attacks". */
export const roleLine = (r: string) => { const R = D.PET_ROLES[r]; return R ? `<div class="small-t" style="color:${R.color}">◆ ${R.name} <span class="muted">· ${R.desc}</span></div>` : ''; };
export const roleName = (r: string) => { const R = D.PET_ROLES[r]; return R ? `<span style="color:${R.color}">${R.name}</span>` : ''; };
