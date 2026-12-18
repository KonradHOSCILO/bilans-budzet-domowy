# Bilans

Aplikacja do prowadzenia budżetu domowego w złotych. Po założeniu konta użytkownik dostaje pusty pulpit i zestaw podstawowych kategorii. Może dodać rachunek, zapisać wydatek ręcznie albo wczytać wyciąg z banku.

Interfejs React i serwer NestJS działają na komputerze użytkownika. Logowanie oraz zapis danych wymagają internetu. Ta wersja łączy się z istniejącym projektem Firebase, więc do demonstracji użyj **fikcyjnych danych** z katalogu [examples](examples).

[Opis funkcji i scenariusz prezentacji](docs/Funkcje.md) zawiera też przykłady sald, edycji wpisu i wykorzystania limitu.

## Uruchomienie na Windows

1. Zainstaluj [Node.js z npm](https://nodejs.org/). Wymagana wersja to co najmniej 22.12.0. Projekt sprawdzono na 22.16.0.
2. W katalogu głównym repozytorium utwórz plik `apps/web/.env.local` na podstawie [wzoru](apps/web/.env.example). Wstaw publiczną konfigurację aplikacji internetowej z Firebase. Wartość `VITE_FIREBASE_API_KEY` we wzorze jest przykładowa. Jeśli korzystasz z przygotowanej paczki z konfiguracją, pomiń ten krok. Identyfikator projektu w `VITE_FIREBASE_PROJECT_ID` musi odpowiadać wpisowi `projects.default` w [.firebaserc](.firebaserc).
3. Otwórz terminal w katalogu głównym, obok pliku `package.json`. Wykonaj po kolei poniższe polecenia.

```sh
npm ci
npm run build
npm start
```

Pierwsze polecenie instaluje biblioteki obydwu części projektu według `package-lock.json`. Drugie przygotowuje aplikację do uruchomienia. Trzecie uruchamia lokalny serwer. Pozostaw okno terminala otwarte.

4. Otwórz [http://localhost:8080](http://localhost:8080). Wybierz **Załóż konto**. Użyj własnego adresu e-mail i unikalnego hasła. Potrzeba minimum 12 znaków, w tym małej i wielkiej litery, cyfry i znaku specjalnego.
5. Otwórz link otrzymany e-mailem. Wróć do lokalnej karty i wybierz **Już potwierdziłem adres**. Jeśli masz już potwierdzone konto w tym projekcie, możesz się zalogować od razu.

Serwer zamkniesz skrótem **Ctrl+C**. Przy kolejnym uruchomieniu wystarczy `npm start`. Po zmianie kodu ponów `npm run build` przed startem.

**Do uruchomienia wystarczy zwykłe konto w aplikacji.** Nie trzeba zakładać własnego projektu Firebase ani mieć dostępu do konsoli Google. Osoba udostępniająca projekt może przekazać konfigurację klienta oddzielnie. Lista wymagań znajduje się w [WYMAGANIA.txt](WYMAGANIA.txt).

## Pierwszy test w kilka minut

1. W **Rachunkach** dodaj konto bankowe „Demo mBank” z saldem 0 zł.
2. W zakładce **Import** wybierz ten rachunek. Przeciągnij [mbank-demo.csv](examples/mbank-demo.csv) w obszar importu. W podglądzie powinno być 21 operacji. Wyszukaj „Prezent” i rozwiń pole kategorii. Wyszukiwanie zawęża widok, przycisk importuje cały wyciąg.
3. Zostaw proponowane kategorie i wybierz **Importuj 21 operacji**. Saldo rachunku powinno wynieść **2 979,10 zł**. W historii będzie 20 wpisów na pierwszej stronie i jeden na drugiej. Ponowny import tego samego pliku na ten sam rachunek nie zmieni salda.
4. W **Budżecie** wybierz **grudzień 2026** i zaplanuj 200 zł dla całej grupy „Żywność”. Wydatki z pliku wynoszą 203,50 zł. Pasek będzie czerwony, a przekroczenie wyniesie 3,50 zł.
5. Dodaj osobny rachunek „Demo Erste” z saldem 0 zł i wczytaj [erste-demo.csv](examples/erste-demo.csv). Plik zawiera cztery operacje bez kategorii banku. Bilans podpowie kolejno „Pensja”, „Spożywcze”, „Subskrypcje” i „Inne kategorie”. Saldo tego rachunku wyniesie **3 100,00 zł**.

Przy obu wyciągach i braku dodatkowych operacji suma sald wynosi **6 079,10 zł**. Pulpit pokazuje sumę sald ze wszystkich miesięcy, ale wpływy, wydatki i bilans wylicza dla bieżącego miesiąca. Przykładowe operacje zawsze mają daty z grudnia 2026 r.

## Funkcje

| Widok | Co można sprawdzić |
| --- | --- |
| Pulpit | Łączne saldo, liczbę rachunków, wpływy, wydatki, bilans miesiąca i pięć ostatnich wpisów. |
| Rachunki | Rachunki bankowe, oszczędności i gotówkę z saldem początkowym. |
| Transakcje | Wpisy ręczne, zmianę danych, usuwanie ręcznych operacji, kolejne strony historii i eksport CSV. Wpisom importowanym można zmienić nazwę, kategorię i notatkę. |
| Budżet | Miesięczne limity dla grup i podkategorii, aktualne wydatki i dostępne środki. |
| Kategorie | Wyszukiwanie przy wyborze, własne grupy i podkategorie. Usunięcie własnej kategorii ukrywa ją na liście, wcześniejsze wpisy zachowują jej nazwę. |
| Import | Wyciągi mBanku w CSV, PDF i HTML oraz Erste w CSV i PDF. Przed zapisem można zmienić kategorie. Jeden plik może mieć do 3 MB i do 500 operacji. |
| Ustawienia | Zmianę imienia, nazwiska, adresu e-mail i hasła. Dostępny jest też reset hasła na ekranie logowania. |

### Dodanie transakcji

W **Transakcjach** wybierz wydatek lub wpływ, wskaż rachunek i wpisz kwotę oraz nazwę. Możesz dodać kategorię i notatkę. Po kliknięciu **Zapisz transakcję** w historii pojawi się jeden wpis z dzisiejszą datą i godziną dodania. Saldo rachunku zmieni się o podaną kwotę. Datę ręcznej operacji możesz poprawić podczas edycji.

## Gdzie są dane

Projekt korzysta z Firebase Authentication do obsługi kont i Cloud Firestore do przechowywania budżetu. Zapisane dane zostają w chmurze po wyłączeniu komputera. Każdy użytkownik widzi swój budżet. Nie ma połączenia z API banków. Wyciąg przetwarza lokalne API. Po zatwierdzeniu do Firestore trafiają dane operacji oraz informacje o imporcie, w tym nazwa i skrót pliku. Sam plik nie jest wysyłany do Firestore.

W [opisie bazy](docs/Firestore.md) znajdują się przykłady dokumentów, kolejność zapisu oraz opis kontroli dostępu. Repozytorium zawiera kod i reguły bazy, bez kopii danych użytkowników, haseł i prywatnego klucza serwisowego.

## Wersje projektu

Kod w gałęzi `main` korzysta z Firestore. [Wcześniejsza wersja z PostgreSQL](https://github.com/KonradHOSCILO/bilans-budzet-domowy/tree/7e27f47079eed842e3ea8bd1db2e69f4538fb260) ma oddzielną bazę. Samo przejście na nową wersję nie przenosi wpisów z PostgreSQL. [Uruchomienie i usługi sieciowe](docs/DEPLOYMENT.md) opisują, które części działają lokalnie.

## Mapa kodu

| Plik lub katalog | Rola |
| --- | --- |
| `apps/web/src/App.tsx`, `AuthContext.tsx`, `firebase.ts`, `password.ts` | Ekrany konta, sesja i wspólne wymagania hasła. |
| `apps/web/src/BudgetApp.tsx`, `CategoryPicker.tsx`, `styles.css` | Widoki budżetu, wybór kategorii i wygląd aplikacji. |
| `apps/web/src/api.ts` | Wywołania lokalnego API z tokenem użytkownika. |
| `apps/api/src/main.ts`, `app.module.ts`, `app.controller.ts` | Start NestJS, rejestracja usług i adresy API. |
| `apps/api/src/auth/`, `dto.ts` | Kontrola sesji i sprawdzanie pól formularzy. |
| `apps/api/src/app.service.ts`, `finance.ts` | Operacje na rachunkach, salda, daty, budżety i eksport. |
| `apps/api/src/import-parser.ts`, `categories.ts`, `import-rows.ts` | Odczyt plików, dopasowanie kategorii i wykrywanie duplikatów. |
| `apps/api/src/firestore.service.ts`, `firestore.rules` | Komunikacja z bazą oraz reguły dostępu. |
| `scripts/start-local.cjs` | Uruchomienie zbudowanego interfejsu i API na porcie 8080. |
| `apps/api/test/` | Testy uruchamiane przez `npm test`. |

## Testy i typowe problemy

Polecenie `npm test` buduje API i sprawdza logikę na fikcyjnych danych, bez zapisu w działającej bazie. Można je uruchomić po `npm ci`, jeszcze przed rejestracją konta.

* Jeśli PowerShell blokuje skrypt `npm.ps1`, użyj `npm.cmd` zamiast `npm` albo uruchom polecenia w CMD.
* Jeśli terminal nie widzi `package.json`, otwórz go w folderze z tym README.
* Jeśli pojawia się `EADDRINUSE`, sprawdź, czy poprzedni serwer nadal działa. Adres [http://localhost:8080/api/health](http://localhost:8080/api/health) powinien zwrócić `{"status":"ok"}`. Sprawdza on jedynie lokalny serwer.
* Przy problemach z rejestracją otwórz dokładnie [http://localhost:8080](http://localhost:8080), sprawdź połączenie z internetem i folder spam. Po potwierdzeniu e-maila można wylogować się i zalogować ponownie.
* Jeśli PDF jest skanem lub ma inny układ kolumn, użyj eksportu CSV. Przed zatwierdzeniem porównaj liczbę pozycji i kwoty z oryginałem.
