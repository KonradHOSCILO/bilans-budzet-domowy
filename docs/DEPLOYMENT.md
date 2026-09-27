# Plan wdrożenia

Aktualizacja: 2026-09-27.

## Wybrane środowisko

Aplikacja zostanie wdrożona w projekcie Google Cloud `budzetdomowy-509911`. Poszczególne usługi mają jasno rozdzielone zadania:

1. **Firebase Hosting** — statyczny frontend React/Vite, domena i certyfikat HTTPS;
2. **Firebase Authentication** — konta e-mail/hasło, Google Sign-In i podpisywanie sesji;
3. **Cloud Run** — kontener z API NestJS i parserami CSV, HTML oraz PDF;
4. **Cloud SQL for PostgreSQL** — relacyjne dane użytkowników, rachunków, transakcji, kategorii, budżetów i importów;
5. **Secret Manager** — sekrety backendu i dane połączenia z bazą;
6. **Artifact Registry** — obrazy kontenera backendu;
7. **Cloud Logging** — logi techniczne bez treści transakcji i danych uwierzytelniających.

Kody potwierdzające rejestrację wysyła zewnętrzna usługa pocztowa. Planowany dostawca to Resend, a jego klucz API trafi do Secret Manager.

Kod oraz historia zmian znajdują się na GitHubie. Początkowo wdrożenia będą wykonywane ręcznie, aby każdy krok był widoczny i łatwy do odtworzenia. Po ustabilizowaniu projektu dodamy GitHub Actions.

## Przepływ żądania

1. Użytkownik otwiera aplikację z Firebase Hosting.
2. Firebase Authentication wydaje token po poprawnym logowaniu.
3. Frontend przesyła token w żądaniu do API.
4. NestJS uruchomiony w Cloud Run weryfikuje token przez Firebase Admin SDK.
5. Backend wykonuje operacje na PostgreSQL przez Prisma.
6. Importowany plik jest przetwarzany tymczasowo i usuwany po zakończeniu operacji.

Frontend nie otrzymuje danych dostępowych do Cloud SQL. Wszystkie operacje finansowe przechodzą przez API, które sprawdza właściciela zasobu.

## Dlaczego PostgreSQL

Model zawiera relacje między użytkownikami, rachunkami, importami, transakcjami, kategoriami i budżetami. PostgreSQL zapewnia transakcje bazodanowe, ograniczenia unikalności potrzebne do deduplikacji oraz wygodne agregacje do raportów miesięcznych.

Firestore pozostaje rozważoną alternatywą bez stałego kosztu instancji. Został odrzucony, ponieważ raportowanie i pilnowanie unikalności transakcji wymagałoby dodatkowej denormalizacji.

## Koszty i zabezpieczenia

Firebase Authentication i Hosting mają bezpłatne limity wystarczające dla wersji demonstracyjnej. Cloud Run w trybie rozliczania żądań może skalować się do zera. Stałym kosztem po zakończeniu okresu próbnego może być najmniejsza instancja Cloud SQL.

Przed włączeniem rozliczeń wykonujemy następujące czynności:

- ustawienie budżetu i alertów kosztowych;
- `min-instances=0` oraz `max-instances=1` dla Cloud Run;
- wybór najmniejszej instancji Cloud SQL bez wysokiej dostępności;
- jedna wspólna lokalizacja europejska dla Cloud Run i Cloud SQL;
- okresowe wyłączanie bazy, jeśli aplikacja nie jest prezentowana;
- kontrola kosztów po każdym wdrożeniu.

Alert budżetowy informuje o przekroczeniu progu, ale sam nie zatrzymuje usług. Dlatego limity zasobów i ręczna kontrola pozostają obowiązkowe.

Źródła: [Firebase Authentication](https://firebase.google.com/docs/auth/), [Firebase Hosting](https://firebase.google.com/docs/hosting/), [Cloud Run — cennik](https://cloud.google.com/run/pricing), [Cloud SQL — cennik](https://cloud.google.com/sql/pricing).

## Domena

Podczas budowy używamy adresu przydzielonego przez Firebase. Własną domenę podłączymy po ustabilizowaniu aplikacji. Firebase Hosting automatycznie wystawia i odnawia certyfikat SSL.

Docelowo:

- `https://<domena>/` — frontend;
- żądania `/api/*` — przekierowane do Cloud Run;
- Cloud SQL — bez publicznego dostępu dla użytkowników aplikacji.

## Środowisko lokalne

Lokalnie używamy:

- aplikacji React i NestJS uruchamianych poleceniami npm;
- PostgreSQL w Docker Compose;
- Firebase Authentication Emulator albo kontrolowanego projektu deweloperskiego;
- syntetycznych plików bankowych.

Plik `.env.example` zawiera wyłącznie nazwy zmiennych. Sekrety, pliki kont usługowych i dane prawdziwych wyciągów nie trafiają do GitHuba.

## Kopie danych

Migracje Prisma i dane demonstracyjne są przechowywane w repozytorium. Przed wersją prezentacyjną wykonujemy logiczny zrzut PostgreSQL oraz próbę odtworzenia. Dzięki temu aplikację można uruchomić lokalnie, gdyby usługa chmurowa była niedostępna.

## Stan konfiguracji

Na 2026-09-27:

- konto zostało uwierzytelnione lokalnie przez Google Cloud CLI;
- aktywny projekt to `budzetdomowy-509911`;
- do projektu dodano Firebase na bezpłatnym planie Spark;
- zarejestrowano aplikację webową `Budzetdomowy Web`;
- włączono Firebase Authentication oraz metodę e-mail/hasło;
- wyłączono logowanie bezhasłowym linkiem e-mail po doprecyzowaniu wymagań;
- zaprojektowano potwierdzanie rejestracji sześciocyfrowym kodem wysyłanym przez backend;
- konfiguracja Google Sign-In czeka na wybór publicznego adresu wsparcia;
- rozliczenia są wyłączone;
- nie utworzono Cloud Run ani Cloud SQL;
- aplikacja nie została jeszcze opublikowana w Firebase Hosting;
- nie zapisano sekretów w repozytorium.

## Warunek ukończenia wdrożenia

Nowy użytkownik może wejść na publiczny adres HTTPS, zarejestrować konto, zaimportować plik bankowy, zatwierdzić transakcje i przejść cały scenariusz budżetowy. README zawiera też sprawdzoną instrukcję uruchomienia lokalnego.
