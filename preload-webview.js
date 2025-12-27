const { ipcRenderer } = require('electron');

// Esperar a que el DOM esté listo
window.addEventListener('DOMContentLoaded', () => {
    console.log('🎮 Preload cargado en:', window.location.href);
    
    // Solo inyectar en DragonBound
    if (window.location.href.includes('dragonbound.net')) {
        console.log('🎯 DragonBound detectado - Analizando juego...');
        
        // Esperar a que el juego cargue
        setTimeout(() => {
            injectGameAnalyzer();
        }, 3000);
    }
});

function injectGameAnalyzer() {
    const analyzerCode = `
(function() {
    if (window.__dbHackV3) return;
    window.__dbHackV3 = true;
    
    console.log('🔍 DragonBound Hack v3.0 - Analizando juego...');
    
    // ===== VARIABLES DEL JUEGO =====
    let gameVars = {
        players: null,
        myPlayer: null,
        myTank: null,
        gameCanvas: null,
        canvasRect: null
    };
    
    // ===== BUSCAR VARIABLES DEL JUEGO =====
    function findGameVariables() {
        console.log('🔎 Buscando variables del juego...');
        
        // Lista de posibles nombres de variables globales
        const possibleNames = [
            'game', 'Game', 'GAME', 'gameManager', 'GameManager',
            'player', 'Player', 'players', 'Players', 'myPlayer',
            'tank', 'Tank', 'tanks', 'Tanks', 'myTank',
            'room', 'Room', 'battle', 'Battle', 'match', 'Match',
            'stage', 'Stage', 'world', 'World', 'engine', 'Engine',
            'app', 'App', 'main', 'Main', 'core', 'Core',
            'pixi', 'PIXI', 'phaser', 'Phaser', 'createjs', 'CreateJS'
        ];
        
        const found = {};
        
        for (const name of possibleNames) {
            try {
                if (window[name] !== undefined) {
                    found[name] = window[name];
                    console.log('✅ Encontrado:', name, typeof window[name]);
                    
                    // Explorar propiedades
                    if (typeof window[name] === 'object' && window[name] !== null) {
                        exploreObject(window[name], name, 0);
                    }
                }
            } catch (e) {}
        }
        
        // Buscar en todos los objetos de window
        for (const key in window) {
            try {
                const obj = window[key];
                if (obj && typeof obj === 'object') {
                    // Buscar objetos con propiedades típicas de juegos
                    if (obj.x !== undefined && obj.y !== undefined && 
                        (obj.angle !== undefined || obj.rotation !== undefined)) {
                        console.log('🎯 Posible entidad del juego:', key, obj);
                        found[key] = obj;
                    }
                    
                    // Buscar arrays de jugadores
                    if (Array.isArray(obj) && obj.length > 0) {
                        const first = obj[0];
                        if (first && typeof first === 'object' && 
                            (first.x !== undefined || first.position !== undefined)) {
                            console.log('👥 Posible array de jugadores:', key, obj.length, 'elementos');
                            found[key + '_array'] = obj;
                        }
                    }
                    
                    // Buscar objetos con jugadores
                    if (obj.players || obj.tanks || obj.entities || obj.units) {
                        console.log('🎮 Objeto con jugadores/entidades:', key);
                        found[key] = obj;
                    }
                }
            } catch (e) {}
        }
        
        return found;
    }
    
    function exploreObject(obj, path, depth) {
        if (depth > 3) return; // Limitar profundidad
        
        try {
            const keys = Object.keys(obj).slice(0, 20); // Limitar claves
            for (const key of keys) {
                try {
                    const value = obj[key];
                    const fullPath = path + '.' + key;
                    
                    // Buscar propiedades interesantes
                    if (key === 'x' || key === 'y' || key === 'position' || 
                        key === 'angle' || key === 'rotation' || key === 'power' ||
                        key === 'player' || key === 'tank' || key === 'players') {
                        console.log('  📌', fullPath, '=', typeof value === 'object' ? '[object]' : value);
                    }
                    
                    // Buscar el jugador actual
                    if (key === 'me' || key === 'myPlayer' || key === 'currentPlayer' || 
                        key === 'localPlayer' || key === 'self') {
                        console.log('  ⭐ JUGADOR LOCAL:', fullPath);
                        gameVars.myPlayer = value;
                    }
                    
                    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
                        exploreObject(value, fullPath, depth + 1);
                    }
                } catch (e) {}
            }
        } catch (e) {}
    }
    
    // ===== BUSCAR EL CANVAS DEL JUEGO =====
    function findGameCanvas() {
        const canvases = document.querySelectorAll('canvas');
        let gameCanvas = null;
        let maxArea = 0;
        
        for (const canvas of canvases) {
            const area = canvas.width * canvas.height;
            if (area > maxArea && canvas.id !== 'hack-overlay') {
                maxArea = area;
                gameCanvas = canvas;
            }
        }
        
        if (gameCanvas) {
            console.log('🖼️ Canvas del juego:', gameCanvas.width, 'x', gameCanvas.height);
            gameVars.gameCanvas = gameCanvas;
            gameVars.canvasRect = gameCanvas.getBoundingClientRect();
        }
        
        return gameCanvas;
    }
    
    // ===== INTERCEPTAR WEBSOCKET PARA OBTENER DATOS =====
    function interceptWebSocket() {
        const originalSend = WebSocket.prototype.send;
        const originalOnMessage = null;
        
        WebSocket.prototype.send = function(data) {
            // Capturar datos enviados (posición, ángulo, disparo)
            try {
                if (typeof data === 'string' && data.length < 500) {
                    // Buscar patrones de posición/ángulo
                    if (data.includes('angle') || data.includes('shoot') || 
                        data.includes('move') || data.includes('position')) {
                        console.log('📤 WS Send:', data.substring(0, 100));
                    }
                }
            } catch (e) {}
            
            return originalSend.call(this, data);
        };
        
        // Interceptar mensajes entrantes
        const originalAddEventListener = WebSocket.prototype.addEventListener;
        WebSocket.prototype.addEventListener = function(type, listener, options) {
            if (type === 'message') {
                const wrappedListener = function(event) {
                    try {
                        if (typeof event.data === 'string' && event.data.length < 500) {
                            // Buscar datos de posición
                            const data = event.data;
                            if (data.includes('turn') || data.includes('player') || 
                                data.includes('position') || data.includes('shot')) {
                                console.log('📥 WS Recv:', data.substring(0, 100));
                            }
                        }
                    } catch (e) {}
                    
                    return listener.call(this, event);
                };
                return originalAddEventListener.call(this, type, wrappedListener, options);
            }
            return originalAddEventListener.call(this, type, listener, options);
        };
        
        console.log('🔌 WebSocket interceptado');
    }
    
    // ===== DETECTAR POSICIÓN POR ANÁLISIS DE UI =====
    function findPlayerPositionFromUI() {
        // Buscar elementos del DOM que muestren la posición
        const allElements = document.querySelectorAll('*');
        
        for (const el of allElements) {
            const text = el.textContent || '';
            
            // Buscar indicadores de turno
            if (text.match(/turno|turn|your turn/i)) {
                console.log('🎯 Indicador de turno encontrado:', el);
            }
            
            // Buscar ángulo
            if (text.match(/\\d+°/) || text.match(/angle/i)) {
                console.log('📐 Ángulo encontrado:', text);
            }
        }
        
        // Buscar el indicador de turno (número sobre el jugador)
        // En DragonBound, el número de turno aparece sobre el jugador actual
        if (gameVars.gameCanvas) {
            const rect = gameVars.gameCanvas.getBoundingClientRect();
            
            // Buscar elementos posicionados sobre el canvas
            const overlayElements = document.querySelectorAll('[style*="position"]');
            for (const el of overlayElements) {
                const elRect = el.getBoundingClientRect();
                if (elRect.left >= rect.left && elRect.right <= rect.right &&
                    elRect.top >= rect.top && elRect.bottom <= rect.bottom) {
                    console.log('🔲 Elemento sobre el canvas:', el);
                }
            }
        }
    }
    
    // ===== MONITOREAR POSICIÓN DEL MOUSE EN TIEMPO REAL =====
    let currentMouseX = 0;
    let currentMouseY = 0;
    let playerScreenX = null;
    let playerScreenY = null;
    let overlayCanvas = null;
    
    // Crear el overlay
    function createOverlay() {
        overlayCanvas = document.createElement('canvas');
        overlayCanvas.id = 'hack-overlay';
        overlayCanvas.style.cssText = \`
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            pointer-events: none;
            z-index: 999999;
        \`;
        document.body.appendChild(overlayCanvas);
        
        function resize() {
            overlayCanvas.width = window.innerWidth;
            overlayCanvas.height = window.innerHeight;
        }
        resize();
        window.addEventListener('resize', resize);
        
        return overlayCanvas;
    }
    
    // ===== BUSCAR LA POSICIÓN DEL JUGADOR ACTUAL =====
    function findCurrentPlayerPosition() {
        // Método 1: Buscar por el indicador de turno en el canvas
        // El número cyan/azul que aparece sobre el jugador actual
        
        if (!gameVars.gameCanvas) {
            findGameCanvas();
            if (!gameVars.gameCanvas) return null;
        }
        
        const canvas = gameVars.gameCanvas;
        const rect = canvas.getBoundingClientRect();
        
        // El indicador de turno está en la parte superior del tanque
        // Buscar en el área visible del canvas
        
        // Método 2: Buscar en variables globales
        // Recorrer todas las propiedades de window buscando coordenadas
        for (const key in window) {
            try {
                const obj = window[key];
                if (obj && typeof obj === 'object') {
                    // Buscar propiedades que parezcan ser del jugador local
                    if (obj.isMe === true || obj.isLocal === true || obj.isMine === true) {
                        if (obj.x !== undefined && obj.y !== undefined) {
                            console.log('⭐ Jugador local encontrado en', key, ':', obj.x, obj.y);
                            return { 
                                x: rect.left + (obj.x / canvas.width) * rect.width,
                                y: rect.top + (obj.y / canvas.height) * rect.height
                            };
                        }
                    }
                    
                    // Buscar en subobjetos
                    if (obj.me || obj.myPlayer || obj.localPlayer) {
                        const player = obj.me || obj.myPlayer || obj.localPlayer;
                        if (player && player.x !== undefined) {
                            console.log('⭐ Jugador encontrado:', player.x, player.y);
                            return {
                                x: rect.left + (player.x / canvas.width) * rect.width,
                                y: rect.top + (player.y / canvas.height) * rect.height
                            };
                        }
                    }
                }
            } catch (e) {}
        }
        
        return null;
    }
    
    // ===== USAR TECLA PARA FIJAR POSICIÓN =====
    // Ya que los clics están ocupados, usaremos una tecla
    document.addEventListener('keydown', (e) => {
        // Tecla P = fijar Posición
        if (e.key === 'p' || e.key === 'P') {
            playerScreenX = currentMouseX;
            playerScreenY = currentMouseY;
            console.log('📍 Posición fijada con P:', playerScreenX, playerScreenY);
        }
        
        // Tecla R = Reset posición
        if (e.key === 'r' || e.key === 'R') {
            playerScreenX = null;
            playerScreenY = null;
            console.log('🔄 Posición reseteada');
        }
        
        // Tecla O = buscar automáticamente
        if (e.key === 'o' || e.key === 'O') {
            const pos = findCurrentPlayerPosition();
            if (pos) {
                playerScreenX = pos.x;
                playerScreenY = pos.y;
                console.log('🎯 Posición auto-detectada:', pos);
            } else {
                console.log('❌ No se pudo detectar la posición automáticamente');
            }
        }
    });
    
    document.addEventListener('mousemove', (e) => {
        currentMouseX = e.clientX;
        currentMouseY = e.clientY;
    });
    
    // ===== FÍSICA DE TRAYECTORIA =====
    const physics = {
        gravity: 0.15,
        airResistance: 0.997,
        baseVelocity: 11.5
    };
    
    function calculateTrajectory(startX, startY, targetX, targetY) {
        const points = [];
        
        const dx = targetX - startX;
        const dy = targetY - startY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const angleRad = Math.atan2(dy, dx);
        
        const velocity = physics.baseVelocity;
        let vx = velocity * Math.cos(angleRad);
        let vy = velocity * Math.sin(angleRad);
        
        let x = startX;
        let y = startY;
        
        for (let t = 0; t < 600; t++) {
            points.push({ x, y });
            
            vy += physics.gravity;
            vx *= physics.airResistance;
            vy *= physics.airResistance;
            
            x += vx;
            y += vy;
            
            if (y > window.innerHeight + 100 || x < -100 || x > window.innerWidth + 100) break;
        }
        
        let angleDeg = -angleRad * (180 / Math.PI);
        if (angleDeg < 0) angleDeg += 360;
        if (angleDeg > 90 && angleDeg < 270) {
            angleDeg = 180 - angleDeg;
        }
        
        return { points, angle: Math.abs(angleDeg).toFixed(1), distance: distance.toFixed(0) };
    }
    
    // ===== DIBUJAR =====
    function render() {
        if (!overlayCanvas) return;
        
        const ctx = overlayCanvas.getContext('2d');
        ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
        
        // Panel de información siempre visible
        drawInfoPanel(ctx);
        
        // Si hay posición fijada, dibujar trayectoria
        if (playerScreenX !== null && playerScreenY !== null) {
            const { points, angle, distance } = calculateTrajectory(
                playerScreenX, playerScreenY, 
                currentMouseX, currentMouseY
            );
            
            if (points.length >= 2) {
                drawTrajectory(ctx, points);
                updateInfoPanel(ctx, angle, distance);
            }
        }
        
        requestAnimationFrame(render);
    }
    
    function drawInfoPanel(ctx) {
        const panelWidth = 220;
        const panelHeight = 160;
        const x = overlayCanvas.width - panelWidth - 15;
        const y = 15;
        
        // Fondo
        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.strokeStyle = '#e94560';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x, y, panelWidth, panelHeight, 10);
        ctx.fill();
        ctx.stroke();
        
        // Título
        ctx.fillStyle = '#e94560';
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'left';
        ctx.fillText('🎯 DragonBound Hack', x + 12, y + 25);
        
        // Separador
        ctx.strokeStyle = '#333';
        ctx.beginPath();
        ctx.moveTo(x + 10, y + 35);
        ctx.lineTo(x + panelWidth - 10, y + 35);
        ctx.stroke();
        
        // Estado
        ctx.font = '12px Arial';
        ctx.fillStyle = '#888';
        ctx.fillText('Estado:', x + 12, y + 55);
        
        if (playerScreenX !== null) {
            ctx.fillStyle = '#4caf50';
            ctx.fillText('✓ Posición fijada', x + 70, y + 55);
            
            ctx.fillStyle = '#888';
            ctx.fillText('Posición:', x + 12, y + 75);
            ctx.fillStyle = '#00ffff';
            ctx.fillText(Math.round(playerScreenX) + ', ' + Math.round(playerScreenY), x + 80, y + 75);
        } else {
            ctx.fillStyle = '#ff9800';
            ctx.fillText('⚠ Sin fijar', x + 70, y + 55);
        }
        
        // Instrucciones
        ctx.fillStyle = '#666';
        ctx.font = '11px Arial';
        ctx.fillText('───────────────────', x + 12, y + 100);
        ctx.fillStyle = '#ffff00';
        ctx.font = 'bold 11px Arial';
        ctx.fillText('P = Fijar posición (sobre tu tank)', x + 12, y + 115);
        ctx.fillStyle = '#888';
        ctx.font = '11px Arial';
        ctx.fillText('R = Reset posición', x + 12, y + 130);
        ctx.fillText('O = Auto-detectar (experimental)', x + 12, y + 145);
    }
    
    function updateInfoPanel(ctx, angle, distance) {
        const x = overlayCanvas.width - 220 - 15;
        const y = 15;
        
        ctx.fillStyle = '#888';
        ctx.font = '12px Arial';
        ctx.fillText('Ángulo:', x + 12, y + 75);
        ctx.fillStyle = '#00ffff';
        ctx.font = 'bold 18px Arial';
        ctx.fillText(angle + '°', x + 70, y + 77);
        
        ctx.fillStyle = '#888';
        ctx.font = '12px Arial';
        ctx.fillText('Dist:', x + 130, y + 75);
        ctx.fillStyle = '#fff';
        ctx.fillText(distance + 'px', x + 160, y + 75);
    }
    
    function drawTrajectory(ctx, points) {
        const startX = playerScreenX;
        const startY = playerScreenY;
        
        // Gradiente
        const gradient = ctx.createLinearGradient(startX, startY, currentMouseX, currentMouseY);
        gradient.addColorStop(0, '#00ffff');
        gradient.addColorStop(0.5, '#ffff00');
        gradient.addColorStop(1, '#ff6600');
        
        // Sombra
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#00ffff';
        
        // Línea
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 5]);
        ctx.lineCap = 'round';
        
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
            ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.stroke();
        
        ctx.shadowBlur = 0;
        ctx.setLineDash([]);
        
        // Punto de inicio (TÚ)
        ctx.fillStyle = '#00ffff';
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(startX, startY, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        ctx.fillStyle = '#000';
        ctx.font = 'bold 9px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TÚ', startX, startY);
        
        // Punto de impacto
        const impact = points[points.length - 1];
        
        ctx.strokeStyle = '#ff6600';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(impact.x, impact.y, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        
        ctx.fillStyle = '#ff6600';
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(impact.x, impact.y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Cruz
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(impact.x - 6, impact.y);
        ctx.lineTo(impact.x + 6, impact.y);
        ctx.moveTo(impact.x, impact.y - 6);
        ctx.lineTo(impact.x, impact.y + 6);
        ctx.stroke();
        
        ctx.textAlign = 'left';
    }
    
    // ===== INICIALIZAR =====
    function init() {
        console.log('🚀 Iniciando DragonBound Hack v3.0...');
        
        // Buscar canvas
        findGameCanvas();
        
        // Crear overlay
        createOverlay();
        
        // Interceptar WebSocket
        interceptWebSocket();
        
        // Buscar variables del juego
        setTimeout(() => {
            findGameVariables();
            findPlayerPositionFromUI();
        }, 2000);
        
        // Iniciar render
        requestAnimationFrame(render);
        
        console.log('✅ DragonBound Hack activo');
        console.log('📌 Presiona P sobre tu tanque para fijar posición');
        console.log('📌 Presiona R para resetear');
        console.log('📌 Presiona O para intentar auto-detectar');
    }
    
    // Esperar a que cargue
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(init, 1000));
    } else {
        setTimeout(init, 1000);
    }
})();
`;

    const script = document.createElement('script');
    script.textContent = analyzerCode;
    document.documentElement.appendChild(script);
    script.remove();
    
    console.log('✅ Analizador de juego inyectado');
}
