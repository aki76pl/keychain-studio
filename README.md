# 3D Keychain Studio

Polski edytor breloków FDM z podglądem WebGL 2. Projekty są przetwarzane na urządzeniu. Edytor, modele i rendery nie wymagają konta ani serwera obliczeniowego.

## Uruchomienie kodu źródłowego

1. Zainstaluj Node.js 22.12 lub nowszą obsługiwaną wersję LTS i npm.
2. Otwórz terminal w katalogu z `package.json`.
3. Uruchom `npm install`, a następnie `npm run dev`.
4. Otwórz adres wyświetlony przez Vite. Uruchom `npm run build` do kompilacji produkcyjnej i `npm run preview` do lokalnej weryfikacji.
5. Opcjonalnie uruchom `node scripts/single-file.mjs` po kompilacji i utworzeniu katalogu `release`, aby przygotować samodzielny HTML.

Edytor działa w nowoczesnych przeglądarkach z WebGL 2. Podstawowe fonty korzystają z krojów zainstalowanych w systemie. Własny TTF lub OTF zapisuje się w projekcie i daje powtarzalny wygląd na innych komputerach.

## Wgranie na hosting lub osadzenie w WordPressie

Rozpakuj wersję WWW. Wgraj zawartość folderu `www` na hosting, np. do katalogu `breloki`, zachowując podkatalog `assets`. Otwórz adres `https://twoja-domena.pl/breloki/`. Hosting statyczny wystarczy.

W WordPressie możesz wstawić poniższy kod jako blok **Własny HTML**. Wstaw adres podkatalogu z poprzedniego kroku.

```html
<iframe
  src="/breloki/"
  title="3D Keychain Studio – generator breloków"
  style="display:block;width:100%;height:850px;min-height:70vh;border:0"
  allow="fullscreen"
  loading="lazy">
</iframe>
```

Plik `Keychain_Studio_Offline.html` można otworzyć bezpośrednio w przeglądarce i bez lokalnego serwera. Import PDF w wydaniu WWW oraz w samodzielnym HTML ładuje PDF.js z CDN. Aplikacja macOS używa lokalnego PDFKit. Import PDF obejmuje pierwszą stronę, a import logo przekształca je w jednokolorową maskę, nad którą można pracować za pomocą progu jasności i odwrócenia maski. Obraz powinien mieć jednolite albo przezroczyste tło.

## Instalacja macOS

Otwórz lokalny pakiet `Keychain_Studio_1.2.2_AppleSilicon_Unsigned.pkg` i przejdź przez Instalator macOS. Aplikacja pojawi się w katalogu **Aplikacje** pod nazwą **3D Keychain Studio**. Pakiet zawiera wersję ARM64 dla macOS 13 lub nowszego, w tym Apple M5. Aplikacja ma podpis ad hoc. Dystrybucyjny pakiet Developer ID i notaryzacja wymagają certyfikatu Apple. Aplikacja uruchamia edytor bez serwera i zapamiętuje ostatni projekt.

Aby skompilować pakiet samodzielnie na Apple Silicon, zainstaluj narzędzia Xcode Command Line Tools, Python 3 i wykonaj `npm run package:mac`. Wynik znajdziesz w `release`. Aby podpisać aplikację i instalator własnymi tożsamościami z Pęku kluczy, ustaw `APP_SIGN_IDENTITY` (Developer ID Application) i `INSTALLER_SIGN_IDENTITY` (Developer ID Installer) przed zbudowaniem pakietu.

## Przygotowanie do druku

- Ustawienia startowe to dysza **0,4 mm**, warstwa **0,2 mm**, baza **3 mm**, wypukłość tekstu **1,2 mm**, średnica oczka **4,5 mm** i ścianka **2,5 mm**.
- STL używa milimetrów i podstawy w Z = 0. Eksport sprawdza, czy krawędzie i wierzchołki tworzą powierzchnię zamkniętą oraz czy powierzchnia ma jeden spójny komponent. Napis przelotowy dostaje mostki szablonowe tam, gdzie wewnętrzne pola znaków da się połączyć z bazą.
- 3MF przenosi paletę i do czterech części materiałowych. Po imporcie przypisz filamenty do części w slicerze. STL zapisuje samą geometrię, więc kolory z podglądu można uzyskać w druku przez zmianę filamentu lub malowanie w slicerze.
- Przy domyślnej bazie 3 mm pierwsza warstwa wypukłości ma numer 16 w numeracji od 1. Na podglądzie ścieżek w slicerze sprawdź wysokość pierwszej warstwy i położenie pauzy. Warstwa zmiany koloru ma sens wtedy, gdy wypukłości są nad bazą. Wkładki równe z powierzchnią mogą wymagać zmiany filamentu w obrębie jednej warstwy.
- Wymiary i masa są liczone z siatki. Szacunek masy PLA zakłada pełne wypełnienie, a drobne detale zależą od rozdzielczości konturu XY **0,14 mm przed skalowaniem** i ustawień slicera. Ostrzeżenia dotyczące dyszy i oczka pomagają znaleźć cienkie elementy. Zweryfikuj ścieżki dla swojego modelu przed drukiem.

