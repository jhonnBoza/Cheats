const { ipcRenderer } = require('electron');

// Escuchar mensajes del script inyectado
window.addEventListener('message', (event) => {
    if (event.source !== window) return;
    
    const data = event.data;
    
    if (data.type === 'dragonbound-mouse') {
        ipcRenderer.send('mouse-move', {
            x: data.x,
            y: data.y,
            screenX: data.screenX,
            screenY: data.screenY
        });
    } else if (data.type === 'dragonbound-mousedown') {
        ipcRenderer.send('mouse-down', {
            x: data.x,
            y: data.y,
            button: data.button
        });
    } else if (data.type === 'dragonbound-mouseup') {
        ipcRenderer.send('mouse-up', {
            x: data.x,
            y: data.y,
            button: data.button
        });
    }
});

console.log('🎯 Preload cargado');

