import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  IpcChannels,
  type CozyScreenCommand,
  type CozyScreenState,
  type ElectronAPI,
  type IpcChannel,
  type IpcResult,
  type MediaCommand,
  type RadioNowPlaying,
  type UpdateState,
  type YtSyncStatus
} from '@core/ipc'

/** Invokes a main-process handler and unwraps its {@link IpcResult} envelope. */
async function invoke<T>(channel: IpcChannel, ...args: unknown[]): Promise<T> {
  const result = (await ipcRenderer.invoke(channel, ...args)) as IpcResult<T>
  if (result.ok) return result.data
  const error = new Error(result.error.message)
  error.name = result.error.code
  throw error
}

function subscribe<T extends unknown[]>(channel: IpcChannel, listener: (...args: T) => void): () => void {
  const handler = (_event: IpcRendererEvent, ...args: unknown[]): void => listener(...(args as T))
  ipcRenderer.on(channel, handler)
  return () => {
    ipcRenderer.removeListener(channel, handler)
  }
}

const electronAPI: ElectronAPI = {
  app: {
    getInfo: () => ipcRenderer.invoke(IpcChannels.appGetInfo),
    getAutostart: () => ipcRenderer.invoke(IpcChannels.appGetAutostart),
    setAutostart: (enabled) => ipcRenderer.invoke(IpcChannels.appSetAutostart, enabled)
  },
  window: {
    minimize: () => ipcRenderer.send(IpcChannels.windowMinimize),
    toggleMaximize: () => ipcRenderer.send(IpcChannels.windowToggleMaximize),
    close: () => ipcRenderer.send(IpcChannels.windowClose),
    isMaximized: () => ipcRenderer.invoke(IpcChannels.windowIsMaximized),
    onMaximizedChange: (listener) => subscribe<[boolean]>(IpcChannels.windowMaximizedChanged, listener),
    setMini: (enabled, size) => ipcRenderer.invoke(IpcChannels.windowSetMini, enabled, size),
    onMiniChange: (listener) => subscribe<[boolean]>(IpcChannels.windowMiniChanged, listener)
  },
  library: {
    getPlaylists: () => invoke(IpcChannels.libraryGetPlaylists),
    getPlaylistTracks: (playlistId) => invoke(IpcChannels.libraryGetPlaylistTracks, playlistId),
    search: (query) => invoke(IpcChannels.librarySearch, query),
    getSimilar: (track) => invoke(IpcChannels.libraryGetSimilar, track),
    getAlbum: (ref) => invoke(IpcChannels.libraryGetAlbum, ref),
    getArtist: (ref) => invoke(IpcChannels.libraryGetArtist, ref),
    onChanged: (listener) => subscribe<[]>(IpcChannels.libraryChanged, listener)
  },
  hybrid: {
    create: (name, description) => invoke(IpcChannels.hybridCreate, name, description),
    rename: (playlistId, name) => invoke(IpcChannels.hybridRename, playlistId, name),
    delete: (playlistId) => invoke(IpcChannels.hybridDelete, playlistId),
    addTracks: (playlistId, tracks, at) => invoke(IpcChannels.hybridAddTracks, playlistId, tracks, at),
    removeTracks: (playlistId, trackIds) => invoke(IpcChannels.hybridRemoveTracks, playlistId, trackIds)
  },
  stream: {
    getPlaybackSource: (track) => invoke(IpcChannels.streamGetPlaybackSource, track),
    getCandidates: (track, query) => invoke(IpcChannels.streamGetCandidates, track, query),
    setOverride: (track, candidate) => invoke(IpcChannels.streamSetOverride, track, candidate)
  },
  auth: {
    getStatus: () => invoke(IpcChannels.authGetStatus),
    connectSpotify: () => invoke(IpcChannels.authConnectSpotify),
    disconnectSpotify: () => invoke(IpcChannels.authDisconnectSpotify),
    connectYouTubeMusic: (cookie) => invoke(IpcChannels.authConnectYouTubeMusic, cookie),
    disconnectYouTubeMusic: () => invoke(IpcChannels.authDisconnectYouTubeMusic)
  },
  settings: {
    get: () => invoke(IpcChannels.settingsGet),
    update: (patch) => invoke(IpcChannels.settingsUpdate, patch)
  },
  media: {
    onCommand: (listener) => subscribe<[MediaCommand]>(IpcChannels.mediaCommand, listener),
    updateNowPlaying: (info) => ipcRenderer.send(IpcChannels.mediaNowPlaying, info),
    notifyTrack: (notice) => ipcRenderer.send(IpcChannels.mediaNotifyTrack, notice)
  },
  dsp: {
    getState: () => invoke(IpcChannels.dspGetState),
    saveGlobal: (settings) => invoke(IpcChannels.dspSaveGlobal, settings),
    setRememberPerTrack: (enabled) => invoke(IpcChannels.dspSetRememberPerTrack, enabled),
    saveCustomPresets: (presets) => invoke(IpcChannels.dspSaveCustomPresets, presets),
    getTrackProfile: (trackId) => invoke(IpcChannels.dspGetTrackProfile, trackId),
    saveTrackProfile: (trackId, profile) => invoke(IpcChannels.dspSaveTrackProfile, trackId, profile)
  },
  updates: {
    getState: () => invoke(IpcChannels.updatesGetState),
    check: () => invoke(IpcChannels.updatesCheck),
    download: () => invoke(IpcChannels.updatesDownload),
    install: () => invoke(IpcChannels.updatesInstall),
    onStateChange: (listener) => subscribe<[UpdateState]>(IpcChannels.updatesStateChanged, listener)
  },
  history: {
    get: () => invoke(IpcChannels.historyGet),
    recordPlay: (track, context) => invoke(IpcChannels.historyRecordPlay, track, context),
    clear: () => invoke(IpcChannels.historyClear),
    getSession: () => invoke(IpcChannels.historyGetSession),
    saveSession: (session) => invoke(IpcChannels.historySaveSession, session),
    savePosition: (position, currentTime) => invoke(IpcChannels.historySavePosition, position, currentTime)
  },
  lyrics: {
    get: (track) => invoke(IpcChannels.lyricsGet, track),
    genres: (artist) => invoke(IpcChannels.genresGet, artist)
  },
  ytsync: {
    getStatus: () => invoke(IpcChannels.ytsyncGetStatus),
    setEnabled: (enabled) => invoke(IpcChannels.ytsyncSetEnabled, enabled),
    syncNow: () => invoke(IpcChannels.ytsyncNow),
    onStatusChange: (listener) => subscribe<[YtSyncStatus]>(IpcChannels.ytsyncStatusChanged, listener)
  },
  storage: {
    getUsage: () => invoke(IpcChannels.storageGetUsage),
    clearCache: () => invoke(IpcChannels.storageClearCache)
  },
  cozy: {
    getCompanionImage: () => invoke(IpcChannels.cozyGetCompanionImage),
    pickCompanionImage: () => invoke(IpcChannels.cozyPickCompanionImage),
    clearCompanionImage: () => invoke(IpcChannels.cozyClearCompanionImage)
  },
  cozyScreen: {
    getDisplays: () => invoke(IpcChannels.cozyScreenGetDisplays),
    open: (displayId) => invoke(IpcChannels.cozyScreenOpen, displayId),
    close: () => invoke(IpcChannels.cozyScreenClose),
    onChanged: (listener) => subscribe<[boolean]>(IpcChannels.cozyScreenChanged, listener),
    pushState: (state) => ipcRenderer.send(IpcChannels.cozyScreenPushState, state),
    onCommand: (listener) => subscribe<[CozyScreenCommand]>(IpcChannels.cozyScreenCommand, listener),
    onState: (listener) => subscribe<[CozyScreenState]>(IpcChannels.cozyScreenState, listener),
    ready: () => ipcRenderer.send(IpcChannels.cozyScreenReady),
    command: (command) => ipcRenderer.send(IpcChannels.cozyScreenCommand, command)
  },
  discover: {
    getCategories: () => invoke(IpcChannels.discoverGetCategories),
    getPlaylists: (categoryId) => invoke(IpcChannels.discoverGetPlaylists, categoryId)
  },
  likes: {
    getIds: () => invoke(IpcChannels.likesGetIds),
    set: (track, liked) => invoke(IpcChannels.likesSet, track, liked)
  },
  presence: {
    update: (enabled, info) => ipcRenderer.send(IpcChannels.presenceUpdate, enabled, info)
  },
  radio: {
    getMapStations: () => invoke(IpcChannels.radioGetMap),
    search: (query) => invoke(IpcChannels.radioSearch, query),
    getCountries: () => invoke(IpcChannels.radioGetCountries),
    getTags: () => invoke(IpcChannels.radioGetTags),
    getSaved: () => invoke(IpcChannels.radioGetSaved),
    setFavorite: (station, favorite) => invoke(IpcChannels.radioSetFavorite, station, favorite),
    addRecent: (station) => invoke(IpcChannels.radioAddRecent, station),
    onNowPlaying: (listener) => subscribe<[RadioNowPlaying]>(IpcChannels.radioNowPlaying, listener)
  },
  stats: {
    record: (entries) => invoke(IpcChannels.statsRecord, entries),
    getRecap: (year) => invoke(IpcChannels.statsGetRecap, year),
    getYears: () => invoke(IpcChannels.statsGetYears),
    saveImage: (rect, fileName) => invoke(IpcChannels.statsSaveImage, rect, fileName)
  }
}

contextBridge.exposeInMainWorld('electronAPI', electronAPI)
