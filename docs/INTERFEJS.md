# Projekt interfejsu

Aktualizacja: 2026-09-27.

## Kierunek wizualny

Robocza nazwa produktu to „Bilans”. Interfejs korzysta z ciemnej zieleni, złamanego białego tła i niewielkiej liczby kolorów semantycznych. Układ jest oparty na liniach, typografii i wyrównaniu danych. Cienie, zaokrąglenia i ozdobne elementy są ograniczone.

Projekt wykorzystuje wnioski funkcjonalne z Kontomierza: stałą nawigację, szybki dostęp do importu, miesięczne podsumowanie i transakcje jako główne narzędzie pracy. Kompozycja, teksty, znaki graficzne i szczegóły komponentów są własne.

## Widoki demonstracyjne

### Logowanie

Ekran zawiera logowanie przez Google oraz e-mail i hasło. Lewa część przedstawia krótki opis wartości aplikacji i małe podsumowanie finansowe. Formularz pozostaje prosty i nie zawiera elementów marketingowych niezwiązanych z zadaniem.

### Rejestracja

Formularz zawiera imię, nazwisko, e-mail, hasło i powtórzenie hasła. Przycisk Google jest wspólnym wejściem do rejestracji i logowania. Po rejestracji e-mailem użytkownik przechodzi do ekranu sześciocyfrowego kodu.

### Pulpit

Pulpit pokazuje kolejno:

1. dostępne środki, wydatki i postęp oszczędzania;
2. trend wydatków z sześciu miesięcy;
3. wykonanie limitów dla najważniejszych kategorii;
4. ostatnie transakcje z możliwością zmiany kategorii;
5. bezpośrednie akcje importu i dodania transakcji.

Na mniejszych ekranach nawigacja przechodzi do wysuwanego menu, podsumowania ustawiają się pionowo, a tabela transakcji pokazuje najważniejsze kolumny.

## Status implementacji

Widoki działają jako klikalny prototyp React na danych demonstracyjnych. Przejścia między rejestracją, wpisaniem kodu i pulpitem pozwalają ocenić układ. Integracja z Firebase, API i PostgreSQL będzie osobnym etapem, dzięki czemu warstwa wizualna może zostać zaakceptowana przed implementacją logiki kont.
