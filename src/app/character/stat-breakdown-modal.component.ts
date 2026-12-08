import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { DIALOG_DATA } from '@angular/cdk/dialog';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Stats } from '../core/damage-engine';
import { START_STATS, StatSource } from '../core/stat-engine';
import { dataName } from '../core/game-text';
import { getEcho } from '../data/echos';
import { getWeapon } from '../data/weapons';
import { Character } from '../shared/models/character.model';
import { DialogPanelComponent } from '../shared/ui/dialog-panel.component';

export interface StatBreakdownData {
  character: Character;
  key: keyof Stats;
}

interface Row {
  label: string;
  params?: Record<string, string>;
  value: string;
}

/** Where a calculated attribute comes from: one row per source and the sum, step by step */
@Component({
  selector: 'app-stat-breakdown-modal',
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'block w-[min(32rem,calc(100vw-2rem))]' },
  imports: [TranslocoPipe, DialogPanelComponent],
  template: `
    <app-dialog-panel [title]="'char.breakdown.title' | transloco: { stat: ('char.statRows.' + key | transloco) }" titleId="breakdown-title">
      <table class="ui-table w-full text-sm">
        <thead>
          <tr>
            <th class="text-left">{{ 'char.breakdown.source' | transloco }}</th>
            <th class="text-right">{{ 'char.breakdown.value' | transloco }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows; track $index) {
            <tr>
              <td>{{ 'char.breakdown.' + row.label | transloco: row.params }}</td>
              <td class="text-right font-mono tabular-nums">{{ row.value }}</td>
            </tr>
          }
        </tbody>
      </table>
      <h3 class="mt-4 text-xs font-bold text-ink">{{ 'char.breakdown.calculation' | transloco }}</h3>
      <ul class="mt-1 space-y-1 font-mono text-sm text-body">
        @for (line of lines; track $index) {
          <li>{{ line }}</li>
        }
      </ul>
    </app-dialog-panel>
  `
})
export class StatBreakdownModalComponent {
  private transloco = inject(TranslocoService);
  private data = inject<StatBreakdownData>(DIALOG_DATA);
  protected key = this.data.key;
  protected rows: Row[] = [];
  protected lines: string[] = [];
  private locale = this.transloco.getActiveLang() === 'pt' ? 'pt-BR' : 'en-US';

  constructor() {
    const { character, key } = this.data;
    if (key === 'hp' || key === 'dmg' || key === 'def') this.mainStat(character, key);
    else this.addStat(character, key);
  }

  /** HP, ATK and DEF: base × (1 + %) + flat, and the ATK some characters get from the Energy Regen */
  private mainStat(character: Character, key: 'hp' | 'dmg' | 'def') {
    const base = character.data.base[key === 'dmg' ? 'atk' : key];
    const weapon = character.weapon && getWeapon(character.weapon.id);
    const weaponAtk = key === 'dmg' && weapon ? weapon.atk : 0;
    this.rows.push({ label: 'base', value: this.num(base) });
    if (weaponAtk) this.rows.push({ label: 'weaponAtk', value: this.num(weaponAtk) });

    const pcts: number[] = [], flats: number[] = [];
    for (const source of character.statSources) {
      const pct = source.modifier.pct[key], flat = source.modifier.flat[key];
      if (!pct && !flat) continue;
      if (pct) pcts.push(pct);
      if (flat) flats.push(flat);
      const value = [pct ? this.num(pct) + '%' : '', flat ? '+' + this.num(flat) : ''].filter(Boolean).join(' + ');
      this.rows.push({ ...this.label(character, source), value });
    }

    const total = base + weaponAtk, pct = this.sum(pcts), flat = this.sum(flats);
    const value = Math.round(total * (1 + pct / 100) + flat);
    if (weaponAtk) this.lines.push(`${this.num(base)} + ${this.num(weaponAtk)} = ${this.num(total)}`);
    if (pcts.length > 1) this.lines.push(`${pcts.map(p => this.num(p) + '%').join(' + ')} = ${this.num(pct)}%`);
    if (flats.length > 1) this.lines.push(`${flats.map(f => this.num(f)).join(' + ')} = ${this.num(flat)}`);
    this.lines.push(`${this.num(total)} × (1 + ${this.num(pct)}%)${flat ? ' + ' + this.num(flat) : ''} = ${this.num(value)}`);

    const fromRegen = character[key] - value;
    if (fromRegen) {
      this.rows.push({ label: 'fromRegen', params: { name: dataName(character.data.atkFromEnergyRegen?.name ?? '') }, value: '+' + this.num(fromRegen) });
      this.lines.push(`${this.num(value)} + ${this.num(fromRegen)} = ${this.num(character[key])}`);
    }
  }

  /** The other attributes: the start value plus what each source adds */
  private addStat(character: Character, key: keyof Stats) {
    const start = START_STATS[key as keyof typeof START_STATS] ?? 0;
    const values = start ? [start] : [];
    if (start) this.rows.push({ label: 'start', value: this.num(start) + '%' });
    for (const source of character.statSources) {
      const value = source.modifier.add[key as keyof typeof START_STATS];
      if (!value) continue;
      values.push(value);
      this.rows.push({ ...this.label(character, source), value: this.num(value) + '%' });
    }
    this.lines.push(`${values.length ? values.map(v => this.num(v) + '%').join(' + ') : '0%'} = ${this.num(character[key])}%`);
  }

  private label(character: Character, source: StatSource): Pick<Row, 'label' | 'params'> {
    switch (source.kind) {
      case 'echo': return { label: 'echo', params: { slot: String(source.slot), name: dataName(getEcho(source.id!)?.name ?? '') } };
      case 'mainSlot': return { label: 'mainSlot', params: { name: dataName(getEcho(source.id!)?.name ?? '') } };
      case 'weapon': return { label: 'weapon', params: { name: dataName(getWeapon(character.weapon!.id)?.name ?? ''), rank: String(character.weapon!.rank) } };
      case 'sonata': return { label: 'sonata', params: { name: this.transloco.translate(`sonatas.${source.id}.name`), pieces: String(source.pieces) } };
      case 'chain': return { label: 'chain', params: { n: String(character.chain) } };
      default: return { label: source.kind };
    }
  }

  private sum(values: number[]): number {
    return values.reduce((a, b) => a + b, 0);
  }

  private num(value: number): string {
    return value.toLocaleString(this.locale, { maximumFractionDigits: 2 });
  }
}
