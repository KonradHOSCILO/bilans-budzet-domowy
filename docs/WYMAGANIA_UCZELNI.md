# Wymagania uczelni wobec części praktycznej

> Materiał archiwalny z wcześniejszego etapu projektu. Aktualną wersję opisują [README](../README.md) i [model danych w Firestore](Firestore.md).

Aktualizacja: 2026-09-28.

## Źródło i ograniczenia analizy

Analiza dotyczy dokumentu `zasady_pisania_prac_dyplomowych.pdf` przekazanego przez autora projektu. Plik ma 15 stron, został utworzony w 2013 roku i zmodyfikowany w 2018 roku. Opisuje głównie charakter i redakcję pracy pisemnej. Przed oddaniem należy potwierdzić z promotorem, czy uczelnia nie opublikowała nowszego regulaminu lub osobnej instrukcji egzaminu dyplomowego.

## Wymagania odnoszące się do projektu informatycznego

Dokument wymaga, aby praca inżynierska na kierunku informatyka miała ściśle określony cel inżynierski. Jako dopuszczalne przykłady podaje opracowanie programu, opracowanie rozwiązania sprzętowego, badanie systemu informatycznego albo analizę działania aplikacji.

Każda praca powinna zawierać:

1. wyraźnie określony problem badawczy;
2. odniesienia do podstawowej literatury;
3. opis sposobu rozwiązania problemu, w tym zastosowanych metod, technik i narzędzi.

Dla pracy związanej z tworzeniem oprogramowania dokument dodatkowo wymaga:

- zastosowania schematu blokowego przedstawiającego procedurę, program lub algorytm;
- wyróżnienia fragmentów kodu czcionką bezszeryfową;
- dołączenia całego kodu programu w załączniku albo w formie elektronicznej na płycie CD.

Wymóg płyty CD jest przestarzały technicznie, lecz nadal występuje w przekazanym dokumencie. Należy ustalić z promotorem, czy akceptowany jest ZIP, repozytorium Git lub inny nośnik elektroniczny. Niezależnie od odpowiedzi przygotujemy kompletne archiwum kodu i instrukcję uruchomienia.

## Czego dokument nie wymaga

W przekazanych zasadach nie ma obowiązku:

- posiadania własnej domeny;
- publicznego hostingu aplikacji;
- działania systemu przez całą dobę;
- użycia konkretnej chmury lub technologii;
- udostępniania publicznej rejestracji użytkowników;
- utrzymywania płatnej bazy po obronie;
- użycia bezpośredniego API bankowego;
- prowadzenia repozytorium na GitHubie.

Hosting i Git są wartościowym dowodem działania oraz procesu inżynierskiego, ale wynikają z przyjętego sposobu realizacji projektu, a nie z tego regulaminu.

## Kryteria przyjęte dla aplikacji

Aby projekt był przekonującą częścią praktyczną, końcowa wersja powinna realizować jeden pełny scenariusz:

1. użytkownik zakłada konto albo korzysta z konta demonstracyjnego;
2. tworzy rachunek lub portfel;
3. importuje syntetyczny plik bankowy;
4. aplikacja normalizuje dane, wykrywa duplikaty i przypisuje kategorie;
5. użytkownik poprawia kategorię i tworzy regułę;
6. ustala miesięczne limity oraz cel oszczędnościowy;
7. dashboard i raporty pokazują dane zgodne z zapisanymi transakcjami.

Konta użytkowników pozostają w zakresie projektu, ponieważ pozwalają wykazać izolację danych i bezpieczeństwo systemu. Nie muszą jednak obsługiwać dużej liczby użytkowników ani gwarantować wysokiej dostępności.

## Sposób prezentacji

Do obrony przygotujemy:

- publiczny adres demonstracyjny na domyślnej domenie Firebase;
- konto demonstracyjne i syntetyczne dane;
- lokalny wariant uruchomienia opisany w README;
- kopię repozytorium możliwą do przekazania jako ZIP lub na wymaganym nośniku;
- schemat architektury, schemat bazy i wymagany schemat blokowy procesu importu;
- testy importu, deduplikacji, kategoryzacji, obliczeń budżetu i izolacji danych;
- zrzuty kluczowych ekranów na wypadek problemów z internetem;
- krótki scenariusz demonstracji możliwy do wykonania w kilka minut.

Publiczna wersja może korzystać z darmowych limitów i uruchamiać backend dopiero po żądaniu. Opóźnienie zimnego startu jest akceptowalne w aplikacji demonstracyjnej, o ile użytkownik otrzymuje czytelny stan ładowania, a cały scenariusz pozostaje poprawny.

## Decyzja dotycząca hostingu

Nie kupujemy domeny na obecnym etapie. Adres `https://budzetdomowy-509911.web.app` spełnia potrzeby demonstracji i zapewnia HTTPS. Frontend pozostaje w Firebase Hosting, Cloud SQL działa w regionie `europe-central2`, a backend zostanie uruchomiony w Cloud Run z zerową liczbą instancji w spoczynku.
