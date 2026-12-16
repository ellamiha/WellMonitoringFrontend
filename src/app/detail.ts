import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { Auth, message } from './auth';
import { columns, display, Entity, Row, singular, titles, Well } from './model';

@Component({
  imports: [RouterLink],
  template: ` <a class="back" [routerLink]="['/', section]">{{ titles[section] }}</a>
    <h1>{{ singular[section] }} № {{ id }}</h1>
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }
    @if (row(); as r) {
      <section class="panel narrow">
        <dl>
          @for (c of cols; track c.key) {
            <div>
              <dt>{{ c.label }}</dt>
              <dd>{{ value(r, c.key) }}</dd>
            </div>
          }
        </dl>
        @if (auth.account()?.admin) {
          <div class="actions">
            @if (section !== 'recommendations') {
              <a class="button primary" [routerLink]="['/', section, id, 'edit']">Редактировать</a>
            } @else if (r['status'] === 'Proposed') {
              <button class="primary" [disabled]="busy()" (click)="act('accept')">Принять</button>
              <button [disabled]="busy()" (click)="act('reject')">Отклонить</button>
            }
            <button class="danger" [disabled]="busy()" (click)="act('delete')">Удалить</button>
          </div>
        }
      </section>
    } @else if (!error()) {
      <p role="status">Загрузка…</p>
    }`,
})
export class DetailPage {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private http = inject(HttpClient);
  auth = inject(Auth);
  section: Entity = this.route.snapshot.data['section'];
  singular = singular;
  titles = titles;
  cols = columns(this.section, true);
  id = '';
  row = signal<Row | null>(null);
  wells = signal<Well[]>([]);
  busy = signal(false);
  error = signal('');
  constructor() {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          this.id = params.get('id')!;
          this.row.set(null);
          this.error.set('');
          return forkJoin({
            row: this.http.get<Row>(this.path),
            wells:
              this.section === 'measurements' ? this.http.get<Well[]>('/api/wells') : of([] as Well[]),
          }).pipe(
            map((r) => ({ ...r, error: '' })),
            catchError((e) => of({ row: null, wells: [], error: message(e) })),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((r) => {
        this.row.set(r.row);
        this.wells.set(r.wells);
        this.error.set(r.error);
      });
  }
  get path() {
    return '/api/' + this.section + '/' + encodeURIComponent(this.id);
  }
  value(r: Row, key: string) {
    return display(key, r[key], this.wells());
  }
  act(action: 'accept' | 'reject' | 'delete') {
    if (
      this.busy() ||
      !window.confirm(
        action === 'delete'
          ? 'Удалить запись № ' + this.id + '?'
          : (action === 'accept' ? 'Принять' : 'Отклонить') +
              ' рекомендацию № ' +
              this.id +
              '? Решение окончательное.',
      )
    )
      return;
    this.busy.set(true);
    this.error.set('');
    const request: Observable<Row | null> =
      action === 'delete'
        ? this.http.delete<null>(this.path)
        : this.http.post<Row>(this.path + '/' + action, {});
    request.subscribe({
      next: (updated) => {
        this.busy.set(false);
        if (action === 'delete') void this.router.navigate(['/', this.section]);
        else this.row.set(updated);
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(message(e));
      },
    });
  }
}
