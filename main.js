const { app, BrowserWindow, ipcMain, globalShortcut, screen, session } = require('electron');
const path = require('path');

let loginWindow;
let mainWindow;
let isAuthenticated = false;
let isHackActive = false;

// Credenciales válidas (ofuscadas ligeramente)
const VALID_USER = Buffer.from('cGllcm9tYWxpYW50ZQ==', 'base64').toString();
const VALID_PASS = Buffer.from('cGllcm9tYWxpYW50ZTEyMw==', 'base64').toString();

// Configuración del hack
let hackConfig = {
    showTrajectory: true,
    aimAssist: true,
    autoCalculate: true
};

// ==================== LOGIN ====================
function createLoginWindow() {
    loginWindow = new BrowserWindow({
        width: 900,
        height: 650,
        resizable: false,
        frame: false,
        transparent: false,
        center: true,
        title: 'DragonBound Hack - Login',
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });
    
    loginWindow.loadFile('login.html');
    
    loginWindow.on('closed', () => {
        loginWindow = null;
        if (!isAuthenticated) {
            app.quit();
        }
    });
}

// Handler para intentos de login
ipcMain.on('login-attempt', (event, { username, password }) => {
    if (username === VALID_USER && password === VALID_PASS) {
        isAuthenticated = true;
        event.reply('login-result', { success: true });
        
        // Esperar un momento y luego abrir el hack
        setTimeout(() => {
            if (loginWindow) {
                loginWindow.close();
            }
            launchHack();
        }, 1000);
    } else {
        event.reply('login-result', { success: false });
    }
});

// ==================== HACK ====================
function launchHack() {
    // Configurar user agent para parecer navegador normal
    session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
        details.requestHeaders['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
        callback({ requestHeaders: details.requestHeaders });
    });
    
    createMainWindow();
    registerShortcuts();
}

function createMainWindow() {
    const { width, height } = screen.getPrimaryDisplay().workAreaSize;
    
    // Ventana principal con el navegador personalizado
    mainWindow = new BrowserWindow({
        width: Math.min(1400, width - 50),
        height: Math.min(900, height - 50),
        minWidth: 800,
        minHeight: 600,
        frame: false,
        title: 'DragonBound Browser',
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            webviewTag: true,
            nodeIntegrationInSubFrames: true
        }
    });
    
    // Cargar nuestro navegador personalizado
    mainWindow.loadFile('browser.html');
    
    // Debug
    // mainWindow.webContents.openDevTools();
    
    mainWindow.on('closed', () => {
        app.quit();
    });
    
}

// Overlay externo ya no se usa - el hack se inyecta directamente en el webview


// Registrar atajos de teclado (simplificado - el hack maneja sus propios controles)
function registerShortcuts() {
    // F3 - Recargar página
    globalShortcut.register('F3', () => {
        if (mainWindow) {
            mainWindow.webContents.send('reload-webview');
        }
    });
}

// Ya no se usa overlay externo

// IPC handlers simplificados

ipcMain.on('hack-active', (event, active) => {
    isHackActive = active;
    // Ya no usamos overlay externo, el hack se inyecta directamente en el webview
    console.log('Hack activo:', active);
});

ipcMain.on('toggle-trajectory', (event, enabled) => {
    hackConfig.showTrajectory = enabled;
});

ipcMain.on('toggle-aim', (event, enabled) => {
    hackConfig.aimAssist = enabled;
});

// Window controls
ipcMain.on('window-close', () => {
    app.quit();
});

ipcMain.on('window-minimize', () => {
    if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
    if (mainWindow) {
        if (mainWindow.isMaximized()) {
            mainWindow.unmaximize();
        } else {
            mainWindow.maximize();
        }
    }
});

// ==================== APP LIFECYCLE ====================
app.whenReady().then(() => {
    // Primero mostrar login
    createLoginWindow();
});

app.on('window-all-closed', () => {
    globalShortcut.unregisterAll();
    app.quit();
});

app.on('will-quit', () => {
    globalShortcut.unregisterAll();
});
