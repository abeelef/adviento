# La Navidad de Desi

Calendario de adviento de diciembre de 2026 para Cloudflare Workers. Usa HTML, CSS y módulos JavaScript nativos para una interfaz táctil ligera, un Worker para autenticar y verificar las fechas, Static Assets para la interfaz y D1 para contenido privado y progreso. No requiere servicios adicionales.

La experiencia está pensada para móvil: acceso al regalo de hoy, cartas en sobres con sello y retos con instrucciones y progreso. Memoria muestra las parejas e intentos; el laberinto permite reiniciar el recorrido; el salón de uñas incluye muestras de esmalte y una opción para pintar todas las uñas. Estos cambios usan el contenido privado existente y no requieren una migración ni volver a importarlo.

## Qué necesitas

- Node.js 22 o superior.
- Una cuenta de Cloudflare con Workers y D1.
- El archivo privado `adviento-contenido-privado.json`, entregado aparte. Contiene las 24 experiencias. Déjalo fuera del checkout o en su carpeta ignorada `private/`.

No subas ese JSON, los SQL generados ni las contraseñas a GitHub. El repositorio público contiene el motor y los recursos visuales genéricos.

## Desarrollo en local

Desde la carpeta del repositorio:

```sh
npm ci
npm test
npm run build
npm run content:sql -- private/adviento-contenido-privado.json content.local.sql
npx wrangler d1 migrations apply adviento --local
npx wrangler d1 execute adviento --local --file content.local.sql
npm run dev
```

Antes de iniciar el servidor, copia `.dev.vars.example` a `.dev.vars` y pon tu contraseña local en `ADVENT_PASSWORD`. Abre la URL que muestra Wrangler. Para probar cualquier día, añade `DEV_SIMULATION=local` y `DEV_NOW=2026-12-24T11:00:00+01:00` únicamente en `.dev.vars`. Usa un almacenamiento D1 local de pruebas. El reloj simulado solo aplica a peticiones locales por HTTP y el despliegue no incluye el archivo local de variables.

## Comprobar la interfaz

```sh
npx playwright install chromium
npm run test:ui
```

Las pruebas abren Chromium con dos tamaños de móvil (320 y 393 píxeles), usan sorpresas ficticias y simulan respuestas de la API. Comprueban los retos, la recuperación de errores de conexión, el tiempo de espera, las sesiones caducadas y la reapertura de retos saltados. No necesitan el JSON privado, D1 ni credenciales de Cloudflare. Para usar un Chromium ya instalado, indica su ruta en `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

Si una petición tarda más de 15 segundos, la interfaz permite volver a intentarlo. El botón **Reintentar guardado** conserva la respuesta enviada mientras el panel permanece abierto; cerrar el panel o recargar la página descarta ese intento pendiente. El progreso que ya ha confirmado el servidor permanece guardado.

GitHub Actions ejecuta las pruebas del Worker, las de interfaz y la compilación en cada pull request y en los cambios de `main`.

## Despliegue en Cloudflare

Para actualizar un despliegue existente, desde tu checkout con `wrangler.production.jsonc` ya configurado:

```sh
git switch main
git pull --ff-only origin main
npm ci
npm test
npm run build
npm run deploy
```

Si Wrangler solicita autenticación, ejecuta `npx wrangler login` y repite `npm run deploy`. La actualización del horario no requiere crear otra base de datos, aplicar migraciones, reimportar contenido ni cambiar la contraseña. Si te falta `wrangler.production.jsonc`, regénéralo con `node scripts/production.mjs UUID_DE_TU_D1_EXISTENTE`, usando el identificador de tu base de datos actual.

Para el primer despliegue:

```sh
npm ci
npx wrangler login
npx wrangler d1 create adviento
node scripts/production.mjs UUID_DE_D1
npx wrangler d1 migrations apply adviento --remote --config wrangler.production.jsonc
npm run content:sql -- private/adviento-contenido-privado.json content.local.sql
npx wrangler d1 execute adviento --remote --config wrangler.production.jsonc --file content.local.sql
npm run deploy
npx wrangler secret put ADVENT_PASSWORD --config wrangler.production.jsonc
```

Sustituye `UUID_DE_D1` por el `database_id` devuelto en el paso de creación. Cuando Wrangler solicite el valor del secreto, escribe la contraseña acordada. El acceso se habilita al guardar el secreto. Wrangler conserva el secreto en despliegues posteriores. El Worker debe quedar en HTTPS. Si quieres usar tu dominio, añade un **Custom Domain** desde **Workers & Pages → tu Worker → Settings → Domains & Routes**.

## Editar las sorpresas

Abre el JSON privado y busca su campo `day`. `title` e `intro` controlan el texto inicial. `game` configura la actividad. `ending`, `clues` y `reward` son contenido de finalización. Las pistas llevan el número de misterio en `id`. Mantén las 24 entradas ordenadas y vuelve a generar e importar el SQL. El importador actualiza el contenido conservando el progreso, las teorías y los cupones usados.

Cada regalo se desbloquea a las **22:00 del día anterior, en Europe/Madrid**: el día 3 se abre el 2 de diciembre a las 22:00; el día 1, el 30 de noviembre a las 22:00; y el día 24, el 23 de diciembre a las 22:00. El Worker comprueba este horario y la cuenta atrás lo utiliza. Durante esas dos horas, la portada destaca «Tu regalo de mañana»; la fecha visible sigue siendo la real. Los regalos ya abiertos siguen disponibles.

La sesión dura 45 días. El progreso es compartido entre los dispositivos que acceden con la contraseña, y D1 conserva los recuerdos y el canjeo de cada cupón. La interfaz recuerda en el dispositivo solo las preferencias de sonido.
