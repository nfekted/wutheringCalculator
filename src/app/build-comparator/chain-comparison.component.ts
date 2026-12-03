import { Component, ChangeDetectionStrategy, computed, inject, signal } from '@angular/core';
import { DIALOG_DATA } from '@angular/cdk/dialog';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { dataName } from '../core/game-text';
import { Team } from '../shared/models/team.model';
import { BuildComparatorData, chainSteps, chainTeamEffects, compare, comparisonText, teamsWith } from './build-scenario';
import { ComparisonResultComponent } from './comparison-result.component';
import { ScenarioPickerComponent } from './scenario-picker.component';

/** Chain Upgrade tab of the Build Comparator: the current Resonance Chain against a higher one (every node up to it) */
@Component({
  selector: 'app-chain-comparison',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [TranslocoPipe, ComparisonResultComponent, ScenarioPickerComponent],
  template: `
    <p class="text-sm text-mute">{{ 'char.build.chainInfo' | transloco }}</p>

    <section class="ui-card mt-4 flex flex-wrap items-center gap-4 p-4">
      <p class="text-sm text-body">{{ 'char.build.currentChain' | transloco }} <b class="text-ink">S{{ from }}</b></p>
      <div role="group" [attr.aria-label]="'char.build.compareWith' | transloco" class="flex items-center gap-1">
        <span class="mr-1 text-sm text-body">{{ 'char.build.compareWith' | transloco }}</span>
        @for (value of targets; track value) {
          <button type="button" class="ui-icon-btn h-8 w-10 text-sm font-bold" [attr.aria-pressed]="target() === value"
            [class.bg-surface-2]="target() === value" [class.ring-1]="target() === value" (click)="target.set(value)">S{{ value }}</button>
        }
      </div>
    </section>

    <section class="ui-card mt-6 space-y-3 bg-surface-2 p-4">
      <app-scenario-picker [teams]="teams" [canHeal]="after().data.hasHealing" [(team)]="team" [(healing)]="healing" />
      @if (!team() && teamNodes().length) {
        <p class="text-xs text-warning">⚠ {{ 'char.build.chainTeam' | transloco: { nodes: teamNodes().join(', ') } }}</p>
      }
      @if (missing().length) {
        <p class="text-xs text-warning">⚠ {{ 'char.build.missing' | transloco: { hits: missing().join(', ') } }}</p>
      }
      <app-comparison-result [comparison]="comparison()" [before]="character" [after]="after()" [text]="text()" />
    </section>
  `
})
export class ChainComparisonComponent {

  private data = inject<BuildComparatorData>(DIALOG_DATA);
  private transloco = inject(TranslocoService);

  protected readonly character = this.data.character;
  protected readonly teams = teamsWith(this.character, this.data.characters, this.data.teams);
  protected readonly from = this.character.chain;
  /** Only the chains above the current one */
  protected readonly targets = [1, 2, 3, 4, 5, 6].filter(n => n > this.from);

  protected target = signal(this.from + 1);
  protected team = signal<Team | null>(null);
  protected healing = signal(false);

  /** The character at the chosen chain */
  protected after = computed(() => {
    const after = this.character.clone();
    after.setChain(this.target());
    return after;
  });

  protected comparison = computed(() => {
    const after = this.after();
    return compare(this.character, after, this.team(), this.data.characters, this.healing(), steps => chainSteps(after, this.from, steps));
  });

  protected text = computed(() => comparisonText(this.transloco, this.comparison(), this.transloco.translate('char.build.chainWhat', { n: this.target() }),
    this.character, this.team(), this.healing()));

  /** Nodes of the range with effects the solo rotation does not count */
  protected teamNodes = computed(() => (this.character.baseData.chains ?? []).flatMap((node, i) =>
    i >= this.from && i < this.target() && chainTeamEffects(node) ? [`S${i + 1}`] : []));

  /** New hits of the range that the rotation does not play (picked by hand and not in it) */
  protected missing = computed(() => {
    const after = this.after();
    const played = this.comparison().played;
    return (this.character.baseData.chains ?? []).slice(this.from, this.target()).flatMap(node => node.newHits ?? [])
      .filter(({ section, hit }) => !played.has(`${section}:${after.data[section].hits.findIndex(h => h.name === hit.name)}`))
      .map(({ hit }) => dataName(hit.name));
  });
}
