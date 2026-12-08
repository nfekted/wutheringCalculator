import { Component, ChangeDetectionStrategy, computed, inject, signal } from '@angular/core';
import { DIALOG_DATA } from '@angular/cdk/dialog';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { WEAPONS, getWeapon } from '../data/weapons';
import { WeaponData, WeaponSlot } from '../data/weapons/weapon-data.model';
import { attributeLabel } from '../echo-set/echo-attribute';
import { Team } from '../shared/models/team.model';
import { DataNamePipe } from '../shared/ui/data-name.pipe';
import { BuildComparatorData, compare, comparisonText, teamsWith, weaponTeamEffects } from './build-scenario';
import { ComparisonResultComponent } from './comparison-result.component';
import { ScenarioPickerComponent } from './scenario-picker.component';

/** Weapon tab of the Build Comparator: the current weapon against another one of the same type, at a rank */
@Component({
  selector: 'app-weapon-comparison',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [FormsModule, TranslocoPipe, DataNamePipe, ComparisonResultComponent, ScenarioPickerComponent],
  template: `
    <p class="text-sm text-mute">{{ 'char.build.weaponInfo' | transloco }}</p>

    <div class="mt-4 grid gap-4 lg:grid-cols-2">
      <section class="ui-card space-y-3 p-4">
        <h3 class="font-bold text-ink">{{ 'char.build.currentWeapon' | transloco }}</h3>
        @if (weaponOf(current()); as weapon) {
          <div class="flex items-center gap-3">
            <img [src]="'assets/img/weapons/' + weapon.id + '.webp'" alt="" class="h-12 w-12 shrink-0" (error)="$any($event.target).hidden = true" />
            <div class="min-w-0">
              <p class="truncate text-sm font-medium text-ink">{{ weapon.name | dataName }} · R{{ current()!.rank }}</p>
              <p class="text-xs text-mute">{{ 'char.attr.dmg' | transloco }} {{ weapon.atk }} · {{ label(weapon) }} {{ weapon.main.value }}</p>
            </div>
          </div>
        } @else {
          <p class="text-sm text-mute">{{ 'char.build.noWeapon' | transloco }}</p>
        }
      </section>

      <section class="ui-card space-y-3 p-4">
        <h3 class="font-bold text-ink">{{ 'char.build.newWeapon' | transloco }}</h3>
        <label class="block text-xs text-mute">
          <span class="mb-1 block">{{ 'char.build.chooseWeapon' | transloco }}</span>
          <select class="ui-input text-sm" [ngModel]="pick()" (ngModelChange)="pick.set($event)">
            <option [ngValue]="null">{{ 'char.echo.choose' | transloco }}</option>
            @for (weapon of weapons; track weapon.id) {
              <option [ngValue]="weapon.id">{{ star(weapon) + (weapon.name | dataName) }}</option>
            }
          </select>
        </label>
        @if (weaponOf(next()); as weapon) {
          <div class="flex flex-wrap items-center gap-3">
            <img [src]="'assets/img/weapons/' + weapon.id + '.webp'" alt="" class="h-12 w-12 shrink-0" (error)="$any($event.target).hidden = true" />
            <div class="min-w-0 flex-1">
              <p class="text-xs text-mute">{{ 'char.attr.dmg' | transloco }} {{ weapon.atk }} · {{ label(weapon) }} {{ weapon.main.value }}</p>
              <div role="group" [attr.aria-label]="'char.weapon.rank' | transloco" class="mt-1 flex gap-1">
                @for (value of ranks; track value) {
                  <button type="button" class="ui-icon-btn h-8 w-10 text-sm font-bold" [attr.aria-pressed]="rank() === value"
                    [class.bg-surface-2]="rank() === value" [class.ring-1]="rank() === value" (click)="rank.set(value)">R{{ value }}</button>
                }
              </div>
            </div>
          </div>
        }
      </section>
    </div>

    @if (comparison(); as result) {
      <section class="ui-card mt-6 space-y-3 bg-surface-2 p-4">
        <app-scenario-picker [teams]="teams" [canHeal]="character.data.hasHealing" [(team)]="team" [(healing)]="healing" />
        @if (!team() && teamEffects()) {
          <p class="text-xs text-warning">⚠ {{ 'char.build.weaponTeam' | transloco }}</p>
        }
        @if (result.after > result.before) {
          <button type="button" class="ui-btn ui-btn-primary" (click)="equip()">
            <span class="material-symbols-outlined" aria-hidden="true">swap_horiz</span>
            {{ 'char.build.equip' | transloco }}
          </button>
        }
        <app-comparison-result [comparison]="result" [before]="character" [after]="after()!" [text]="text()" />
      </section>
    }
  `
})
export class WeaponComparisonComponent {

  private data = inject<BuildComparatorData>(DIALOG_DATA);
  private transloco = inject(TranslocoService);

  protected readonly character = this.data.character;
  protected readonly teams = teamsWith(this.character, this.data.characters, this.data.teams);
  protected readonly ranks = [1, 2, 3, 4, 5];
  private readonly recommended = this.character.data.recommended.weapons;
  /** Weapons of the type of the character: the recommended ones first, then the strongest first (as in the weapon modal) */
  protected readonly weapons = [
    ...this.recommended.flatMap(id => getWeapon(id) ?? []),
    ...WEAPONS.filter(w => w.type === this.character.data.weapon && !this.recommended.includes(w.id)).reverse(),
  ];

  protected current = signal<WeaponSlot | null>(this.character.weapon);
  protected pick = signal<string | null>(null);
  protected rank = signal(1);
  protected team = signal<Team | null>(null);
  protected healing = signal(false);

  protected next = computed<WeaponSlot | null>(() => {
    const id = this.pick();
    return id ? { id, rank: this.rank() } : null;
  });

  /** The character with the new weapon */
  protected after = computed(() => {
    const next = this.next();
    this.current();
    if (!next) return null;
    const after = this.character.clone();
    after.weapon = next;
    after.applyEchoSet();
    after.calculate();
    return after;
  });

  protected comparison = computed(() => {
    const after = this.after();
    return after && compare(this.character, after, this.team(), this.data.characters, this.healing());
  });

  protected text = computed(() => {
    const comparison = this.comparison();
    return comparison ? comparisonText(this.transloco, comparison, this.transloco.translate('char.build.newWeaponWhat'), this.character, this.team(), this.healing()) : '';
  });

  protected teamEffects = computed(() => {
    const weapon = this.weaponOf(this.next());
    return !!weapon && weaponTeamEffects(weapon);
  });

  protected weaponOf(slot: WeaponSlot | null): WeaponData | undefined {
    return slot ? getWeapon(slot.id) : undefined;
  }

  protected label(weapon: WeaponData): string {
    return attributeLabel(weapon.main, this.transloco);
  }

  /** Star before a recommended weapon */
  protected star(weapon: WeaponData): string {
    return this.recommended.includes(weapon.id) ? '★ ' : '';
  }

  /** Equips the new weapon; the character is saved when the dialog closes */
  protected equip() {
    const next = this.next();
    if (!next) return;
    this.character.weapon = next;
    this.character.applyEchoSet();
    this.character.calculate();
    this.current.set(next);
    this.pick.set(null);
  }
}
