ALTER TABLE public.matches
  ADD COLUMN pens_for INTEGER,
  ADD COLUMN pens_against INTEGER,
  ADD CONSTRAINT valid_shootout CHECK ((pens_for IS NULL AND pens_against IS NULL) OR
    (pens_for IS NOT NULL AND pens_against IS NOT NULL AND
     pens_for >= 0 AND pens_against >= 0 AND pens_for <> pens_against AND
     tournament IS NOT NULL AND NOT walkover AND scored IS NOT NULL AND conceded IS NOT NULL AND scored = conceded));
