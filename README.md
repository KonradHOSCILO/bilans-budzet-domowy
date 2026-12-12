# Bilans

Bilans służy do prowadzenia budżetu domowego w złotych. Po potwierdzeniu adresu e-mail użytkownik zakłada rachunek, dodaje operacje ręcznie albo importuje wyciąg. Na pulpicie widzi stan rachunków, wpływy, wydatki i bilans miesiąca. Dla kategorii lub podkategorii może ustawić limit wydatków.

## Uruchomienie lokalne

W trybie prezentacji NestJS udostępnia interfejs React i API pod [http://localhost:8080](http://localhost:8080). PostgreSQL przechowuje dane na tym komputerze. Logowanie i sprawdzanie ważności sesji przez Firebase wymagają internetu. Lokalne rachunki są niezależne od danych w Cloud SQL.

### Przygotowanie po sklonowaniu

1. Zainstaluj Node.js 22.16 lub nowszą wersję z linii 22 i wykonaj `npm ci` w katalogu głównym.
2. Na Windowsie polecenie `npm run db:setup` przygotuje przenośny PostgreSQL i plik `.env`. Przy własnej instalacji PostgreSQL skonfiguruj lokalne połączenie według [.env.example](.env.example). Użyj osobnej, pustej bazy.
3. Zastosuj migracje poleceniem `npx prisma migrate deploy --schema apps/api/prisma/schema.prisma`.
4. W projekcie Firebase włącz logowanie e-mailem i hasłem. Dodaj `localhost` do autoryzowanych domen. Zapisz konfigurację aplikacji internetowej w `apps/web/.env.local` według [wzoru](apps/web/.env.example). Przy ograniczeniu klucza do domen dopuść `http://localhost:8080/*`.
5. Do uruchomienia z Google Cloud CLI użyj `gcloud auth login` na koncie z dostępem do Firebase Authentication w tym projekcie. Konto serwerowe musi mieć możliwość sprawdzenia użytkownika i stanu sesji. Klucze prywatne pozostają poza projektem.
6. Zbuduj obie części poleceniem `npm run build`. Powtórz je po zmianach w kodzie lub konfiguracji interfejsu.

### Kolejne uruchomienia

```powershell
npm run db:start
npm run db:check
npm run start:local -- --gcloud
```

Otwórz [localhost:8080](http://localhost:8080). Skrypt z opcją `--gcloud` pobiera krótkotrwały token z aktywnego konta CLI. Bez tej opcji używa domyślnych poświadczeń Google (ADC). W obu wariantach użytkownik loguje się do aplikacji przez Firebase. Aby zakończyć pokaz, zatrzymaj serwer klawiszami Ctrl+C i wykonaj `npm run db:stop`. Polecenia `db:start` i `db:stop` dotyczą przenośnej bazy z tego projektu.

## Próba na danych przykładowych

1. Utwórz pusty rachunek z saldem 0 zł. W zakładce Import wybierz [fikcyjny wyciąg mBanku](examples/mbank-demo.csv).
2. Wyszukaj „Mieszkanie za grudzień” i przypisz do „Czynsz i wynajem”. Zatwierdź wszystkie 21 operacji. Dwa identyczne bilety z 2 grudnia to dwa osobne zakupy.
3. Sprawdź drugą stronę historii. Powinna zawierać jedną pozycję. Wczytaj plik ponownie na ten sam rachunek i sprawdź, czy liczba operacji pozostała bez zmian.
4. W budżecie na grudzień 2026 ustaw 200 zł dla grupy Żywność. Wydatki wynoszą 203,50 zł. Następnie podnieś limit i porównaj kolor paska.
5. Wyeksportuj historię do CSV. Importowane pozycje mają datę bez godziny dodania.

## Zakres i ograniczenia

| Obszar | Działanie |
| --- | --- |
| Import | mBank obsługuje CSV, HTML i tekstowe PDF. Erste obsługuje CSV i tekstowe PDF. Maksymalnie 3 MB i 500 operacji w pliku. |
| Kategorie | Sugestie wynikają z kategorii banku, opisu i kontrahenta. Przed zapisem można je poprawić. |
| Historia | 20 pozycji na stronie. Przy imporcie użytkownik może poprawić nazwę, notatkę i kategorię. Data i kwota pozostają zgodne z wyciągiem. |
| Operacje cykliczne | API uzupełnia należne operacje m.in. przy otwarciu pulpitu. Gdy wybrany dzień nie występuje w danym miesiącu, wybiera ostatni dzień miesiąca. |

## Kod i testowanie

- [Interfejs](apps/web/src) korzysta z React i TypeScript.
- [API](apps/api/src) korzysta z NestJS. [Model Prisma](apps/api/prisma/schema.prisma) opisuje tabele PostgreSQL.
- [Testy](apps/api/test) uruchamia się przez `npm test` przy zatrzymanym serwerze. Obejmują import, duplikaty, edycję, stronicowanie, dostęp do danych i eksport.
- [Wdrożenie](docs/DEPLOYMENT.md) opisuje różnice między pokazem lokalnym a wcześniejszą konfiguracją w chmurze. Pozostałe dokumenty planistyczne opisują też pomysły spoza obecnego zakresu.
