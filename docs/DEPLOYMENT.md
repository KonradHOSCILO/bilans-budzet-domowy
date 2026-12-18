# Uruchomienie Bilansu

Po wykonaniu [instrukcji instalacji](../README.md) uruchom `npm start`. Skrypt [start-local.cjs](../scripts/start-local.cjs) sprawdza obecność plików po kompilacji, odczytuje identyfikator projektu z `.firebaserc` i uruchamia NestJS. [Serwer](../apps/api/src/main.ts) nasłuchuje na `127.0.0.1:8080`. Udostępnia aplikację React i obsługuje jej żądania pod adresem `/api`.

## Co wymaga internetu

- Przeglądarka korzysta z Firebase Authentication przy logowaniu, rejestracji, potwierdzaniu adresu i zmianie hasła.
- API weryfikuje token użytkownika. Przy odczycie i zapisie dokumentów wysyła go do Cloud Firestore. [Reguły dostępu](../firestore.rules) ograniczają dostęp do danych właściciela.
- Import pliku odbywa się w lokalnym API. Dopiero po zatwierdzeniu podglądu serwer zapisuje dane w Firestore.

## Jak sprawdzić działanie

1. Otwórz [kontrolę działania API](http://localhost:8080/api/health). Odpowiedź `{"status":"ok"}` potwierdza działanie serwera na tym komputerze.
2. Zaloguj się i załóż testowy rachunek. Odśwież stronę, aby sprawdzić zapis i odczyt danych.
3. Zatrzymaj serwer za pomocą Ctrl+C. Dane w Firestore pozostaną dostępne po ponownym uruchomieniu.

## Wcześniejsza instalacja

Wersja z listopada 2026 r. wykorzystywała Firebase Hosting, Cloud Run i Cloud SQL. Bieżące polecenia `npm run build` i `npm start` nie publikują aplikacji ani nie zmieniają tamtego wdrożenia. Repozytorium, ustawienia hostingu i dostęp do danych użytkowników są zarządzane oddzielnie.
