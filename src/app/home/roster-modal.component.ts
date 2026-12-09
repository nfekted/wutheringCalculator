import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { TranslocoPipe } from '@jsverse/transloco';
import { DialogPanelComponent } from '../shared/ui/dialog-panel.component';
import { CharacterGridComponent, GridItem } from './character-grid.component';
import { Character } from '../shared/models/character.model';

/** Saved non-favorite characters (favorites are already in the tab strip) in alphabetical order of their given name: one click on a card closes the dialog with its index. */
@Component({
  selector: 'app-roster-modal',
  imports: [TranslocoPipe, DialogPanelComponent, CharacterGridComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'block w-[min(80rem,calc(100vw-2rem))]' },
  template: `
    <app-dialog-panel [title]="'home.roster' | transloco" titleId="roster-title">
      <app-character-grid [items]="items" (picked)="ref.close(+$event)" />
    </app-dialog-panel>
  `
})
export class RosterModalComponent {
  protected ref = inject<DialogRef<number>>(DialogRef);
  protected items: GridItem[] = inject<Character[]>(DIALOG_DATA)
    .filter(c => !c.favorite)
    .map(c => ({ id: String(c.index), icon: c.data.icon, type: c.data.type, name: c.name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
