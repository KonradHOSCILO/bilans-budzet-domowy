# Dziennik prac

Ten plik zapisuje istotne zmiany w projekcie. Każdy wpis wyjaśnia, co zmieniono, dlaczego, jak sprawdzono wynik i z jakim commitem jest związany.

## 2026-09-27 — określenie zakresu

### Zmiany

- utworzono plan funkcjonalny i harmonogram na osiem tygodni;
- przeanalizowano publiczne wersje demonstracyjne konkurencyjnych aplikacji;
- zaprojektowano import plików CSV, HTML i tekstowych PDF;
- opisano normalizację danych, kategoryzację oraz deduplikację;
- udokumentowano odrzucenie bezpośredniego open banking.

### Powód

Projekt potrzebował zamkniętego zakresu możliwego do wykonania w dwa miesiące. Import plików daje powtarzalny scenariusz demonstracyjny bez umów z dostawcą PSD2.

### Sprawdzenie

Dokumenty sprawdzono pod kątem sprzecznych założeń o open banking, obsługiwanych formatach i kryteriach odbioru.

### Commit

`a029a54 Zaplanuj zakres aplikacji budżetowej`

## 2026-09-27 — wybór środowiska Google Cloud

### Zmiany

- wybrano Firebase Hosting dla aplikacji React;
- wybrano Firebase Authentication dla logowania e-mailem i kontem Google;
- wybrano Cloud Run dla API NestJS;
- wybrano Cloud SQL for PostgreSQL dla danych aplikacji;
- skonfigurowano lokalne `gcloud` na projekt `budzetdomowy-509911`;
- potwierdzono, że projekt nie ma jeszcze włączonych rozliczeń;
- dodano ten dziennik do dokumentacji.

### Powód

Google Cloud zapewnia hosting, gotowy system kont, kontenerowy backend i zarządzaną bazę w jednym ekosystemie. PostgreSQL pasuje do relacji i raportów finansowych, a Cloud Run obsłuży parsery importowanych plików.

### Sprawdzenie

Polecenia `gcloud auth list`, `gcloud config list` oraz `gcloud billing projects describe` potwierdziły właściwe konto, projekt i brak aktywnego konta rozliczeniowego. Nie utworzono jeszcze płatnych zasobów.

### Commit

Zmiana zostanie zapisana z komunikatem `Wybierz Google Cloud i dodaj dziennik prac`.

## 2026-09-27 — Firebase, npm i projekt bazy

### Zmiany

- potwierdzono działanie npm 10.0.0 i zainstalowano Firebase CLI 15.31.0;
- zalogowano Firebase CLI przez jednorazowy kod Google;
- zaakceptowano warunki Firebase i dodano Firebase do projektu `budzetdomowy-509911`;
- pozostawiono plan Spark oraz wyłączono Google Analytics i dołączenie do Google Developer Program;
- zarejestrowano aplikację `Budzetdomowy Web` i zapisano lokalną konfigurację SDK w ignorowanym `.env.local`;
- włączono Firebase Authentication i logowanie jednorazowym linkiem e-mail;
- przygotowano projekt logowania z sesyjnymi cookies, CSRF i izolacją użytkowników;
- zaprojektowano schemat PostgreSQL i zapisano go jako schemat Prisma;
- dodano root projektu npm, `package-lock.json`, `.env.example`, `.firebaserc` i konfigurację Firebase Hosting;
- przypięto Prisma CLI oraz klienta do wersji 6.12.0.

### Powód

Firebase zapewnia zarządzaną tożsamość i bezhasłowe logowanie. PostgreSQL odpowiada relacyjnemu charakterowi transakcji, kategorii i budżetów. Schemat przed implementacją API ogranicza późniejsze migracje wynikające z przypadkowego modelowania danych.

Prisma 7.10.0 i 6.19.3 zawierały zależność zgłoszoną przez `npm audit` jako podatność wysokiego poziomu. Wersja 6.12.0 usuwa zgłoszenie, a potrzebne funkcje modelowania i migracji pozostają dostępne.

### Sprawdzenie

- `firebase apps:list --project budzetdomowy-509911` potwierdziło bezpośredni dostęp do projektu;
- konsola Firebase pokazuje plan Spark i aktywną aplikację webową;
- `npm run db:format` poprawnie sformatowało schemat;
- `npm run db:validate` potwierdziło poprawność schematu;
- `npm audit` zakończyło się wynikiem `0 vulnerabilities`;
- `.env.local` jest ignorowany przez Git.

### Stan otwarty

Google Sign-In wymaga wskazania publicznego adresu wsparcia. Cloud SQL i Cloud Run pozostają nieutworzone, ponieważ rozliczenia są wyłączone.

