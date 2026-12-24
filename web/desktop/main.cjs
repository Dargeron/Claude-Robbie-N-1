// The Windows wrapper: one full-screen window, no menus, the game served from its own folder.
const { app, BrowserWindow, protocol, net, powerSaveBlocker } = require('electron'), path = require('node:path'), { pathToFileURL } = require('node:url'), fs = require('node:fs')
app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('ignore-gpu-blocklist'); app.commandLine.appendSwitch('disable-gpu-watchdog'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
protocol.registerSchemesAsPrivileged([{ scheme: 'robbie', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }])
if (!app.requestSingleInstanceLock()) app.quit()
app.whenReady().then(() => {
  const root = path.join(__dirname, 'game'); protocol.handle('robbie', q => { const p = path.normalize(path.join(root, decodeURIComponent(new URL(q.url).pathname))); if (!p.startsWith(root)) return new Response('', { status: 403 }); return net.fetch(pathToFileURL(p.endsWith(path.sep) ? p + 'index.html' : p).toString()) })
  powerSaveBlocker.start('prevent-display-sleep'); const w = new BrowserWindow({ width: 1600, height: 900, fullscreen: true, backgroundColor: '#000000', autoHideMenuBar: true, title: 'Robbie N+1', icon: path.join(__dirname, 'icon.png'), webPreferences: { backgroundThrottling: false } }); w.removeMenu()
  w.webContents.on('before-input-event', (e, i) => { if (i.type !== 'keyDown') return; if (i.key === 'F11' || (i.alt && i.key === 'Enter')) { w.setFullScreen(!w.isFullScreen()); e.preventDefault() } if (i.alt && i.key === 'F4') app.quit() })
  if (process.env.ROBBIE_LOG) w.webContents.on('console-message', (e) => fs.appendFileSync(process.env.ROBBIE_LOG, (e.message || '') + '\n')); w.loadURL('robbie://game/index.html')
}); app.on('window-all-closed', () => app.quit())
