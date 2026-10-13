# Projekt bazy danych

Aktualizacja: 2026-09-28.

## Założenia

Baza aplikacji działa w PostgreSQL 17 w Cloud SQL. Lokalny, przenośny PostgreSQL służy wyłącznie do przygotowania i sprawdzania migracji. Prisma odpowiada za jawny schemat, migracje i bezpieczne budowanie zapytań.

Firebase Authentication przechowuje hasła i dane uwierzytelniające. Baza aplikacji zapisuje identyfikator `firebaseUid`, adres e-mail, imię, nazwisko oraz czas potwierdzenia adresu. Nie przechowujemy haseł, tokenów Firebase ani danych jednorazowych linków weryfikacyjnych.

## Główne encje

### User

Lokalny profil połączony z kontem Firebase przez unikalny `firebaseUid`. Rekord powstaje po potwierdzeniu adresu e-mail i pierwszym poprawnym wejściu do aplikacji. Imię i nazwisko są osobnymi polami, ponieważ są wymagane w formularzu rejestracji i mogą być niezależnie wyświetlane lub zmieniane.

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

### RecurringTransaction

Definicja miesięcznej transakcji cyklicznej. Przechowuje rachunek, kategorię, kwotę, opis, dzień miesiąca oraz termin następnego wystąpienia. Powiązanie wygenerowanej transakcji z regułą i datą wystąpienia zapobiega utworzeniu duplikatu.

## Reguły finansowe

- waluta jest zapisywana jako trzyliterowy kod, np. `PLN`;
- wydatek ma kwotę ujemną, a przychód dodatnią;
- wartości pieniężne nigdy nie używają typu zmiennoprzecinkowego;
- miesiąc budżetowy jest zapisywany jako pierwszy dzień danego miesiąca;
- wszystkie znaczniki czasu poza datą operacji są przechowywane w UTC;
- usunięcie użytkownika usuwa jego dane domenowe kaskadowo;
- rachunki i kategorie używane historycznie są archiwizowane zamiast natychmiastowego usuwania.

## Izolacja użytkowników

Backend uzyskuje `firebaseUid` z prawidłowej sesji, pobiera odpowiadający rekord `User` i dodaje jego identyfikator do każdego zapytania. Identyfikator użytkownika przekazany przez frontend nigdy nie jest źródłem autoryzacji.

Testy integracyjne muszą potwierdzić, że użytkownik nie odczyta ani nie zmieni rachunku, transakcji, importu, kategorii, budżetu lub reguły cyklicznej należącej do innej osoby.

## Migracje i dane demonstracyjne

Każda zmiana struktury bazy powstaje jako migracja Prisma i trafia do Git. Skrypt seed tworzy wyłącznie syntetyczne dane. Prawdziwe eksporty bankowe oraz kopie produkcyjnej bazy nie trafiają do repozytorium.

## Pierwsze testy schematu

- utworzenie dwóch użytkowników z oddzielnymi danymi;
- odrzucenie drugiej transakcji z tym samym odciskiem na rachunku;
- możliwość użycia tego samego odcisku na innym rachunku;
- unikalny limit kategorii w danym miesiącu;
- poprawne usunięcie danych domenowych po usunięciu użytkownika;
- odrzucenie tokenu użytkownika bez potwierdzonego adresu e-mail;
- odrzucenie tokenu wygasłego, zmienionego lub wystawionego dla innego projektu;
- zachowanie dokładności kwot i sum.