### Commit

Zmiana zostanie zapisana z komunikatem `Skonfiguruj Firebase i zaprojektuj bazę`.

## 2026-09-27 — zmiana procesu rejestracji

### Zmiany

- pozostawiono logowanie przez e-mail i hasło oraz przez konto Google;
- wyłączono w Firebase logowanie bezhasłowym linkiem e-mail;
- zaprojektowano formularz rejestracji z e-mailem, dwoma polami hasła, imieniem i nazwiskiem;
- zaprojektowano potwierdzanie rejestracji sześciocyfrowym kodem e-mail;
- dodano model `RegistrationChallenge` z terminem ważności, limitem prób i skrótem HMAC kodu;
- rozdzielono imię i nazwisko w profilu użytkownika;
- dodano zmienne środowiskowe dla sekretu HMAC i dostawcy poczty.

### Powód

Wymagania zostały doprecyzowane: kod ma potwierdzać wyłącznie rejestrację, a kolejne logowania mają używać hasła albo konta Google. Firebase bez dodatkowej implementacji wysyła link weryfikacyjny, dlatego wpisywany kod będzie generowany, sprawdzany i wysyłany przez backend.

### Sprawdzenie

- konfiguracja projektu Firebase potwierdziła `email.enabled=true` i `passwordRequired=true`;
- schemat Prisma sformatowano i zweryfikowano poleceniami projektu;
- sprawdzono, że pliki środowiskowe z sekretami pozostają poza repozytorium.

### Commit

Zmiana zostanie zapisana z komunikatem `Zaprojektuj rejestrację z kodem e-mail`.

## 2026-09-27 — prototyp interfejsu konta i pulpitu

### Zmiany

- utworzono aplikację React, TypeScript i Vite w `apps/web`;
- przygotowano responsywne ekrany logowania, rejestracji i wpisania kodu;
- dodano wspólny przycisk rejestracji i logowania przez Google;
- przygotowano pulpit z podsumowaniem miesiąca, wykresem, realizacją budżetu i listą transakcji;
- dodano roboczą nazwę „Bilans” oraz własny zestaw kolorów i komponentów;
- opisano kierunek wizualny i sposób uruchomienia prototypu.

### Powód

Widoki pozwalają ocenić wygląd i przepływ konta przed podłączeniem trwałych danych. Oszczędny układ oraz czytelne tabele odpowiadają aplikacji finansowej przeznaczonej dla osoby przechodzącej z arkusza kalkulacyjnego.

### Sprawdzenie

- komenda `npm run build:web` utworzyła produkcyjny pakiet bez błędów;
- `npm audit` zakończyło się wynikiem `0 vulnerabilities`;
- logowanie, rejestrację i dashboard sprawdzono wizualnie w lokalnej przeglądarce;
- przeglądarka poprawnie odczytuje etykiety pól, przycisków, nawigacji i wykresu.

### Commit

Zmiana zostanie zapisana z komunikatem `Dodaj prototyp logowania i pulpitu`.

## 2026-09-28 — uruchomienie rozliczeń i publikacja frontendu

### Zmiany

- potwierdzono połączenie projektu `budzetdomowy-509911` z aktywnym kontem rozliczeniowym;
- sprawdzono oba konta rozliczeniowe: aktywne nie ma kredytu, a Free Trial starego konta wygasł 20 lipca 2026;
- włączono Cloud Billing Budget API;
- utworzono miesięczny budżet informacyjny 20 PLN z alertami przy 25%, 50%, 90% i 100%;
- dodano nagłówki bezpieczeństwa i długie cache dla wersjonowanych zasobów frontendu;
- zablokowano indeksowanie roboczej wersji przez wyszukiwarki;
- opublikowano frontend w Firebase Hosting pod `https://budzetdomowy-509911.web.app`.

### Powód

Cała aplikacja ma działać w jednym projekcie Google Cloud. Firebase Hosting zapewnia HTTPS i CDN dla frontendu, a kolejne elementy zostaną uruchomione w Cloud Run, Cloud SQL, Cloud Storage i Secret Manager. Budżet pozwala szybko wykryć nieplanowane zużycie przed dodaniem płatnej bazy.

### Sprawdzenie

- `gcloud billing projects describe` zwróciło `billingEnabled=true`;
- Google Cloud Console pokazało konto płatne, koszt 0,00 PLN i brak aktywnego kredytu; stary kredyt próbny jest oznaczony jako wygasły;
- `gcloud billing budgets create` utworzyło budżet dla właściwego projektu;
- `firebase deploy --only hosting` zakończyło się powodzeniem;
- publiczny adres HTTPS poprawnie wyświetlił dashboard i obsłużył trasę aplikacji SPA.

