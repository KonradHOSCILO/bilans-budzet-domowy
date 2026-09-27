# Aplikacja do zarządzania budżetem domowym

Projekt aplikacji webowej przygotowywanej jako część praktyczna pracy inżynierskiej. Użytkownik może importować historię rachunku z plików bankowych, automatycznie przypisać transakcje do kategorii, zaplanować budżet i analizować wydatki. Obsługiwane źródła obejmą CSV, HTML i tekstowe PDF oraz operacje dodawane ręcznie.

## Stan projektu

Etap specyfikacji i konfiguracji środowiska. Temat i proponowany zakres wynikają z rozmowy dotyczącej części pisemnej. Zakres, architektura, kryteria ukończenia i harmonogram są w [planie projektu](docs/PLAN.md), skrócone ustalenia w [ustaleniach projektowych](docs/USTALENIA_DO_PRACY.md), projekt importu w [module importu bankowego](docs/BANK_IMPORT.md), model danych w [projekcie bazy](docs/DATABASE.md), a bezpieczeństwo kont w [projekcie uwierzytelniania](docs/AUTHENTICATION.md). Sposób publikacji opisuje [plan wdrożenia](docs/DEPLOYMENT.md). [Dziennik prac](docs/DZIENNIK_PRAC.md) zapisuje wykonane zmiany, ich cel i sposób sprawdzenia. Analiza open banking pozostaje w dokumentacji jako uzasadnienie odrzuconego wariantu.

## Dokumentacja projektu

Wraz z implementacją będą powstawać dokumenty opisujące uruchomienie, model danych, integrację z bankiem, decyzje techniczne i sposób testowania. W repozytorium będą wyłącznie dane demonstracyjne; klucze API, dane logowania i rzeczywiste transakcje nie trafią do GitHuba.

## Następny krok

Potwierdzić stos technologiczny i zakres funkcjonalny z autorem części pisemnej, następnie przygotować model danych, makiety głównych ekranów i szkielet aplikacji.
