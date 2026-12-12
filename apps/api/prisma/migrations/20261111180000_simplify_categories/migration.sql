-- Keep retired categories for existing transactions and budgets, but hide them from new choices.
UPDATE "categories" SET "is_system" = true
WHERE "name" = 'Inne' AND "parent_id" IS NULL AND "archived_at" IS NULL;

UPDATE "categories" AS child SET "is_system" = true
FROM "categories" AS parent
WHERE child."parent_id" = parent."id" AND parent."name" = 'Inne'
  AND child."name" = 'Inne kategorie' AND child."archived_at" IS NULL;

UPDATE "categories" AS child SET "name" = 'Wygląd'
FROM "categories" AS parent
WHERE child."parent_id" = parent."id" AND parent."name" = 'Osobiste'
  AND child."name" = 'Fryzjer' AND child."is_system" = true AND child."archived_at" IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM "categories" AS existing
    WHERE existing."user_id" = child."user_id" AND existing."name" = 'Wygląd'
  );

UPDATE "categories" AS child SET "name" = 'Ubezpieczenie'
FROM "categories" AS parent
WHERE child."parent_id" = parent."id" AND parent."name" = 'Rachunki'
  AND child."name" = 'Ubezpieczenie mieszkania' AND child."is_system" = true AND child."archived_at" IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM "categories" AS existing
    WHERE existing."user_id" = child."user_id" AND existing."name" = 'Ubezpieczenie'
  );

UPDATE "categories" AS child SET "archived_at" = NOW()
FROM "categories" AS parent
WHERE child."parent_id" = parent."id" AND child."is_system" = true AND child."archived_at" IS NULL
  AND (
    (parent."name" = 'Dzieci i edukacja' AND child."name" IN ('Szkoła', 'Zajęcia dodatkowe')) OR
    (parent."name" = 'Mieszkanie' AND child."name" = 'Usługi dla domu') OR
    (parent."name" = 'Osobiste' AND child."name" IN ('Fryzjer', 'Higiena osobista')) OR
    (parent."name" = 'Podatki' AND child."name" = 'Podatek dochodowy') OR
    (parent."name" = 'Przychody' AND child."name" IN ('Odsetki', 'Zwrot')) OR
    (parent."name" = 'Rachunki' AND child."name" IN ('Opłaty bankowe', 'Ubezpieczenie mieszkania')) OR
    (parent."name" = 'Zdrowie' AND child."name" IN ('Dentysta', 'Okulista'))
  );
