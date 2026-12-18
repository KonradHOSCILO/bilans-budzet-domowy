# Projekt interfejsu

> Materiał archiwalny z wcześniejszego etapu projektu. Aktualną wersję opisują [README](../README.md) i [model danych w Firestore](Firestore.md).

Aktualizacja: 2026-09-28.

## Kierunek wizualny

Robocza nazwa produktu to „Bilans”. Interfejs korzysta z ciemnej zieleni, złamanego białego tła i niewielkiej liczby kolorów semantycznych. Układ jest oparty na liniach, typografii i wyrównaniu danych. Cienie, zaokrąglenia i ozdobne elementy są ograniczone.

Projekt wykorzystuje wnioski funkcjonalne z Kontomierza: stałą nawigację, szybki dostęp do importu, miesięczne podsumowanie i transakcje jako główne narzędzie pracy. Kompozycja, teksty, znaki graficzne i szczegóły komponentów są własne.

## Widoki demonstracyjne

### Logowanie

Ekran zawiera logowanie przez e-mail i hasło. Lewą część zajmuje wykres wydatków z sześciu miesięcy oraz trzy konkretne wartości: wpływy, wydatki i odłożona kwota. Zrezygnowano z marketingowego nagłówka i opisu, aby ekran przypominał narzędzie finansowe, a nie szablon strony promocyjnej.

### Rejestracja

Formularz zawiera imię, nazwisko, e-mail, hasło i powtórzenie hasła. Po rejestracji użytkownik przechodzi do ekranu potwierdzenia adresu przez jednorazowy link Firebase.

### Obsługa konta

Prośba o reset hasła, oczekiwanie na potwierdzenie adresu oraz strona otwierana z wiadomości używają tego samego dwukolumnowego układu co logowanie. Własna trasa `/akcja-konta` zastępuje domyślny ekran Firebase dla resetu hasła i weryfikacji e-maila.

### Pulpit

Pulpit pokazuje kolejno:

1. dostępne środki, wydatki i postęp oszczędzania;
2. trend wydatków z sześciu miesięcy;
3. wykonanie limitów dla najważniejszych kategorii;
4. ostatnie transakcje z możliwością zmiany kategorii;
5. bezpośrednie akcje importu i dodania transakcji.

Na mniejszych ekranach nawigacja przechodzi do wysuwanego menu, podsumowania ustawiają się pionowo, a tabela transakcji pokazuje najważniejsze kolumny.

## Status implementacji

Widoki kont są połączone z Firebase Authentication. Pulpit jest chroniony przed użytkownikiem niezalogowanym i kontem bez potwierdzonego adresu, obsługuje też przywrócenie sesji oraz wylogowanie. Dane finansowe na pulpicie pozostają demonstracyjne do czasu uruchomienia API i PostgreSQL.
