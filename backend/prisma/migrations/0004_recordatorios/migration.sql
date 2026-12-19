-- Recordatorios: un aviso en el teléfono 1 hora antes de que venza una tarea.

-- Vencimiento para el que ya se envió el aviso. Si la tarea cambia de fecha deja de
-- coincidir con due_at y se vuelve a avisar.
ALTER TABLE "tasks" ADD COLUMN "reminded_for" TIMESTAMP(3);

-- Teléfonos que reciben avisos (token de Firebase Cloud Messaging).
CREATE TABLE "push_devices" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "token" VARCHAR(4096) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "push_devices_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "push_devices_token_key" ON "push_devices"("token");
CREATE INDEX "push_devices_user_id_idx" ON "push_devices"("user_id");
ALTER TABLE "push_devices" ADD CONSTRAINT "push_devices_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Igual que el resto de tablas: solo la API (rol postgres) lee y escribe.
ALTER TABLE public.push_devices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.push_devices FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.push_devices_id_seq FROM anon, authenticated;

-- El plan gratuito de Vercel solo permite un cron diario, así que el reloj es pg_cron.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- La base genera el secreto que autoriza la llamada y la API lo lee de Vault: nadie lo
-- copia a mano ni queda en el repositorio.
SELECT vault.create_secret(
    replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
    'recordatorios_cron',
    'Autoriza a pg_cron a llamar a POST /internal/recordatorios'
)
WHERE NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'recordatorios_cron');

-- Cada minuto, pero solo llama a la API si hay algo que avisar. Las condiciones son las
-- mismas que las de `reclamar` en recordatorio.repository.ts.
SELECT cron.schedule('recordatorios', '* * * * *', $cron$
    SELECT net.http_post(
        url := 'https://personal-os-api-mu.vercel.app/api/v1/internal/recordatorios',
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || (
                SELECT decrypted_secret FROM vault.decrypted_secrets
                WHERE name = 'recordatorios_cron'
            )
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 15000
    )
    WHERE EXISTS (
        SELECT 1 FROM public.tasks t
        WHERE t.status = 'PENDING'
          AND t.due_at > (now() AT TIME ZONE 'UTC')
          AND t.due_at <= (now() AT TIME ZONE 'UTC') + interval '1 hour'
          AND t.reminded_for IS DISTINCT FROM t.due_at
          AND EXISTS (SELECT 1 FROM public.push_devices d WHERE d.user_id = t.user_id)
    )
$cron$);

-- pg_cron guarda una fila por ejecución (1440 al día): se borran las de más de 3 días.
SELECT cron.schedule('limpiar-historial-cron', '17 4 * * *', $cron$
    DELETE FROM cron.job_run_details WHERE end_time < now() - interval '3 days'
$cron$);
