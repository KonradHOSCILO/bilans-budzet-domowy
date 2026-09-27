# Plan wdrożenia

Aktualizacja: 2026-09-27.

## Wybrany wariant

Aplikację wdrażamy na własnym serwerze z systemem Linux. Całość działa w kontenerach Docker Compose:

1. `web` — frontend React/Vite zbudowany do plików statycznych;
2. `api` — backend NestJS;
3. `postgres` — baza PostgreSQL z trwałym wolumenem;
4. `caddy` — reverse proxy i serwowanie frontendu, jeśli nie użyjemy tunelu Cloudflare.

Cloudflare obsługuje domenę, DNS i ochronę ruchu. Gdy serwer nie ma publicznego adresu IP albo stoi w sieci domowej, użyjemy Cloudflare Tunnel. Kod, historia zmian i instrukcje znajdują się na GitHubie. Po ustabilizowaniu aplikacji można dodać GitHub Actions do automatycznego wdrażania przez SSH.

## Dwa sposoby wystawienia serwera

### Serwer z publicznym adresem IP

- rekord domeny w Cloudflare wskazuje publiczny adres serwera;
- na routerze lub zaporze otwarte są porty 80 i 443;
- Caddy wystawia HTTPS i przekazuje `/api` do backendu;
- PostgreSQL pozostaje dostępny wyłącznie w wewnętrznej sieci Dockera.

### Serwer bez publicznego adresu IP

- `cloudflared` tworzy wychodzący tunel z serwera do Cloudflare;
- nie trzeba przekierowywać portów na routerze;
- domena wskazuje tunel;
- serwer musi być uruchomiony w trakcie prezentacji i testów.

Ostateczny wariant wybierzemy po sprawdzeniu systemu, dostępu SSH, Dockera i rodzaju łącza na posiadanym serwerze.

## Dlaczego nie GitHub Pages

GitHub Pages publikuje statyczne pliki. Może obsłużyć sam frontend, ale nie uruchomi NestJS ani PostgreSQL. Rozdzielenie frontendu na GitHub Pages i API na innym serwerze nie daje korzyści w tym projekcie, a komplikuje konfigurację domeny, CORS i wdrażania.

Źródło: [GitHub Pages — dokumentacja](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages).

## Pozostałe rozważone warianty

### Cloudflare Workers, Pages i D1

Cloudflare ma bezpłatne limity i może hostować całą aplikację, lecz wymagałby zmiany przyjętej architektury. Backend musiałby być dostosowany do środowiska Workers, a PostgreSQL zastąpiony D1 opartym na SQLite. Przetwarzanie przesyłanych plików PDF jest również prostsze w zwykłym kontenerze.

Źródła: [Cloudflare Pages](https://developers.cloudflare.com/pages/) i [Cloudflare D1](https://developers.cloudflare.com/d1/).

### Google Cloud Run

Cloud Run uruchomi kontener backendu i ma bezpłatny limit użycia. Baza danych, rejestr obrazów, budowanie i sieć są jednak rozliczane oraz konfigurowane osobno. Dla aplikacji pokazywanej głównie na obronie oznacza to więcej elementów infrastruktury bez istotnej korzyści.

Źródło: [Google Cloud Run — cennik](https://cloud.google.com/run/pricing).

### VPS w OVHcloud

To wariant zapasowy, gdy własny serwer okaże się niestabilny. Najmniejszy VPS wystarcza do uruchomienia frontendu, API i PostgreSQL dla kilku użytkowników demonstracyjnych. We wrześniu 2026 podstawowy wariant jest oferowany za około 20 zł brutto miesięcznie; cenę trzeba sprawdzić ponownie przed zakupem.

Źródło: [OVHcloud VPS](https://www.ovhcloud.com/pl/vps/).

## Domena i adresy

Najprostszy układ korzysta z jednej domeny:

- `https://budzet.example.pl/` — frontend;
- `https://budzet.example.pl/api/` — backend;
- PostgreSQL — bez publicznego adresu.

Jedna domena upraszcza sesje i eliminuje większość problemów CORS. Tania domena promocyjna jest wystarczająca, ale przed zakupem trzeba sprawdzić cenę odnowienia na kolejny rok.

## Środowiska

- `local` — Docker Compose, lokalny PostgreSQL i syntetyczne dane;
- `production-demo` — stabilna wersja na serwerze, dostępna przez domenę HTTPS.

Sekrety znajdują się w pliku `.env` wyłącznie na serwerze. Repozytorium zawiera `.env.example` z nazwami wymaganych zmiennych. Wolumen PostgreSQL jest objęty kopią, a przed obroną wykonujemy i odtwarzamy testowy `pg_dump`.

Importowane pliki są przechowywane tylko podczas przetwarzania i następnie usuwane. W bazie pozostają znormalizowane transakcje oraz techniczne informacje o imporcie.

## Warunek ukończenia wdrożenia

Nowy użytkownik może wejść na adres HTTPS, utworzyć konto, zaimportować plik bankowy, zatwierdzić transakcje i przejść cały scenariusz zarządzania budżetem. README zawiera instrukcję uruchomienia lokalnego, a na wypadek awarii hostingu dostępna jest sprawdzona wersja lokalna.
