import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, tap, throwError } from 'rxjs';

const storageKey = 'well-monitoring-session';
function readClaims(token: string | null) {
  try {
    if (!token) return null;
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (!(payload.exp * 1000 > Date.now())) return null;
    return {
      login: String(payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name']),
      admin: payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] === 'Admin',
    };
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class Auth {
  private http = inject(HttpClient);
  readonly token = signal(sessionStorage.getItem(storageKey));
  readonly account = computed(() => readClaims(this.token()));
  login(login: string, password: string) {
    return this.http.post<{ token: string }>('/api/auth/login', { login, password }).pipe(
      tap(({ token }) => {
        if (!readClaims(token)) throw new Error('Сервер вернул недействительный токен.');
        sessionStorage.setItem(storageKey, token);
        this.token.set(token);
      }),
    );
  }
  clear() {
    this.token.set(null);
    sessionStorage.removeItem(storageKey);
  }
}
export const signedIn: CanActivateFn = () =>
  readClaims(inject(Auth).token()) !== null || inject(Router).parseUrl('/login');
export const adminOnly: CanActivateFn = () =>
  inject(Auth).account()?.admin === true || inject(Router).parseUrl('/wells');

export const authenticate: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth),
    router = inject(Router),
    token = auth.token();
  if (
    !token ||
    !req.url.startsWith('/api/') ||
    req.url.startsWith('/api/status') ||
    req.url === '/api/auth/login'
  )
    return next(req);
  return next(req.clone({ setHeaders: { Authorization: 'Bearer ' + token } })).pipe(
    catchError((error) => {
      if (error.status === 401 && auth.token() === token) {
        auth.clear();
        void router.navigate(['/login'], { queryParams: { expired: 1 } });
      }
      return throwError(() => error);
    }),
  );
};

export function message(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return 'Не удалось обработать ответ сервера.';
  if (error.status === 401) return 'Проверьте логин и пароль.';
  if (error.status === 403) return 'Для этого действия нужны права администратора.';
  if (
    error.status >= 400 &&
    error.status < 500 &&
    typeof error.error === 'string' &&
    !error.error.includes('<')
  )
    return error.error;
  if (error.status === 404) return 'Запись не найдена. Возможно, её уже удалили.';
  if (error.status === 400) return 'Проверьте значения полей.';
  return 'Не удалось получить ответ API. Проверьте запуск бэкенда и HTTPS-сертификат.';
}
