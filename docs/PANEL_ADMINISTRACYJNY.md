# Dostęp do Firebase i bazy danych

Aktualizacja: 2026-09-27.

## Firebase Authentication

Konta użytkowników są widoczne w [Firebase Console — Authentication](https://console.firebase.google.com/project/budzetdomowy-509911/authentication/users).

Panel pokazuje między innymi:

- identyfikator użytkownika Firebase;
- adres e-mail i stan jego potwierdzenia;
- dostawcę logowania, obecnie e-mail i hasło;
- datę utworzenia i ostatniego logowania;
- możliwość wyłączenia lub usunięcia konta podczas testów.

Hasła użytkowników nigdy nie są wyświetlane ani możliwe do odczytania.

Metody logowania konfiguruje się w zakładce `Authentication → Sign-in method`. Rejestrację aplikacji webowej i publiczną konfigurację SDK można sprawdzić w `Project settings → General → Your apps`.

## Google Cloud Console

Cały projekt jest dostępny w [Google Cloud Console](https://console.cloud.google.com/home/dashboard?project=budzetdomowy-509911). Znajdują się tam usługi uruchomione poza Firebase, między innymi przyszłe API w Cloud Run, sekrety i Cloud SQL.

Firebase i Google Cloud używają tego samego projektu `budzetdomowy-509911`. Firebase Console jest prostszym panelem dla Authentication i Hostingu, a Google Cloud Console pokazuje infrastrukturę, logi, uprawnienia oraz koszty.

## PostgreSQL i Prisma Studio

Dane finansowe nie będą przechowywane w Firebase Authentication. Trafią do osobnej bazy PostgreSQL według schematu `apps/api/prisma/schema.prisma`.

Po uruchomieniu PostgreSQL i ustawieniu `DATABASE_URL` można otworzyć lokalny panel danych:

```powershell
npm run db:studio
```

Prisma Studio uruchamia się domyślnie pod `http://localhost:5555`. Pozwala oglądać i edytować tabele użytkowników, rachunków, transakcji, kategorii, budżetów oraz prób rejestracji. Jest narzędziem deweloperskim i nie będzie publicznie udostępniane.

Po utworzeniu Cloud SQL dane będzie można dodatkowo przeglądać przez Cloud SQL Studio w Google Cloud Console. Dostęp pozostanie ograniczony do właściciela projektu.

## Bieżący stan

Schemat PostgreSQL jest gotowy i sprawdzony, ale sama baza nie została jeszcze utworzona. Cloud SQL wymaga włączenia rozliczeń, a na komputerze nie ma obecnie Dockera ani lokalnej instancji PostgreSQL. Kolejny etap to instalacja lokalnego PostgreSQL, pierwsza migracja Prisma i uruchomienie Prisma Studio.
