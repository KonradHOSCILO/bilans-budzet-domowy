# Plan projektu — aplikacja do zarządzania budżetem domowym

Status: dopasowany do bieżących ustaleń. Termin realizacji: około 2 miesięcy. Aktualizacja: 2026-09-27.

## 1. Cel i kontekst pracy inżynierskiej

Zbudować aplikację webową dla osoby, która dziś prowadzi budżet w arkuszu kalkulacyjnym. Aplikacja ma skrócić czas wprowadzania danych, ułatwić kontrolę planu wydatków oraz pokazać przejrzyste analizy. Część praktyczna pracy powinna pokazać kompletny proces inżynierski: wymagania, projekt architektury i bazy danych, implementację, testy oraz ocenę rezultatów.

**Ustalony roboczo temat:** „Projekt i implementacja aplikacji webowej do zarządzania budżetem domowym z automatyczną kategoryzacją transakcji”. Temat musi jeszcze zostać formalnie zaakceptowany przez promotora, jeśli nie nastąpiło to wcześniej.

**Scenariusz demonstracyjny:** użytkownik zakłada konto, importuje plik pobrany z banku, sprawdza podgląd i wynik automatycznej kategoryzacji, poprawia wybrane kategorie, ustala miesięczny plan, a następnie widzi wykonanie budżetu oraz zmiany wydatków w czasie.

## 2. Analiza inspiracji

