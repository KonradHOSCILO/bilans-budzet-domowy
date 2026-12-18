# Projekt importu danych bankowych

> Materiał archiwalny z wcześniejszego etapu projektu. Aktualną wersję opisują [README](../README.md) i [model danych w Firestore](Firestore.md).

Aktualizacja: 2026-09-27.

## Cel

Użytkownik pobiera historię operacji ze swojej bankowości i przesyła ją do aplikacji. System rozpoznaje format, pokazuje podgląd, wykrywa powtórzenia, proponuje kategorie i zapisuje zatwierdzone transakcje.

Import pliku jest głównym sposobem zasilania aplikacji danymi. Nie wymaga umowy z dostawcą open banking i działa podczas obrony bez zależności od zewnętrznego API.

## Zakres pierwszej wersji

1. CSV z mBanku;
2. HTML z mBanku;
3. PDF zawierający tekst z mBanku;
4. jeden format eksportu PKO BP po otrzymaniu przykładowego pliku;
5. ogólny importer CSV z ręcznym przypisaniem kolumn;
6. ręczne dodawanie pojedynczej transakcji.

mBank oficjalnie udostępnia eksport historii lub zestawienia operacji do PDF, HTML i CSV. CSV będzie formatem podstawowym, ponieważ najłatwiej go poprawnie walidować i testować. Źródła: [mBank — historia w serwisie transakcyjnym](https://www.mbank.pl/indywidualny/aplikacja-i-serwis/pytania-i-odpowiedzi-serwis/historia-w-serwisie-transakcyjnym/) oraz [mBank — lista operacji](https://www.mbank.pl/artykuly/nowy-wyglad-historii-operacji-wieksza-dostepnosc-dla-wszystkich/).

Dokumentacja iPKO biznes wymienia eksport m.in. do PDF, XLS, CSV, XML i HTML. Dokładny format pliku z osobistego iPKO potwierdzimy na zanonimizowanej próbce, zanim wpiszemy go jako obsługiwany. Źródło: [PKO BP — przewodnik iPKO biznes](https://www.pkobp.pl/media_files/72ef1739-0285-44af-a8e9-53a87b102e82.pdf).

Skanowane PDF wymagające OCR nie wchodzą do pierwszej wersji. Parser PDF obsługuje dokumenty, z których można odczytać tekst. OCR może być opisany jako kierunek rozwoju.

## Przepływ importu

1. Użytkownik wybiera rachunek docelowy i plik.
2. Backend sprawdza rozmiar, rozszerzenie, typ MIME i sygnaturę pliku.
3. System wybiera parser na podstawie formatu oraz cech zawartości.
4. Parser odczytuje rekordy do modelu pośredniego bez zapisu transakcji.
5. Walidator oznacza brakujące pola, błędne daty i kwoty.
6. Mechanizm deduplikacji wskazuje rekordy już istniejące w bazie.
7. Silnik reguł proponuje kategorie dla poprawnych rekordów.
8. Użytkownik widzi podgląd, poprawia pola i może pominąć wybrane pozycje.
9. Zatwierdzenie zapisuje import oraz transakcje w jednej transakcji bazodanowej.
10. Ekran wyniku pokazuje liczbę dodanych, pominiętych, powtórzonych i błędnych pozycji.

## Model znormalizowanej transakcji

Każdy parser zwraca ten sam zestaw danych:

- data operacji i opcjonalna data księgowania;
- kwota jako liczba dziesiętna oraz waluta;
- typ: przychód, wydatek albo transfer;
- oryginalny i oczyszczony opis;
- kontrahent lub odbiorca, jeżeli jest dostępny;
- zamaskowany identyfikator rachunku;
- identyfikator transakcji nadany przez bank, jeżeli istnieje;
- numer wiersza lub strony w pliku;
- lista ostrzeżeń parsera;
- techniczne źródło danych i wersja parsera.

Kwota jest zapisywana jako typ dziesiętny, nigdy jako liczba zmiennoprzecinkowa. Surowe dane parsera i poprawki użytkownika są rozdzielone, aby ponowny import nie usuwał ręcznej kategorii lub notatki.

## Architektura parserów

- `MbankCsvParser` — parser pierwszego wyboru i wzorzec dla testów;
- `MbankHtmlParser` — odczytuje tabelę eksportu, bez wykonywania skryptów;
- `TextPdfParser` — wydobywa tekst, a adapter banku interpretuje układ pól;
- `PkoParser` — zostanie dopasowany do rzeczywistego eksportu osobistego iPKO;
- `GenericCsvParser` — pozwala użytkownikowi wskazać kolumny daty, opisu, kwoty i waluty.

Każdy parser ma osobne testy na syntetycznych plikach odpowiadających strukturze eksportu. Do repozytorium nie trafiają prawdziwe wyciągi.

## Deduplikacja

1. Cały plik otrzymuje skrót SHA-256, który pozwala rozpoznać ponowne przesłanie identycznego dokumentu.
2. Jeśli bank dostarcza stabilny identyfikator transakcji, kluczem jest rachunek, źródło i ten identyfikator.
3. W pozostałych przypadkach wyliczamy odcisk z rachunku, daty, kwoty, waluty i znormalizowanego opisu.
4. Użytkownik widzi znalezione duplikaty przed zatwierdzeniem.
5. Ograniczenie unikalności w PostgreSQL zabezpiecza bazę przed równoległym lub powtórnym zapisem.

Korekty nie zmieniają surowego odcisku importu. Dzięki temu poprawienie opisu lub kategorii nie powoduje ponownego dodania tej samej operacji.

## Kategoryzacja i korekty

Po parsowaniu reguły sprawdzają opis, odbiorcę, kwotę i kierunek transakcji. Reguły mają priorytety, a użytkownik widzi powód przypisania kategorii. Przy ręcznej zmianie może zaznaczyć „stosuj do podobnych”, co tworzy propozycję nowej reguły do zatwierdzenia.

Oryginalny rekord, wynik parsera, automatyczna propozycja i ostateczna decyzja użytkownika są przechowywane osobno. Pozwala to wyjaśnić działanie systemu i przygotować miarodajne testy.

## Bezpieczeństwo danych

- limit rozmiaru i lista dozwolonych typów plików;
- weryfikacja zawartości zamiast polegania na samym rozszerzeniu;
- brak wykonywania kodu oraz skryptów z HTML;
- tymczasowe przechowywanie pliku i usunięcie po zakończeniu importu;
- brak pełnych numerów rachunków i treści transakcji w logach;
- syntetyczne pliki testowe w repozytorium;
- import dostępny tylko właścicielowi rachunku w aplikacji.

## Kryteria odbioru

- poprawny plik pokazuje podgląd przed zapisem;
- błędny rekord ma czytelny komunikat z numerem wiersza lub strony;
- ponowny import tego samego pliku nie tworzy kopii transakcji;
- użytkownik może poprawić kategorię, opis i decyzję o imporcie;
- podsumowanie zgadza się z liczbą rekordów w pliku;
- plik źródłowy zostaje usunięty po przetworzeniu;
- parsery są pokryte testami na syntetycznych eksportach;
- awaria pojedynczego rekordu nie prowadzi do częściowego, niewidocznego zapisu.
