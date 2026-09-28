# Aplikacja do zarządzania budżetem domowym

Projekt aplikacji webowej przygotowywanej jako część praktyczna pracy inżynierskiej. Użytkownik może importować historię rachunku z plików bankowych, automatycznie przypisać transakcje do kategorii, zaplanować budżet i analizować wydatki. Obsługiwane źródła obejmą CSV, HTML i tekstowe PDF oraz operacje dodawane ręcznie.

Wersja demonstracyjna frontendu: [budzetdomowy-509911.web.app](https://budzetdomowy-509911.web.app).

## Stan projektu

Zakończono etap specyfikacji, konfigurację Firebase i pierwszy projekt bazy. Frontend React ma działającą rejestrację i logowanie e-mail/hasło przez Firebase, weryfikację adresu, reset hasła, ochronę tras i wylogowanie. Pulpit nadal korzysta z danych demonstracyjnych, a Google Sign-In czeka na wybór publicznego adresu wsparcia.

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
- `/dashboard` — pulpit budżetu.

## Dokumentacja projektu

Wraz z implementacją będą powstawać dokumenty opisujące uruchomienie, model danych, integrację z bankiem, decyzje techniczne i sposób testowania. W repozytorium będą wyłącznie dane demonstracyjne; klucze API, dane logowania i rzeczywiste transakcje nie trafią do GitHuba.

## Następny krok

Aktywować Google Sign-In po wyborze adresu wsparcia, a następnie uruchomić lokalny PostgreSQL, utworzyć pierwszą migrację i przygotować API weryfikujące tokeny Firebase.