| Produkt | Zaobserwowane funkcje | Wniosek dla projektu |
| --- | --- | --- |
| [Kontomierz](https://kontomierz.pl/) | Rachunki w jednym miejscu, import bankowy, własne kategorie, plan budżetu, raporty, eksport. | Połączenie importu i planowania budżetu jest istotne; zakres należy ograniczyć do dobrze działającego rdzenia. |
| [Budżet Domowy](https://www.budzetdomowy.pl/) | Planowanie wydatków, kategorie, wykresy, koperty; aplikacja deklaruje działanie bez połączenia z bankiem. | Prosty przepływ pracy i czytelne analizy są równie ważne jak automatyczny import. |

Inspiracje służą do analizy funkcji i przepływów. Interfejs, nazwa, teksty i identyfikacja wizualna projektu będą własne. Wygląd ma przypominać dopracowany produkt finansowy: spójna typografia, oszczędna paleta, dobrze sformatowane kwoty i daty, użyteczne stany puste, bez przypadkowych ozdobników lub szablonowego pulpitu pełnego kart.

## 3. Zakres funkcjonalny

### Wersja podstawowa — wymagane do obrony

1. Konto użytkownika i bezpieczne logowanie; dane różnych użytkowników są od siebie odizolowane.
2. Rachunki lub portfele, ręczne dodawanie transakcji i import plików bankowych z podglądem danych.
3. Normalizacja transakcji: data, kwota, waluta, opis, typ, źródło, rachunek. Ponowny import nie tworzy duplikatów.
4. Kategorie i reguły automatycznego przypisywania kategorii według opisu/kontrahenta, z możliwością ręcznej korekty. Korekta użytkownika ma pierwszeństwo przed regułą.
5. Miesięczny plan budżetu dla kategorii, porównanie planu z rzeczywistymi wydatkami.
6. Widok transakcji z filtrowaniem i wyszukiwaniem, pulpit z sumami oraz wykresy trendu i struktury wydatków.
7. Eksport transakcji do CSV oraz dane demonstracyjne pozwalające ocenić aplikację bez podłączania banku.
8. Adaptery importu dla CSV, HTML i tekstowych PDF, z automatycznym rozpoznaniem obsługiwanego banku lub kreatorem mapowania danych.
9. Transakcje cykliczne: miesięczne wpływy i wydatki tworzone automatycznie od wskazanej daty.

### Rozszerzenie po ukończeniu rdzenia

- Kolejne adaptery formatów konkretnych banków oraz opcjonalny OCR dla skanowanych dokumentów.
- Wspólny budżet kilku domowników i powiadomienia.
- Zaawansowana klasyfikacja statystyczna. Na początek reguły deterministyczne są prostsze do wyjaśnienia i oceny.

### Poza zakresem pierwszej wersji

Bezpośrednie połączenie open banking, inicjowanie płatności, przechowywanie haseł bankowych, OCR skanowanych wyciągów w pierwszej wersji, aplikacja mobilna, obsługa wielu walut z przeliczaniem kursów i porady generowane przez model językowy.

## 4. Źródła transakcji i import bankowy

Podstawowa wersja korzysta z plików pobieranych z bankowości elektronicznej oraz transakcji dodawanych ręcznie. Import ma wykrywanie formatu, podgląd danych, mapowanie wymaganych kolumn, raport błędów i wykrywanie duplikatów. Dane demonstracyjne pozwalają zaprezentować cały system bez wykorzystywania prywatnych danych finansowych.

Pierwszymi obsługiwanymi przypadkami będą eksporty mBanku oraz jeden format PKO BP. mBank oficjalnie udostępnia historię w PDF, HTML i CSV. Wariant CSV będzie formatem priorytetowym, ponieważ jest najbardziej jednoznaczny i niezawodny. HTML będzie parsowany z tabel, a PDF tylko wtedy, gdy zawiera warstwę tekstową. Skanowane dokumenty zostaną odrzucone z czytelną informacją o braku obsługi OCR.

Bezpośrednie open banking zostało odrzucone ze względu na wymagania TPP oraz konieczność umowy z dostawcą agregującym przy publicznym użyciu. Analiza pozostaje w `docs/OPEN_BANKING.md` jako udokumentowana decyzja architektoniczna i potencjalny kierunek rozwoju.

Backend będzie używał adaptera źródeł transakcji i wspólnego formatu dla CSV, HTML, PDF, wpisów ręcznych oraz danych demonstracyjnych. Identyfikator operacji z pliku jest podstawą deduplikacji. Gdy go brakuje, zostanie wyliczony odcisk z rachunku, daty księgowania, kwoty, waluty i oczyszczonego opisu. Unikalne ograniczenie w bazie zabezpieczy import przed powtórnym zapisem.

## 5. Proponowane technologie i architektura

| Warstwa | Propozycja | Uzasadnienie |
| --- | --- | --- |
| Interfejs | React + TypeScript + Vite | Czytelny podział na komponenty, szybka praca lokalna, typy współdzielone z API. |
| Serwer | Node.js + NestJS + TypeScript | Wyraźne moduły domenowe i REST API, dobre miejsce na integrację bankową i logikę importu. |
| Baza | PostgreSQL + Prisma | Relacyjny model danych, migracje i ograniczenia integralności. |
| Wykresy | Recharts | Wykresy budowane z tych samych agregacji co raporty tabelaryczne. |
| Styl | CSS Modules + własne tokeny projektu | Kontrola nad identyfikacją wizualną bez uzależnienia wyglądu od gotowego szablonu. |
| Testy | Vitest/Jest dla logiki, Playwright dla głównego scenariusza | Sprawdzenie obliczeń, importu, izolacji danych i działania przepływu użytkownika. |
| Środowisko | Docker Compose dla PostgreSQL; plik `.env.example` | Powtarzalne uruchomienie na komputerze autora i oceniającego. |

To proponowany stos, nie ostateczny wybór. Dwa osobne procesy (interfejs i API) zwiększają liczbę elementów do uruchomienia, ale ułatwiają pokazanie granic systemu w pracy inżynierskiej. Jeśli termin jest krótki lub znajomość NestJS jest niewielka, można wybrać jeden projekt Next.js z wydzielonymi modułami serwera.

**Moduły domenowe:** użytkownicy, rachunki, import, transakcje, kategorie i reguły, budżety, transakcje cykliczne oraz raporty. Proponowane główne encje: `User`, `Account`, `ImportJob`, `ImportRow`, `Transaction`, `Category`, `CategoryRule`, `BudgetMonth`, `BudgetLimit` i `RecurringTransaction`. Kwoty przechowywać jako wartości dziesiętne lub najmniejsze jednostki waluty, nigdy jako liczby zmiennoprzecinkowe do obliczeń finansowych.

## 6. Wymagania jakościowe i sposób oceny

- **Poprawność:** sumy, filtry, okresy miesięczne, znaki kwot i transfery między własnymi rachunkami mają jednoznaczne zasady. Ponowny import daje ten sam wynik.
- **Bezpieczeństwo:** autoryzacja każdego żądania, izolacja danych użytkowników, walidacja wejścia, sekrety poza repozytorium, minimalizacja danych bankowych.
- **Użyteczność:** interfejs działa na komputerze i telefonie; najważniejsze operacje są dostępne bez szukania w ustawieniach; wykresy mają czytelne etykiety i odpowiednik liczbowy.
- **Powtarzalność:** projekt da się uruchomić według README z danymi demonstracyjnymi.
- **Ocena w pracy:** testy automatyczne parserów, deduplikacji, kategoryzacji i budżetu, test głównego przepływu, pomiar czasu potrzebnego na import oraz kategoryzację przykładowego zestawu i krótka ocena użyteczności z kilkoma użytkownikami, jeśli uda się ich pozyskać.

## 7. Etapy i kryteria zakończenia

1. **Ustalenie zakresu i projektu:** zatwierdzony stos technologiczny i wymagania, makiety kluczowych widoków, przypadki użycia oraz model danych.
2. **Fundament:** repozytorium, uruchamianie, baza i migracje, logowanie, szkielet interfejsu. Inna osoba może uruchomić projekt według README.
3. **Transakcje i import:** rachunki, ręczne operacje, CSV, walidacja i deduplikacja. Ten sam plik można zaimportować dwa razy bez podwojenia wydatków.
4. **Kategoryzacja i budżet:** reguły, poprawki ręczne, limity miesięczne. Raport poprawnie odzwierciedla zmianę kategorii transakcji.
5. **Raporty i interfejs:** pulpit, wykresy, filtry, eksport, dopracowanie wyglądu i responsywności. Scenariusz demonstracyjny działa od początku do końca.
6. **Import bankowy:** adaptery mBank CSV/HTML, wybrany format PKO BP i tekstowy PDF, podgląd danych, historia importów, raport błędów i testy na syntetycznych plikach.
7. **Transakcje cykliczne i weryfikacja:** obsługa miesięcznych reguł, testy, poprawki, dane demo, instrukcja uruchomienia, zrzuty ekranu, opis architektury, ograniczeń i wyników oceny.

Kolejność etapów może się zmienić po ustaleniu terminu. Każdy etap kończy się działającym fragmentem aplikacji, dokumentacją i serią małych commitów.

## 8. GitHub i dokumentowanie postępu

- Repozytorium najlepiej założyć jako prywatne do czasu decyzji o upublicznieniu. Najpierw ustalić nazwę, właściciela i widoczność; w tym katalogu nie ma jeszcze zdalnego repozytorium ani commitów.
- Gałąź główna `main`; zadania na krótkich gałęziach `feature/...`. Commity opisują rzeczywiście ukończoną zmianę, np. `Dodaj import CSV z wykrywaniem duplikatów`.
- Po każdym etapie tag lub wydanie z krótkim opisem: zakres, wynik testów, znane ograniczenia. Historia ma odzwierciedlać rzeczywisty proces, bez sztucznego dopisywania commitów.
- README zawiera uruchomienie i opis projektu. W `docs/` będą: wymagania, architektura i model danych, integracja bankowa, decyzje projektowe, testy i instrukcja demonstracji. Przy większych decyzjach zapisać powód i alternatywy.
- `.gitignore` wykluczy `.env`, pliki z sekretami, bazę lokalną i rzeczywiste wyciągi bankowe. Do repo trafią tylko syntetyczne dane testowe.

## 9. Harmonogram ośmiotygodniowy

| Tydzień | Rezultat |
| --- | --- |
| 1 | Próbki formatów bankowych, test parserów CSV/HTML/PDF, ostateczny model danych, architektura API i makiety głównych ekranów. |
| 2 | Monorepo, PostgreSQL, migracje, rejestracja i logowanie, szkielet interfejsu oraz pierwsze wdrożenie testowe. |
| 3 | Rachunki, portfele, transakcje ręczne, lista, filtry i edycja danych użytkownika. |
| 4 | Import CSV i HTML, normalizacja, podgląd, deduplikacja oraz dane demonstracyjne. |
| 5 | Kategorie, reguły automatycznej kategoryzacji, ręczne poprawki i testy algorytmu. |
| 6 | Budżety miesięczne, transakcje cykliczne, dashboard i wykresy. |
| 7 | Import tekstowych PDF, adapter drugiego banku, historia importów, obsługa błędów i testy integracyjne. |
| 8 | Testy końcowe, poprawki UX, responsywność, bezpieczeństwo, dokumentacja, dane demo i wydanie do przekazania autorowi pracy. |

Test plików bankowych jest pierwszy, ponieważ od niego zależy model importu. Po pierwszym tygodniu ma istnieć minimalny parser dla reprezentatywnego CSV, HTML i tekstowego PDF oraz zestaw zanonimizowanych lub syntetycznych plików testowych. Format nieczytelny lub nieobsługiwany ma dawać raport błędu zamiast częściowego zapisu danych.

## 10. Decyzje przed implementacją

1. Dokładna data oddania aplikacji i ewentualne wymagania promotora dotyczące technologii, testów lub wdrożenia.
2. Ostateczne zatwierdzenie stosu React, TypeScript, NestJS, PostgreSQL i Prisma.
3. Które dokładne formaty mBanku i PKO BP będą obowiązkowo obsługiwane; potwierdzimy je na rzeczywistych, zanonimizowanych próbkach.
4. Wdrożenie wykorzystuje Firebase Hosting, Firebase Authentication, Cloud Run i Cloud SQL for PostgreSQL w projekcie Google Cloud `budzetdomowy-509911`.

Po tych odpowiedziach zamienić propozycję w zatwierdzony zakres, przygotować model danych i makiety, a następnie rozpocząć implementację. Autor części pisemnej otrzyma opis zakresu na początku oraz kompletną aplikację z dokumentacją techniczną po zakończeniu; nie są wymagane pośrednie checkpointy.
