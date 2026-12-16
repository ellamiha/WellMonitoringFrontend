import { mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

mkdirSync('.certs', { recursive: true, mode: 0o700 });
const cert = spawnSync(
  'dotnet',
  ['dev-certs', 'https', '--export-path', '.certs/localhost.pem', '--format', 'PEM', '--no-password'],
  { stdio: 'inherit' },
);
if (cert.status !== 0) {
  console.error('Для запуска нужен .NET SDK и локальный HTTPS-сертификат (см. README).');
  process.exit(1);
}
const result = spawnSync(
  process.execPath,
  ['node_modules/@angular/cli/bin/ng.js', 'serve', ...process.argv.slice(2)],
  { stdio: 'inherit' },
);
process.exit(result.status ?? 1);