### Commit

Zmiana zostanie zapisana z komunikatem `Opublikuj frontend w Google Cloud`.

## 2026-09-28 — analiza wymagań uczelni

### Zmiany

- przeanalizowano przekazane zasady pisania prac dyplomowych;
- oddzielono formalne wymagania uczelni od decyzji projektowych;
- potwierdzono brak wymagania własnej domeny, całodobowego hostingu i konkretnej chmury;
- zapisano obowiązek celu inżynierskiego, opisu rozwiązania i schematu blokowego;
- przygotowano listę materiałów potrzebnych do demonstracji i przekazania kodu.

### Powód

Projekt powinien spełniać rzeczywiste kryteria pracy inżynierskiej bez ponoszenia kosztów za elementy, których regulamin nie wymaga. Publiczny adres pozostaje wygodnym sposobem prezentacji, a możliwość lokalnego uruchomienia zabezpiecza obronę przed awarią internetu.

### Sprawdzenie

Przeczytano wszystkie 15 stron dokumentu oraz wizualnie sprawdzono strony dotyczące charakteru pracy informatycznej i dołączenia kodu źródłowego.

### Commit

Zmiana zostanie zapisana z komunikatem `Opisz wymagania uczelni dla aplikacji`.

## 2026-09-28 — podłączenie Firebase Authentication

### Zmiany

- zastąpiono demonstracyjne przejścia prawdziwą rejestracją i logowaniem e-mail/hasło w Firebase;
- dodano potwierdzanie adresu przez jednorazowy link, ponowną wysyłkę wiadomości i reset hasła;
- dodano obserwowanie stanu sesji, ochronę pulpitu oraz wylogowanie;
- profil na pulpicie korzysta z nazwy i adresu zalogowanego użytkownika;
- w Firebase włączono wymuszaną politykę hasła: 12–128 znaków, mała i wielka litera, cyfra oraz znak specjalny;
- potwierdzono aktywną ochronę przed wyliczaniem adresów e-mail;
- ustawiono polski język wiadomości i nazwę nadawcy „Bilans”;
- ograniczono klucz przeglądarkowy Firebase do domen projektu i lokalnego środowiska;
- dodano Content Security Policy i HSTS do konfiguracji hostingu;
- usunięto model własnych kodów rejestracyjnych oraz zmienne dostawcy poczty;
- opublikowano nową wersję na Firebase Hosting.

### Powód

Natywny link Firebase pozwala zweryfikować własność adresu bez utrzymywania skrzynki SMTP, zewnętrznego dostawcy poczty i własnej logiki krótkich kodów. Firebase przechowuje poświadczenia, a aplikacja otrzymuje wyłącznie tożsamość i token użytkownika.

### Sprawdzenie

- produkcyjny frontend zbudowano bez błędów;
- schemat Prisma jest poprawny po usunięciu `RegistrationChallenge`;
- `npm audit --omit=dev` zwrócił `0 vulnerabilities`;
- publiczna trasa `/dashboard` przekierowuje niezalogowanego użytkownika do `/login`;
- formularz odrzuca hasło niespełniające reguł;
- publiczna odpowiedź zawiera CSP, HSTS, `X-Content-Type-Options` i `Referrer-Policy`;
- API Firebase potwierdziło wymuszanie polityki hasła i ograniczenie domen klucza.

### Stan otwarty

Google Sign-In wymaga aktywowania dostawcy z publicznym adresem wsparcia widocznym na ekranie zgody OAuth. Kod frontendu jest gotowy, ale ustawienie nie zostało włączone bez decyzji właściciela adresu.

### Commit

Zmiana zostanie zapisana z komunikatem `Podłącz bezpieczne konta Firebase`.

## 2026-09-28 — usunięcie Google Sign-In i starego cache

### Zmiany

- usunięto przycisk, kod dostawcy i zależności interfejsu związane z Google Sign-In;
- pozostawiono rejestrację i logowanie wyłącznie przez e-mail oraz hasło;
- zmieniono Content Security Policy po usunięciu zewnętrznego okna Google;
- wyłączono pamięć podręczną dokumentu aplikacji, zachowując roczny cache dla wersjonowanych plików z katalogu `assets`;
- zaktualizowano dokumentację bieżącego zakresu uwierzytelniania.

### Powód

Google Sign-In nie był aktywny w projekcie i nie jest potrzebny w zakresie pracy. Dokument aplikacji był przechowywany przez przeglądarkę przez godzinę, co mogło wyświetlać starszy prototyp z demonstracyjnym użytkownikiem „Jan Kowalski” mimo wdrożenia prawdziwego uwierzytelniania.

