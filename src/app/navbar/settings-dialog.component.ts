import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Theme } from '../shared/models/settings.model';
import { SettingsService } from '../shared/services/settings.service';
import { StorageService } from '../shared/services/storage.service';
import { DialogPanelComponent } from '../shared/ui/dialog-panel.component';
import { ConfirmService } from '../shared/ui/confirm.service';

@Component({
  selector: 'app-settings-dialog',
  imports: [TranslocoPipe, DialogPanelComponent],
  host: { class: 'block w-[min(32rem,calc(100vw-2rem))]' },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <app-dialog-panel [title]="'settings.settings' | transloco" titleId="settings-title">
      <fieldset>
        <legend class="mb-2 text-sm font-medium text-ink">{{ 'lang' | transloco }}</legend>
        <div class="grid grid-cols-2 gap-2">
          @for (l of languages; track l.code) {
            <label class="ui-option">
              <input type="radio" class="sr-only" name="language" [checked]="settings.lang() === l.code" (change)="settings.setLanguage(l.code)" />
              <img [src]="'assets/img/' + l.flag" height="20" alt="" class="h-5 w-auto" />
              {{ l.label }}
            </label>
          }
        </div>
      </fieldset>

      <fieldset class="mt-6">
        <legend class="mb-2 text-sm font-medium text-ink">{{ 'settings.theme' | transloco }}</legend>
        <div class="grid grid-cols-2 gap-2">
          @for (t of themes; track t) {
            <label class="ui-option">
              <input type="radio" class="sr-only" name="theme" [checked]="settings.theme() === t" (change)="settings.setTheme(t)" />
              <span class="material-symbols-outlined" aria-hidden="true">{{ t === 'light' ? 'light_mode' : 'dark_mode' }}</span>
              {{ 'settings.theme-' + t | transloco }}
            </label>
          }
        </div>
      </fieldset>

      <fieldset class="mt-6">
        <legend class="mb-2 text-sm font-medium text-ink">{{ 'settings.backup' | transloco }}</legend>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" class="ui-btn" (click)="exportData()">
            <span class="material-symbols-outlined" aria-hidden="true">download</span>
            {{ 'settings.export' | transloco }}
          </button>
          <button type="button" class="ui-btn" (click)="file.click()">
            <span class="material-symbols-outlined" aria-hidden="true">upload</span>
            {{ 'settings.import' | transloco }}
          </button>
          <input #file type="file" accept=".json,application/json" class="hidden" (change)="importData(file)" />
        </div>
        @if (importError()) {
          <p class="mt-2 text-xs text-danger" role="alert">{{ 'settings.importError' | transloco }}</p>
        }
      </fieldset>

      <div class="mt-8 border-t border-hairline pt-6">
        <button type="button" class="ui-btn ui-btn-danger" (click)="delete()">
          <span class="material-symbols-outlined" aria-hidden="true">delete</span>
          {{ 'settings.deleteSettings' | transloco }}
        </button>
      </div>
    </app-dialog-panel>
  `
})
export class SettingsDialogComponent {
  protected settings = inject(SettingsService);
  private storage = inject(StorageService);
  private confirmation = inject(ConfirmService);
  private transloco = inject(TranslocoService);

  protected languages = [
    { code: 'en', label: 'English', flag: 'enflag.png' },
    { code: 'pt', label: 'Português', flag: 'ptflag.png' }
  ];
  protected themes: Theme[] = ['light', 'dark'];

  protected importError = signal(false);

  protected async exportData() {
    const blob = new Blob([JSON.stringify(await this.storage.exportAll(), null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `wuwa-calculator-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  protected async importData(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.importError.set(false);
    if (!await this.confirmation.confirm(this.transloco.translate('settings.importConfirm'))) return;
    try {
      if (!await this.storage.importAll(JSON.parse(await file.text()))) this.importError.set(true);
    } catch {
      this.importError.set(true);
    }
  }

  protected async delete() {
    if (await this.confirmation.confirm(this.transloco.translate('settings.deleteConfirm'))) {
      this.storage.clear();
    }
  }
}
