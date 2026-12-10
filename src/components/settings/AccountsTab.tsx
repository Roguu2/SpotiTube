import { useEffect, useState } from 'react'
import { Link2, LoaderCircle, RotateCw } from 'lucide-react'
import type { YtSyncStatus } from '@core/ipc'
import { Button } from '@/components/ui/IconButton'
import { useSettingsStore } from '@/store/useSettingsStore'
import { cx } from '@/lib/format'
import { t, tn } from '@/i18n'
import {
  AccountCard,
  Card,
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
  inputClass,
  withNodes
} from './parts'

/* ── Accounts ────────────────────────────────────────────────────────── */

export function AccountsTab() {
  const setSettingsOpen = useSettingsStore((s) => s.setSettingsOpen)
  const setImportLinkOpen = useSettingsStore((s) => s.setImportLinkOpen)

  const openImport = (): void => {
    setSettingsOpen(false)
    setImportLinkOpen(true)
  }

  return (
    <>
      <Card title={t('Quick import (no account needed)')}>
        <Row
          label={t('Import playlists from a link or CSV')}
          description={t(
            'Skip account setup: paste a public Spotify or YouTube Music playlist link (or an Exportify CSV file) to add it straight to your library.'
          )}
        >
          <Button size="sm" variant="primary" onClick={openImport}>
            <Link2 size={14} /> {t('Import from link')}
          </Button>
        </Row>
      </Card>
      <SpotifyAccount />
      <YouTubeMusicAccount />
      <Note>
        {t(
          "Your Spotify sign-in and YouTube cookie are stored encrypted with your computer's keychain and are only ever sent to Spotify and YouTube."
        )}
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
        <Row
          label={t('Your Spotify library is in SpotiTube')}
          description={t('Your playlists and liked songs show up in the library and play through YouTube.')}
        >
          <Button variant="danger" onClick={() => void disconnect()}>
            {t('Disconnect')}
          </Button>
        </Row>
      ) : (
        <>
          <p className="px-4 pt-4 text-[13px] leading-relaxed text-zinc-400">
            {withNodes(t('Spotify asks every app to have its own free developer key (a {clientId}). It takes about two minutes, once:'), {
              clientId: <Ui>Client ID</Ui>
            })}
          </p>
          <Steps>
            <Step n={1} title={t('Open the Spotify Developer Dashboard and sign in with your Spotify account.')}>
              <ExternalButton href="https://developer.spotify.com/dashboard">{t('Open the dashboard')}</ExternalButton>
            </Step>
            <Step
              n={2}
              title={withNodes(t('Click {createApp}. Give it any name and description, for example “SpotiTube”.'), {
                createApp: <Ui>Create app</Ui>
              })}
            />
            <Step
              n={3}
              title={withNodes(t('Under {redirectUris}, paste this address and click {add}:'), {
                redirectUris: <Ui>Redirect URIs</Ui>,
                add: <Ui>Add</Ui>
              })}
            >
              <CopyField value={redirectUri} label={t('redirect URI')} />
            </Step>
            <Step
              n={4}
              title={withNodes(t('Under {question} tick {webApi}, accept the terms and click {save}.'), {
                question: <Ui>Which API/SDKs are you planning to use?</Ui>,
                webApi: <Ui>Web API</Ui>,
                save: <Ui>Save</Ui>
              })}
            />
            <Step
              n={5}
              title={withNodes(t("Open the app's {settings}, copy its {clientId} and paste it here. (You don't need the Client secret.)"), {
                settings: <Ui>Settings</Ui>,
                clientId: <Ui>Client ID</Ui>
              })}
            >
              <input
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                onBlur={saveClientId}
                onKeyDown={(e) => e.key === 'Enter' && saveClientId()}
                spellCheck={false}
                aria-label="Spotify Client ID"
                placeholder={t('Client ID, e.g. {example}', { example: '1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d' })}
                className={cx(inputClass, 'font-mono')}
              />
              <InputHint show={!!trimmed && !CLIENT_ID.test(trimmed)}>
                {t('A Client ID is 32 letters and digits. Check you copied all of it, and not the Client secret.')}
              </InputHint>
            </Step>
            <Step n={6} title={withNodes(t('Connect, then click {agree} in the browser window that opens.'), { agree: <Ui>Agree</Ui> })}>
              <Button
                variant="primary"
                disabled={!trimmed || connecting !== null}
                onClick={() => {
                  saveClientId()
                  void connect()
                }}
              >
                {connecting === 'spotify' && <LoaderCircle size={14} className="animate-spin" />}
                {connecting === 'spotify' ? t('Waiting for your browser…') : t('Connect Spotify')}
              </Button>
            </Step>
          </Steps>
          <Troubleshooting
            items={[
              {
                q: '“INVALID_CLIENT: Invalid redirect URI”',
                a: withNodes(
                  t(
                    "The address in step 3 must match exactly, including {host} and the port. Open your app's Settings in the dashboard, check {redirectUris} and save again."
                  ),
                  { host: <code className="text-zinc-200">http://127.0.0.1</code>, redirectUris: <Ui>Redirect URIs</Ui> }
                )
              },
              {
                q: '“User not registered in the Developer Dashboard”',
                a: withNodes(
                  t(
                    "A new Spotify app only lets in the account that created it. To use it with another Spotify account, add that account's e-mail under {userManagement} in the app's settings."
                  ),
                  { userManagement: <Ui>User Management</Ui> }
                )
              },
              {
                q: t('The browser opened but nothing happened'),
                a: t(
                  'Finish signing in there and click Agree; SpotiTube connects as soon as the browser shows that you can close the tab. If you closed it, click Connect again.'
                )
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
          <Row label={t('Disconnect')} description={t("Removes the saved cookie from this computer. Your YouTube Music account isn't changed.")}>
            <Button variant="danger" onClick={() => void disconnect()}>
              {t('Disconnect')}
            </Button>
          </Row>
        </>
      ) : (
        <>
          <p className="px-4 pt-4 text-[13px] leading-relaxed text-zinc-400">
            {t(
              "Search and playback already work without signing in. Connecting brings in your YouTube Music playlists and liked songs, and lets you sync SpotiTube playlists. YouTube has no developer key for this, so SpotiTube signs in with a browser cookie. Take it from a private window: YouTube keeps renewing the cookies of a session that's open in a browser, which would soon disconnect SpotiTube, but a private window you close is never opened again."
            )}
          </p>
          <Steps>
            <Step
              n={1}
              title={withNodes(
                t(
                  'Open a private window: {chromeKeys} in Chrome or Edge, {firefoxKeys} in Firefox (on a Mac, {cmd} instead of {ctrl}). Go to YouTube Music there and sign in.'
                ),
                {
                  chromeKeys: (
                    <>
                      <Key>Ctrl</Key> <Key>Shift</Key> <Key>N</Key>
                    </>
                  ),
                  firefoxKeys: (
                    <>
                      <Key>Ctrl</Key> <Key>Shift</Key> <Key>P</Key>
                    </>
                  ),
                  cmd: <Key>⌘</Key>,
                  ctrl: <Key>Ctrl</Key>
                }
              )}
            >
              <CopyField value="https://music.youtube.com" label={t('YouTube Music address')} />
            </Step>
            <Step
              n={2}
              title={withNodes(t('Press {f12} (or {winKeys}; on a Mac {macKeys}) and open the {network} tab.'), {
                f12: <Key>F12</Key>,
                winKeys: (
                  <>
                    <Key>Ctrl</Key> <Key>Shift</Key> <Key>I</Key>
                  </>
                ),
                macKeys: (
                  <>
                    <Key>⌥</Key> <Key>⌘</Key> <Key>I</Key>
                  </>
                ),
                network: <Ui>Network</Ui>
              })}
            />
            <Step
              n={3}
              title={withNodes(t('Type {browse} in the filter box, then click {library} in YouTube Music so a request shows up in the list.'), {
                browse: <Ui>browse</Ui>,
                library: <Ui>{t('Library')}</Ui>
              })}
            />
            <Step
              n={4}
              title={withNodes(
                t(
                  'Click the {browse} request. Under {headers} → {requestHeaders}, find {cookie}, right-click its value and choose {copyValue}. In Firefox, switch on {raw} and copy the whole line that starts with {cookieLine}.'
                ),
                {
                  browse: <Ui>browse</Ui>,
                  headers: <Ui>Headers</Ui>,
                  requestHeaders: <Ui>Request Headers</Ui>,
                  cookie: <Ui>cookie</Ui>,
                  copyValue: <Ui>Copy value</Ui>,
                  raw: <Ui>Raw</Ui>,
                  cookieLine: <Ui>Cookie:</Ui>
                }
              )}
            />
            <Step n={5} title={t('Paste it here and connect:')}>
              <textarea
                value={cookie}
                onChange={(e) => setCookie(e.target.value)}
                rows={3}
                spellCheck={false}
                aria-label={t('YouTube Music cookie')}
                placeholder="VISITOR_INFO1_LIVE=…; SAPISID=…; __Secure-3PAPISID=…"
                className={cx(inputClass, 'h-auto resize-none py-2 font-mono text-[12px] leading-relaxed')}
              />
              <InputHint show={!!pasted && !/SAPISID=/i.test(pasted)}>
                {withNodes(t("This doesn't look like the whole cookie: it should contain {sapisid}. Copy the cookie header's full value."), {
                  sapisid: <code>SAPISID=</code>
                })}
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
                {connecting === 'ytmusic' ? t('Checking…') : t('Connect YouTube Music')}
              </Button>
            </Step>
            <Step
              n={6}
              title={withNodes(
                t(
                  'Once it says {connected}, close the private window. {dontSignOut} there: signing out ends the session and SpotiTube with it, while just closing the window keeps it working.'
                ),
                { connected: <Ui>{t('Connected')}</Ui>, dontSignOut: <Ui>{t("Don't sign out")}</Ui> }
              )}
            />
          </Steps>
          <div className="px-4 pb-4">
            <Note tone="warn">
              {t(
                'The cookie works like a password to your YouTube account: never share it with anyone. SpotiTube keeps it encrypted on this computer and only sends it to YouTube.'
              )}
            </Note>
          </div>
          <Troubleshooting
            items={[
              {
                q: t('“YouTube did not accept the cookie”'),
                a: t(
                  'Make sure you copied the value from a signed-in tab, in one piece, and that it contains SAPISID=. Then try again with a freshly copied cookie.'
                )
              },
              {
                q: t('It worked, but stopped after a while'),
                a: t(
                  'The session behind the cookie ended. That happens when it stays open in a browser (YouTube renews its cookies), when you sign out of it, or when it is removed from your Google account’s device list or you change your password. Go through the steps again in a new private window and close it afterwards without signing out.'
                )
              },
              {
                q: t('A new device showed up in my Google account'),
                a: t('That is the private window’s sign-in, which SpotiTube now uses. Removing it from the device list disconnects SpotiTube.')
              },
              {
                q: t("I can't find the browse request"),
                a: t(
                  'Keep the Network tab open while you click around YouTube Music (Library, Home); requests only appear while DevTools is open. Clearing the filter box shows every request.'
                )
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
        label={t('Sync playlists with this account')}
        description={t(
          'Your SpotiTube playlists (and Liked songs) are kept as private playlists in this YouTube Music account, so every computer signed in to it, and the YouTube Music app, has them. Changes on any side are merged.'
        )}
        checked={status.enabled}
        onChange={(v) => void window.electronAPI.ytsync.setEnabled(v).then(setStatus)}
      />
      {status.enabled && (
        <Row
          label={status.error ? t('Sync problem') : status.running ? t('Syncing…') : t('In sync')}
          description={
            status.error ? (
              <span className="text-red-300">{status.error}</span>
            ) : (
              `${tn(status.playlists, '{n} playlist', '{n} playlists')} · ${t('last synced {when}', { when: ago(status.lastSyncAt) })}`
            )
          }
        >
          <Button size="sm" variant="secondary" disabled={status.running} onClick={() => void window.electronAPI.ytsync.syncNow().then(setStatus)}>
            {status.running ? <LoaderCircle size={13} className="animate-spin" /> : <RotateCw size={13} />} {t('Sync now')}
          </Button>
        </Row>
      )}
    </>
  )
}

function ago(at: number | null): string {
  if (!at) return t('never')
  const minutes = Math.round((Date.now() - at) / 60_000)
  if (minutes < 1) return t('just now')
  if (minutes < 60) return t('{n} min ago', { n: minutes })
  const hours = Math.round(minutes / 60)
  return hours < 24 ? t('{n} h ago', { n: hours }) : t('{n} d ago', { n: Math.round(hours / 24) })
}
