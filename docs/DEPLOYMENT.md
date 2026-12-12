# Plan wdrożenia

Aktualizacja: 2026-11-11.

## Wybrane środowisko

Aplikacja zostanie wdrożona w projekcie Google Cloud `budzetdomowy-509911`. Poszczególne usługi mają jasno rozdzielone zadania:

1. **Firebase Hosting** — statyczny frontend React/Vite, domena i certyfikat HTTPS;
2. **Firebase Authentication** — konta e-mail/hasło, potwierdzanie adresów i podpisywanie sesji;
3. **Cloud Run** — kontener z API NestJS i parserami CSV, HTML oraz PDF;
4. **Cloud SQL for PostgreSQL** — relacyjne dane użytkowników, rachunków, transakcji, kategorii, budżetów i importów;
5. **Cloud Storage** — krótkotrwałe pliki importów oraz wygenerowane raporty wymagające pobrania;
6. **Secret Manager** — sekrety backendu i dane połączenia z bazą;
7. **Artifact Registry** — obrazy kontenera backendu;
8. **Cloud Logging** — logi techniczne bez treści transakcji i danych uwierzytelniających.

Cloud Tasks i Cloud Scheduler zostaną dodane tylko wtedy, gdy importy lub okresowe porządkowanie danych będą wymagały pracy poza żądaniem użytkownika. Ogranicza to liczbę usług i koszty na początku projektu.

Wiadomości potwierdzające adres oraz resetujące hasło wysyła Firebase Authentication z adresu projektu. Nie jest potrzebny zewnętrzny dostawca poczty ani sekret SMTP.

Kod oraz historia zmian znajdują się w lokalnym repozytorium Git. Repozytorium nie ma jeszcze skonfigurowanego zdalnego adresu GitHub. Wdrożenia są wykonywane ręcznie.

## Przepływ żądania

1. Użytkownik otwiera aplikację z Firebase Hosting.
2. Firebase Authentication wydaje token po poprawnym logowaniu.
3. Frontend przesyła token w żądaniu do API.
4. API NestJS uruchomione w Cloud Run weryfikuje token przez Firebase Admin SDK.
5. Backend wykonuje operacje na PostgreSQL przez Prisma.
6. Importowany plik jest przetwarzany tymczasowo i usuwany po zakończeniu operacji.

Frontend nie otrzymuje danych dostępowych do Cloud SQL. Wszystkie operacje finansowe przechodzą przez API, które sprawdza właściciela zasobu.

## Dlaczego PostgreSQL

Model zawiera relacje między użytkownikami, rachunkami, importami, transakcjami, kategoriami i budżetami. PostgreSQL zapewnia transakcje bazodanowe, ograniczenia unikalności potrzebne do deduplikacji oraz wygodne agregacje do raportów miesięcznych.

Firestore pozostaje rozważoną alternatywą bez stałego kosztu instancji. Został odrzucony, ponieważ raportowanie i pilnowanie unikalności transakcji wymagałoby dodatkowej denormalizacji.

## Koszty i zabezpieczenia

Firebase Authentication i Hosting mają bezpłatne limity wystarczające dla wersji demonstracyjnej. Cloud Run w trybie rozliczania żądań może skalować się do zera. Stałym kosztem jest instancja Cloud SQL. Projekt używa `db-f1-micro`, 10 GB HDD, jednej strefy i regionu `europe-central2`. Według cennika z 2026-10-03 koszt obliczeń to około 7,67 USD miesięcznie, a 10 GB HDD około 0,90 USD miesięcznie. Razem daje to około 8,57 USD miesięcznie przed kosztami kopii, transferu i podatków. Instancja `db-f1-micro` jest przeznaczona do testów i nie jest objęta SLA Cloud SQL.

Po włączeniu rozliczeń zastosowano lub zaplanowano następujące zabezpieczenia:

- miesięczny budżet informacyjny 20 PLN z alertami przy 25%, 50%, 90% i 100%;
- `min-instances=0` oraz `max-instances=1` dla Cloud Run;
- wybór najmniejszej instancji Cloud SQL bez wysokiej dostępności;
- jedna wspólna lokalizacja europejska dla Cloud Run i Cloud SQL;
- okresowe wyłączanie bazy, jeśli aplikacja nie jest prezentowana;
- kontrola kosztów po każdym wdrożeniu.

Alert budżetowy informuje o przekroczeniu progu, ale sam nie zatrzymuje wszystkich usług. Dlatego limity zasobów i ręczna kontrola pozostają obowiązkowe. Cloud SQL generuje koszt również bez ruchu użytkowników.

