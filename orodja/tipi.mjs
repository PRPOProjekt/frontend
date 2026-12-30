// Iz pogodb OpenAPI v mapi pogodbe/ ustvari tipe TypeScript v src/app/api/. Ustvarjenih datotek ne urejaj ročno.
import { execFileSync } from 'node:child_process';

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
for (const storitev of ['naslovi', 'obmocja', 'prikljucki', 'izvozi']) {
  execFileSync(
    npx,
    [
      '--yes', '-p', 'openapi-typescript@7.13.0', '-p', 'typescript@5.9.3',
      'openapi-typescript', `pogodbe/${storitev}.yaml`, '-o', `src/app/api/${storitev}.ts`,
      '--root-types', '--root-types-no-schema-prefix',
    ],
    { stdio: 'inherit', shell: process.platform === 'win32' },
  );
}
