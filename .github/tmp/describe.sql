\pset format unaligned
\pset tuples_only on
SELECT 'column', table_name, column_name, udt_name, is_nullable, column_default FROM information_schema.columns WHERE table_schema='public' AND table_name <> '_prisma_migrations' ORDER BY 2,3;
SELECT 'index', indexname, indexdef FROM pg_indexes WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY 2;
SELECT 'constraint', conrelid::regclass, conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE connamespace='public'::regnamespace AND conrelid <> '_prisma_migrations'::regclass ORDER BY 2::text,3;
SELECT 'enum', t.typname, string_agg(e.enumlabel, ',' ORDER BY e.enumsortorder) FROM pg_type t JOIN pg_enum e ON e.enumtypid=t.oid GROUP BY 2 ORDER BY 2;
SELECT 'relation', relname, relkind FROM pg_class WHERE relnamespace='public'::regnamespace AND relname NOT LIKE '\_prisma%' ORDER BY 2;
SELECT 'trigger', tgname, pg_get_triggerdef(oid) FROM pg_trigger WHERE NOT tgisinternal ORDER BY 2;
SELECT 'function', proname FROM pg_proc WHERE pronamespace='public'::regnamespace ORDER BY 2;
SELECT 'extension', extname FROM pg_extension ORDER BY 2;
