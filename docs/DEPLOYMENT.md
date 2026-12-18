# Uruchomienie Bilansu

## Pokaz lokalny

Po wykonaniu instrukcji z [README](../README.md) serwer NestJS udostępnia pliki z katalogu `apps/web/dist`. React korzysta z adresów rozpoczynających się od `/api`. Serwer nasłuchuje na `127.0.0.1:8080`, a przenośny PostgreSQL na `127.0.0.1:5432`. Skrypt lokalny odrzuca zewnętrzny adres bazy.

Firebase obsługuje konta. Przeglądarka wysyła token ID do API, które weryfikuje go przez Firebase Admin, sprawdza jego unieważnienie i potwierdzenie adresu e-mail. Konto Firebase można wykorzystać w obu środowiskach. Transakcje są zapisane w bazie wybranego środowiska. W prezentacji należy użyć fikcyjnego wyciągu.

Użytkownik zapisuje operację w formularzu lub zatwierdza import wyciągu. Odczyt pulpitu i historii nie zmienia salda.

## Wcześniejsze wdrożenie testowe

Wersja z listopada 2026 korzystała z Firebase Hosting, usługi NestJS na Cloud Run oraz PostgreSQL w Cloud SQL. Hosting przekazywał żądania `/api` do backendu. Secret Manager przechowywał dane połączenia. Nie ma połączenia z bazą na laptopie.

Cloud SQL miał włączone automatyczne kopie. Przed listopadową aktualizacją wykonano dodatkową kopię na żądanie. Nie przeprowadzono próby odtworzenia.

## Prywatność

Lokalny start nie zmienia wcześniejszego wdrożenia. Dostęp do repozytorium i uprawnienia usług internetowych są niezależne. Przed wyłączeniem hostingu należy sprawdzić, jaki adres obsługuje wiadomości weryfikacyjne i reset hasła. Przed zmianami w Cloud SQL trzeba potwierdzić dostęp do kopii oraz możliwość jej odtworzenia.
