# Projekt bazy danych

Aktualizacja: 2026-09-27.

## Założenia

Baza aplikacji działa w PostgreSQL. Lokalnie będzie uruchamiana w kontenerze, a wersja demonstracyjna użyje Cloud SQL for PostgreSQL. Prisma odpowiada za jawny schemat, migracje i bezpieczne budowanie zapytań.

Firebase Authentication przechowuje hasła i dane uwierzytelniające. Baza aplikacji zapisuje identyfikator `firebaseUid`, adres e-mail, imię, nazwisko oraz czas potwierdzenia adresu. Nie przechowujemy haseł, tokenów Firebase ani kodów rejestracyjnych w jawnej postaci.

## Główne encje

### User

Lokalny profil połączony z kontem Firebase przez unikalny `firebaseUid`. Rekord powstaje po potwierdzeniu kodu e-mail albo po pierwszym poprawnym logowaniu przez Google. Imię i nazwisko są osobnymi polami, ponieważ są wymagane w formularzu rejestracji i mogą być niezależnie wyświetlane lub zmieniane.

### RegistrationChallenge

Tymczasowy stan rejestracji e-mail/hasło. Zawiera dane profilu, czas ważności, limit prób i HMAC kodu. Unikalny `firebaseUid` pozwala utrzymać tylko jedną aktywną próbę dla konta, a ponowna wysyłka zastępuje poprzedni kod. Wygasłe i wykorzystane rekordy są usuwane zadaniem porządkowym.

### Account

Rachunek bankowy, portfel gotówkowy albo konto oszczędnościowe. Należy do jednego użytkownika. Saldo jest wyliczane z salda początkowego i transakcji, dzięki czemu wynik można odtworzyć.

### ImportJob i ImportRow

`ImportJob` opisuje cały import: plik, parser, status i podsumowanie. `ImportRow` przechowuje pozycje podglądu, błędy oraz odcisk służący do deduplikacji. Surowa reprezentacja wiersza jest usuwana po zatwierdzeniu lub anulowaniu importu; pozostają informacje techniczne potrzebne do historii.

### Transaction

Znormalizowana operacja finansowa przypisana do rachunku. Ograniczenie unikalności na parze `accountId` i `fingerprint` blokuje ponowne dodanie tej samej pozycji. Kwoty mają typ `Decimal(19,4)`.

### Category i CategoryRule

Kategorie są tworzone osobno dla każdego użytkownika. Mogą mieć kategorię nadrzędną. Reguły sprawdzają opis lub kontrahenta przez bezpieczne operatory `EXACT`, `CONTAINS` i `STARTS_WITH`. Dowolne wyrażenia regularne nie wchodzą do pierwszej wersji.

### BudgetMonth i BudgetLimit

Miesięczny plan oraz limity przypisane do kategorii. Para miesiąc i kategoria jest unikalna.

### SavingGoal i SavingGoalContribution

Cel oszczędnościowy oraz historia wpłat i wypłat. Postęp celu wynika z sumy operacji zamiast z ręcznie nadpisywanego pola.

## Reguły finansowe

- waluta jest zapisywana jako trzyliterowy kod, np. `PLN`;
- wydatek ma kwotę ujemną, a przychód dodatnią;
- wartości pieniężne nigdy nie używają typu zmiennoprzecinkowego;
- miesiąc budżetowy jest zapisywany jako pierwszy dzień danego miesiąca;
- wszystkie znaczniki czasu poza datą operacji są przechowywane w UTC;
- usunięcie użytkownika usuwa jego dane domenowe kaskadowo;
- rachunki, kategorie i cele używane historycznie są archiwizowane zamiast natychmiastowego usuwania.

## Izolacja użytkowników

Backend uzyskuje `firebaseUid` z prawidłowej sesji, pobiera odpowiadający rekord `User` i dodaje jego identyfikator do każdego zapytania. Identyfikator użytkownika przekazany przez frontend nigdy nie jest źródłem autoryzacji.

Testy integracyjne muszą potwierdzić, że użytkownik nie odczyta ani nie zmieni rachunku, transakcji, importu, kategorii, budżetu lub celu należącego do innej osoby.

## Migracje i dane demonstracyjne

Każda zmiana struktury bazy powstaje jako migracja Prisma i trafia do Git. Skrypt seed tworzy wyłącznie syntetyczne dane. Prawdziwe eksporty bankowe oraz kopie produkcyjnej bazy nie trafiają do repozytorium.

## Pierwsze testy schematu

- utworzenie dwóch użytkowników z oddzielnymi danymi;
- odrzucenie drugiej transakcji z tym samym odciskiem na rachunku;
- możliwość użycia tego samego odcisku na innym rachunku;
- unikalny limit kategorii w danym miesiącu;
- poprawne usunięcie danych domenowych po usunięciu użytkownika;
- odrzucenie wygasłego, zużytego i przekraczającego limit prób kodu rejestracyjnego;
- zastąpienie poprzedniego kodu podczas ponownej wysyłki;
- zachowanie dokładności kwot i sum.
