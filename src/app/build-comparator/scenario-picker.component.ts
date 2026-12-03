import { Component, ChangeDetectionStrategy, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { Team } from '../shared/models/team.model';

/** Where the Weapon and Chain Upgrade comparisons run (the solo rotation or a saved team), and the damage or healing view */
@Component({
  selector: 'app-scenario-picker',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [FormsModule, TranslocoPipe],
  template: `
    <div class="flex flex-wrap items-end gap-3">
      <label class="block min-w-60 text-xs text-mute">
        <span class="mb-1 block">{{ 'char.build.scenario' | transloco }}</span>
        <select class="ui-input text-sm" [ngModel]="team()" (ngModelChange)="team.set($event)">
          <option [ngValue]="null">{{ 'char.build.solo' | transloco }}</option>
          @for (option of teams(); track option.id) {
            <option [ngValue]="option">{{ 'char.build.team' | transloco: { name: option.name } }}</option>
          }
        </select>
      </label>
      @if (canHeal()) {
        <button type="button" class="ui-btn ui-btn-secondary" (click)="healing.set(!healing())">
          {{ (healing() ? 'char.echo.canHealDMG' : 'char.echo.canHealHeal') | transloco }}
        </button>
      }
    </div>
  `
})
export class ScenarioPickerComponent {
  teams = input.required<Team[]>();
  canHeal = input(false);
  team = model<Team | null>(null);
  healing = model(false);
}
