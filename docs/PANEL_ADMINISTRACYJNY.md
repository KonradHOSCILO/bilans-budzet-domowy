# Dostęp do Firebase i bazy danych

> Materiał archiwalny z wcześniejszego etapu projektu. Aktualną wersję opisują [README](../README.md) i [model danych w Firestore](Firestore.md).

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

Cloud SQL można przeglądać przez Cloud SQL Studio w Google Cloud Console. Dostęp pozostaje ograniczony do właściciela projektu.

## Bieżący stan

Instancja `budzetdomowy-postgres` działa w regionie `europe-central2`, a migracja Prisma została zastosowana w bazie `budget_db`. Kolejny etap to wdrożenie API NestJS do Cloud Run i podłączenie pustego pulpitu użytkownika do danych z Cloud SQL.
