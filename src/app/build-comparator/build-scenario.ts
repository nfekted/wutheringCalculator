import { TranslocoService } from '@jsverse/transloco';
import { ChainNode, RotationStep } from '../data/character-data.model';
import { WeaponData } from '../data/weapons/weapon-data.model';
import { TeamResult, simulateRotation, simulateTeam } from '../core/team-engine';
import { Character } from '../shared/models/character.model';
import { Team, characterSteps } from '../shared/models/team.model';

/** What the Build Comparator dialog gets: the character, and every character and team to pick a team scenario */
export interface BuildComparatorData {
  character: Character;
  characters: Character[];
  teams: Team[];
}

/** Total of one member, or of one hit of a member, before and after */
export interface CompareLine {
  name: string;
  before: number;
  after: number;
}

export interface Comparison {
  before: number;
  after: number;
  /** One per member of the team (only the character in the solo rotation) */
  members: CompareLine[];
  /** Hits added up by member and name, in the order they first come */
  hits: (CompareLine & { member: string })[];
  /** Steps of the character that gave a row after the change */
  played: Set<string>;
}

/** Saved teams with the character and every slot filled */
export function teamsWith(character: Character, characters: Character[], teams: Team[]): Team[] {
  return teams.filter(team => team.members.includes(character.index) && team.members.every(m => m !== null && !!characters[m]));
}

/**
 * Plays the scenario (the solo rotation when `team` is null, or the team rotation) with the character as it is and with `after` in its place.
 * `afterSteps` turns the hits of the character into the ones `after` plays. Damage hits count, or healing hits in the healing view
 */
export function compare(character: Character, after: Character, team: Team | null, characters: Character[], healing: boolean,
  afterSteps: (steps: RotationStep[]) => RotationStep[] = steps => steps): Comparison {
  const members = team ? team.members.map(m => characters[m!]) : [character];
  const steps = team ? members.map((member, i) => team.steps?.[i] ?? characterSteps(member)) : [characterSteps(character)];
  const slot = members.indexOf(character);
  const afterMembers = members.map((member, i) => i === slot ? after : member);
  const afterList = steps.map((list, i) => i === slot ? afterSteps(list) : list);
  const run = (list: Character[], playing: RotationStep[][]) => team ? simulateTeam(list, playing, team.rotations ?? 1) : simulateRotation(list[0], playing[0]);
  const before = run(members, steps);
  const changed = run(afterMembers, afterList);

  const counts = (result: TeamResult, list: Character[]) => result.rows.map(row => healing ? !row.damage && isHeal(list[row.slot], row.step) : row.damage);
  const beforeCounts = counts(before, members);
  const afterCounts = counts(changed, afterMembers);

  const memberLines = members.map(member => ({ name: member.name, before: 0, after: 0 }));
  const hits = new Map<string, CompareLine & { member: string }>();
  const add = (result: TeamResult, counted: boolean[], key: 'before' | 'after') => result.rows.forEach((row, i) => {
    if (!counted[i]) return;
    memberLines[row.slot][key] += row.buffed;
    // The stacks of a status tick are left out of its name, so its ticks add up
    const name = row.auto ? row.name.replace(/ \(\d+\)( \+ .*)?$/, '') : row.name;
    const id = `${row.slot}|${name}`;
    const line = hits.get(id) ?? { member: members[row.slot].name, name, before: 0, after: 0 };
    line[key] += row.buffed;
    hits.set(id, line);
  });
  add(before, beforeCounts, 'before');
  add(changed, afterCounts, 'after');

  return {
    before: memberLines.reduce((sum, line) => sum + line.before, 0),
    after: memberLines.reduce((sum, line) => sum + line.after, 0),
    members: memberLines,
    hits: [...hits.values()],
    played: new Set(changed.rows.filter(row => row.slot === slot).map(row => `${row.step.section}:${row.step.index}`)),
  };
}

/** The text of the result: `what` changed (already translated), how much more or less it gives, in the solo rotation or in the team */
export function comparisonText(transloco: TranslocoService, comparison: Comparison, what: string, character: Character, team: Team | null, healing: boolean): string {
  const type = healing ? transloco.translate('char.heal') : 'DMG';
  const where = team ? transloco.translate('char.build.whereTeam', { team: team.name }) : transloco.translate('char.build.whereSolo', { char: character.name });
  const { before, after } = comparison;
  if (Math.round(before) === Math.round(after)) return transloco.translate('char.build.same', { what, type, where });
  const perc = before > 0 ? (Math.abs(after - before) / before * 100).toFixed(2) : '–';
  return transloco.translate(after > before ? 'char.build.better' : 'char.build.worse',
    { what, type, where, perc, value: Math.round(after).toLocaleString(), value2: Math.round(before).toLocaleString() });
}

/** A healing step (as `rotationHit` sees its kind) */
function isHeal(character: Character, step: RotationStep): boolean {
  const hit = character.stepHit(step);
  return (character.mode > 0 && hit?.altKind ? hit.altKind : hit?.kind) === 'heal';
}

/** The new hits of the nodes above `from` up to the chain of `after` that replace or follow a hit, put in the steps */
export function chainSteps(after: Character, from: number, steps: RotationStep[]): RotationStep[] {
  const moves = (after.baseData.chains ?? []).slice(from, after.chain).flatMap(node => node.newHits ?? []).filter(n => n.replaces || n.after);
  return steps.flatMap(step => {
    const key = `${step.section}:${step.index}`;
    let list = [step];
    for (const move of moves) {
      const added: RotationStep = { section: move.section, index: after.data[move.section].hits.findIndex(hit => hit.name === move.hit.name) };
      if (move.replaces === key) list = list.map(s => s === step ? added : s);
      if (move.after === key) list.push(added);
    }
    return list;
  });
}

const teamBuff = (buff: { target?: string }) => buff.target === 'team' || buff.target === 'incoming';

/** A node with something the solo rotation does not count: buffs for the team or the next character, a field, Negative Statuses */
export function chainTeamEffects(node: ChainNode): boolean {
  return !!(node.outroBuffs?.length || node.outroStatBuffs?.length || node.field || node.statuses
    || node.passiveBuffs?.some(teamBuff) || Object.values(node.stateBuffs ?? {}).some(list => list.some(teamBuff))
    || Object.values(node.hits ?? {}).some(hit => hit.statusMax || hit.buffs?.some(teamBuff)));
}

/** A weapon with something the solo rotation does not count: an Outro, buffs for the team, Negative Statuses */
export function weaponTeamEffects(weapon: WeaponData): boolean {
  return !!weapon.outro || !!weapon.triggers?.some(trigger => trigger.statusAmplification || trigger.onTarget || trigger.buffs.some(teamBuff));
}
