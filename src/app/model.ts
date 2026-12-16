export type Entity = 'wells' | 'measurements' | 'recommendations';
export type Report = 'summary' | 'exceedances' | 'journal';
export type Section = Entity | Report;
export type Row = Record<string, string | number | null>;
export interface Column {
  key: string;
  label: string;
}
export interface Well {
  id: number;
  name: string;
  plannedFlow: number;
  maxPressure: number;
}
export interface Measurement {
  id: number;
  wellId: number;
  pressure: number;
  flow: number;
  timeRecorded: string;
}
export const titles: Record<Section, string> = {
  wells: 'Скважины',
  measurements: 'Измерения',
  recommendations: 'Рекомендации',
  summary: 'Выполнение плана',
  exceedances: 'Превышения давления',
  journal: 'Журнал рекомендаций',
};
export const singular: Record<Entity, string> = {
  wells: 'Скважина',
  measurements: 'Измерение',
  recommendations: 'Рекомендация',
};
export const statuses: Record<string, string> = {
  Proposed: 'На рассмотрении',
  Accepted: 'Принята',
  Rejected: 'Отклонена',
};
const labels: Record<string, string> = {
  id: '№',
  name: 'Скважина',
  plannedFlow: 'План, тыс. м³/сут',
  maxPressure: 'Предел, МПа',
  wellId: 'Скважина',
  timeRecorded: 'Время замера',
  pressure: 'Давление, МПа',
  flow: 'Расход, тыс. м³/сут',
  pressureLimit: 'Предел, МПа',
  createdAt: 'Создана',
  status: 'Статус',
  reason: 'Основание',
  text: 'Рекомендация',
  measurementId: '№ замера',
  recommendationId: '№',
  limit: 'Предел, МПа',
  excess: 'Превышение, МПа',
  planPercent: 'План, %',
};
const fields: Record<Section, string[]> = {
  wells: ['id', 'name', 'plannedFlow', 'maxPressure'],
  measurements: ['id', 'wellId', 'timeRecorded', 'pressure', 'pressureLimit', 'flow'],
  recommendations: ['id', 'measurementId', 'createdAt', 'reason', 'status'],
  summary: ['name', 'plannedFlow', 'flow', 'planPercent', 'timeRecorded'],
  exceedances: ['name', 'measurementId', 'timeRecorded', 'pressure', 'limit', 'excess'],
  journal: [
    'recommendationId',
    'name',
    'measurementId',
    'timeRecorded',
    'createdAt',
    'text',
    'reason',
    'status',
  ],
};
export function columns(section: Section, detail = false): Column[] {
  const keys = detail && section === 'recommendations' ? [...fields[section], 'text'] : fields[section];
  return keys.map((key) => ({ key, label: labels[key] }));
}
const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'short', timeStyle: 'medium' });
const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 8 });
export function display(key: string, value: Row[string], wells: Well[] = []): string {
  if (value == null) return '—';
  if (key === 'timeRecorded' || key === 'createdAt') return date.format(new Date(value));
  if (key === 'status') return statuses[value] ?? String(value);
  if (key === 'wellId') return wells.find((w) => w.id === value)?.name ?? '№ ' + value;
  return typeof value === 'number' ? number.format(value) : value;
}
