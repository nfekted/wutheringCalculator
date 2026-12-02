import { Pipe, PipeTransform } from '@angular/core';
import { dataName } from '../../core/game-text';

/** A name from the game data (hit, skill, weapon...) in the active language; impure so it follows a language change */
@Pipe({ name: 'dataName', pure: false })
export class DataNamePipe implements PipeTransform {
  transform(name: string | undefined): string {
    return name ? dataName(name) : '';
  }
}
