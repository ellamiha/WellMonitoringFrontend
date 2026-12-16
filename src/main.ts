import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, Routes } from '@angular/router';
import { adminOnly, authenticate, signedIn } from './app/auth';
import { DetailPage } from './app/detail';
import { EditorPage } from './app/editor';
import { ListPage } from './app/list';
import { Entity, Report } from './app/model';
import { Login, Shell, Status } from './app/shell';

const entities: Entity[] = ['wells', 'measurements', 'recommendations'];
const reports: Report[] = ['summary', 'exceedances', 'journal'];
const routes: Routes = [
  { path: 'login', component: Login },
  { path: 'status', component: Status },
  ...entities.map((section) => ({
    path: section,
    canActivate: [signedIn],
    data: { section },
    children: [
      { path: '', pathMatch: 'full' as const, component: ListPage },
      { path: 'new', component: EditorPage, canActivate: [adminOnly] },
      ...(section === 'recommendations'
        ? []
        : [{ path: ':id/edit', component: EditorPage, canActivate: [adminOnly] }]),
      { path: ':id', component: DetailPage },
    ],
  })),
  {
    path: 'reports',
    canActivate: [signedIn],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'summary' },
      ...reports.map((section) => ({
        path: section,
        component: ListPage,
        data: { section, report: true },
      })),
    ],
  },
  { path: '**', redirectTo: 'wells' },
];
bootstrapApplication(Shell, {
  providers: [provideRouter(routes), provideHttpClient(withInterceptors([authenticate]))],
}).catch(console.error);
