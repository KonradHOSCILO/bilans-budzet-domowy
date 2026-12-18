# Jak Bilans zapisuje dane

Baza Cloud Firestore działa w trybie Native w regionie Warszawa (`europe-central2`). Projekt ma identyfikator `budzetdomowy-509911`. Nazwa bazy to `(default)`. Przy zwykłym uruchomieniu nie trzeba samodzielnie tworzyć kolekcji. Pierwsze otwarcie pulpitu przez użytkownika z potwierdzonym adresem wystarczy do zapisania jego profilu.

## 1. Kto może przeczytać budżet

1. Formularz logowania w `apps/web/src/App.tsx` przekazuje e-mail i hasło do Firebase Authentication. Po zalogowaniu Firebase wydaje użytkownikowi token ID. Hasło nie jest polem profilu w Firestore.
2. Funkcja `authenticatedFetch` w `apps/web/src/api.ts` prosi bibliotekę Firebase o aktualny token i dołącza go do wywołania lokalnego API w nagłówku `Authorization`.
3. `FirebaseAuthGuard` w `apps/api/src/auth/firebase-auth.guard.ts` sprawdza podpis, ważność, projekt i potwierdzenie adresu e-mail. Jedynym publicznym endpointem API jest `GET /api/health`.
4. `UserDocuments` w `apps/api/src/firestore.service.ts` buduje ścieżkę z identyfikatora użytkownika `uid` odczytanego z tokenu. Frontend nie wybiera właściciela budżetu. Serwer wywołuje Firestore przez HTTPS z tokenem użytkownika.
5. [Reguły bazy](../firestore.rules) ponownie sprawdzają, czy `request.auth.uid` zgadza się z właścicielem dokumentu i czy `email_verified` jest prawdziwe. Użytkownik nie może pobrać listy cudzych profili. Uprawnienia do konsoli administracyjnej Google są odrębne od logowania do Bilansu.

Po sklonowaniu repozytorium publiczną konfigurację aplikacji internetowej wpisuje się do lokalnego pliku `apps/web/.env.local` według [wzoru](../apps/web/.env.example). Klucz przeglądarkowy wskazuje projekt Firebase. Dostęp do dokumentów zależy od tożsamości i reguł. Serwer odczytuje identyfikator projektu z `.firebaserc` w skrypcie `scripts/start-local.cjs`. Do działania nie potrzeba prywatnego klucza administratora.

W tej wersji metoda `verifyIdToken` sprawdza token bez dodatkowego zapytania administracyjnego o cofnięcie sesji. Po cofnięciu sesji już wydany token może działać do czasu wygaśnięcia, maksymalnie około godziny. Wylogowanie usuwa sesję z bieżącej aplikacji.

