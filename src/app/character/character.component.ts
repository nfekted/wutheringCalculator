import { Component, ChangeDetectionStrategy, inject, input, output, signal } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService, provideTranslocoScope } from '@jsverse/transloco';
import { SectionKey } from '../data/character-data.model';
import { Levels, Stats } from '../core/damage-engine';
import { BuildComparatorModalComponent } from '../build-comparator/build-comparator-modal.component';
import { BuildComparatorData } from '../build-comparator/build-scenario';
import { EchoSetModalComponent } from '../echo-set/echo-set-modal.component';
import { RotationBuilderModalComponent } from '../rotation-builder/rotation-builder-modal.component';
import { WeaponModalComponent } from '../weapon/weapon-modal.component';
import { StatBreakdownData, StatBreakdownModalComponent } from './stat-breakdown-modal.component';
import { getWeapon } from '../data/weapons';
import { Character } from '../shared/models/character.model';
import { Team } from '../shared/models/team.model';
import { ConfirmService } from '../shared/ui/confirm.service';
import { DamageTableComponent } from './damage-table.component';
import { DataNamePipe } from '../shared/ui/data-name.pipe';

interface StatField {
  key: keyof Stats;
  visible?: (character: Character) => boolean;
}

const STAT_FIELDS: StatField[] = [
  { key: 'hp', visible: c => c.hpScale },
  { key: 'dmg' },
  { key: 'def', visible: c => c.defScale },
  { key: 'cChance' },
  { key: 'cDmg' },
  { key: 'skillBonus' },
  { key: 'basicBonus' },
  { key: 'heavyBonus' },
  { key: 'liberationBonus' },
  { key: 'elementalBonus' },
  { key: 'echoBonus', visible: c => c.usesEcho },
  { key: 'healingBonus', visible: c => c.data.hasHealing },
  { key: 'energyRegen', visible: c => c.erScale },
];

@Component({
    selector: 'app-character',
    templateUrl: './character.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [FormsModule, DatePipe, DecimalPipe, TranslocoPipe, DamageTableComponent, DataNamePipe],
    providers: [provideTranslocoScope('char')]
})
export class CharacterComponent {

  private transloco = inject(TranslocoService);
  private dialog = inject(Dialog);
  private confirmation = inject(ConfirmService);

  character = input.required<Character>();
  /** Every character and team, for the team scenarios of the Build Comparator */
  characters = input<Character[]>([]);
  teams = input<Team[]>([]);
  callbackDelete = output<number>();
  changed = output<void>();

  total = signal(false);
  nameEdit = signal(false);
  showHelp = signal(false);
  lang: string = this.transloco.getActiveLang();

  /** Skill levels in the order they are shown, with the icon of each */
  protected levelRows: Array<{ key: keyof Levels; icon: (c: Character) => string }> = [
    { key: 'basic', icon: c => c.data.weapon },
    { key: 'skill', icon: c => c.data.iconSkill + '/skill' },
    { key: 'forte', icon: c => c.data.iconSkill + '/forte' },
    { key: 'liberation', icon: c => c.data.iconSkill + '/liberation' },
    { key: 'intro', icon: c => c.data.iconSkill + '/intro' },
  ];

  /** Tables, in display order */
  protected sections: Array<{ key: SectionKey; open: boolean; dot: string }> = [
    { key: 'basic', open: true, dot: 'bg-kind-basic' },
    { key: 'skill', open: true, dot: 'bg-kind-skill' },
    { key: 'liberation', open: true, dot: 'bg-kind-liberation' },
    { key: 'forte', open: false, dot: 'bg-kind-heavy' },
    { key: 'intro', open: false, dot: 'bg-kind-intro' },
    { key: 'outro', open: false, dot: 'bg-kind-outro' },
  ];

  /** Highest damage total of a section, shown on its closed header (healing rows are skipped) */
  protected peak(key: SectionKey): number {
    const hits = this.character().data[key].hits;
    return this.character().results[key]
      .filter((r, i) => Number.isFinite(r.sum) && hits[i].kind !== 'heal')
      .reduce((max, r) => Math.max(max, r.sum), 0);
  }

  protected fields(): StatField[] {
    return STAT_FIELDS.filter(f => !f.visible || f.visible(this.character()));
  }

  /** With the base known, every attribute but `echoBonus` comes from the Echo Set */
  protected locked(field: StatField): boolean {
    return this.character().hasBase && field.key !== 'echoBonus';
  }

  protected changeLevel(type: keyof Levels, delta: number) {
    const levels = this.character().levels;
    levels[type] = Math.min(10, Math.max(1, levels[type] + delta));
    this.calculate();
  }

  protected changeChain(delta: number) {
    this.character().setChain(this.character().chain + delta);
    this.changed.emit();
  }

  calculate() {
    this.character().calculate();
    this.changed.emit();
  }

  /** With hits in the Rotation build, the mode is locked (the hits belong to it): clear the rotation to change it */
  protected modeLocked(): boolean {
    return (this.character().rotationBuild?.length ?? 0) > 0;
  }

  protected setMode(mode: number) {
    if (this.modeLocked()) return;
    this.character().mode = mode;
    this.calculate();
  }

  protected toggleFavorite() {
    this.character().favorite = !this.character().favorite;
    this.changed.emit();
  }

  protected finishNameEdit() {
    this.nameEdit.set(false);
    this.changed.emit();
  }

  protected openBuildComparator() {
    const data: BuildComparatorData = { character: this.character(), characters: this.characters(), teams: this.teams() };
    const ref = this.dialog.open(BuildComparatorModalComponent, { data, backdropClass: 'app-backdrop', ariaLabelledBy: 'build-title' });
    ref.closed.subscribe(() => this.changed.emit());
  }

  /** Equipped weapon, if any */
  protected weapon() {
    const slot = this.character().weapon;
    return slot ? getWeapon(slot.id) : undefined;
  }

  protected openWeapon() {
    const ref = this.dialog.open(WeaponModalComponent, { data: this.character(), backdropClass: 'app-backdrop', ariaLabelledBy: 'weapon-title' });
    ref.closed.subscribe(() => this.changed.emit());
  }

  /** Where a calculated attribute comes from */
  protected openBreakdown(key: keyof Stats) {
    const data: StatBreakdownData = { character: this.character(), key };
    this.dialog.open(StatBreakdownModalComponent, { data, backdropClass: 'app-backdrop', ariaLabelledBy: 'breakdown-title' });
  }

  protected openEchoSet() {
    const ref = this.dialog.open(EchoSetModalComponent, { data: this.character(), backdropClass: 'app-backdrop', ariaLabelledBy: 'echo-set-title' });
    ref.closed.subscribe(() => this.changed.emit());
  }

  protected openRotationBuilder() {
    const ref = this.dialog.open(RotationBuilderModalComponent, { data: this.character(), backdropClass: 'app-backdrop', ariaLabelledBy: 'rotation-title' });
    ref.closed.subscribe(() => this.changed.emit());
  }

  protected async delete() {
    if (await this.confirmation.confirm(this.transloco.translate('char.delete'))) {
      this.callbackDelete.emit(this.character().index);
    }
  }
}
