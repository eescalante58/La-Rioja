-- ============================================================================
-- Clave de kiosko por sorteo (wheel_configs)
-- ----------------------------------------------------------------------------
-- /ruleta, /tombola y /tombola/monitor no piden login (inmediatez del evento
-- en vivo). En su lugar cada sorteo tiene una clave de kiosko: se genera al
-- publicarlo desde el admin, se muestra UNA sola vez y aquí solo se guarda su
-- hash SHA-256 (la clave nunca se almacena en texto).
--
--   NULL = el sorteo no tiene clave (no publicado, o publicado antes de esta
--          migración): las rutas de giro/ganadores lo rechazan hasta que el
--          administrador genere una clave desde WheelTab.
--
-- La columna NO debe ser legible por el rol `anon`: wheel_configs tiene
-- política de lectura pública (wheel_configs_public_read) y GRANT SELECT a
-- anon, por lo que sin el bloque de privilegios de abajo cualquiera podría
-- leer el hash vía PostgREST con la llave pública.
--
-- NO aplicar en producción hasta revisar. Ejecutar en el SQL Editor o con
-- `supabase db push`.
-- ============================================================================

ALTER TABLE public.wheel_configs
  ADD COLUMN IF NOT EXISTS kiosk_key_hash text;

COMMENT ON COLUMN public.wheel_configs.kiosk_key_hash IS
  'SHA-256 (hex) de la clave de kiosko del sorteo. Nunca se guarda la clave en texto. NULL = sin clave.';

-- --------------------------------------------------------------------------
-- Privilegios: anon lee todas las columnas EXCEPTO kiosk_key_hash.
-- Un REVOKE de columna no sirve si existe el GRANT de tabla, así que se
-- retira el SELECT de tabla y se concede columna por columna.
-- --------------------------------------------------------------------------
DO $$
DECLARE
  cols text;
BEGIN
  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
    INTO cols
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name   = 'wheel_configs'
     AND column_name <> 'kiosk_key_hash';

  EXECUTE 'REVOKE SELECT ON public.wheel_configs FROM anon';
  EXECUTE format('GRANT SELECT (%s) ON public.wheel_configs TO anon', cols);
END
$$;

-- Nota: si en el futuro se agregan columnas a wheel_configs que anon deba
-- leer, hay que concederlas explícitamente (GRANT SELECT (col) ... TO anon).
-- Las rutas del servidor usan service role, que no se ve afectado.
