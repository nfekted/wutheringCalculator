import { Component, ChangeDetectionStrategy, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { NavbarComponent } from './navbar/navbar.component';
import { setGameText } from './core/game-text';
import { SettingsService } from './shared/services/settings.service';

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [RouterOutlet, TranslocoPipe, NavbarComponent]
})
export class AppComponent {
  title = 'NfeKteD Tools - Wuthering Waves Calculator';

  protected settings = inject(SettingsService);
  protected showCookieBanner = computed(() => this.settings.settings()?.coockie === false);

  constructor() {
    this.settings.init();
    const transloco = inject(TranslocoService);
    setGameText((key, params) => transloco.translate(key, params), key => transloco.getTranslation(transloco.getActiveLang())[key]);
  }
}
