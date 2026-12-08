import { useEffect, useState } from 'react'
import { LoaderCircle, RotateCw } from 'lucide-react'
import type { YtSyncStatus } from '@core/ipc'
import { Button } from '@/components/ui/IconButton'
import { useSettingsStore } from '@/store/useSettingsStore'
import { cx } from '@/lib/format'
import {
  AccountCard,
  CopyField,
  ExternalButton,
  InputHint,
  Key,
  Note,
  Row,
  SettingToggle,
  Step,
  Steps,
  Troubleshooting,
  Ui,
  inputClass
} from './parts'

/* ── Accounts ────────────────────────────────────────────────────────── */

export function AccountsTab() {
  return (
    <>
      <SpotifyAccount />
      <YouTubeMusicAccount />
      <Note>
        Your Spotify sign-in and YouTube cookie are stored encrypted with your computer's keychain and are only ever sent to Spotify and
        YouTube.
      </Note>
    </>
  )
}

const CLIENT_ID = /^[0-9a-f]{32}$/i

function SpotifyAccount() {
  const settings = useSettingsStore((s) => s.settings)
  const auth = useSettingsStore((s) => s.auth)
  const connecting = useSettingsStore((s) => s.connecting)
  const update = useSettingsStore((s) => s.update)
  const connect = useSettingsStore((s) => s.connectSpotify)
  const disconnect = useSettingsStore((s) => s.disconnectSpotify)
  const [clientId, setClientId] = useState(settings?.spotifyClientId ?? '')

  useEffect(() => setClientId(settings?.spotifyClientId ?? ''), [settings?.spotifyClientId])

  const saveClientId = (): void => {
    if (clientId.trim() !== settings?.spotifyClientId) void update({ spotifyClientId: clientId })
  }

  const connected = auth?.spotify.connected ?? false
  const trimmed = clientId.trim()
  const redirectUri = settings?.spotifyRedirectUri ?? ''

  return (
    <AccountCard source="spotify" name="Spotify" connected={connected} displayName={auth?.spotify.displayName}>
      {connected ? (
        <Row label="Your Spotify library is in SpotiTube" description="Your playlists and liked songs show up in the library and play through YouTube.">
          <Button variant="danger" onClick={() => void disconnect()}>
            Disconnect
          </Button>
        </Row>
      ) : (
        <>
          <p className="px-4 pt-4 text-[13px] leading-relaxed text-zinc-400">
            Spotify asks every app to have its own free developer key (a <Ui>Client ID</Ui>). It takes about two minutes, once:
          </p>
          <Steps>
            <Step n={1} title={<>Open the Spotify Developer Dashboard and sign in with your Spotify account.</>}>
              <ExternalButton href="https://developer.spotify.com/dashboard">Open the dashboard</ExternalButton>
            </Step>
            <Step
              n={2}
              title={
                <>
                  Click <Ui>Create app</Ui>. Give it any name and description, for example “SpotiTube”.
                </>
              }
            />
            <Step
              n={3}
              title={
                <>
                  Under <Ui>Redirect URIs</Ui>, paste this address and click <Ui>Add</Ui>:
                </>
              }
            >
              <CopyField value={redirectUri} label="redirect URI" />
            </Step>
            <Step
              n={4}
              title={
                <>
                  Under <Ui>Which API/SDKs are you planning to use?</Ui> tick <Ui>Web API</Ui>, accept the terms and click <Ui>Save</Ui>.
                </>
              }
            />
            <Step
              n={5}
              title={
                <>
                  Open the app's <Ui>Settings</Ui>, copy its <Ui>Client ID</Ui> and paste it here. (You don't need the Client secret.)
                </>
              }
            >
              <input
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                onBlur={saveClientId}
                onKeyDown={(e) => e.key === 'Enter' && saveClientId()}
                spellCheck={false}
                aria-label="Spotify Client ID"
                placeholder="Client ID, e.g. 1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d"
                className={cx(inputClass, 'font-mono')}
              />
              <InputHint show={!!trimmed && !CLIENT_ID.test(trimmed)}>
                A Client ID is 32 letters and digits. Check you copied all of it, and not the Client secret.
              </InputHint>
            </Step>
            <Step n={6} title={<>Connect, then click <Ui>Agree</Ui> in the browser window that opens.</>}>
              <Button
                variant="primary"
                disabled={!trimmed || connecting !== null}
                onClick={() => {
                  saveClientId()
                  void connect()
                }}
              >
                {connecting === 'spotify' && <LoaderCircle size={14} className="animate-spin" />}
                {connecting === 'spotify' ? 'Waiting for your browser…' : 'Connect Spotify'}
              </Button>
            </Step>
          </Steps>
          <Troubleshooting
            items={[
              {
                q: '“INVALID_CLIENT: Invalid redirect URI”',
                a: (
                  <>
                    The address in step 3 must match exactly, including <code className="text-zinc-200">http://127.0.0.1</code> and the port. Open
                    your app's Settings in the dashboard, check <Ui>Redirect URIs</Ui> and save again.
                  </>
                )
              },
              {
                q: '“User not registered in the Developer Dashboard”',
                a: (
                  <>
                    A new Spotify app only lets in the account that created it. To use it with another Spotify account, add that account's
                    e-mail under <Ui>User Management</Ui> in the app's settings.
                  </>
                )
              },
              {
                q: 'The browser opened but nothing happened',
                a: 'Finish signing in there and click Agree; SpotiTube connects as soon as the browser shows that you can close the tab. If you closed it, click Connect again.'
              }
            ]}
          />
        </>
      )}
    </AccountCard>
  )
}

