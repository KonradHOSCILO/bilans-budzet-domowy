# Ustalenia do części pisemnej

> Materiał archiwalny z wcześniejszego etapu projektu. Aktualną wersję opisują [README](../README.md) i [model danych w Firestore](Firestore.md).

Dokument stanowi krótką propozycję do przesłania autorowi części pisemnej. Po akceptacji będzie punktem odniesienia dla implementacji i rozdziału analityczno-projektowego.

## Temat

**Projekt i implementacja aplikacji webowej do zarządzania budżetem domowym z automatyczną kategoryzacją transakcji**

## Cel projektu

Celem projektu jest wykonanie aplikacji webowej, która zastępuje arkusz kalkulacyjny w codziennym prowadzeniu budżetu. System pozwala importować historię rachunku z plików bankowych, automatycznie przypisywać wydatki do kategorii i podkategorii, planować miesięczne limity i analizować wykonanie budżetu.

## Proponowany stos technologiczny

- frontend: React, TypeScript, Vite;
- backend: NestJS, TypeScript, REST API;
- baza danych: PostgreSQL i Prisma ORM;
- wykresy: Recharts;
- testy: Jest/Vitest oraz Playwright dla głównego scenariusza;
- uruchamianie lokalne: przenośny PostgreSQL do migracji i aplikacja uruchamiana poleceniami npm;
- publikacja: Firebase Hosting, Firebase Authentication, Google Cloud Run i Cloud SQL for PostgreSQL.

Cały stos korzysta z TypeScriptu, co zmniejsza liczbę technologii potrzebnych do implementacji i ułatwia utrzymanie zgodności kontraktów między interfejsem a API. Podział na frontend, backend i relacyjną bazę danych daje materiał do opisania architektury, interfejsu REST i modelu danych.

## Wymagania funkcjonalne

1. Rejestracja, logowanie i wylogowanie użytkownika.
2. Dodawanie i edycja rachunków lub portfeli.
3. Ręczne dodawanie, edycja i usuwanie przychodów oraz wydatków.
4. Import transakcji z CSV z podglądem, walidacją i wykrywaniem duplikatów.
5. Definiowanie kategorii wydatków i przychodów.
6. Automatyczna kategoryzacja na podstawie reguł tekstowych, np. słowa w nazwie kontrahenta lub opisie transakcji.
7. Ręczna zmiana kategorii oraz możliwość utworzenia reguły na podstawie poprawki użytkownika.
8. Lista transakcji z wyszukiwaniem i filtrami według okresu, rachunku, typu oraz kategorii.
9. Miesięczne limity budżetowe dla kategorii i prezentacja stopnia ich wykorzystania.
10. Pulpit z saldem, przychodami, wydatkami, strukturą kategorii oraz trendem w czasie.
11. Eksport przefiltrowanych transakcji do CSV.
12. Import CSV, HTML i tekstowych PDF z automatycznym wykrywaniem obsługiwanego formatu, podglądem oraz raportem błędów.
13. Historia importów z liczbą dodanych, pominiętych i błędnych rekordów.
14. Dane demonstracyjne umożliwiające pokazanie pełnego scenariusza bez prywatnych danych finansowych.

## Automatyczna kategoryzacja

Pierwsza wersja wykorzysta deterministyczny silnik reguł. Reguła zawiera wzorzec, pole podlegające sprawdzeniu, kategorię i priorytet. Przykładowo opis zawierający „LIDL” przypisuje kategorię „Zakupy spożywcze”. Użytkownik może poprawić wynik i utworzyć nową regułę. To rozwiązanie jest możliwe do przetestowania, wyjaśnienia i porównania z kategoryzacją ręczną.

Model językowy nie jest wymagany. Można go wskazać jako kierunek dalszego rozwoju, ale jego dodanie nie powinno opóźnić podstawowego systemu.

## Zakres importu bankowego

Obowiązkowym elementem aplikacji jest import historii transakcji pobranej z bankowości elektronicznej. System obsłuży CSV, HTML i PDF z warstwą tekstową, przy czym CSV jest formatem podstawowym. Parsery konkretnych banków implementują wspólny interfejs i zwracają znormalizowane rekordy. Użytkownik przed zapisem widzi podgląd, może poprawić dane, wybrać rachunek i odrzucić wiersze. Powtórny import nie tworzy duplikatów.

## Elementy do opisania i pokazania w pracy

- analiza Kontomierza i Budżetu Domowego jako rozwiązań konkurencyjnych;
- wymagania funkcjonalne i niefunkcjonalne;
- przypadki użycia, architektura, model ERD i wybrane diagramy sekwencji;
- projekt REST API i mechanizm autoryzacji;
- architektura adapterów formatów bankowych i normalizacja danych;
- algorytm kategoryzacji oraz deduplikacji importu;
- testy jednostkowe obliczeń i reguł oraz integracyjne testy API;
- porównanie czasu ręcznego wprowadzania i kategoryzowania danych z importem automatycznym;
- ocena spełnienia wymagań i ograniczenia rozwiązania.

## Kryterium gotowości aplikacji

Użytkownik może przejść bez błędów przez scenariusz: utworzenie konta, import pliku bankowego, sprawdzenie podglądu, zapis bez duplikatów, automatyczna kategoryzacja, ręczna korekta, ustawienie limitów, zapis pojedynczej transakcji i odczyt raportów. Projekt zawiera dane demonstracyjne, instrukcję uruchomienia, migracje bazy oraz testy parserów i najważniejszej logiki.

## Kwestie do potwierdzenia

1. Czy powyższy zakres odpowiada tematowi i planowanej strukturze pracy?
2. Czy wybrany stos technologiczny może zostać przyjęty jako ostateczny?
3. Jakie diagramy i materiały mają zostać dostarczone wraz z aplikacją?
4. Jaki jest rzeczywisty termin przekazania ukończonej aplikacji i dokumentacji technicznej?
