# Analiza integracji open banking

Aktualizacja: 2026-09-27.

## Wniosek

**Decyzja projektowa:** integracja open banking nie wchodzi do wdrażanej wersji aplikacji. Głównym źródłem transakcji będzie import plików CSV, HTML i tekstowych PDF pobranych z bankowości. Szczegóły znajdują się w [projekcie importu](BANK_IMPORT.md).

Funkcja „Połącz bank” jest technicznie wykonalna, ale nie przez bezpośrednią, konsumencką rejestrację aplikacji w mBanku lub PKO BP. Bankowe interfejsy PSD2 są przeznaczone dla regulowanych dostawców TPP. Publiczna integracja przez agregatora wymaga dodatkowej umowy, weryfikacji i może generować koszty. Dla aplikacji przygotowywanej w ciągu dwóch miesięcy na potrzeby pracy inżynierskiej taka zależność zwiększa ryzyko bez proporcjonalnej wartości demonstracyjnej.

## Dlaczego nie bezpośrednio mBank lub PKO BP

- [mBank PSD2 Sandbox](https://developer.api.mbank.pl/documentation/sandbox-v3) wymaga statusu TPP albo potwierdzenia, że podmiot jest w trakcie jego uzyskiwania. Integracja używa certyfikatów QWAC i QSealC, podpisów JWS oraz identyfikatora klienta.
- [Instrukcja PKO BP](https://developers.pkobp.pl/api/cms/assets/common/8666e5a3-1ef9-4a00-a83a-a276ee880b89_API_PKO_Banku_Polskiego-Instrukcja_rejestracji-2.0.pdf) wskazuje, że dostęp do API PSD2, również do sandboxu, otrzymują TPP, TSP działający w imieniu TPP lub podmioty ubiegające się o ten status. PKO BP potwierdza też w [bazie wiedzy](https://developers.pkobp.pl/pl/page/knowledgeBase), że API nie jest przeznaczone do zarządzania własnym rachunkiem przez zwykłego użytkownika.
- Standard [PolishAPI](https://docs.polishapi.org/files/ver2.1/PolishAPI-spec-v2.1_EN.pdf) zakłada rejestrację TPP oraz kwalifikowany certyfikat służący do identyfikacji w interfejsie XS2A.

Technicznie bezpośrednia integracja jest możliwa, lecz uzyskanie wymaganych uprawnień nie jest uzasadnioną częścią pracy inżynierskiej.

## Rozważany wariant: Enable Banking

Enable Banking oferuje jednolite API, sandbox i obsługę polskich banków. Według oficjalnej dokumentacji:

- aplikację sandbox można zarejestrować po utworzeniu konta i dodaniu adresów przekierowania;
- uwierzytelnienie aplikacji korzysta z JWT podpisywanego kluczem RSA;
- lista banków jest dostępna z endpointu `GET /aspsps`;
- `POST /auth` rozpoczyna autoryzację i zwraca adres przekierowania;
- po zatwierdzeniu dostępu użytkownik wraca na callback z kodem;
- `POST /sessions` wymienia kod na sesję z listą rachunków;
- endpointy rachunku zwracają dane, salda i transakcje.

Źródła: [Quick Start](https://enablebanking.com/docs/api/quick-start/), [API reference](https://enablebanking.com/docs/api/reference/) i [sandbox](https://enablebanking.com/docs/api/sandbox/).

Dokumentacja opisuje również [ograniczony tryb produkcyjny](https://enablebanking.com/docs/api/linked-accounts), w którym przed podpisaniem umowy można połączyć własne rachunki. Nie pozwala on udostępnić integracji dowolnym użytkownikom. Publiczne użycie wymaga umowy, procesu KYB i spełnienia wymagań dostawcy.

Poniższe informacje pozostają w dokumentacji jako analiza odrzuconego wariantu i możliwy kierunek dalszego rozwoju.

## Potencjalny przepływ użytkownika

1. Użytkownik wybiera „Dodaj rachunek”, a następnie „Połącz bank”.
2. Aplikacja pokazuje obsługiwane banki dla Polski.
3. Użytkownik wybiera bank i akceptuje zakres udostępnianych danych.
4. Backend tworzy losowy `state`, zapisuje rozpoczętą autoryzację i wywołuje `POST /auth`.
5. Przeglądarka przekierowuje użytkownika do strony autoryzacji dostawcy i banku.
6. Użytkownik loguje się wyłącznie po stronie banku i potwierdza dostęp przez SCA.
7. Bank przekierowuje użytkownika na callback aplikacji.
8. Backend sprawdza `state`, wymienia kod na sesję, zapisuje połączenie i pobiera rachunki.
9. Pierwsza synchronizacja pobiera salda i transakcje. Po zapisie uruchamiana jest kategoryzacja.
10. Widok rachunku pokazuje stan połączenia, ostatnią synchronizację, datę wygaśnięcia zgody i ewentualny błąd.

W Polsce przeważa przepływ z przekierowaniem do bankowości internetowej i zatwierdzeniem SCA w aplikacji mobilnej banku. Źródło: [Enable Banking — Poland](https://enablebanking.com/docs/markets/pl/).

## Potencjalny model danych integracji

`BankConnection` przechowuje właściciela, dostawcę, bank, zewnętrzny identyfikator sesji, status, zakres zgody, termin ważności, czas ostatniej synchronizacji i zaszyfrowane dane wymagane do wznowienia połączenia. `Account` reprezentuje rachunek zwrócony przez dostawcę. `SyncJob` opisuje każde uruchomienie synchronizacji i jej wynik. `Transaction` zawiera zewnętrzny identyfikator, źródło oraz pola znormalizowane dla reszty aplikacji.

Prywatny klucz aplikacji i inne sekrety znajdują się poza repozytorium. Hasła bankowe nigdy nie przechodzą przez aplikację.

## Deduplikacja

1. Dla open banking kluczem jest para: identyfikator połączenia/rachunku i stabilny identyfikator transakcji dostawcy.
2. Gdy dostawca nie zwraca stabilnego identyfikatora, aplikacja wylicza odcisk z rachunku, daty księgowania, kwoty, waluty i znormalizowanego opisu.
3. Baza zawiera ograniczenie unikalności, więc równoległa lub powtórna synchronizacja nie zapisuje kopii.
4. Transakcja oczekująca i zaksięgowana może wymagać scalenia na podstawie odnośników dostawcy lub kontrolowanego dopasowania pól.
5. Ręczne poprawki kategorii i notatki są oddzielone od surowych danych bankowych, aby kolejna synchronizacja ich nie nadpisywała.

## Kryteria ewentualnego rozszerzenia

- pełny przepływ przekierowania działa w sandboxie;
- callback odrzuca błędny lub wcześniej wykorzystany `state`;
- użytkownik widzi tylko swoje połączenia i rachunki;
- druga synchronizacja tego samego zakresu nie zwiększa liczby transakcji;
- wygaśnięcie, anulowanie i błąd autoryzacji mają czytelne stany w interfejsie;
- usunięcie połączenia zamyka zdalną sesję, o ile API to umożliwia;
- aplikacja działa z danymi demonstracyjnymi, kiedy sandbox jest niedostępny.