## Gdzie rozwijać projekt

| Zmiana | Plik |
|---|---|
| Dodanie kształtu | `src/project.js`, `src/raster.js` (funkcja `bodyPath`) i `src/icons.js` |
| Szablon, piktogram, kolor | `src/project.js` |
| Obliczenia maski, tekstu i logo | `src/raster.js`, `src/import.js` |
| Przekroje, mostki i walidacja siatki | `src/mesh.js`, `src/mesh.worker.js` |
| Podgląd, kamery i renderowanie | `src/scene.js` |
| STL, 3MF i PDF | `src/export.js` |
| Ustawienia inspektora i interfejs | `src/inspector.js`, `src/main.js`, `src/style.css` |
| Aplikacja macOS i instalator | `mac/App.swift`, `mac/Info.plist`, `mac/package.sh` |

## Produkcja seryjna w 1.1.0

1. Przygotuj projekt bazowy. W **Szablony → Szablony firmowe** możesz zachować jego ustawienia i grafikę lokalnie.
2. Otwórz **Produkcja seryjna** na górnym pasku. Wklej jeden napis na wiersz lub wczytaj CSV z nagłówkami `przód;spód;nazwa`. Kolumna `nazwa` jest opcjonalna. Brak kolumny zachowuje zawartość tej strony z projektu bazowego. Puste pole w istniejącej kolumnie czyści jej napis.
3. Wybierz stół i odstęp. Eksport tworzy 3MF dla każdego stołu. Przy kilku stołach lub uwagach pliki trafiają do ZIP. Nieprawidłowa geometria jest pomijana i opisana w `uwagi.txt`. Ostrzeżenia o cienkich detalach wymagają sprawdzenia w slicerze.
4. **Grafika → Dopasuj napisy do wymiarów bazy** zmniejsza tekst przodu i spodu niezależnie. W serii dopasowanie jest automatyczne.
5. **Baza → Obrys SVG** tworzy bazę z widocznej sylwetki na przezroczystym tle. Margines powiększa obrys przy zachowaniu zadanej obwiedni. Rozłączone elementy SVG trzeba połączyć albo zwiększyć margines. **Oczko → Położenie oczka** służy do zmiany mocowania względem obrysu.
6. Przyciski **Przód / Spód** ustawiają kamerę na wprost i pokazują prowadnice. Wybierz napis, grafikę lub oczko i przeciągnij je w obszarze modelu. Obrót widoku wraca po wybraniu przycisku kamery na dolnym pasku.

Aby wczytać wcześniej zapisany plik .keychain, użyj przycisku **Otwórz projekt** na dole inspektora.

## Numeracja i warstwy w 1.2.0

W **Produkcja seryjna → Numeracja i liczba kopii** wpisz osobno prefiks, pierwszy i ostatni numer, liczbę kopii i stronę. Utwórz numerację, a następnie wyeksportuj stoły 3MF.

W **Grafika → Warstwy detali** dodaj napisy lub grafiki i ustaw ich stronę, rozmiar, pozycję, obrót oraz kolor. Dodatkowe warstwy są wkładkami licującymi z powierzchnią. Dla nieregularnej grafiki użyj przezroczystego tła. Kolory wkładek zachowuje format 3MF.

## Obrys napisu

Wybierz **Baza → Obrys napisu**. Baza podąża za literami z napisu głównego i opcjonalnej drugiej linii. **Margines wokół liter** dodaje materiał, a rozmiar breloka wynika z istniejących ustawień liter i skali. Oczko można przesunąć w zakładce **Oczko**.

Opcja **Oczko → Prawo** przenosi mocowanie na prawą stronę. Lista krojów korzysta z czcionek dostępnych w systemie. Możesz też wczytać własny plik czcionki.