function YouTubeMusicAccount() {
  const auth = useSettingsStore((s) => s.auth)
  const connecting = useSettingsStore((s) => s.connecting)
  const connect = useSettingsStore((s) => s.connectYouTubeMusic)
  const disconnect = useSettingsStore((s) => s.disconnectYouTubeMusic)
  const [cookie, setCookie] = useState('')
  const connected = auth?.ytmusic.connected ?? false
  const pasted = cookie.trim()

  return (
    <AccountCard source="ytmusic" name="YouTube Music" connected={connected} displayName={auth?.ytmusic.displayName}>
      {connected ? (
        <>
          <YtMusicSyncSettings />
          <Row label="Disconnect" description="Removes the saved cookie from this computer. Your YouTube Music account isn't changed.">
            <Button variant="danger" onClick={() => void disconnect()}>
              Disconnect
            </Button>
          </Row>
        </>
      ) : (
        <>
          <p className="px-4 pt-4 text-[13px] leading-relaxed text-zinc-400">
            Search and playback already work without signing in. Connecting brings in your YouTube Music playlists and liked songs, and lets
            you sync SpotiTube playlists. YouTube has no developer key for this, so SpotiTube signs in with a browser cookie. Take it from a
            private window: YouTube keeps renewing the cookies of a session that's open in a browser, which would soon disconnect SpotiTube,
            but a private window you close is never opened again.
          </p>
          <Steps>
            <Step
              n={1}
              title={
                <>
                  Open a private window: <Key>Ctrl</Key> <Key>Shift</Key> <Key>N</Key> in Chrome or Edge, <Key>Ctrl</Key> <Key>Shift</Key>{' '}
                  <Key>P</Key> in Firefox (on a Mac, <Key>⌘</Key> instead of <Key>Ctrl</Key>). Go to YouTube Music there and sign in.
                </>
              }
            >
              <CopyField value="https://music.youtube.com" label="YouTube Music address" />
            </Step>
            <Step
              n={2}
              title={
                <>
                  Press <Key>F12</Key> (or <Key>Ctrl</Key> <Key>Shift</Key> <Key>I</Key>; on a Mac <Key>⌥</Key> <Key>⌘</Key> <Key>I</Key>) and open
                  the <Ui>Network</Ui> tab.
                </>
              }
            />
            <Step
              n={3}
              title={
                <>
                  Type <Ui>browse</Ui> in the filter box, then click <Ui>Library</Ui> in YouTube Music so a request shows up in the list.
                </>
              }
            />
            <Step
              n={4}
              title={
                <>
                  Click the <Ui>browse</Ui> request. Under <Ui>Headers</Ui> → <Ui>Request Headers</Ui>, find <Ui>cookie</Ui>, right-click its value
                  and choose <Ui>Copy value</Ui>. In Firefox, switch on <Ui>Raw</Ui> and copy the whole line that starts with <Ui>Cookie:</Ui>.
                </>
              }
            />
            <Step n={5} title={<>Paste it here and connect:</>}>
              <textarea
                value={cookie}
                onChange={(e) => setCookie(e.target.value)}
                rows={3}
                spellCheck={false}
                aria-label="YouTube Music cookie"
                placeholder="VISITOR_INFO1_LIVE=…; SAPISID=…; __Secure-3PAPISID=…"
                className={cx(inputClass, 'h-auto resize-none py-2 font-mono text-[12px] leading-relaxed')}
              />
              <InputHint show={!!pasted && !/SAPISID=/i.test(pasted)}>
                This doesn't look like the whole cookie: it should contain <code>SAPISID=</code>. Copy the cookie header's full value.
              </InputHint>
              <Button
                variant="primary"
                disabled={!pasted || connecting !== null}
                onClick={() =>
                  void connect(cookie).then((ok) => {
                    if (ok) setCookie('')
                  })
                }
              >
                {connecting === 'ytmusic' && <LoaderCircle size={14} className="animate-spin" />}
                {connecting === 'ytmusic' ? 'Checking…' : 'Connect YouTube Music'}
              </Button>
            </Step>
            <Step
              n={6}
              title={
                <>
                  Once it says <Ui>Connected</Ui>, close the private window. <Ui>Don't sign out</Ui> there: signing out ends the session and
                  SpotiTube with it, while just closing the window keeps it working.
                </>
              }
            />
          </Steps>
          <div className="px-4 pb-4">
            <Note tone="warn">
              The cookie works like a password to your YouTube account: never share it with anyone. SpotiTube keeps it encrypted on this
              computer and only sends it to YouTube.
            </Note>
          </div>
          <Troubleshooting
            items={[
              {
                q: '“YouTube did not accept the cookie”',
                a: 'Make sure you copied the value from a signed-in tab, in one piece, and that it contains SAPISID=. Then try again with a freshly copied cookie.'
              },
              {
                q: 'It worked, but stopped after a while',
                a: 'The session behind the cookie ended. That happens when it stays open in a browser (YouTube renews its cookies), when you sign out of it, or when it is removed from your Google account’s device list or you change your password. Go through the steps again in a new private window and close it afterwards without signing out.'
              },
              {
                q: 'A new device showed up in my Google account',
                a: 'That is the private window’s sign-in, which SpotiTube now uses. Removing it from the device list disconnects SpotiTube.'
              },
              {
                q: "I can't find the browse request",
                a: 'Keep the Network tab open while you click around YouTube Music (Library, Home); requests only appear while DevTools is open. Clearing the filter box shows every request.'
              }
            ]}
          />
        </>
      )}
    </AccountCard>
  )
}