### Sprawdzenie

- produkcyjny frontend zbudowano bez błędów;
- kod aplikacji nie zawiera już dostawcy ani przycisku Google;
- niezalogowany użytkownik otwierający `/dashboard` trafia do `/login`;
- publiczny dokument HTML otrzymuje `Cache-Control: no-cache, no-store, must-revalidate`;
- wersjonowane zasoby statyczne nadal otrzymują długi cache.

### Commit

Zmiana zostanie zapisana z komunikatem `Usuń Google Sign-In i cache starego widoku`.

## 2026-09-28 — wspólny wygląd ekranów konta

### Zmiany

- zastąpiono tekstowy panel promocyjny na logowaniu dużym wykresem wydatków z sześciu miesięcy;
- dodano pod wykresem wartości wpływów, wydatków i oszczędności;
- przeniesiono oczekiwanie na weryfikację oraz prośbę o reset hasła do wspólnego układu ekranów konta;
- dodano własną trasę `/akcja-konta` obsługującą kody `resetPassword`, `verifyEmail` i `recoverEmail`;
- przygotowano własny handler dla wiadomości Firebase; próba zmiany wspólnego adresu akcji w panelu nie została zapisana, a API odrzuciło zmianę błędem `EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED`;
- dodano komunikaty dla kodów niepełnych, wykorzystanych i wygasłych.

### Powód

Domyślny handler Firebase był osobną stroną należącą do usługi i dlatego nie dziedziczył stylów aplikacji. Własny handler pozwala zachować jednolity wygląd całego procesu konta, nadal powierzając Firebase weryfikację jednorazowych kodów i zmianę hasła.

### Sprawdzenie

- produkcyjny frontend zbudowano bez błędów;
- lokalnie sprawdzono logowanie, prośbę o reset oraz obsługę nieprawidłowego kodu;
- publiczna trasa `/akcja-konta` jest dostępna przez regułę SPA Firebase Hosting;
- konfiguracja Firebase nadal zwraca domyślny `callbackUri`; do czasu wyjaśnienia ograniczenia nowe wiadomości nadal otwierają domyślny ekran usługi;
- nagłówki bezpieczeństwa i zasady cache pozostały aktywne.

### Commit

Zmiana zostanie zapisana z komunikatem `Ujednolić ekrany konta i dodać własny handler`.

## 2026-10-03 — lokalny PostgreSQL i pierwsza migracja

### Zmiany

- dodano przenośny PostgreSQL uruchamiany z katalogu `.local`, bez instalacji usługi Windows;
- przygotowano skrypty konfiguracji, uruchamiania, zatrzymywania i sprawdzania bazy;
- utworzono ograniczoną rolę `budget_user` oraz bazy `budget_db` i `budget_shadow`;
- baza nasłuchuje wyłącznie na `127.0.0.1:5432`;
- dodano `SHADOW_DATABASE_URL` do konfiguracji Prisma zamiast nadawania roli aplikacji prawa tworzenia baz;
- utworzono i zastosowano migrację początkową z tabelami użytkowników, rachunków, transakcji, kategorii, budżetów, importów oraz celów oszczędnościowych;
- pozostawiono wybór frameworka warstwy serwerowej na późniejszy etap.

### Powód

Najpierw potrzebna jest trwała struktura danych dla pustego pulpitu nowego użytkownika oraz ręcznie dodawanych wydatków. Przeglądarka nie będzie łączyć się bezpośrednio z PostgreSQL, ale rozbudowany framework serwerowy nie jest obecnie wymagany.

### Sprawdzenie

- PostgreSQL 17.6 uruchomił się lokalnie na porcie 5432;
- Prisma zastosowała migrację `init` do bazy `budget_db`;
- kontrola schematu potwierdziła obecność wszystkich tabel aplikacji;
- produkcyjny frontend nadal buduje się bez błędów.

### Commit

Zmiana zostanie zapisana z komunikatem `Dodaj lokalny PostgreSQL i pierwszą migrację`.

## 2026-10-03 — przygotowanie usług Google Cloud

### Zmiany

- potwierdzono publiczne działanie Firebase Hosting pod adresem `https://budzetdomowy-509911.web.app`;
- potwierdzono, że konta użytkowników są obsługiwane przez Firebase Authentication;
- włączono Cloud SQL Admin API, Cloud Run Admin API i Secret Manager API;
- potwierdzono brak istniejącej instancji Cloud SQL i usługi Cloud Run;
- potwierdzono aktywny budżet informacyjny 20 PLN z czterema progami alertów;
- doprecyzowano, że lokalny PostgreSQL służy wyłącznie do migracji i prac deweloperskich;
- potwierdzono wykorzystanie API NestJS uruchamianego w Cloud Run;
- przygotowano kosztorys najmniejszej instancji Cloud SQL w Warszawie.

