# Migración única: MySQL (app vieja) → Supabase Postgres

Script de **un solo uso** que lee directamente un dump de `mysqldump` comprimido
(`.sql.gz`) y copia los datos de **un usuario** a la base de Supabase. No necesita
MySQL ni Docker: el dump se parsea en Node.

## Qué hace

1. Descomprime y parsea el dump (el orden de columnas se toma de cada `CREATE TABLE`).
2. Se queda solo con el usuario indicado (`--usuario-origen`, id de MySQL): sus
   `knowledge_entries`, `projects` y `tasks`; las `knowledge_entry_tags` y
   `project_technologies` de esas filas, y solo los `tags` que usan sus entradas.
   El usuario de pruebas E2E no se migra. `_prisma_migrations` se ignora.
3. Cambia `users.stack_user_id` por `users.auth_user_id` (el UUID del usuario en Supabase Auth).
4. En **una sola transacción**: (opcional) vacía las tablas, inserta conservando los IDs
   con consultas parametrizadas, reajusta las secuencias de `id` y compara los conteos
   del dump con lo insertado. Si algo no cuadra hace `ROLLBACK` y sale con código 1.

Las fechas se insertan tal cual (`YYYY-MM-DD HH:MM:SS.mmm`, en UTC), sin desplazar horas.

## Requisitos

- Node 24.
- El esquema ya creado en Supabase (migración `backend/prisma/migrations/0001_init`).
- El usuario ya registrado en Supabase Auth, para conocer su UUID
  (Dashboard → Authentication → Users).

## Ejecución (PowerShell)

```powershell
cd scripts/migracion
npm install

# 1) Ensayo sin tocar la base: solo muestra cuántas filas se migrarían
node migrar.mjs --dump ..\..\project\backups\<fecha>\mysql-personal_os.sql.gz `
  --usuario-origen 2 --auth-user-id <uuid-de-supabase-auth> --simular

# 2) Migración real. DIRECT_URL es la conexión directa (puerto 5432) de Supabase.
$env:DIRECT_URL = Read-Host "DIRECT_URL"
node migrar.mjs --dump ..\..\project\backups\<fecha>\mysql-personal_os.sql.gz `
  --usuario-origen 2 --auth-user-id <uuid-de-supabase-auth> --reemplazar
Remove-Item Env:DIRECT_URL
```

- `--reemplazar` ejecuta antes `TRUNCATE ... RESTART IDENTITY CASCADE` sobre las siete
  tablas de la app (borra lo que haya en ellas). Sin él, la inserción falla si ya existen
  filas con los mismos IDs, y no se guarda nada.
- `--simular` no se conecta a la base.

Al final imprime una tabla `tabla | dump | Supabase`.

## Credenciales

El script **no guarda credenciales**: lee `DIRECT_URL` solo de la variable de entorno de
la sesión actual de PowerShell. No la escribas en archivos del repositorio; bórrala al
terminar (`Remove-Item Env:DIRECT_URL`) o cierra la terminal.

## Pruebas

```powershell
npm test
```

Usan un dump sintético (`fixtura-dump.mjs`), nunca datos reales.

## Una sola vez

Está pensado para ejecutarse **una vez**, al pasar a Supabase. Si hay que repetirlo
(por ejemplo, con un dump más reciente), usa `--reemplazar`, que deja la base solo con
los datos del dump. Después de la migración esta carpeta puede borrarse.
