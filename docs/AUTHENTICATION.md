# Rejestracja i logowanie

> Materiał archiwalny z wcześniejszego etapu projektu. Aktualną wersję opisują [README](../README.md) i [model danych w Firestore](Firestore.md).

Aktualizacja: 2026-09-28.

## Zakres pierwszej wersji

Aplikacja korzysta z Firebase Authentication i obsługuje:

1. rejestrację adresem e-mail i hasłem;
2. potwierdzenie adresu przez jednorazowy link Firebase;
3. logowanie adresem e-mail i hasłem;
4. reset hasła przez wiadomość Firebase;
5. wylogowanie i przywracanie sesji po odświeżeniu strony.

Hasło nigdy nie trafia do naszego API ani PostgreSQL. Formularz przekazuje je bezpośrednio do Firebase przez HTTPS, a zarządzaniem poświadczeniami zajmuje się usługa Google.

## Dlaczego link zamiast sześciocyfrowego kodu

Firebase bez dodatkowego dostawcy poczty obsługuje weryfikację przez jednorazowy link. Wiadomość jest wysyłana przez Firebase z adresu projektu `noreply@budzetdomowy-509911.firebaseapp.com` i wyświetla nazwę nadawcy „Bilans”. Nie trzeba utrzymywać skrzynki ani przechowywać hasła SMTP.

Adres akcji w szablonach Firebase wskazuje na `/akcja-konta` w naszej aplikacji. Widok sprawdza jednorazowy `oobCode` przez Firebase SDK i obsługuje potwierdzenie adresu, ustawienie nowego hasła oraz przywrócenie poprzedniego adresu. Kod z linku nie jest zapisywany w bazie ani w pamięci trwałej aplikacji. Dzięki własnemu handlerowi użytkownik pozostaje w spójnym interfejsie „Bilansu” zamiast przechodzić na domyślną stronę Firebase.

Własny sześciocyfrowy kod wymagałby backendu, dostawcy poczty, bezpiecznego sekretu HMAC, limitów prób, blokowania ponownej wysyłki i ochrony przed automatycznym zakładaniem kont. Na obecnym etapie zwiększałby powierzchnię ataku bez poprawy funkcji aplikacji budżetowej. Można go dodać później, jeśli stanie się wymaganiem formalnym.

## Rejestracja e-mailem i hasłem

1. Frontend sprawdza kompletność pól, zgodność haseł i reguły hasła.
2. Firebase ponownie egzekwuje te reguły po stronie usługi.
3. Firebase tworzy konto i wysyła link weryfikacyjny.
4. Niezweryfikowany użytkownik może wejść wyłącznie na ekran potwierdzenia adresu.
5. Po otwarciu linku użytkownik odświeża stan konta i otrzymuje dostęp do pulpitu.

Wymagana polityka hasła:

- od 12 do 128 znaków;
- co najmniej jedna mała litera;
- co najmniej jedna wielka litera;
- co najmniej jedna cyfra;
- co najmniej jeden znak specjalny.

Ochrona przed wyliczaniem adresów e-mail jest aktywna. Komunikat przy błędnym logowaniu nie ujawnia, czy konto o danym adresie istnieje.

## Sesja i dostęp do danych

Frontend korzysta z domyślnej trwałości sesji Firebase SDK w przeglądarce. SDK przechowuje i automatycznie odświeża token użytkownika. Nasza aplikacja nie zapisuje tokenu ani hasła ręcznie w `localStorage`.

Po uruchomieniu API każdy prywatny request będzie zawierał aktualny token ID Firebase. Backend:

1. zweryfikuje podpis, projekt, czas ważności i unieważnienie tokenu;
2. sprawdzi `email_verified`;
3. pobierze `uid` wyłącznie ze zweryfikowanego tokenu;
4. nigdy nie przyjmie identyfikatora właściciela danych z formularza lub parametru użytkownika;
5. doda warunek właściciela do każdego zapytania o rachunki, transakcje i raporty.

Tożsamości użytkownika A nie można zmienić na użytkownika B przez modyfikację adresu URL lub treści żądania. Sama blokada tras w React poprawia obsługę interfejsu, ale właściwą granicą bezpieczeństwa będzie weryfikacja tokenu w API.

## Zastosowane zabezpieczenia

- HTTPS na Firebase Hosting szyfruje dane podczas przesyłania;
- Firebase Authentication zarządza hasłami i tokenami;
- ochrona przed wyliczaniem adresów e-mail jest włączona;
- polityka hasła jest wymuszana po stronie Firebase;
- klucz przeglądarkowy Firebase przyjmuje żądania tylko z domen projektu oraz lokalnego środowiska;
- Content Security Policy ogranicza skrypty, ramki i połączenia sieciowe;
- niezweryfikowane konto nie przechodzi do chronionego pulpitu;
- ponowna wysyłka wiadomości ma blokadę czasową w interfejsie;
- wylogowanie usuwa lokalną sesję Firebase;
- przyszłe dane PostgreSQL będą szyfrowane w spoczynku przez Google Cloud i oddzielone według właściciela w API.

Żadnego systemu nie można uczciwie określić jako absolutnie bezpiecznego. Celem jest wielowarstwowa ochrona, mały zakres uprawnień i testy prób dostępu do danych innego użytkownika.

## Kryteria odbioru

- różne hasła blokują rejestrację;
- słabe hasło jest odrzucane przez formularz i Firebase;
- niezweryfikowany adres nie otwiera pulpitu;
- poprawne logowanie przetrwa odświeżenie strony;
- wylogowanie ponownie blokuje trasę prywatną;
- reset hasła zwraca neutralny komunikat;
- link resetu i weryfikacji otwiera własny handler pod domeną aplikacji;
- wykorzystany, niepełny albo wygasły kod pokazuje błąd i nie zmienia konta;
- użytkownik A nie może pobrać ani zmienić danych użytkownika B;
- zmieniony, wygasły albo przeznaczony dla innego projektu token zostaje odrzucony przez API.

Źródła: [Firebase — logowanie hasłem](https://firebase.google.com/docs/auth/web/password-auth), [Firebase — zarządzanie użytkownikami](https://firebase.google.com/docs/auth/web/manage-users), [Firebase — lista kontrolna bezpieczeństwa](https://firebase.google.com/support/guides/security-checklist).
