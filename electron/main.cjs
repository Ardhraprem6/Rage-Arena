const { app, BrowserWindow, net, protocol } = require('electron')
const { isAbsolute, relative, resolve, sep } = require('node:path')
const { pathToFileURL } = require('node:url')

const scheme = 'rage-arena'
const build = resolve(__dirname, '..', 'dist')

protocol.registerSchemesAsPrivileged([
  { scheme, privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 640,
    minHeight: 400,
    backgroundColor: '#060913',
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  })
  window.loadURL(`${scheme}://game/index.html`)
}

app.whenReady().then(() => {
  // A standard origin lets Phaser load the same locally bundled assets as the browser build.
  protocol.handle(scheme, (request) => {
    const url = new URL(request.url)
    let asset
    try {
      asset = resolve(build, `.${decodeURIComponent(url.pathname)}`)
    } catch {
      return new Response('Bad request', { status: 400 })
    }
    const fromBuild = relative(build, asset)
    if (url.host !== 'game' || isAbsolute(fromBuild) || fromBuild === '..' || fromBuild.startsWith(`..${sep}`)) {
      return new Response('Not found', { status: 404 })
    }
    return net.fetch(pathToFileURL(asset).href)
  })
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
