// What a ninja can look like: the choices in the character creator and their colors.
// These ids are stored in saves, so they never change; only the way they are drawn does.

export const SKINS: [string, string][] = [['#ffe3c8', '#f0bfa0'], ['#f7cba3', '#dca27c'], ['#e2a87a', '#c4875c'], ['#b97b4f', '#985f39'], ['#86512f', '#683d22']];

export const HAIR_COLORS: Record<string, [string, string]> = {
  black: ['#2b2433', '#17121e'], brown: ['#6e4428', '#4c2d19'], chestnut: ['#9a5a2c', '#74401c'], blond: ['#f2cc66', '#c99b3a'],
  red: ['#d9472b', '#a3301b'], orange: ['#f08a2c', '#c0651a'], silver: ['#d6dbe8', '#a4abc2'], white: ['#f6f6f6', '#c9cad6'],
  blue: ['#3c5fe0', '#2a42a6'], navy: ['#2b3a7a', '#1c2652'], teal: ['#2fb3b0', '#1f807e'], green: ['#3db374', '#2a7f52'],
  pink: ['#f58ab9', '#c4608f'], purple: ['#8250d8', '#5c35a3'],
};

export const EYE_COLORS: Record<string, string> = {
  brown: '#6a3a1e', black: '#1b1426', blue: '#2f6fe0', green: '#2f9e55', red: '#d0303a', gold: '#e0a020', purple: '#8a4ad8', grey: '#7c8496', teal: '#20a0a0',
};

export const CLOTH_COLORS: Record<string, [string, string]> = {
  navy: ['#33449a', '#243172'], crimson: ['#c0343c', '#8c252c'], forest: ['#3d8048', '#2a5a32'], black: ['#2e2e3c', '#1d1d27'],
  white: ['#ececf2', '#b9b9cc'], orange: ['#e67c2a', '#b25a1c'], teal: ['#2c9690', '#1e6b67'], purple: ['#6e42a8', '#4e2e78'],
  grey: ['#717890', '#53586e'], brown: ['#7e5534', '#5a3c24'], pink: ['#e47eac', '#b0587e'], yellow: ['#e6c444', '#b09628'],
  sky: ['#5eaee6', '#3e80b0'], maroon: ['#702434', '#4e1824'], olive: ['#7a7a3a', '#5a5a28'], tan: ['#c8a878', '#a08458'],
};

/** Hair styles. 'bald' and 'hood' are for story characters and enemies only. */
export const HAIR_STYLES = ['spiky', 'short', 'ponytail', 'long', 'bob', 'topknot', 'messy', 'buns', 'bald', 'hood'] as const;
export const ACCESSORIES = ['none', 'clothmask', 'veilmask', 'ashmask', 'goggles', 'foxmask', 'strawhat', 'scarf', 'bandana', 'horns', 'eyepatch', 'beard', 'crown'] as const;
export const BACK_ITEMS = ['none', 'scroll', 'sword', 'gourd', 'shuriken', 'cape', 'wings', 'basket', 'flag'] as const;
export const WEAPON_SHAPES = ['kunai', 'tanto', 'sai', 'staff', 'sword', 'nodachi', 'kama', 'fan', 'claws', 'hammer', 'harpoon', 'none'] as const;
export const OUTFIT_STYLES = ['gi', 'vest', 'robe', 'coat', 'armor', 'kimono'] as const;