/** Sync through the connected YouTube Music account: SpotiTube playlists live there too, on every device. */
function YtMusicSyncSettings() {
  const [status, setStatus] = useState<YtSyncStatus | null>(null)

  useEffect(() => {
    void window.electronAPI.ytsync.getStatus().then(setStatus)
    return window.electronAPI.ytsync.onStatusChange(setStatus)
  }, [])

  if (!status) return null
  return (
    <>
      <SettingToggle
        label="Sync playlists with this account"
        description="Your SpotiTube playlists (and Liked songs) are kept as private playlists in this YouTube Music account, so every computer signed in to it, and the YouTube Music app, has them. Changes on any side are merged."
        checked={status.enabled}
        onChange={(v) => void window.electronAPI.ytsync.setEnabled(v).then(setStatus)}
      />
      {status.enabled && (
        <Row
          label={status.error ? 'Sync problem' : status.running ? 'Syncing…' : 'In sync'}
          description={
            status.error ? (
              <span className="text-red-300">{status.error}</span>
            ) : (
              `${status.playlists} ${status.playlists === 1 ? 'playlist' : 'playlists'} · last synced ${ago(status.lastSyncAt)}`
            )
          }
        >
          <Button size="sm" variant="secondary" disabled={status.running} onClick={() => void window.electronAPI.ytsync.syncNow().then(setStatus)}>
            {status.running ? <LoaderCircle size={13} className="animate-spin" /> : <RotateCw size={13} />} Sync now
          </Button>
        </Row>
      )}
    </>
  )
}

function ago(at: number | null): string {
  if (!at) return 'never'
  const minutes = Math.round((Date.now() - at) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  return hours < 24 ? `${hours} h ago` : `${Math.round(hours / 24)} d ago`
}
