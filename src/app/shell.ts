import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, ActivatedRoute } from '@angular/router';
import { FormsModule, NgForm } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { Auth, message } from './auth';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: ` <header>
      <div class="bar">
        <a class="brand" [routerLink]="auth.account() ? '/wells' : '/login'">
          <svg viewBox="0 0 42 42" width="38" height="38" aria-hidden="true">
            <rect width="42" height="42" rx="9" fill="#194b50" />
            <g
              stroke="#fff"
              stroke-width="2.1"
              fill="none"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M8 32h26M13 31l6-20h4l6 20M17 19h8m-10 7h12M16 25l9-6M13 31l14-5M16 11h10" />
            </g>
          </svg>
          Мониторинг скважин</a
        >
        @if (auth.account(); as account) {
          <nav aria-label="Разделы">
            @for (link of links; track link.path) {
              <a [routerLink]="link.path" routerLinkActive="active">{{ link.title }}</a>
            }
          </nav>
          <div class="account">
            <span>{{ account.login }}</span
            ><button class="quiet" (click)="logout()">Выйти</button>
          </div>
        }
      </div>
    </header>
    <main><router-outlet /></main>
    <footer><span>Мониторинг скважин</span><a routerLink="/status">Состояние API</a></footer>`,
})
export class Shell {
  auth = inject(Auth);
  router = inject(Router);
  links = [
    { path: '/wells', title: 'Скважины' },
    { path: '/measurements', title: 'Измерения' },
    { path: '/recommendations', title: 'Рекомендации' },
    { path: '/reports', title: 'Отчёты' },
  ];
  logout() {
    this.auth.clear();
    void this.router.navigateByUrl('/login');
  }
}

@Component({
  imports: [FormsModule],
  template: ` <section class="login panel">
    <h1>Вход в систему</h1>
    <p class="muted">Введите учётные данные для доступа к мониторингу.</p>
    @if (expired) {
      <p class="notice">Сеанс завершён. Войдите снова.</p>
    }
    <form #form="ngForm" (ngSubmit)="submit(form)" novalidate>
      <label
        >Логин<input
          name="login"
          [(ngModel)]="login"
          required
          pattern=".*\\S.*"
          autocomplete="username"
          #l="ngModel"
      /></label>
      @if (l.invalid && (l.touched || form.submitted)) {
        <small>Введите логин.</small>
      }
      <label
        >Пароль<input
          name="password"
          [(ngModel)]="password"
          required
          type="password"
          autocomplete="current-password"
          #p="ngModel"
      /></label>
      @if (p.invalid && (p.touched || form.submitted)) {
        <small>Введите пароль.</small>
      }
      @if (error()) {
        <p role="alert" class="error">{{ error() }}</p>
      }
      <button class="primary" [disabled]="busy()">{{ busy() ? 'Вход…' : 'Войти' }}</button>
    </form>
  </section>`,
})
export class Login {
  auth = inject(Auth);
  router = inject(Router);
  expired = inject(ActivatedRoute).snapshot.queryParamMap.has('expired');
  login = '';
  password = '';
  error = signal('');
  busy = signal(false);
  submit(form: NgForm) {
    if (form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.auth.login(this.login.trim(), this.password).subscribe({
      next: () => {
        this.password = '';
        void this.router.navigateByUrl('/wells');
      },
      error: (e) => {
        this.busy.set(false);
        this.error.set(message(e));
      },
    });
  }
}

@Component({
  template: `<h1>Состояние API</h1>
    <section class="panel narrow">
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
      @if (result(); as r) {
        <p>{{ r.status }}</p>
        <p class="muted">Пример статуса рекомендации: {{ r.example }}</p>
      }
      <button (click)="load()" [disabled]="busy()">
        {{ busy() ? 'Проверка…' : 'Проверить связь' }}
      </button>
    </section>`,
})
export class Status {
  http = inject(HttpClient);
  busy = signal(false);
  error = signal('');
  result = signal<{ status: string; example: string } | null>(null);
  constructor() {
    this.load();
  }
  load() {
    this.busy.set(true);
    this.error.set('');
    this.result.set(null);
    const opts = { responseType: 'text' as const };
    forkJoin({
      status: this.http.get('/api/status', opts),
      example: this.http.get('/api/status/example', opts),
    }).subscribe({
      next: (r) => {
        this.result.set(r);
        this.busy.set(false);
      },
      error: (e) => {
        this.error.set(message(e));
        this.busy.set(false);
      },
    });
  }
}
