import { Component, ChangeDetectionStrategy, computed, input, model, signal } from '@angular/core';

export interface ComboboxOption {
  value: number;
  label: string;
  disabled?: boolean;
}

let nextId = 0;

/** Lowercase without accents, so "critico" finds "Crít." */
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** A text field that filters a list of options as the user types; arrows move, Enter picks, Esc closes; × clears the value */
@Component({
  selector: 'app-combobox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block' },
  template: `
    <input class="ui-input w-full pr-8 text-sm" type="text" role="combobox" autocomplete="off" aria-autocomplete="list"
      [attr.aria-label]="label()" [attr.aria-expanded]="open()" [attr.aria-controls]="listId"
      [attr.aria-activedescendant]="open() && filtered()[active()] ? listId + '-' + active() : null"
      [placeholder]="open() ? selectedLabel() || placeholder() : placeholder()" [value]="open() ? query() : selectedLabel()"
      (focus)="show()" (click)="show()" (input)="type($any($event.target).value)" (keydown)="key($event)" (blur)="open.set(false)" />
    @if (value() !== null) {
      <button type="button" class="absolute right-1 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center text-mute hover:text-ink"
        [attr.aria-label]="clearLabel()" (click)="value.set(null)">
        <span class="material-symbols-outlined text-base" aria-hidden="true">close</span>
      </button>
    }
    @if (open()) {
      <ul [id]="listId" role="listbox" class="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-sm border border-hairline bg-surface py-1 text-sm shadow-lg">
        @for (option of filtered(); track option.value; let i = $index) {
          <li [id]="listId + '-' + i" role="option" [attr.aria-selected]="option.value === value()" [attr.aria-disabled]="option.disabled || null"
            class="cursor-pointer px-3 py-1.5 text-body" [class.bg-surface-2]="i === active()" [class.font-bold]="option.value === value()"
            [class.opacity-50]="option.disabled" [class.cursor-not-allowed]="option.disabled"
            (mousedown)="$event.preventDefault(); pick(option)" (mouseenter)="active.set(i)">{{ option.label }}</li>
        } @empty {
          <li class="px-3 py-1.5 text-mute">{{ empty() }}</li>
        }
      </ul>
    }
  `
})
export class ComboboxComponent {

  options = input.required<ComboboxOption[]>();
  value = model<number | null>(null);
  label = input('');
  placeholder = input('');
  /** Text when nothing matches */
  empty = input('');
  /** Accessible name of the clear button */
  clearLabel = input('');

  protected readonly listId = `combobox-${nextId++}`;
  protected open = signal(false);
  protected query = signal('');
  protected active = signal(0);

  protected selectedLabel = computed(() => this.options().find(o => o.value === this.value())?.label ?? '');
  protected filtered = computed(() => {
    const words = normalize(this.query()).split(/\s+/).filter(Boolean);
    return this.options().filter(o => words.every(w => normalize(o.label).includes(w)));
  });

  protected show() {
    if (this.open()) return;
    this.query.set('');
    this.active.set(Math.max(0, this.options().findIndex(o => o.value === this.value())));
    this.open.set(true);
  }

  protected type(text: string) {
    this.query.set(text);
    this.active.set(Math.max(0, this.filtered().findIndex(o => !o.disabled)));
    this.open.set(true);
  }

  protected pick(option: ComboboxOption) {
    if (option.disabled) return;
    this.value.set(option.value);
    this.open.set(false);
  }

  protected key(event: KeyboardEvent) {
    const list = this.filtered();
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!this.open()) return this.show();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        this.active.set(Math.min(list.length - 1, Math.max(0, this.active() + step)));
        return;
      }
      case 'Enter':
        if (this.open() && list[this.active()]) {
          event.preventDefault();
          this.pick(list[this.active()]);
        }
        return;
      case 'Escape':
        if (this.open()) {
          event.preventDefault();
          event.stopPropagation();
          this.open.set(false);
        }
        return;
    }
  }
}
