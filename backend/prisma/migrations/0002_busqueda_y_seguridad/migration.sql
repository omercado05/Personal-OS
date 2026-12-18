-- Búsqueda: minúsculas y sin tildes, pero la ñ se conserva (año ≠ ano).
-- Debe dar el mismo resultado que fold() en backend/src/lib/text-search.ts
-- (casos de referencia en backend/src/lib/fold-cases.ts). No se usa la extensión
-- unaccent porque convierte la ñ en n.
CREATE OR REPLACE FUNCTION public.sin_tildes(t text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  SET search_path = ''
  AS $$ SELECT pg_catalog.translate(pg_catalog.lower(t), 'áàâäãåéèêëíìîïóòôöõúùûüçýÿ', 'aaaaaaeeeeiiiiooooouuuucyy') $$;

-- Seguridad: solo la API (rol postgres, que ignora RLS) lee y escribe los datos.
-- RLS activado y sin políticas: con las claves anon o authenticated de Supabase
-- no se puede acceder a ninguna fila.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_entry_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_technologies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._prisma_migrations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sin_tildes(text) FROM PUBLIC, anon, authenticated;
