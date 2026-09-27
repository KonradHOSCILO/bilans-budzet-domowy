# Projekt rejestracji i logowania

Aktualizacja: 2026-09-27.

## Metody logowania

Pierwsza wersja obsługuje:

1. logowanie kontem Google przez Firebase Authentication;
2. logowanie bez hasła przez jednorazowy link wysłany na adres e-mail.

Firebase dla aplikacji webowej obsługuje bezhasłowy link zawierający jednorazowy kod. Gotowego pola do wpisania sześciocyfrowego kodu e-mail nie oferuje w tym samym prostym przepływie. Link daje ten sam efekt, potwierdza własność adresu i nie wymaga budowy własnego systemu wysyłki oraz przechowywania kodów. Jeżeli badanie użyteczności pokaże potrzebę wpisywania kodu, potraktujemy je jako osobne rozszerzenie.

## Przepływ Google

1. Użytkownik wybiera „Kontynuuj z Google”.
2. Firebase otwiera oficjalne okno Google i zwraca krótkotrwały token ID.
3. Frontend wysyła token do `POST /api/auth/session` razem z tokenem CSRF.
4. Backend sprawdza podpis, odbiorcę, czas ważności i świeżość logowania.
5. Backend tworzy profil użytkownika przy pierwszym logowaniu i ustawia sesyjne cookie.
6. Frontend usuwa lokalną sesję Firebase i korzysta dalej z cookie `HttpOnly`.

## Przepływ e-mail

1. Użytkownik wpisuje adres e-mail.
2. Interfejs zawsze pokazuje neutralny komunikat o wysłaniu wiadomości.
3. Firebase wysyła jednorazowy link do autoryzowanej domeny HTTPS.
4. Po otwarciu linku aplikacja potwierdza, że adres zgadza się z rozpoczętym logowaniem.
5. Uzyskany token ID jest wymieniany na sesyjne cookie tak samo jak przy Google.

Adres e-mail nie jest przekazywany w parametrach linku. Lokalnie jest przechowywany tylko na czas dokończenia logowania i następnie usuwany.

## Sesja

Backend wykorzystuje Firebase Admin SDK do utworzenia podpisanego cookie sesyjnego ważnego przez siedem dni. Cookie ma ustawienia:

- `HttpOnly`;
- `Secure` w środowisku publicznym;
- `SameSite=Lax`;
- `Path=/`;
- prefiks `__Host-` w środowisku publicznym.

Żądania zmieniające dane przechodzą kontrolę nagłówka `Origin` i tokenu CSRF. Po wylogowaniu cookie jest usuwane. Zmiana hasła lub unieważnienie konta po stronie Firebase może unieważnić aktywne sesje.

## Zabezpieczenia formularzy

- walidacja e-maila po stronie klienta i serwera;
- neutralne komunikaty ograniczające ujawnianie, czy konto istnieje;
- limit prób wysłania linku według adresu i źródłowego IP;
- brak otwartych przekierowań po logowaniu;
- lista dozwolonych domen przekierowania w Firebase;
- Content Security Policy dla aplikacji;
- brak tokenów, adresów e-mail i treści finansowych w logach;
- ponowne uwierzytelnienie przed usunięciem konta lub eksportem wszystkich danych.

## Rozdzielenie odpowiedzialności

Firebase odpowiada za potwierdzenie tożsamości, dostawcę Google, wiadomości e-mail i podpisy tokenów. NestJS odpowiada za sesję aplikacji, CSRF, profil użytkownika i sprawdzanie dostępu do danych. PostgreSQL nie przechowuje sekretów logowania.

## Kryteria odbioru

- pierwsze logowanie tworzy dokładnie jeden profil aplikacji;
- kolejne logowanie tą samą tożsamością nie tworzy duplikatu;
- link e-mail jest jednorazowy i prowadzi wyłącznie do dozwolonej domeny;
- wygasły, zmieniony albo przeznaczony dla innego projektu token jest odrzucany;
- brak cookie blokuje wszystkie prywatne endpointy;
- wylogowanie usuwa dostęp do endpointów prywatnych;
- użytkownik A nie może pobrać profilu ani danych użytkownika B;
- formularz nie ujawnia, czy podany e-mail jest już zarejestrowany.

Źródła: [Firebase — logowanie linkiem e-mail](https://firebase.google.com/docs/auth/web/email-link-auth) i [Firebase — cookies sesyjne](https://firebase.google.com/docs/auth/admin/manage-cookies).
