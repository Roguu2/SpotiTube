import type { Dictionary } from '../index'

/** Settings window, store toasts and source labels. */
export const settings: Dictionary = {
  text: {
    // parts.tsx
    'Copy {label}': 'Kopiuj: {label}',
    Copied: 'Skopiowano',
    Copy: 'Kopiuj',
    'Something not working?': 'Coś nie działa?',
    'Connected · {name}': 'Połączono · {name}',
    Connected: 'Połączono',
    'Not connected': 'Nie połączono',

    // SettingsModal.tsx
    Settings: 'Ustawienia',
    'Accounts, playback and how the app behaves': 'Konta, odtwarzanie i działanie aplikacji',
    'Settings sections': 'Sekcje ustawień',
    Accounts: 'Konta',
    'Connect Spotify and YouTube Music to bring in your own playlists and liked songs.':
      'Połącz Spotify i YouTube Music, żeby mieć tu swoje playlisty i polubione utwory.',
    Playback: 'Odtwarzanie',
    'What plays next and how songs start and stop.': 'Co gra dalej i jak utwory się zaczynają i kończą.',
    'App & window': 'Aplikacja i okno',
    'How SpotiTube starts, closes and shows itself on your computer.': 'Jak SpotiTube uruchamia się, zamyka i pokazuje na Twoim komputerze.',
    'Storage & privacy': 'Dane i prywatność',
    'What SpotiTube keeps on this computer, and clearing it.': 'Co SpotiTube przechowuje na tym komputerze i jak to wyczyścić.',
    Updates: 'Aktualizacje',
    'New versions of SpotiTube.': 'Nowe wersje SpotiTube.',
    Advanced: 'Zaawansowane',
    'Rarely needed options for troubleshooting playback.': 'Rzadko potrzebne opcje do rozwiązywania problemów z odtwarzaniem.',

    // AccountsTab.tsx
    "Your Spotify sign-in and YouTube cookie are stored encrypted with your computer's keychain and are only ever sent to Spotify and YouTube.":
      'Twoje logowanie do Spotify i cookie YouTube są zaszyfrowane pękiem kluczy Twojego komputera i trafiają wyłącznie do Spotify i YouTube.',
    'Your Spotify library is in SpotiTube': 'Twoja biblioteka Spotify jest w SpotiTube',
    'Your playlists and liked songs show up in the library and play through YouTube.':
      'Twoje playlisty i polubione utwory są w bibliotece i grają przez YouTube.',
    Disconnect: 'Rozłącz',
    'Spotify asks every app to have its own free developer key (a {clientId}). It takes about two minutes, once:':
      'Spotify wymaga, żeby każda aplikacja miała własny darmowy klucz deweloperski ({clientId}). Zajmie to około dwóch minut, tylko raz:',
    'Open the Spotify Developer Dashboard and sign in with your Spotify account.':
      'Otwórz Spotify Developer Dashboard i zaloguj się swoim kontem Spotify.',
    'Open the dashboard': 'Otwórz dashboard',
    'Click {createApp}. Give it any name and description, for example “SpotiTube”.':
      'Kliknij {createApp}. Wpisz dowolną nazwę i opis, na przykład „SpotiTube”.',
    'Under {redirectUris}, paste this address and click {add}:': 'W polu {redirectUris} wklej ten adres i kliknij {add}:',
    'redirect URI': 'adres przekierowania',
    'Under {question} tick {webApi}, accept the terms and click {save}.':
      'W sekcji {question} zaznacz {webApi}, zaakceptuj warunki i kliknij {save}.',
    "Open the app's {settings}, copy its {clientId} and paste it here. (You don't need the Client secret.)":
      'Otwórz {settings} aplikacji, skopiuj jej {clientId} i wklej tutaj. (Client secret nie jest potrzebny).',
    'Client ID, e.g. {example}': 'Client ID, np. {example}',
    'A Client ID is 32 letters and digits. Check you copied all of it, and not the Client secret.':
      'Client ID ma 32 litery i cyfry. Sprawdź, czy skopiowano całość i czy to nie Client secret.',
    'Connect, then click {agree} in the browser window that opens.': 'Połącz, a potem kliknij {agree} w oknie przeglądarki, które się otworzy.',
    'Waiting for your browser…': 'Czekam na przeglądarkę…',
    'Connect Spotify': 'Połącz Spotify',
    "The address in step 3 must match exactly, including {host} and the port. Open your app's Settings in the dashboard, check {redirectUris} and save again.":
      'Adres z kroku 3 musi się zgadzać co do znaku, łącznie z {host} i portem. Otwórz Settings aplikacji w dashboardzie, sprawdź {redirectUris} i zapisz ponownie.',
    "A new Spotify app only lets in the account that created it. To use it with another Spotify account, add that account's e-mail under {userManagement} in the app's settings.":
      'Nowa aplikacja Spotify wpuszcza tylko konto, które ją utworzyło. Żeby używać jej z innym kontem Spotify, dodaj e-mail tego konta w {userManagement} w ustawieniach aplikacji.',
    'The browser opened but nothing happened': 'Przeglądarka się otworzyła, ale nic się nie stało',
    'Finish signing in there and click Agree; SpotiTube connects as soon as the browser shows that you can close the tab. If you closed it, click Connect again.':
      'Dokończ tam logowanie i kliknij Agree; SpotiTube połączy się, gdy tylko przeglądarka pokaże, że możesz zamknąć kartę. Jeśli ją zamknięto, kliknij Połącz jeszcze raz.',
    "Removes the saved cookie from this computer. Your YouTube Music account isn't changed.":
      'Usuwa zapisane cookie z tego komputera. Twoje konto YouTube Music się nie zmienia.',
    "Search and playback already work without signing in. Connecting brings in your YouTube Music playlists and liked songs, and lets you sync SpotiTube playlists. YouTube has no developer key for this, so SpotiTube signs in with a browser cookie. Take it from a private window: YouTube keeps renewing the cookies of a session that's open in a browser, which would soon disconnect SpotiTube, but a private window you close is never opened again.":
      'Wyszukiwanie i odtwarzanie działają bez logowania. Po połączeniu zobaczysz swoje playlisty i polubione utwory z YouTube Music i zsynchronizujesz playlisty SpotiTube. YouTube nie daje do tego klucza deweloperskiego, więc SpotiTube loguje się cookie z przeglądarki. Weź je z okna prywatnego: YouTube ciągle odnawia cookie sesji otwartej w przeglądarce, co szybko rozłączyłoby SpotiTube, a zamknięte okno prywatne nigdy już się nie otworzy.',
    'Open a private window: {chromeKeys} in Chrome or Edge, {firefoxKeys} in Firefox (on a Mac, {cmd} instead of {ctrl}). Go to YouTube Music there and sign in.':
      'Otwórz okno prywatne: {chromeKeys} w Chrome lub Edge, {firefoxKeys} w Firefoksie (na Macu {cmd} zamiast {ctrl}). Wejdź tam na YouTube Music i zaloguj się.',
    'YouTube Music address': 'adres YouTube Music',
    'Press {f12} (or {winKeys}; on a Mac {macKeys}) and open the {network} tab.':
      'Naciśnij {f12} (albo {winKeys}; na Macu {macKeys}) i otwórz kartę {network}.',
    'Type {browse} in the filter box, then click {library} in YouTube Music so a request shows up in the list.':
      'Wpisz {browse} w polu filtra, a potem kliknij {library} w YouTube Music, żeby na liście pojawiło się żądanie.',
    'Click the {browse} request. Under {headers} → {requestHeaders}, find {cookie}, right-click its value and choose {copyValue}. In Firefox, switch on {raw} and copy the whole line that starts with {cookieLine}.':
      'Kliknij żądanie {browse}. W {headers} → {requestHeaders} znajdź {cookie}, kliknij jego wartość prawym przyciskiem i wybierz {copyValue}. W Firefoksie włącz {raw} i skopiuj całą linię zaczynającą się od {cookieLine}.',
    'Paste it here and connect:': 'Wklej je tutaj i połącz:',
    'YouTube Music cookie': 'Cookie YouTube Music',
    "This doesn't look like the whole cookie: it should contain {sapisid}. Copy the cookie header's full value.":
      'To nie wygląda na całe cookie: powinno zawierać {sapisid}. Skopiuj pełną wartość nagłówka cookie.',
    'Checking…': 'Sprawdzam…',
    'Connect YouTube Music': 'Połącz YouTube Music',
    'Once it says {connected}, close the private window. {dontSignOut} there: signing out ends the session and SpotiTube with it, while just closing the window keeps it working.':
      'Gdy pojawi się {connected}, zamknij okno prywatne. {dontSignOut}: wylogowanie kończy sesję, a z nią SpotiTube, a samo zamknięcie okna zostawia wszystko działające.',
    "Don't sign out": 'Nie wylogowuj się tam',
    'The cookie works like a password to your YouTube account: never share it with anyone. SpotiTube keeps it encrypted on this computer and only sends it to YouTube.':
      'Cookie działa jak hasło do Twojego konta YouTube: nigdy nikomu go nie udostępniaj. SpotiTube trzyma je zaszyfrowane na tym komputerze i wysyła tylko do YouTube.',
    '“YouTube did not accept the cookie”': '„YouTube nie przyjął cookie”',
    'Make sure you copied the value from a signed-in tab, in one piece, and that it contains SAPISID=. Then try again with a freshly copied cookie.':
      'Upewnij się, że wartość pochodzi z zalogowanej karty, jest w jednym kawałku i zawiera SAPISID=. Potem spróbuj ponownie ze świeżo skopiowanym cookie.',
    'It worked, but stopped after a while': 'Działało, ale po jakimś czasie przestało',
    'The session behind the cookie ended. That happens when it stays open in a browser (YouTube renews its cookies), when you sign out of it, or when it is removed from your Google account’s device list or you change your password. Go through the steps again in a new private window and close it afterwards without signing out.':
      'Sesja stojąca za cookie wygasła. Dzieje się tak, gdy zostaje otwarta w przeglądarce (YouTube odnawia jej cookie), gdy się z niej wylogujesz, gdy usuniesz ją z listy urządzeń konta Google albo zmienisz hasło. Przejdź kroki jeszcze raz w nowym oknie prywatnym i zamknij je potem bez wylogowywania.',
    'A new device showed up in my Google account': 'Na moim koncie Google pojawiło się nowe urządzenie',
    'That is the private window’s sign-in, which SpotiTube now uses. Removing it from the device list disconnects SpotiTube.':
      'To logowanie z okna prywatnego, którego teraz używa SpotiTube. Usunięcie go z listy urządzeń rozłączy SpotiTube.',
    "I can't find the browse request": 'Nie mogę znaleźć żądania browse',
    'Keep the Network tab open while you click around YouTube Music (Library, Home); requests only appear while DevTools is open. Clearing the filter box shows every request.':
      'Trzymaj otwartą kartę Network, klikając po YouTube Music (Biblioteka, Główna); żądania pojawiają się tylko przy otwartych DevTools. Wyczyszczenie pola filtra pokaże wszystkie żądania.',
    'Sync playlists with this account': 'Synchronizuj playlisty z tym kontem',
    'Your SpotiTube playlists (and Liked songs) are kept as private playlists in this YouTube Music account, so every computer signed in to it, and the YouTube Music app, has them. Changes on any side are merged.':
      'Twoje playlisty SpotiTube (i Polubione utwory) są trzymane jako prywatne playlisty na tym koncie YouTube Music, więc ma je każdy komputer na nim zalogowany i aplikacja YouTube Music. Zmiany z każdej strony są łączone.',
    'Sync problem': 'Problem z synchronizacją',
    'Syncing…': 'Synchronizuję…',
    'In sync': 'Zsynchronizowano',
    'last synced {when}': 'ostatnia synchronizacja: {when}',
    'Sync now': 'Synchronizuj teraz',
    never: 'nigdy',
    'just now': 'przed chwilą',
    '{n} min ago': '{n} min temu',
    '{n} h ago': '{n} godz. temu',
    '{n} d ago': '{n} dni temu',
    Library: 'Biblioteka',

    // AdvancedTab.tsx
    'Playback fallback': 'Awaryjne odtwarzanie',
    'yt-dlp (optional)': 'yt-dlp (opcjonalnie)',
    'If YouTube refuses every other way to stream a song, SpotiTube can ask the yt-dlp tool instead. Leave this empty to use yt-dlp from your PATH, or give the full path to the program.':
      'Jeśli YouTube odmówi każdego innego sposobu streamowania utworu, SpotiTube może poprosić o pomoc narzędzie yt-dlp. Zostaw puste, żeby użyć yt-dlp z PATH, albo podaj pełną ścieżkę do programu.',
    'yt-dlp path': 'Ścieżka do yt-dlp',

    // AppTab.tsx
    'Same as system': 'Jak w systemie',
    Language: 'Język',
    'The language SpotiTube is shown in. The window reloads to switch.': 'Język, w którym wyświetla się SpotiTube. Po zmianie okno się przeładuje.',
    'Open at login': 'Otwieraj po zalogowaniu',
    'Start with Windows': 'Uruchamiaj z Windowsem',
    'Open SpotiTube automatically when you sign in to your computer.': 'Otwieraj SpotiTube automatycznie, gdy logujesz się do komputera.',
    'Starting and closing': 'Uruchamianie i zamykanie',
    'Keep playing when the window is closed': 'Graj dalej po zamknięciu okna',
    'Closing the window hides SpotiTube in the system tray and the music goes on. Quit it from the tray icon.':
      'Zamknięcie okna chowa SpotiTube do zasobnika systemowego, a muzyka gra dalej. Zakończ aplikację z ikony w zasobniku.',
    'Letting you know': 'Powiadomienia',
    'Song notifications': 'Powiadomienia o utworach',
    'A quiet system notification with the cover when a new song starts while SpotiTube is in the background.':
      'Dyskretne powiadomienie systemowe z okładką, gdy zaczyna się nowy utwór, a SpotiTube działa w tle.',
    "Show what you're playing on Discord": 'Pokazuj na Discordzie, czego słuchasz',
    'Your Discord profile shows the song while it plays. Discord has to be running on this computer.':
      'Twój profil na Discordzie pokazuje utwór, gdy gra. Discord musi być uruchomiony na tym komputerze.',
    'Under your name on Discord': 'Pod nickiem na Discordzie',
    'What appears next to the music note in server member lists.': 'Co wyświetla się obok nutki na liście użytkowników.',
    Song: 'Utwór',
    'Not available in this build yet.': 'W tej wersji jeszcze niedostępne.',
    'Show sample playlists': 'Pokazuj przykładowe playlisty',
    'Until an account is connected, show a few example Spotify and YouTube Music playlists to try things out.':
      'Dopóki nie połączysz konta, pokazuj kilka przykładowych playlist ze Spotify i YouTube Music do wypróbowania.',

    // PlaybackTab.tsx
    Both: 'Oba',
    'Spotify only': 'Tylko Spotify',
    'YouTube only': 'Tylko YouTube',
    'What plays': 'Co gra',
    'Autoplay similar songs': 'Autoodtwarzanie podobnych utworów',
    'When your queue runs out, keep going with songs like the last one. Your own queue always plays first.':
      'Gdy kolejka się skończy, graj dalej utwory podobne do ostatniego. Twoja kolejka zawsze gra pierwsza.',
    'Resume where you left off': 'Wznawiaj tam, gdzie skończono',
    'When SpotiTube opens, bring back your queue and the song you were on, paused at the same moment.':
      'Po otwarciu SpotiTube przywróć kolejkę i utwór, którego słuchano, zatrzymany w tym samym miejscu.',
    'Your library': 'Twoja biblioteka',
    'Hearts go to': 'Serduszka trafiają do',
    "The playlist a song lands in when you tap ♥: one of yours, or one in your Spotify or YouTube Music account. A song that playlist can't take (a YouTube song in a Spotify playlist) goes to Liked songs. Spotify connected before 0.20? Reconnect it once to allow this.":
      'Playlista, do której trafia utwór po kliknięciu ♥: jedna z Twoich albo z konta Spotify lub YouTube Music. Utwór, którego ta playlista nie przyjmie (utwór z YouTube na playliście Spotify), trafia do Polubionych utworów. Spotify połączone przed wersją 0.20? Połącz je raz ponownie, żeby to umożliwić.',
    'Liked songs': 'Polubione utwory',
    'Search shows': 'Wyszukiwanie pokazuje',
    "Hide the results from the service you don't use.": 'Ukryj wyniki z serwisu, którego nie używasz.',
    Sound: 'Dźwięk',
    'Smooth fades': 'Płynne wyciszanie',
    'Fade the music in and out briefly when you skip, pause or resume, instead of cutting it off.':
      'Krótko wyciszaj i podgłaśniaj muzykę przy przewijaniu, pauzie i wznowieniu, zamiast ucinać ją od razu.',
    "Play a stand-in when a song can't be found": 'Graj zastępstwo, gdy utworu nie da się znaleźć',
    'If no version of a song can be streamed (for example offline), play a short generated preview instead of skipping it.':
      'Jeśli żadnej wersji utworu nie da się streamować (np. offline), zagraj krótki wygenerowany podgląd zamiast go pomijać.',

    // StorageTab.tsx
    'Nothing saved yet.': 'Nic jeszcze nie zapisano.',
    'SpotiTube keeps the last {plays} plays from up to {months} months; older ones are removed on their own.':
      'SpotiTube przechowuje do {plays} ostatnich odtworzeń z maks. {months} mies.; starsze usuwają się same.',
    'On this computer': 'Na tym komputerze',
    'Listening history': 'Historia słuchania',
    Clear: 'Wyczyść',
    'Clear listening history?': 'Wyczyścić historię słuchania?',
    'Clear history': 'Wyczyść historię',
    Cache: 'Pamięć podręczna',
    'Player files and covers: {used} of at most {limit}. Clearing it is safe; it fills up again as you listen.':
      'Pliki odtwarzacza i okładki: {used} z maks. {limit}. Wyczyszczenie jest bezpieczne; zapełni się znowu podczas słuchania.',
    "SpotiTube has no account or server of its own. Your history, playlists and settings stay on this computer; sign-ins and cookies are encrypted with your computer's keychain and only sent to Spotify and YouTube.":
      'SpotiTube nie ma własnych kont ani serwera. Twoja historia, playlisty i ustawienia zostają na tym komputerze; logowania i cookie są zaszyfrowane pękiem kluczy komputera i trafiają tylko do Spotify i YouTube.',

    // UpdatesTab.tsx
    'Not checked yet': 'Jeszcze nie sprawdzono',
    'Checking for updates…': 'Szukam aktualizacji…',
    'Version {version} is available': 'Dostępna jest wersja {version}',
    'You have the latest version': 'Masz najnowszą wersję',
    'Downloading {version}… {percent}%': 'Pobieranie {version}… {percent}%',
    'Version {version} is ready to install': 'Wersja {version} jest gotowa do instalacji',
    'Update check failed': 'Nie udało się sprawdzić aktualizacji',
    'Updates are only available in installed builds': 'Aktualizacje są dostępne tylko w zainstalowanej wersji',
    'Restart to update': 'Uruchom ponownie, by zaktualizować',
    Download: 'Pobierz',
    'Check for updates': 'Sprawdź aktualizacje',
    'Download the latest version manually': 'Pobierz najnowszą wersję ręcznie',
    'Automatic updates': 'Automatyczne aktualizacje',
    'Check for new versions in the background and download them; they install the next time SpotiTube restarts.':
      'Sprawdzaj nowe wersje w tle i pobieraj je; zainstalują się przy następnym uruchomieniu SpotiTube.',

    // Stores: toasts and play-context labels
    'Liked Songs': 'Polubione utwory',
    'Liked Music': 'Polubione',
    'Liked in SpotiTube, but {service} said: {error}': 'Polubiono w SpotiTube, ale {service} odpowiada: {error}',
    'Unliked in SpotiTube, but {service} said: {error}': 'Usunięto polubienie w SpotiTube, ale {service} odpowiada: {error}',
    'Added to {name} and {service}': 'Dodano do „{name}” i do {service}',
    'Removed from {name} and {service}': 'Usunięto z „{name}” i z {service}',
    'Added to {name}': 'Dodano do „{name}”',
    'Removed from {name}': 'Usunięto z „{name}”',
    "Couldn't update {name}: {error}": 'Nie udało się zaktualizować „{name}”: {error}',
    'Search failed: {error}': 'Wyszukiwanie nie powiodło się: {error}',
    'Created “{name}”': 'Utworzono „{name}”',
    'Playlist deleted': 'Usunięto playlistę',
    'Added “{title}” to {name}': 'Dodano „{title}” do „{name}”',
    'Already in {name}': 'Już jest w „{name}”',
    'the playlist': 'playlisty',
    'Removed “{title}” from {name}': 'Usunięto „{title}” z „{name}”',
    "Couldn't load moods and genres: {error}": 'Nie udało się wczytać nastrojów i gatunków: {error}',
    '“{name}” is empty right now — try another one': '„{name}” jest teraz pusta — spróbuj innej',
    "Couldn't play “{name}”: {error}": 'Nie udało się odtworzyć „{name}”: {error}',
    'No playlists for {category} right now': 'Brak playlist dla kategorii „{category}”',
    "Couldn't find something to play: {error}": 'Nie udało się znaleźć niczego do zagrania: {error}',
    "Couldn't save “{name}”: {error}": 'Nie udało się zapisać „{name}”: {error}',
    'Could not load listening history: {error}': 'Nie udało się wczytać historii słuchania: {error}',
    'Listening history cleared': 'Wyczyszczono historię słuchania',
    'Could not clear history: {error}': 'Nie udało się wyczyścić historii: {error}',
    "“{title}” wouldn't play in that version — playing another one": '„{title}” nie chce grać w tej wersji — gram inną',
    'Autoplay · similar to {title}': 'Autoodtwarzanie · podobne do „{title}”',
    'No match found for “{title}” — playing a synthesized preview': 'Nie znaleziono „{title}” — gram syntetyczny podgląd',
    "Can't play “{title}”: {error}": 'Nie można odtworzyć „{title}”: {error}',
    'Reconnecting to “{title}”…': 'Ponowne łączenie z „{title}”…',
    'Stream interrupted — continuing with the YouTube player': 'Stream przerwany — gram dalej w odtwarzaczu YouTube',
    "Can't continue “{title}”: {error}": 'Nie można kontynuować „{title}”: {error}',
    Queue: 'Kolejka',
    '“{title}” plays next': '„{title}” zagra jako następny',
    'Added “{title}” to the queue': 'Dodano „{title}” do kolejki',
    'Removed “{title}” from the queue': 'Usunięto „{title}” z kolejki',
    track: 'utwór',
    'Cleared the queue': 'Wyczyszczono kolejkę',
    'Cleared your queued tracks': 'Usunięto Twoje utwory z kolejki',
    'Live radio · {name}': 'Radio na żywo · {name}',
    'Radio · {title}': 'Radio · {title}',
    'Radio started from “{title}”': 'Włączono radio na podstawie „{title}”',
    "Couldn't find tracks similar to “{title}”": 'Nie znaleziono utworów podobnych do „{title}”',
    'The queue has moved on since then': 'Kolejka zdążyła się zmienić',
    "Couldn't load the radio map: {error}": 'Nie udało się wczytać mapy radia: {error}',
    'Added “{name}” to your stations': 'Dodano „{name}” do Twoich stacji',
    'Removed “{name}” from your stations': 'Usunięto „{name}” z Twoich stacji',
    "Couldn't save the station: {error}": 'Nie udało się zapisać stacji: {error}',
    'Surprise · {place}': 'Niespodzianka · {place}',
    "Couldn't load your Recap: {error}": 'Nie udało się wczytać podsumowania: {error}',
    'Could not load settings: {error}': 'Nie udało się wczytać ustawień: {error}',
    'Could not save settings: {error}': 'Nie udało się zapisać ustawień: {error}',
    '{service} connected as {name}': 'Połączono {service} jako {name}',
    '{service} connected': 'Połączono {service}',
    '{service} disconnected': 'Rozłączono {service}',
    "Couldn't use that picture: {error}": 'Nie udało się użyć tego obrazka: {error}',
    "Couldn't remove the picture: {error}": 'Nie udało się usunąć obrazka: {error}',
    'Playback will stop after this track': 'Odtwarzanie zatrzyma się po tym utworze',
    'Sleep timer: playback paused': 'Wyłącznik czasowy: wstrzymano odtwarzanie',
    'Sleep timer: playback stopped': 'Wyłącznik czasowy: zatrzymano odtwarzanie',
    'SpotiTube {version} is ready — restart to update': 'SpotiTube {version} jest gotowy — uruchom ponownie, by zaktualizować',
    "You're on the latest version ({version})": 'Masz najnowszą wersję ({version})',
    Undo: 'Cofnij',

    // providers/sources.ts
    Mine: 'Moje',
    MY: 'MO',
    Local: 'Lokalne',

    // Playlist backup (StorageTab)
    'Playlist backup': 'Kopia zapasowa playlist',
    'Export or import your playlists': 'Eksportuj lub importuj swoje playlisty',
    'Save your SpotiTube playlists as JSON, or import a SpotiTube backup or Exportify CSV from Spotify.':
      'Zapisz swoje playlisty SpotiTube jako JSON albo zaimportuj kopię zapasową SpotiTube lub plik CSV (Exportify) ze Spotify.',
    Export: 'Eksportuj',
    Import: 'Importuj',
    'Quick import (no account needed)': 'Szybki import (bez logowania)',
    'Import playlists from a link or CSV': 'Importuj playlisty z linku lub pliku CSV',
    'Skip account setup: paste a public Spotify or YouTube Music playlist link (or an Exportify CSV file) to add it straight to your library.':
      'Pomiń konfigurację konta: wklej publiczny link do playlisty ze Spotify lub YouTube Music (albo plik CSV z Exportify), aby dodać ją prosto do biblioteki.'
  },
  plural: {
    '{n} playlists': ['{n} playlista', '{n} playlisty', '{n} playlist'],
    '{n} plays saved.': ['Zapisano {n} odtworzenie.', 'Zapisano {n} odtworzenia.', 'Zapisano {n} odtworzeń.'],
    "All {n} saved plays will be deleted. This can't be undone.": [
      'Zapisane odtworzenie zostanie usunięte. Tego nie da się cofnąć.',
      'Wszystkie {n} zapisane odtworzenia zostaną usunięte. Tego nie da się cofnąć.',
      'Wszystkie {n} zapisanych odtworzeń zostanie usuniętych. Tego nie da się cofnąć.'
    ],
    'Added {n} tracks to {name}': ['Dodano {n} utwór do „{name}”', 'Dodano {n} utwory do „{name}”', 'Dodano {n} utworów do „{name}”'],
    'Removed {n} tracks from {name}': ['Usunięto {n} utwór z „{name}”', 'Usunięto {n} utwory z „{name}”', 'Usunięto {n} utworów z „{name}”'],
    '{n} tracks play next': ['{n} utwór zagra jako następny', '{n} utwory zagrają jako następne', '{n} utworów zagra jako następne'],
    'Added {n} tracks to the queue': ['Dodano {n} utwór do kolejki', 'Dodano {n} utwory do kolejki', 'Dodano {n} utworów do kolejki'],
    'Playback will stop in {n} minutes': [
      'Odtwarzanie zatrzyma się za {n} minutę',
      'Odtwarzanie zatrzyma się za {n} minuty',
      'Odtwarzanie zatrzyma się za {n} minut'
    ],
    'Exported {n} playlists': ['Wyeksportowano {n} playlistę', 'Wyeksportowano {n} playlisty', 'Wyeksportowano {n} playlist'],
    'Imported {n} playlists ({tracks} tracks)': [
      'Zaimportowano {n} playlistę ({tracks} utworów)',
      'Zaimportowano {n} playlisty ({tracks} utworów)',
      'Zaimportowano {n} playlist ({tracks} utworów)'
    ]
  }
}
