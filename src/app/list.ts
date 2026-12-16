import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { HttpClient, HttpParams } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of, startWith, Subject, switchMap } from 'rxjs';
import { Auth, message } from './auth';
import { columns, display, Entity, Report, Row, Section, statuses, titles, Well } from './model';

@Component({ imports: [RouterLink, RouterLinkActive, FormsModule], templateUrl: './list.html' })
export class ListPage {
  private http = inject(HttpClient);
  private data = inject(ActivatedRoute).snapshot.data;
  section: Section = this.data['section'];
  report = Boolean(this.data['report']);
  auth = inject(Auth);
  title = titles[this.section];
  cols = columns(this.section);
  reports: Report[] = ['summary', 'exceedances', 'journal'];
  titles = titles;
  statuses = Object.entries(statuses);
  addLabels: Record<Entity, string> = {
    wells: 'Добавить скважину',
    measurements: 'Добавить измерение',
    recommendations: 'Создать рекомендацию',
  };
  add = this.addLabels[this.section as Entity];
  query = signal('');
  wellId = '';
  status = signal('');
  cards = signal(false);
  sort = signal({ key: this.cols[0].key, direction: 1 });
  rows = signal<Row[]>([]);
  wells = signal<Well[]>([]);
  busy = signal(true);
  error = signal('');
  refresh = new Subject<void>();
  collator = new Intl.Collator('ru', { numeric: true, sensitivity: 'base' });
  visible = computed(() => {
    const query = this.query().trim().toLocaleLowerCase('ru');
    const order = this.sort();
    const rows = this.rows().filter(
      (row) =>
        (this.section !== 'recommendations' || !this.status() || row['status'] === this.status()) &&
        (!query || this.cols.some((c) => this.cell(row, c.key).toLocaleLowerCase('ru').includes(query))),
    );
    return rows.sort((a, b) => {
      const x = a[order.key],
        y = b[order.key];
      if (x == null || y == null) return Number(x == null) - Number(y == null);
      let comparison: number;
      if (order.key === 'timeRecorded' || order.key === 'createdAt')
        comparison = Date.parse(String(x)) - Date.parse(String(y));
      else if (typeof x === 'number' && typeof y === 'number' && order.key !== 'wellId')
        comparison = x - y;
      else comparison = this.collator.compare(this.cell(a, order.key), this.cell(b, order.key));
      return order.direction * comparison;
    });
  });
  constructor() {
    this.refresh
      .pipe(
        startWith(undefined),
        switchMap(() => {
          this.busy.set(true);
          this.error.set('');
          let params = new HttpParams();
          if (this.section === 'measurements' && this.wellId) params = params.set('wellId', this.wellId);
          if (this.section === 'journal' && this.status()) params = params.set('status', this.status());
          const endpoint = this.report
            ? 'reports/' + (this.section === 'journal' ? 'recommendations' : this.section)
            : this.section;
          return forkJoin({
            rows: this.http.get<Row[]>('/api/' + endpoint, { params }),
            wells:
              this.section === 'measurements' ? this.http.get<Well[]>('/api/wells') : of([] as Well[]),
          }).pipe(
            map((result) => ({ ...result, error: '' })),
            catchError((e) => of({ rows: [], wells: [], error: message(e) })),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.rows.set(result.rows);
        this.wells.set(result.wells);
        this.error.set(result.error);
        this.busy.set(false);
      });
  }
  cell(row: Row, key: string) {
    return display(key, row[key], this.wells());
  }
  order(key: string) {
    this.sort.update((current) => ({ key, direction: current.key === key ? -current.direction : 1 }));
  }
  setStatus(value: string) {
    this.status.set(value);
    if (this.report) this.refresh.next();
  }
}
