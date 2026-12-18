# Bilans. Funkcje i przebieg demonstracji

Bilans służy do prowadzenia domowego budżetu w złotych. Użytkownik może zacząć od wpisania kilku wydatków albo od wczytania wyciągu z banku. W obu przypadkach widzi wspólną historię, saldo rachunków i wykorzystanie limitów.

## Konto i dane

Po rejestracji użytkownik potwierdza adres e-mail. Pierwsze logowanie otwiera pusty pulpit z gotowym zestawem kategorii. W ustawieniach można zmienić imię, nazwisko, adres e-mail oraz hasło. Zmiana adresu wymaga potwierdzenia linkiem. Zmiana hasła w ustawieniach wymaga podania obecnego hasła. Na ekranie logowania można poprosić o link do resetu.

Interfejs React i API NestJS uruchamiają się lokalnie pod adresem [localhost:8080](http://localhost:8080). Firebase Authentication obsługuje konta, a Cloud Firestore przechowuje dane użytkowników. Po zamknięciu programu zapisane dane zostają w bazie. Do pracy z aplikacją potrzebne jest połączenie z internetem. Każdy użytkownik ma własny budżet.

## Codzienna obsługa

| Widok | Co można zrobić | Jak sprawdzić wynik |
| --- | --- | --- |
| Pulpit | Sprawdzić sumę sald, wpływy, wydatki, bilans miesiąca i pięć ostatnich transakcji. | Saldo obejmuje całą historię oraz salda początkowe. Bilans miesiąca to wpływy pomniejszone o wydatki z tego miesiąca. |
| Rachunki | Dodać konto bankowe, gotówkę lub oszczędności. Podać nazwę, opcjonalną instytucję i saldo początkowe. | Na rachunku z saldem 100 zł po zakupie za 12,50 zł zostaje 87,50 zł. |
| Transakcje | Wybrać wpływ albo wydatek, rachunek i wpisać dodatnią kwotę oraz nazwę. Kategoria i notatka są opcjonalne. | Jeden zapis tworzy jeden wpis z bieżącą datą i godziną dodania. Po zmianie kwoty zakupu z 12,50 zł na 15 zł zostaje 85 zł. Usunięcie ręcznego wpisu przywraca 100 zł. |
| Historia w zakładce Transakcje | Przejrzeć wpisy od najnowszych, przejść między stronami i pobrać pełną historię w CSV. | Strona zawiera do 20 wpisów. Ręczne operacje można edytować i usuwać. Dla operacji z banku można zmienić nazwę, notatkę i kategorię. Data, kwota i rachunek pozostają zgodne z importem. |
| Kategorie | Korzystać z 13 grup i 59 podkategorii bazowych, dodawać własne grupy i podkategorie oraz wybierać kolory. | Krzyżyk pozwala usunąć własną pozycję z listy wyboru. W historii pozostaje nazwa. Grupę można usunąć po usunięciu jej podkategorii. |
| Budżet | Wybrać miesiąc, ustawić kwotę dla grupy lub podkategorii, dodać komentarz, zmienić limit lub usunąć go. | Pasek jest zielony poniżej 80%, ostrzegawczy od 80% i czerwony od 100%. Pełne wykorzystanie limitu i jego przekroczenie mają osobne komunikaty. |

Przykładowo przy limicie 500 zł na żywność i 100 zł na nabiał zakup mleka za 8 zł zwiększa wykorzystanie obu limitów o 8 zł. W sumie wydatków objętych planem pojawi się raz. Suma zaplanowanych limitów wyniesie 600 zł, ponieważ aplikacja dodaje kwoty obu planów.

## Import z banku

1. Wybierz rachunek i przeciągnij wyciąg na stronę importu albo wskaż plik z dysku. Bilans obsługuje CSV, tekstowe PDF i HTML z mBanku oraz CSV i tekstowe PDF z Erste. Limit wynosi 3 MB i 500 operacji na plik.
2. Sprawdź podgląd. Program wykorzystuje kategorię z banku i reguły oparte na tytule lub nazwie kontrahenta. Przykładowo dla sklepu Żabka podpowiada „Spożywcze”. Bez dopasowania wybiera „Inne przychody” dla wpływu i „Inne kategorie” dla wydatku.
3. Wyszukaj operację po dacie, kwocie, nazwie, kontrahencie lub kategorii. Kliknij kategorię i wpisz fragment nazwy, aby ją poprawić. Wyszukiwanie zawęża podgląd. Zatwierdzenie obejmuje cały plik.
4. Kliknij „Importuj”. Program sprawdzi plik i operacje na wybranym rachunku. Po zapisie wyświetli liczbę dodanych i pominiętych pozycji. Wpisy z wyciągu nie mają godziny dodania w historii.

Bilans odczytuje plik pobrany przez użytkownika. Nie wymaga podania danych logowania do banku. Plik jest analizowany na komputerze, a po zatwierdzeniu do Firestore trafiają dane operacji i informacje o imporcie. Do testów użyj dołączonych przykładów. Skan PDF bez tekstu oraz układ innego banku mogą nie zostać rozpoznane.

## Pokaz w kilka minut

Na pustym koncie dodaj dwa rachunki z saldem początkowym 0 zł. Wczytaj każdy przykład na osobny rachunek. Pozostaw zaproponowane kategorie.

| Krok | Oczekiwany wynik |
| --- | --- |
| Wczytaj [mBank](../examples/mbank-demo.csv) i wyszukaj „55,50”. | W podglądzie znajdziesz „Prezent”. Po zatwierdzeniu całego pliku będzie 21 wpisów, w tym dwa oddzielne bilety po 5 zł. Saldo wyniesie 2 979,10 zł. |
| Otwórz drugą stronę historii, potem wczytaj ten sam plik na ten sam rachunek. | Na drugiej stronie jest jeden wpis. Kolejny import nie zmienia salda. |
| Wybierz grudzień 2026 i ustaw limit 200 zł dla grupy „Żywność”. | Wydano 203,50 zł. Pasek jest czerwony, przekroczenie wynosi 3,50 zł. |
| Na drugi rachunek wczytaj [Erste](../examples/erste-demo.csv). | Cztery wpisy dają saldo 3 100 zł. Suma sald obu rachunków wynosi 6 079,10 zł. |

Przykładowe dane pochodzą z grudnia 2026 r. W innym miesiącu pulpit może pokazywać zerowe miesięczne wpływy i wydatki mimo dodatniego salda. W budżecie można przełączyć miesiąc.

[Instrukcja uruchomienia](../README.md) · [Opis bazy i zapisu operacji](Firestore.md)