Na 2026-09-28 Google Cloud Console pokazuje konto typu `Paid account`, koszt 0,00 PLN oraz brak przyznanych kredytów w tabeli Credits. Stary, zamknięty rachunek zawiera kredyt Free Trial o pierwotnej wartości 1 114,01 PLN, który wygasł 20 lipca 2026. Niewykorzystana część nie przeszła na nowe konto. Projekt nie może zakładać dostępności promocyjnego kredytu 300 USD. Oficjalna oferta jest przeznaczona dla kwalifikujących się nowych klientów i obowiązuje przez 90 dni; stan konta zawsze sprawdzamy w panelu rozliczeń.

Źródła: [Firebase Authentication](https://firebase.google.com/docs/auth/), [Firebase Hosting — limity i ceny](https://firebase.google.com/docs/hosting/usage-quotas-pricing), [Google Cloud Free Program](https://docs.cloud.google.com/free/docs/free-cloud-features), [Cloud Run — cennik](https://cloud.google.com/run/pricing), [Cloud SQL — cennik](https://cloud.google.com/sql/pricing).

## Domena

Podczas budowy używamy adresu przydzielonego przez Firebase. Własną domenę podłączymy po ustabilizowaniu aplikacji. Firebase Hosting automatycznie wystawia i odnawia certyfikat SSL.

Docelowo:

- `https://<domena>/` — frontend;
- żądania `/api/*` — przekierowane do Cloud Run;
- Cloud SQL — bez publicznego dostępu dla użytkowników aplikacji.

## Środowisko lokalne

Lokalnie używamy:

- aplikacji React i API NestJS uruchamianych poleceniami npm;
- przenośnego PostgreSQL do sprawdzania migracji Prisma;
- Firebase Authentication Emulator albo kontrolowanego projektu deweloperskiego;
- syntetycznych plików bankowych.

Plik `.env.example` zawiera wyłącznie nazwy zmiennych. Sekrety, pliki kont usługowych i dane prawdziwych wyciągów nie trafiają do GitHuba.

## Kopie danych

Cloud SQL wykonuje automatyczne kopie zapasowe w oknie zaczynającym się o 02:00 UTC i zachowuje siedem ostatnich kopii. Dodatkowa kopia na żądanie z 2026-11-11 zakończyła się powodzeniem przed wdrożeniem edycji transakcji. Przywracania danych z kopii nie testowano jeszcze.

## Stan konfiguracji

Na 2026-11-11:

- konto zostało uwierzytelnione lokalnie przez Google Cloud CLI;
- aktywny projekt to `budzetdomowy-509911`;
- do projektu dodano Firebase i aktywne konto rozliczeniowe Google Cloud;
- zarejestrowano aplikację webową `Budzetdomowy Web`;
- włączono Firebase Authentication oraz metodę e-mail/hasło;
- wyłączono logowanie bezhasłowym linkiem e-mail po doprecyzowaniu wymagań;
- podłączono rejestrację, logowanie, reset hasła i potwierdzanie adresu jednorazowym linkiem Firebase;
- wdrożono własny handler wiadomości pod `/akcja-konta`; ustawienie go jako adresu akcji w szablonach Firebase pozostaje do wyjaśnienia, ponieważ panel nie zachował zmiany, a API zwróciło `EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED`;
- włączono wymuszaną politykę silnych haseł i ochronę przed wyliczaniem adresów;
- ograniczono klucz przeglądarkowy do domen projektu i środowiska lokalnego;
- jedyną metodą logowania jest e-mail i hasło; niewykorzystywany Google Sign-In usunięto z interfejsu;
- rozliczenia są aktywne, koszt bieżącego miesiąca wynosi 0,00 PLN;
- aktywne konto nie ma kredytu promocyjnego, a kredyt starego konta wygasł 20 lipca 2026;
- ustawiono miesięczny budżet informacyjny 20 PLN;
- włączono API Cloud SQL, Cloud Run i Secret Manager;
- utworzono Cloud SQL for PostgreSQL 17 jako `budzetdomowy-postgres` w `europe-central2`;
- zastosowano migrację Prisma w bazie `budget_db`;
- utworzono użytkownika `budget_user`, a dane połączenia zapisano w Secret Manager;
- utworzono dedykowane konto usługi `budzetdomowy-api` z dostępem tylko do wymaganych zasobów;
- włączono ochronę instancji przed przypadkowym usunięciem;
- API działa w usłudze Cloud Run `budzetdomowy-api`, a rewizja `budzetdomowy-api-00008-jx2` obsługuje 100% ruchu;
- włączono automatyczne kopie Cloud SQL i wykonano pierwszą kopię na żądanie;
- Cloud Scheduler raz dziennie uruchamia generowanie należnych transakcji cyklicznych przez endpoint chroniony sekretem;
- frontend opublikowano pod `https://budzetdomowy-509911.web.app`;
- nie zapisano sekretów w repozytorium.

## Warunek ukończenia wdrożenia

Nowy użytkownik może wejść na publiczny adres HTTPS, zarejestrować konto, zaimportować plik bankowy, zatwierdzić transakcje i przejść cały scenariusz budżetowy. README zawiera też sprawdzoną instrukcję uruchomienia lokalnego.
