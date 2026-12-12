# Aplikacja do zarządzania budżetem domowym

Projekt aplikacji webowej przygotowywanej jako część praktyczna pracy inżynierskiej. Użytkownik może importować historię rachunku z plików bankowych, automatycznie przypisać transakcje do kategorii, zaplanować budżet i analizować wydatki. Obsługiwane źródła obejmą CSV, HTML i tekstowe PDF oraz operacje dodawane ręcznie.

Publiczna aplikacja: [budzetdomowy-509911.web.app](https://budzetdomowy-509911.web.app).

## Stan projektu

Frontend React działa publicznie w Firebase Hosting, a API NestJS w Cloud Run korzysta z PostgreSQL w Cloud SQL. Aplikacja ma rejestrację i logowanie przez Firebase Authentication, pusty pulpit nowego użytkownika, rachunki, ręczne transakcje, import CSV, HTML i PDF z mBanku oraz Erste, edycję transakcji, historię podzieloną na strony, eksport CSV, grupy kategorii i podkategorie, miesięczne budżety oraz miesięczne transakcje cykliczne. Dane każdego użytkownika są izolowane przez token Firebase i warstwę API. Cloud SQL ma automatyczne kopie zapasowe.

Zakres, architektura, kryteria ukończenia i harmonogram są w [planie projektu](docs/PLAN.md), a wymagania formalne w [analizie zasad uczelni](docs/WYMAGANIA_UCZELNI.md). Skrócone ustalenia znajdują się w [ustaleniach projektowych](docs/USTALENIA_DO_PRACY.md), projekt importu w [module importu bankowego](docs/BANK_IMPORT.md), model danych w [projekcie bazy](docs/DATABASE.md), a bezpieczeństwo kont w [projekcie uwierzytelniania](docs/AUTHENTICATION.md). Sposób publikacji opisuje [plan wdrożenia](docs/DEPLOYMENT.md), wygląd aplikacji [projekt interfejsu](docs/INTERFEJS.md), a podgląd kont i danych [instrukcja paneli administracyjnych](docs/PANEL_ADMINISTRACYJNY.md). [Dziennik prac](docs/DZIENNIK_PRAC.md) zapisuje wykonane zmiany, ich cel i sposób sprawdzenia.

## Uruchomienie interfejsu

Wymagany jest Node.js 22. Po sklonowaniu repozytorium:

```powershell
npm install
npm run dev:web
```

Interfejs jest dostępny pod `http://127.0.0.1:5173`. Widoki demonstracyjne:

- `/login` — logowanie;
- `/register` — rejestracja;
- `/potwierdz-email` — potwierdzenie adresu e-mail;
- `/reset-hasla` — odzyskiwanie hasła;
- `/dashboard` — pulpit budżetu;
- `/transakcje` — historia, edycja, eksport CSV i transakcje zaplanowane;
- `/budzet` — limity miesięczne;
- `/kategorie` — grupy i podkategorie;
- `/import` — import operacji bankowych;
- `/rachunki` — rachunki i portfele;
- `/ustawienia` — dane konta.

## PostgreSQL do prac deweloperskich

Pierwsze przygotowanie bazy na Windows:

```powershell
npm run db:setup
npm run db:migrate
```

Kolejne uruchomienia i zatrzymanie:

```powershell
npm run db:start
npm run db:check
npm run db:stop
```

Skrypt pobiera przenośny PostgreSQL do ignorowanego katalogu `.local`, tworzy rolę `budget_user`, bazy `budget_db` i `budget_shadow` oraz zapisuje losowe hasła w ignorowanych plikach lokalnych. PostgreSQL nasłuchuje wyłącznie na `127.0.0.1:5432`. Służy wyłącznie do przygotowania i sprawdzania migracji. Publiczna aplikacja korzysta z Cloud SQL for PostgreSQL przez API uruchomione w Cloud Run.

## Dokumentacja projektu

Wraz z implementacją będą powstawać dokumenty opisujące uruchomienie, model danych, integrację z bankiem, decyzje techniczne i sposób testowania. W repozytorium będą wyłącznie dane demonstracyjne; klucze API, dane logowania i rzeczywiste transakcje nie trafią do GitHuba.

## Sprawdzenie zmian

```powershell
npm run build
npm run test:transactions
```
