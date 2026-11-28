CREATE OR REPLACE FUNCTION public.validate_availability()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.end_time <= NEW.start_time THEN
    RAISE EXCEPTION 'Eindtijd moet na begintijd liggen';
  END IF;
  IF NEW.date < CURRENT_DATE OR NEW.date > CURRENT_DATE + 56 THEN
    RAISE EXCEPTION 'Datum moet binnen 8 weken liggen';
  END IF;
  RETURN NEW;
END;
$$;