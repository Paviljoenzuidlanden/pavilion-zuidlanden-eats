-- Run against the project database as a transaction; no test records persist.
BEGIN;
DO $$
DECLARE d text; n integer; i integer; result text;
BEGIN
  FOREACH d IN ARRAY ARRAY['14 Jan', '11 Feb'] LOOP
    n := public.quiz_team_count('Zuidlanden Pubquiz', d);
    IF n > 14 THEN RAISE EXCEPTION 'Test requires no more than 14 existing admitted teams'; END IF;
    IF n < 14 THEN
      FOR i IN n + 1 .. 14 LOOP
        result := public.register_quiz_team('Zuidlanden Pubquiz', d, '__capacity_test_' || i, 'Capaciteitstest', 'capacity-test@example.invalid', '', 4);
        IF result <> 'ok' THEN RAISE EXCEPTION 'Team % for % should be admitted, got %', i, d, result; END IF;
      END LOOP;
    END IF;
    result := public.register_quiz_team('Zuidlanden Pubquiz', d, '__capacity_test_15', 'Capaciteitstest', 'capacity-test@example.invalid', '', 4);
    IF result <> 'reserve' THEN RAISE EXCEPTION '15th team for % should be reserve, got %', d, result; END IF;
    IF public.quiz_team_count('Zuidlanden Pubquiz', d) <> 14 THEN RAISE EXCEPTION 'Admitted count must remain 14 for %', d; END IF;
  END LOOP;
END $$;
ROLLBACK;