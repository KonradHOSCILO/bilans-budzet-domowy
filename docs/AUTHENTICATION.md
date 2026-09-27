# Projekt rejestracji i logowania

Aktualizacja: 2026-09-27.

## Metody logowania

Pierwsza wersja obsługuje dwie metody:

1. adres e-mail i hasło;
2. konto Google przez Firebase Authentication.

Kod wysyłany e-mailem służy wyłącznie do potwierdzenia nowej rejestracji. Nie zastępuje hasła podczas kolejnych logowań.

## Rejestracja e-mailem i hasłem

Formularz zawiera adres e-mail, hasło, powtórzenie hasła, imię i nazwisko. Przebieg rejestracji:

1. frontend sprawdza kompletność pól, zgodność haseł i podstawowe reguły hasła;
2. Firebase tworzy konto e-mail/hasło, dlatego hasło nie przechodzi przez nasze API i nie trafia do PostgreSQL;
3. frontend przekazuje do API token ID Firebase oraz imię i nazwisko;
4. backend sprawdza token, tworzy kryptograficznie losowy sześciocyfrowy kod i wysyła go na adres przypisany do tokenu;
5. użytkownik wpisuje kod w osobnym formularzu;
6. po prawidłowej weryfikacji backend oznacza adres jako zweryfikowany przez Firebase Admin SDK, tworzy lokalny profil `User` i wystawia sesyjne cookie.

Do czasu potwierdzenia kodu konto nie otrzymuje dostępu do danych budżetowych. Ponowne wysłanie kodu unieważnia poprzedni kod.

## Przechowywanie i sprawdzanie kodu

Kod ma sześć cyfr, jest ważny 10 minut i pozwala na maksymalnie 5 prób. Następny kod można wysłać najwcześniej po 60 sekundach.

PostgreSQL nie przechowuje kodu w jawnej postaci. Backend zapisuje skrót HMAC-SHA-256 utworzony z kodu, identyfikatora próby i sekretu przechowywanego poza repozytorium. Takie rozwiązanie utrudnia odgadnięcie krótkiego kodu po uzyskaniu samej kopii bazy. Porównanie skrótów odbywa się w stałym czasie.

Tabela `registration_challenges` przechowuje również termin ważności, liczbę prób, czas dostępności ponownej wysyłki oraz informację o wykorzystaniu kodu. Wygasłe i wykorzystane rekordy są okresowo usuwane.

Wysyłkę wiadomości obsługuje osobny dostawca poczty. Proponowany jest Resend, a klucz API będzie przechowywany lokalnie w `.env` i docelowo w Google Secret Manager. Aplikacja zapisuje w logach wyłącznie techniczny identyfikator wysyłki, bez hasła i kodu.

## Logowanie e-mailem i hasłem

1. Użytkownik wpisuje e-mail i hasło.
2. Firebase Authentication sprawdza dane i zwraca krótkotrwały token ID.
3. Frontend przesyła token do `POST /api/auth/session` razem z tokenem CSRF.
4. Backend sprawdza podpis, odbiorcę, czas ważności i status weryfikacji adresu.
5. Backend wystawia sesyjne cookie. Konto bez potwierdzonego adresu otrzymuje jedynie możliwość ponownego wysłania i wpisania kodu.

Komunikat przy błędnych danych jest neutralny i nie ujawnia, czy dany adres istnieje.

## Rejestracja i logowanie przez Google

1. Użytkownik wybiera „Kontynuuj z Google”.
2. Firebase otwiera oficjalne okno Google i zwraca token ID.
3. Backend sprawdza token i potwierdzony adres dostawcy.
4. Przy pierwszym użyciu backend tworzy profil na podstawie imienia i nazwiska zwróconego przez Google.
5. Jeżeli Google nie zwróci któregoś pola, aplikacja prosi o jego uzupełnienie przed utworzeniem profilu.
6. Backend wystawia takie samo sesyjne cookie jak przy logowaniu hasłem.

Adres zweryfikowany przez Google nie wymaga dodatkowego kodu e-mail.

## Sesja

Backend wykorzystuje Firebase Admin SDK do utworzenia podpisanego cookie sesyjnego ważnego przez siedem dni. Cookie ma ustawienia:

- `HttpOnly`;
- `Secure` w środowisku publicznym;
- `SameSite=Lax`;
- `Path=/`;
- prefiks `__Host-` w środowisku publicznym.

Żądania zmieniające dane przechodzą kontrolę nagłówka `Origin` i tokenu CSRF. Po wylogowaniu cookie jest usuwane. Zmiana hasła lub unieważnienie konta po stronie Firebase unieważnia aktywne sesje.

## Zasady hasła i formularzy

- docelowa polityka Firebase wymaga co najmniej 12 i najwyżej 128 znaków;
- pole powtórzenia hasła jest sprawdzane przed utworzeniem konta;
- formularz umożliwia wklejanie i współpracuje z menedżerami haseł;
- hasło nie trafia do naszego backendu, bazy, analityki ani logów;
- wysłanie i sprawdzanie kodu jest ograniczone według użytkownika, adresu i źródłowego IP;
- odpowiedzi dla rejestracji, logowania i ponownej wysyłki nie ujawniają istnienia konta;
- po pięciu błędnych kodach próba zostaje zablokowana;
- ponowne uwierzytelnienie jest wymagane przed usunięciem konta lub eksportem wszystkich danych.

## Łączenie dostawców

Firebase może zgłosić, że ten sam adres istnieje już u innego dostawcy. Aplikacja nie scala takich kont automatycznie. Użytkownik najpierw loguje się dotychczasową metodą, a dopiero potem świadomie łączy konto Google lub hasło w ustawieniach profilu.

## Rozdzielenie odpowiedzialności

Firebase odpowiada za hasła, dostawcę Google, tokeny oraz stan `emailVerified`. NestJS odpowiada za kod rejestracyjny, wysyłkę wiadomości, sesję aplikacji, CSRF, profil użytkownika i kontrolę dostępu. PostgreSQL nie przechowuje haseł ani jawnych kodów.

## Kryteria odbioru

- formularz nie pozwala wysłać różnych haseł;
- konto e-mail/hasło bez prawidłowego kodu nie ma dostępu do danych budżetowych;
- kod wygasa po 10 minutach, ma limit 5 prób i jest jednorazowy;
- ponowne wysłanie unieważnia poprzedni kod;
- pierwsza poprawna rejestracja tworzy dokładnie jeden profil aplikacji;
- kolejne logowanie tą samą tożsamością nie tworzy duplikatu;
- wygasły, zmieniony albo przeznaczony dla innego projektu token Firebase jest odrzucany;
- brak cookie blokuje wszystkie prywatne endpointy;
- wylogowanie usuwa dostęp do endpointów prywatnych;
- użytkownik A nie może pobrać profilu ani danych użytkownika B.

Źródła: [Firebase — logowanie hasłem](https://firebase.google.com/docs/auth/web/password-auth), [Firebase — Google Sign-In](https://firebase.google.com/docs/auth/web/google-signin), [Firebase — cookies sesyjne](https://firebase.google.com/docs/auth/admin/manage-cookies) i [Resend — integracja z Node.js](https://resend.com/docs/send-with-nodejs).
