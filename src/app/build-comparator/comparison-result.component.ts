import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { Character } from '../shared/models/character.model';
import { Comparison } from './build-scenario';
import { STAT_ROWS } from './echo-comparison.component';

/** Result of the Weapon and Chain Upgrade tabs: the text, the attributes before and after, the members of a team and the hits */
@Component({
  selector: 'app-comparison-result',
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [DecimalPipe, TranslocoPipe],
  template: `
    <div class="text-sm leading-relaxed text-body" [innerHTML]="text()"></div>

    <div class="mt-4 grid gap-4 lg:grid-cols-2">
      <div class="space-y-4">
        <section class="ui-card p-4">
          <h3 class="text-sm font-bold text-ink">{{ 'char.build.summary' | transloco: { name: before().name } }}</h3>
          <table class="ui-table mt-3">
            <thead>
              <tr>
                <th scope="col">{{ 'char.echo.attribute' | transloco }}</th>
                <th scope="col">{{ 'current' | transloco }}</th>
                <th scope="col">{{ 'new' | transloco }}</th>
                <th scope="col">Δ</th>
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.key) {
                <tr>
                  <th scope="row" class="font-medium text-ink">{{ 'char.statRows.' + row.key | transloco }}</th>
                  <td>{{ before()[row.key] | number: '1.0-1' }}</td>
                  <td>{{ after()[row.key] | number: '1.0-1' }}</td>
                  <td class="font-medium" [class.text-success]="after()[row.key] > before()[row.key]" [class.text-danger]="after()[row.key] < before()[row.key]">
                    @if (after()[row.key] != before()[row.key]) {
                      {{ after()[row.key] > before()[row.key] ? '+' : '' }}{{ after()[row.key] - before()[row.key] | number: '1.0-1' }}
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </section>

        @if (comparison().members.length > 1) {
          <section class="ui-card p-4">
            <h3 class="text-sm font-bold text-ink">{{ 'char.build.members' | transloco }}</h3>
            <table class="ui-table mt-3">
              <thead>
                <tr>
                  <th scope="col">{{ 'char.build.member' | transloco }}</th>
                  <th scope="col">{{ 'current' | transloco }}</th>
                  <th scope="col">{{ 'new' | transloco }}</th>
                  <th scope="col">Δ</th>
                </tr>
              </thead>
              <tbody>
                @for (line of comparison().members; track $index) {
                  <tr>
                    <th scope="row" class="font-medium text-ink">{{ line.name }}</th>
                    <td>{{ line.before | number: '1.0-0' }}</td>
                    <td>{{ line.after | number: '1.0-0' }}</td>
                    <td class="font-medium" [class.text-success]="line.after > line.before" [class.text-danger]="line.after < line.before">{{ delta(line.before, line.after) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </section>
        }
      </div>

      <section class="ui-card p-4">
        <h3 class="text-sm font-bold text-ink">{{ 'char.build.hits' | transloco }}</h3>
        <table class="ui-table mt-3">
          <thead>
            <tr>
              @if (comparison().members.length > 1) {
                <th scope="col">{{ 'char.build.member' | transloco }}</th>
              }
              <th scope="col">{{ 'char.echo.hit' | transloco }}</th>
              <th scope="col">{{ 'current' | transloco }}</th>
              <th scope="col">{{ 'new' | transloco }}</th>
            </tr>
          </thead>
          <tbody>
            @for (line of comparison().hits; track $index) {
              <tr>
                @if (comparison().members.length > 1) {
                  <td>{{ line.member }}</td>
                }
                <th scope="row" class="font-medium text-ink">{{ line.name }}</th>
                <td>{{ line.before | number: '1.0-0' }}</td>
                <td [class.text-success]="line.after > line.before" [class.text-danger]="line.after < line.before">{{ line.after | number: '1.0-0' }}</td>
              </tr>
            }
            <tr>
              <th scope="row" class="font-bold text-ink" [attr.colspan]="comparison().members.length > 1 ? 2 : 1">Total</th>
              <td>~{{ comparison().before | number: '1.0-0' }}</td>
              <td [class.text-success]="comparison().after > comparison().before" [class.text-danger]="comparison().after < comparison().before">~{{ comparison().after | number: '1.0-0' }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  `
})
export class ComparisonResultComponent {
  comparison = input.required<Comparison>();
  before = input.required<Character>();
  after = input.required<Character>();
  text = input.required<string>();

  protected rows() {
    return STAT_ROWS.filter(row => !row.visible || row.visible(this.before()));
  }

  protected delta(before: number, after: number): string {
    if (before === after) return '';
    const perc = before > 0 ? ` (${after > before ? '+' : ''}${((after - before) / before * 100).toFixed(1)}%)` : '';
    return `${after > before ? '+' : ''}${Math.round(after - before).toLocaleString()}${perc}`;
  }
}