Dokumentacja Google opisuje [klucze Firebase](https://firebase.google.com/docs/projects/api-keys), [dostęp przez REST](https://firebase.google.com/docs/firestore/use-rest-api) i [czas życia tokenów](https://firebase.google.com/docs/auth/admin/manage-sessions).

## 2. Struktura dokumentów

Poniższe identyfikatory są skrócone na potrzeby przykładu. W danych użytkownika aplikacja stosuje identyfikatory Firebase, UUID i skróty plików.

```text
users
  u17
    transactions
      t42
    months
      2026-12
    imports
      konto1_skrótPliku
```

| Ścieżka | Zawartość | Kiedy się zmienia |
| --- | --- | --- |
| `users/{uid}` | Profil, rachunki z saldami, kategorie i liczba operacji. | Przy pierwszym odczycie, zmianie profilu lub danych budżetu. |
| `users/{uid}/transactions/{id}` | Jedna operacja, jej data, kwota, źródło i powiązania. | Po dodaniu, imporcie, edycji lub usunięciu wpisu. |
| `users/{uid}/months/{YYYY-MM}` | Lista limitów w polu `limits`. Każdy zawiera kategorię, plan w groszach i opcjonalny komentarz. | Przy ustawieniu, zmianie lub usunięciu limitu. |
| `users/{uid}/imports/{accountId}_{fileHash}` | Rachunek, nazwa pliku, bank, format, czas, skrót i wyniki importu. | Przy zatwierdzeniu wyciągu. |

Każdy profil ma cztery główne pola. Ich typy TypeScript opisuje [finance.ts](../apps/api/src/finance.ts).

* `profile` zawiera identyfikator, imię, nazwisko, e-mail i datę utworzenia.
* `accounts` zawiera rachunki z saldem początkowym `opening` i bieżącym `balance`.
* `categories` zawiera grupy i podkategorie. Pole `parentId` wskazuje grupę, `isSystem` oznacza pozycję bazową, a `archived` ukrywa usuniętą pozycję użytkownika.
* `count` to liczba transakcji wykorzystywana do wyliczenia liczby stron historii.

Historia ma osobne dokumenty, dlatego nie powiększa profilu z każdym zakupem. Rachunki i kategorie mieszczą się we wspólnym dokumencie przewidzianym dla domowego budżetu. Przy bardzo dużej liczbie tych pozycji należałoby je rozdzielić. [Limit wielkości jednego dokumentu](https://firebase.google.com/docs/firestore/quotas) wynosi 1 MiB.

## 3. Przykład zapisu wydatku

Użytkownik ma na rachunku 100 zł i kupuje bilet za 12,50 zł. Formularz wysyła żądanie `POST /api/transactions`. Serwer sprawdza pola w `dto.ts`, odnajduje rachunek i kategorię w profilu, a następnie przelicza kwotę na grosze. Poniżej uproszczony dokument transakcji.

```json
{
  "id": "t42",
  "accountId": "konto1",
  "categoryId": "bilety",
  "cents": -1250,
  "originalDescription": "Bilet",
  "note": null,
  "transactionDate": "2026-12-10",
  "createdAt": "2026-12-10T07:15:00.000Z",
  "source": "MANUAL",
  "sortKey": "2026-12-10|2026-12-10T07:15:00.000Z|t42"
}
```

Saldo zmienia się z 10 000 na 8 750 groszy. Licznik `count` rośnie o jeden. Metoda `commit` wysyła dokument operacji oraz zmiany profilu razem. Firestore zatwierdza całość atomowo. Jeśli dwie karty odczytały ten sam stan, przy zapisie drugiej karty wersja dokumentu może być już nieaktualna. Metoda `run` w [app.service.ts](../apps/api/src/app.service.ts) ponawia odczyt i obliczenia, maksymalnie sześć prób.

Przy edycji ręcznej operacji aplikacja najpierw cofa wpływ dawnej kwoty, a następnie uwzględnia nową. Jeśli wydatek wzrośnie z 12,50 do 15 zł, saldo końcowe wyniesie 85 zł. Usunięcie tej operacji przywróci 100 zł.

## 4. Historia i budżet

Historia jest sortowana malejąco według `sortKey`. Najpierw liczy się dzień transakcji, następnie chwila zapisu, na końcu identyfikator. Przy imporcie godzina zapisu nie jest wyświetlana jako godzina zakupu. Strona druga przy 21 operacjach pomija 20 pozycji i zwraca jedną. Eksport CSV pobiera całą historię.

Budżet za grudzień pobiera plan z `months/2026-12` i operacje w zakresie dat grudnia. Anulowany wpis ręczny znika z obliczeń. Limit grupy uwzględnia wydatki przypisane wprost do niej i do jej podkategorii. Jeśli ten sam zakup ma wpływ na pasek grupy i pasek podkategorii, suma wydatków objętych planem uwzględnia go raz.

## 5. Import i kontrola duplikatów

1. `POST /api/imports/preview` przyjmuje plik. [Parser](../apps/api/src/import-parser.ts) odczytuje tekst lub kolumny. [Reguły kategorii](../apps/api/src/categories.ts) szukają kategorii z wyciągu oraz słów w tytule i nazwie kontrahenta. Bez dopasowania przychód trafia do „Inne przychody”, a wydatek do „Inne kategorie”.
2. Użytkownik sprawdza podgląd. Sam podgląd nie dodaje operacji do rachunku.
3. `POST /api/imports/commit` otrzymuje zaakceptowane wiersze. Połączenie identyfikatora rachunku i skrótu SHA-256 pliku pozwala rozpoznać ponowne wczytanie tego samego pliku.
4. Dla wyciągów o wspólnym zakresie dat [import-rows.ts](../apps/api/src/import-rows.ts) sprawdza istniejące wpisy importowane na tym samym rachunku. Dwa identyczne zakupy w jednym pliku dostają różne numery wystąpienia. Najpierw porównywane są skróty operacji. Przy różnicach między formatami aplikacja sprawdza datę, kwotę oraz identyfikator bankowy, jeśli występuje w obu wpisach. W pozostałych przypadkach porównuje opis bez spacji i wielkości liter oraz kontrahenta, jeśli podają go oba pliki. Jedno wcześniejsze wystąpienie może odpowiadać tylko jednemu wierszowi nowego pliku. Zmiana tytułu lub brak szczegółów w eksporcie może utrudnić dopasowanie, dlatego po imporcie warto sprawdzić saldo.
5. Zatwierdzony import zapisuje wpisy, informacje o pliku i nowy stan rachunku. Do bazy trafiają także przesłane dane kontrahenta, jeśli są w eksporcie. Testy najlepiej przeprowadzać wyłącznie na fikcyjnych danych.

## 6. Jak sprawdzić kod bez zmian w bazie

`npm test` używa danych w pamięci. Osobny skrypt `scripts/test-emulator.cjs` służy wyłącznie do testów integracyjnych. Wymaga zbudowanego API i emulatora Firestore z tymi regułami dla projektu `demo-bilans` na `127.0.0.1:18686`. W tym środowisku testuje m.in. odmowę dostępu do cudzego profilu i równoczesne próby zatwierdzenia importu. Ten dodatkowy skrypt nie jest potrzebny do uruchomienia Bilansu.
