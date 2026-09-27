# Notatki z analizy konkurencyjnych aplikacji

Aktualizacja: 2026-09-27.

## Kontomierz — publiczne demo

Publiczne demo zostało przejrzane w przeglądarce. Najważniejsze wzorce funkcjonalne:

- stała nawigacja: podsumowanie, transakcje, rachunki i portfele, planer, opłaty;
- lista transakcji jest głównym narzędziem roboczym, a kategorię można zmienić bezpośrednio w wierszu;
- panel kategorii pokazuje sumę dla wybranego okresu i działa jako filtr;
- widok rachunków pokazuje status importu, ostatnią synchronizację oraz saldo;
- gotówka jest modelowana jako osobne portfele;
- planer zestawia kwotę planowaną, realne wydatki, różnicę i prosty status;
- podsumowanie łączy saldo, przychody, wydatki, realizację budżetów, rachunki i wykresy;
- wybór miesiąca jest wspólnym, wyraźnym elementem analiz.

Źródła: [strona produktu](https://kontomierz.pl/) i [publiczne demo](https://app.kontomierz.pl/auth/demo).

## Budżet Domowy

Publiczna strona opisuje kategorie dostosowane do polskich realiów, statystyki oraz system wirtualnych kopert. Aplikacja działa lokalnie i nie łączy się z bankiem. Źródło: [Budżet Domowy](https://www.budzetdomowy.pl/).

Interfejs aplikacji nie został automatycznie przejrzany, ponieważ domena `live.budzetdomowy.pl` zwraca błąd certyfikatu TLS. Nie należy omijać ostrzeżenia bezpieczeństwa. Widoki może dostarczyć użytkownik w postaci zrzutów lub nagrania ekranu.

## Zasady dla własnego projektu

Projekt wykorzysta sprawdzone przepływy, lecz otrzyma własną strukturę wizualną, nazewnictwo, komponenty i teksty. Interfejs ma być funkcjonalny i gęsty informacyjnie:

- czytelne tabele zamiast zestawu przypadkowych kafli;
- jeden spokojny kolor akcentu oraz osobne kolory semantyczne dla przychodu, wydatku i ostrzeżenia;
- ograniczone zaokrąglenia i cienie;
- typografia oraz odstępy dobrane do danych finansowych;
- kwoty wyrównane i formatowane zgodnie z polskim locale;
- wykresy uzupełniają liczby, nie zastępują ich;
- animacje tylko wtedy, gdy wyjaśniają zmianę stanu;
- rzeczywiste polskie teksty, przykłady i kategorie zamiast ogólnych treści demonstracyjnych.

Nie będziemy kopiować ekranów ani stylu Kontomierza. Analiza służy określeniu potrzebnych informacji i skróceniu przepływów użytkownika.
