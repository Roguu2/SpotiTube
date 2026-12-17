import type { Dictionary } from '../index'

/** Main process: tray, taskbar, dialogs, and errors shown in the app. */
export const main: Dictionary = {
  text: {
    // Tray, taskbar and Dock
    'Nothing playing': 'Nic nie gra',
    Play: 'Odtwórz',
    Pause: 'Pauza',
    Next: 'Następny',
    Previous: 'Poprzedni',
    'Show SpotiTube': 'Pokaż SpotiTube',
    Quit: 'Zakończ',
    'SpotiTube could not start': 'Nie udało się uruchomić SpotiTube',

    // Dialogs
    'Save your Recap': 'Zapisz swoje podsumowanie',
    'PNG image': 'Obraz PNG',
    'Choose your companion': 'Wybierz swojego towarzysza',
    Images: 'Obrazy',
    'That image is over 20 MB; pick a smaller one': 'Ten obraz ma ponad 20 MB — wybierz mniejszy',
    'That file is not a PNG, GIF, WebP or JPEG image': 'To nie jest obraz PNG, GIF, WebP ani JPEG',
    'Screen {n}': 'Ekran {n}',

    // Playlists and likes
    'Playlist name cannot be empty': 'Nazwa playlisty nie może być pusta',
    'Playlist not found': 'Nie znaleziono playlisty',
    'Only your own SpotiTube playlists can be edited here': 'Tutaj można edytować tylko własne playlisty SpotiTube',
    '{service} did not respond in time': '{service} nie odpowiedział na czas',
    'your sign-in has expired — reconnect it in Settings': 'logowanie wygasło — połącz konto ponownie w Ustawieniach',
    'it refused (HTTP {status})': 'odmowa (HTTP {status})',
    "couldn't find this song on YouTube": 'nie znaleziono tego utworu na YouTube',

    // Spotify
    'Spotify is not connected': 'Spotify nie jest połączony',
    'Spotify did not return a refresh token': 'Spotify nie zwrócił tokenu odświeżania',
    'Add your Spotify Client ID in Settings before connecting': 'Zanim się połączysz, dodaj w Ustawieniach swój Client ID Spotify',
    'Spotify login timed out': 'Logowanie do Spotify trwało zbyt długo',
    'Connection failed': 'Nie udało się połączyć',
    'You can close this tab and try again from SpotiTube.': 'Możesz zamknąć tę kartę i spróbować ponownie w SpotiTube.',
    'Spotify denied access: {error}': 'Spotify odmówił dostępu: {error}',
    'Invalid Spotify callback': 'Nieprawidłowa odpowiedź od Spotify',
    'Spotify connected': 'Połączono ze Spotify',
    'You can close this tab and return to SpotiTube.': 'Możesz zamknąć tę kartę i wrócić do SpotiTube.',
    'Port {port} is in use; close the app using it and retry': 'Port {port} jest zajęty — zamknij aplikację, która go używa, i spróbuj ponownie',
    'Reconnect Spotify in Settings to let SpotiTube save likes there':
      'Połącz ponownie Spotify w Ustawieniach, żeby SpotiTube mógł zapisywać tam polubienia',
    'Reconnect Spotify in Settings to let SpotiTube add songs to your playlists':
      'Połącz ponownie Spotify w Ustawieniach, żeby SpotiTube mógł dodawać utwory do Twoich playlist',

    // YouTube Music and matching
    "“{name}” isn't on YouTube Music": 'Nie ma „{name}” w YouTube Music',
    "{name} isn't on YouTube Music": 'Nie ma {name} w YouTube Music',
    'No YouTube Music match to base a radio on for “{title}”': 'Brak dopasowania w YouTube Music, na którym można oprzeć radio dla „{title}”',
    'No playable upload for “{title}” ({details})': 'Brak odtwarzalnej wersji „{title}” ({details})',
    'No YouTube Music match for “{title}”': 'Brak dopasowania w YouTube Music dla „{title}”',
    'YouTube did not accept the cookie — copy it again from a signed-in music.youtube.com tab':
      'YouTube nie przyjął cookie — skopiuj je jeszcze raz z karty music.youtube.com, na której jesteś zalogowany',
    'Cookie must contain SAPISID / __Secure-3PAPISID from a signed-in music.youtube.com session':
      'Cookie musi zawierać SAPISID / __Secure-3PAPISID z zalogowanej sesji music.youtube.com',

    // Radio
    'Radio stations are not part of a music library': 'Stacje radiowe nie należą do biblioteki muzycznej',
    'Radio stations have no similar tracks': 'Stacje radiowe nie mają podobnych utworów',
    'Radio Browser returned no stations': 'Radio Browser nie zwrócił żadnych stacji',
    'Unknown radio station': 'Nieznana stacja radiowa',
    'This station is no longer in the directory': 'Tej stacji nie ma już w katalogu',
    'This station only streams in HLS, which SpotiTube cannot play': 'Ta stacja nadaje tylko w HLS, którego SpotiTube nie odtwarza',
    "The station's playlist has no stream in it": 'Playlista stacji nie zawiera żadnego strumienia',
    "This station points at an address on your own network, which SpotiTube won't connect to":
      'Ta stacja wskazuje na adres w Twojej sieci lokalnej, z którym SpotiTube się nie połączy',
    'Unsupported stream address': 'Nieobsługiwany adres strumienia',
    'The station redirects too many times': 'Stacja przekierowuje zbyt wiele razy',
    'The station answered HTTP {status}': 'Stacja odpowiedziała kodem HTTP {status}',
    "The station isn't sending anything": 'Stacja nic nie wysyła',

    // yt-dlp
    'Use the full path to yt-dlp, e.g. {example}': 'Podaj pełną ścieżkę do yt-dlp, np. {example}',
    'That file is not yt-dlp (its name should start with “yt-dlp”)': 'To nie jest yt-dlp (nazwa pliku powinna zaczynać się od „yt-dlp”)',
    'No file at {path}': 'Brak pliku: {path}',
    'yt-dlp path in Settings: {problem}': 'Ścieżka yt-dlp w Ustawieniach: {problem}',
    'yt-dlp not found; install it or set its path in Settings': 'Nie znaleziono yt-dlp — zainstaluj go albo podaj ścieżkę w Ustawieniach',
    'yt-dlp not found ({binary}); install it or set its path in Settings':
      'Nie znaleziono yt-dlp ({binary}) — zainstaluj go albo podaj ścieżkę w Ustawieniach',
    'yt-dlp failed: {reason}': 'Błąd yt-dlp: {reason}',
    'yt-dlp returned no audio URL': 'yt-dlp nie zwrócił adresu audio',

    // Updates
    'The update server could not be reached (releases may be private or not published yet)':
      'Nie udało się połączyć z serwerem aktualizacji (wydania mogą być prywatne albo jeszcze nieopublikowane)',
    'This build is not code-signed, so macOS cannot install updates automatically — download the new version manually':
      'Ta wersja nie jest podpisana, więc macOS nie zainstaluje aktualizacji automatycznie — pobierz nową wersję ręcznie',
    "GitHub isn't responding right now — SpotiTube will try again in a few minutes":
      'GitHub teraz nie odpowiada — SpotiTube spróbuje ponownie za kilka minut',
    'No connection to the update server': 'Brak połączenia z serwerem aktualizacji',

    // Links & playlist backup
    'Track not found on Spotify': 'Nie znaleziono tego utworu na Spotify',
    'Unrecognized Spotify or YouTube link': 'Nierozpoznany link ze Spotify lub YouTube',
    'Connect Spotify in Settings to open Spotify links': 'Połącz Spotify w Ustawieniach, aby otwierać linki ze Spotify',
    'That file is not a valid SpotiTube playlist backup': 'Ten plik nie jest prawidłową kopią zapasową playlist SpotiTube',
    'No playlists found in that backup file': 'W tym pliku kopii zapasowej nie znaleziono żadnych playlist',
    'No playlists to export': 'Brak playlist do wyeksportowania',
    'Export playlists': 'Eksportuj playlisty',
    'Import playlists': 'Importuj playlisty',
    'That backup file is too large (over 20 MB)': 'Ten plik kopii zapasowej jest za duży (ponad 20 MB)',
    'Could not read that Spotify link — make sure the playlist is public':
      'Nie udało się odczytać tego linku ze Spotify — upewnij się, że playlista jest publiczna',
    'That Spotify playlist or track was not found (it may be private)':
      'Nie znaleziono tej playlisty ani utworu ze Spotify (może być prywatna)',
    'That Spotify playlist is empty or private': 'Ta playlista ze Spotify jest pusta lub prywatna',
    'Spotify returned HTTP {status}': 'Spotify odpowiedział kodem HTTP {status}',
    'No tracks found in that CSV file': 'W tym pliku CSV nie znaleziono żadnych utworów',
    'That CSV file is missing a “Track Name” column': 'W tym pliku CSV brakuje kolumny „Track Name”'
  },
  plural: {}
}