### Powód

Publiczne środowisko aplikacji ma znajdować się w Google Cloud. Przeglądarka nie może otrzymać danych dostępowych do PostgreSQL, dlatego Cloud Run będzie pośredniczyć między frontendem a Cloud SQL i weryfikować tokeny Firebase.

### Sprawdzenie

- publiczny adres hostingu zwrócił HTTP 200;
- `gcloud services list` potwierdziło trzy włączone API;
- `gcloud sql instances list` i `gcloud run services list` zwróciły puste listy;
- `gcloud billing budgets list` potwierdziło budżet 20 PLN.

### Stan otwarty

Cloud Run zostanie wdrożony po przygotowaniu pierwszych endpointów NestJS.

## 2026-10-03 — wdrożenie PostgreSQL do Cloud SQL

### Zmiany

- utworzono instancję `budzetdomowy-postgres` z PostgreSQL 17 w regionie `europe-central2`;
- wybrano typ `db-f1-micro`, 10 GB HDD, jedną strefę i wyłączone automatyczne zwiększanie dysku;
- utworzono bazę `budget_db` i użytkownika `budget_user` z losowym hasłem;
- zapisano hasła oraz adres połączenia w Secret Manager bez umieszczania ich w repozytorium;
- utworzono dedykowane konto usługi `budzetdomowy-api`;
- nadano mu role Cloud SQL Client i Logging Writer oraz dostęp wyłącznie do sekretu `database-url`;
- zastosowano migrację `20261003091658_init` przez Cloud SQL Auth Proxy;
- włączono ochronę instancji przed przypadkowym usunięciem;
- zatrzymano lokalny PostgreSQL i lokalny Cloud SQL Auth Proxy po zakończeniu migracji.

### Powód

Dane publicznej aplikacji mają być przechowywane w zarządzanej bazie Google Cloud. Lokalna baza pozostaje wyłącznie narzędziem do przygotowania migracji.

### Sprawdzenie

- instancja ma stan `RUNNABLE`;
- Prisma potwierdziła, że schemat bazy jest aktualny;
- w schemacie `public` znajduje się 11 tabel aplikacji oraz `_prisma_migrations`;
- konfiguracja potwierdziła PostgreSQL 17, `db-f1-micro`, 10 GB HDD i region `europe-central2`;
- polityka sekretu potwierdziła dostęp `budzetdomowy-api` wyłącznie do `database-url`.

### Stan otwarty

Automatyczne kopie zapasowe pozostają wyłączone, aby nie zwiększać kosztu przed zapisaniem rzeczywistych danych. Następny etap to API NestJS w Cloud Run.

## 2026-10-13 — budżety i podkategorie

### Zmiany

- usunięto moduł celów oszczędnościowych z interfejsu i modelu danych;
- dodano domyślne grupy kategorii oraz podkategorie, między innymi Nabiał, Papierosy, Obuwie, Paliwo, Przedszkole i Subskrypcje;
- dodano miesięczne limity budżetowe dla grup i podkategorii wraz z porównaniem planu z wydatkami;
- historia pokazuje godzinę dodania operacji ręcznej, a importowana operacja pozostaje bez godziny;
- wdrożono API jako rewizję Cloud Run `budzetdomowy-api-00005-7gd` i opublikowano frontend w Firebase Hosting.

### Sprawdzenie

- kompilacja NestJS i React/Vite zakończyła się powodzeniem;
- migracja Cloud SQL została zastosowana bez błędów;
- rewizja Cloud Run obsługuje 100% ruchu;
- publiczny endpoint `/api/health` zwraca `ok`, a Firebase Hosting odpowiada kodem 200.

## 2026-12-18. Wersja lokalna z Firestore

- NestJS udostępnia interfejs i API na tym samym porcie komputera.
- Firebase Authentication obsługuje konta. Cloud Firestore przechowuje budżety, rachunki, kategorie, transakcje i informacje o imporcie. [Opis dokumentów i kontroli dostępu](Firestore.md).
- Zapis formularza tworzy pojedynczą transakcję. Historia, pulpit i budżet odczytują istniejące operacje.
- W emulatorach sprawdzono izolację dwóch kont, zapis i edycję, import, podział historii na strony i obliczanie salda. Test w przeglądarce potwierdził jeden zapis po wysłaniu formularza oraz niezmienione saldo po odświeżeniu.
