import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { DIALOG_DATA } from '@angular/cdk/dialog';
import { TranslocoPipe } from '@jsverse/transloco';
import { DialogPanelComponent } from '../shared/ui/dialog-panel.component';
import { BuildComparatorData } from './build-scenario';
import { ChainComparisonComponent } from './chain-comparison.component';
import { EchoComparisonComponent } from './echo-comparison.component';
import { WeaponComparisonComponent } from './weapon-comparison.component';

type Tab = 'echo' | 'weapon' | 'chain';

/** Compares a change of the build: an Echo, the weapon or a higher Resonance Chain. A tab is created again each time it is opened */
@Component({
  selector: 'app-build-comparator-modal',
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'block w-[min(90rem,calc(100vw-2rem))]' },
  imports: [TranslocoPipe, DialogPanelComponent, EchoComparisonComponent, WeaponComparisonComponent, ChainComparisonComponent],
  template: `
    <app-dialog-panel [title]="'char.build.title' | transloco" titleId="build-title">
      <div role="tablist" [attr.aria-label]="'char.build.title' | transloco" class="mb-5 flex flex-wrap gap-1 border-b border-hairline">
        @for (item of tabs; track item.key) {
          <button type="button" role="tab" [id]="'build-tab-' + item.key" [attr.aria-selected]="tab() === item.key" aria-controls="build-panel"
            [tabindex]="tab() === item.key ? 0 : -1" [disabled]="!!item.disabled" [title]="item.disabled ? (item.disabled | transloco: { name: character.name }) : ''"
            class="-mb-px border-b-2 px-4 py-2 text-sm hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
            [class.border-accent]="tab() === item.key" [class.text-ink]="tab() === item.key" [class.font-bold]="tab() === item.key"
            [class.border-transparent]="tab() !== item.key" [class.text-mute]="tab() !== item.key" (click)="tab.set(item.key)">
            {{ item.label | transloco }}
          </button>
        }
      </div>
      <div role="tabpanel" id="build-panel" [attr.aria-labelledby]="'build-tab-' + tab()">
        @switch (tab()) {
          @case ('echo') { <app-echo-comparison /> }
          @case ('weapon') { <app-weapon-comparison /> }
          @case ('chain') { <app-chain-comparison /> }
        }
      </div>
    </app-dialog-panel>
  `
})
export class BuildComparatorModalComponent {

  protected readonly character = inject<BuildComparatorData>(DIALOG_DATA).character;

  /** Weapon and Chain Upgrade need the base attributes; Chain Upgrade, a chain below S6. `disabled` is the reason */
  protected readonly tabs: { key: Tab; label: string; disabled?: string }[] = [
    { key: 'echo', label: 'char.build.tabs.echo' },
    { key: 'weapon', label: 'char.build.tabs.weapon', disabled: this.character.hasBase ? undefined : 'char.build.noBase' },
    { key: 'chain', label: 'char.build.tabs.chain',
      disabled: !this.character.hasBase ? 'char.build.noBase' : this.character.chain >= 6 ? 'char.build.maxChain' : undefined },
  ];

  protected tab = signal<Tab>('echo');
}
