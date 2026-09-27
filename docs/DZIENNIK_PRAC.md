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
