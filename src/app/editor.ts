import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule, NgForm } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { message } from './auth';
import { Entity, Measurement, titles, Well } from './model';

function localTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}
const headings = {
  wells: ['Новая скважина', 'Редактирование скважины'],
  measurements: ['Новое измерение', 'Редактирование измерения'],
  recommendations: ['Новая рекомендация', 'Рекомендация'],
};

@Component({ imports: [FormsModule, RouterLink], templateUrl: './editor.html' })
export class EditorPage {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private http = inject(HttpClient);
  private destroy = inject(DestroyRef);
  section: Entity = this.route.snapshot.data['section'];
  id: string | null = null;
  titles = titles;
  headings = headings;
  wells: Well[] = [];
  measurements: Measurement[] = [];
  name = '';
  plannedFlow: number | null = null;
  maxPressure: number | null = null;
  wellId: number | null = null;
  pressure: number | null = null;
  flow: number | null = null;
  time = localTime(new Date());
  measurementId: number | null = null;
  originalTime = '';
  initialTime = '';
  busy = signal(false);
  ready = signal(false);
  error = signal('');
  constructor() {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          this.id = params.get('id');
          this.ready.set(false);
          this.error.set('');
          return forkJoin({
            well: this.id && this.section === 'wells' ? this.http.get<Well>(this.path) : of(null),
            point:
              this.id && this.section === 'measurements'
                ? this.http.get<Measurement>(this.path)
                : of(null),
            wells: this.section !== 'wells' ? this.http.get<Well[]>('/api/wells') : of([] as Well[]),
            measurements:
              this.section === 'recommendations'
                ? this.http.get<Measurement[]>('/api/measurements')
                : of([] as Measurement[]),
          }).pipe(
            map((data) => ({ data, error: '' })),
            catchError((e) => of({ data: null, error: message(e) })),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ data, error }) => {
        if (!data) {
          this.error.set(error);
          return;
        }
        this.wells = data.wells;
        this.measurements = data.measurements;
        if (data.well) {
          this.name = data.well.name;
          this.plannedFlow = data.well.plannedFlow;
          this.maxPressure = data.well.maxPressure;
        }
        if (data.point) {
          this.wellId = data.point.wellId;
          this.pressure = data.point.pressure;
          this.flow = data.point.flow;
          this.originalTime = data.point.timeRecorded;
          this.time = this.initialTime = localTime(new Date(this.originalTime));
        }
        this.ready.set(true);
      });
  }
  get path() {
    return '/api/' + this.section + (this.id ? '/' + encodeURIComponent(this.id) : '');
  }
  wellName(id: number) {
    return this.wells.find((w) => w.id === id)?.name ?? '№ ' + id;
  }
  save(form: NgForm) {
    if (form.invalid || !this.ready() || this.busy()) return;
    this.error.set('');
    let body;
    if (this.section === 'wells') {
      if (!this.name.trim() || !(Number(this.plannedFlow) > 0) || !(Number(this.maxPressure) > 0)) {
        this.error.set('Введите название, план и предел больше нуля.');
        return;
      }
      body = { name: this.name.trim(), plannedFlow: this.plannedFlow, maxPressure: this.maxPressure };
    } else if (this.section === 'measurements') {
      const t = new Date(this.time);
      if (!Number.isFinite(t.getTime())) {
        this.error.set('Введите дату и время замера.');
        return;
      }
      const timeRecorded =
        this.originalTime && this.time === this.initialTime ? this.originalTime : t.toISOString();
      body = { wellId: this.wellId, pressure: this.pressure, flow: this.flow, timeRecorded };
    } else body = { measurementId: this.measurementId };
    this.busy.set(true);
    const request = this.id
      ? this.http.put<{ id: number } | null>(this.path, body)
      : this.http.post<{ id: number }>(this.path, body);
    request.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (r) => void this.router.navigate(['/', this.section, this.id ?? r!.id]),
      error: (e) => {
        this.error.set(message(e));
        this.busy.set(false);
      },
    });
  }
}
