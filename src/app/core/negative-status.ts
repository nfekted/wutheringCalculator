import { statusTickValue } from './damage-engine';
import { gameText } from './game-text';

/** A Negative Status on the target: it deals damage on its own, every `interval` points while it lasts */
export type NegativeStatus = 'aeroErosion' | 'spectroFrazzle' | 'electroFlare' | 'fusionBurst' | 'glacioChafe' | 'havocBane';

export interface NegativeStatusData {
  /** Max stacks, before anything raises it */
  max: number;
  /** In points; shared by every stack, a new stack starts it over. Without it, each tick takes 1 stack and it ends at 0 */
  duration?: number;
  /** Points between two ticks */
  interval: number;
  /** Multiplier of 1, 2, 3... stacks; each stack over the list adds `extraPerStack` (with `extraGrowth`, the last step plus that much more each time) */
  stacks: number[];
  extraPerStack: number;
  extraGrowth?: number;
  /** No ticks: the stacks stay until a hit takes them to the max, then 1 hit with the max stacks and they are gone (the others are lost) */
  burstAtMax?: boolean;
  /** With `burstAtMax`: each time it is applied, 1 hit with the stacks it has then (at the max, that hit only, and they are gone) */
  hitOnApply?: boolean;
  /** Each tick takes half of the stacks (rounded down) */
  halvesOnTick?: boolean;
  /** No damage: each stack takes this % of the DEF of the target (it only lasts its duration) */
  defDown?: number;
  /** Stacks applied over the max go to this one, up to `max` (raised as the status): each one adds `perStack`% to the next tick, which takes them all */
  overflow?: { max: number; perStack: number };
}

export const NEGATIVE_STATUS: Record<NegativeStatus, NegativeStatusData> = {
  aeroErosion: { max: 3, duration: 15, interval: 3, stacks: [0.36, 0.899, 1.799, 2.698, 3.597, 4.497], extraPerStack: 0.8995 },
  spectroFrazzle: {
    max: 10, interval: 3,
    stacks: [0.24, 0.4355, 0.6298, 0.8251, 1.02, 1.216, 1.409, 1.605, 1.8, 1.995], extraPerStack: 0.195,
  },
  // Not official yet: 1 stack x1, +0.5 for each other one
  electroFlare: {
    max: 10, duration: 10, interval: 3, stacks: [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5], extraPerStack: 0.5,
    halvesOnTick: true, overflow: { max: 10, perStack: 10 },
  },
  // Not official yet: each step 2.5 more than the one before
  fusionBurst: {
    max: 10, interval: 0, stacks: [2, 5, 10, 17.5, 27.5, 40, 55, 72.5, 92.5, 115, 140, 167.5, 197.5], extraPerStack: 0, extraGrowth: 2.5,
    burstAtMax: true,
  },
  // Not official yet: 0.35 for each stack; at the max the target is Frozen (no damage) and the stacks are gone
  glacioChafe: {
    max: 10, interval: 0, stacks: [0.35, 0.7, 1.05, 1.4, 1.75, 2.1, 2.45, 2.8, 3.15, 3.5], extraPerStack: 0.35,
    burstAtMax: true, hitOnApply: true,
  },
  havocBane: { max: 3, duration: 15, interval: 0, stacks: [0], extraPerStack: 0, defDown: 2 },
};

/** Name of the status (names in `game.status`) */
export function statusName(status: NegativeStatus): string {
  return gameText(`game.status.${status}`);
}

/** Name of the overflow of the status (e.g. Electro Rage) */
export function overflowName(status: NegativeStatus): string {
  return gameText(`game.status.${status}Overflow`);
}

/** Multiplier of a character level 90 (the level is fixed) */
const LEVEL_MULTIPLIER = 3674;
const STATUS_BASE = 1.25078;

/**
 * Value of one tick with that many stacks. It ignores the attributes of the character (ATK, crit, DMG Bonus);
 * only the enemy mitigation applies (nothing amplifies a status yet)
 */
export function statusTick(status: NegativeStatus, stacks: number, overflow = 0): number {
  const data = NEGATIVE_STATUS[status];
  const listed = Math.min(stacks, data.stacks.length);
  let multiplier = data.stacks[listed - 1] + Math.max(0, stacks - data.stacks.length) * data.extraPerStack;
  if (data.extraGrowth) {
    let step = data.stacks[listed - 1] - data.stacks[listed - 2];
    for (let n = listed; n < stacks; n++) multiplier += (step += data.extraGrowth);
  }
  return statusHit(multiplier * (1 + overflow * (data.overflow?.perStack ?? 0) / 100));
}

/** DEF of a level 90 character and of a level 100 enemy, in the DEF multiplier (it gives the 0.49 of the enemy mitigation) */
const CHARACTER_DEF = 800 + 8 * 90;
const ENEMY_DEF = 792 + 8 * 100;

/** How much more damage a hit deals with this part (0 to 1) of the DEF of the enemy taken away */
export function defFactor(reduction: number): number {
  return (CHARACTER_DEF + ENEMY_DEF) / (CHARACTER_DEF + ENEMY_DEF * (1 - reduction));
}

/** Value of a hit of a status with this DMG Multiplier */
export function statusHit(multiplier: number): number {
  return statusTickValue(LEVEL_MULTIPLIER * STATUS_BASE * multiplier);
}
