// DragonBound Game Analyzer
// Este script analiza el juego y extrae la posición del jugador automáticamente

(function() {
    if (window.__dbHackInjected) return;
    window.__dbHackInjected = true;
    
    console.log('🎯 DragonBound Hack - Iniciando análisis del juego...');
    
    // Estado del hack
    const hackState = {
        playerPos: null,
        enemyPos: null,
        angle: 0,
        power: 0,
        wind: 0,
        isMyTurn: false,
        gameCanvas: null,
        gameContext: null
    };
    
    // Buscar el canvas del juego
    function findGameCanvas() {
        const canvases = document.querySelectorAll('canvas');
        for (const canvas of canvases) {
            if (canvas.width > 500 && canvas.height > 300) {
                hackState.gameCanvas = canvas;
                hackState.gameContext = canvas.getContext('2d');
                console.log('✅ Canvas del juego encontrado:', canvas.width, 'x', canvas.height);
                return canvas;
            }
        }
        return null;
    }
    
    // Buscar variables del juego en window
    function findGameVariables() {
        const found = {};
        
        // Buscar objetos que parezcan del juego
        for (const key in window) {
            try {
                const obj = window[key];
                if (obj && typeof obj === 'object') {
                    // Buscar objetos con propiedades de jugador
                    if (obj.players || obj.player || obj.tanks || obj.game) {
                        found[key] = obj;
                        console.log('🔍 Posible objeto del juego:', key);
                    }
                    // Buscar arrays de jugadores
                    if (Array.isArray(obj) && obj.length > 0 && obj[0] && (obj[0].x !== undefined || obj[0].pos !== undefined)) {
                        found[key + '_array'] = obj;
                        console.log('🔍 Posible array de jugadores:', key);
                    }
                }
            } catch (e) {}
        }
        
        return found;
    }
    
    // Analizar el canvas para detectar posiciones (usando análisis de píxeles)
    function analyzeCanvasForPlayers() {
        if (!hackState.gameCanvas) return null;
        
        const canvas = hackState.gameCanvas;
        const ctx = canvas.getContext('2d');
        
        try {
            // Obtener datos de imagen del canvas
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            
            // Buscar colores específicos del juego (tanques, indicadores)
            // Los tanques suelen tener colores distintivos
            
            const positions = [];
            
            // Buscar el indicador de turno (suele ser un número sobre el jugador)
            // o buscar colores específicos de los tanques
            
            for (let y = 0; y < canvas.height; y += 10) {
                for (let x = 0; x < canvas.width; x += 10) {
                    const i = (y * canvas.width + x) * 4;
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    
                    // Detectar colores brillantes (indicadores del juego)
                    // Cyan brillante (como el indicador de turno)
                    if (r < 100 && g > 200 && b > 200) {
                        positions.push({ x, y, type: 'cyan' });
                    }
                    // Verde brillante (equipo verde)
                    if (r < 100 && g > 200 && b < 100) {
                        positions.push({ x, y, type: 'green' });
                    }
                    // Naranja (equipo naranja)
                    if (r > 200 && g > 100 && g < 180 && b < 100) {
                        positions.push({ x, y, type: 'orange' });
                    }
                }
            }
            
            return positions;
        } catch (e) {
            console.log('No se pudo analizar canvas:', e.message);
            return null;
        }
    }
    
    // Hook en requestAnimationFrame para capturar el estado del juego
    const originalRAF = window.requestAnimationFrame;
    let frameCount = 0;
    
    window.requestAnimationFrame = function(callback) {
        return originalRAF.call(window, function(timestamp) {
            frameCount++;
            
            // Cada 30 frames, analizar el estado
            if (frameCount % 30 === 0) {
                updateGameState();
            }
            
            return callback(timestamp);
        });
    };
    
    // Actualizar estado del juego
    function updateGameState() {
        if (!hackState.gameCanvas) {
            findGameCanvas();
        }
        
        // Buscar elementos del DOM que indiquen el estado del juego
        // Ángulo
        const angleElements = document.querySelectorAll('[class*="angle"], [id*="angle"]');
        angleElements.forEach(el => {
            const text = el.textContent || el.innerText;
            const match = text.match(/(\d+)/);
            if (match) {
                hackState.angle = parseInt(match[1]);
            }
        });
        
        // Buscar el indicador de turno
        const turnIndicator = document.querySelector('[class*="turn"], [id*="turn"]');
        if (turnIndicator) {
            hackState.isMyTurn = turnIndicator.textContent.includes('Tu turno') || 
                                  turnIndicator.classList.contains('active');
        }
    }
    
    // Crear overlay interno en el canvas del juego
    function createInGameOverlay() {
        const overlay = document.createElement('canvas');
        overlay.id = 'db-hack-overlay';
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 99999;
        `;
        document.body.appendChild(overlay);
        
        function resizeOverlay() {
            overlay.width = window.innerWidth;
            overlay.height = window.innerHeight;
        }
        resizeOverlay();
        window.addEventListener('resize', resizeOverlay);
        
        return overlay;
    }
    
    // Variables para tracking del mouse
    let mouseX = 0;
    let mouseY = 0;
    let playerX = null;
    let playerY = null;
    let isRightMouseDown = false;
    
    // Física del juego (ajustable)
    const physics = {
        gravity: 0.15,
        airResistance: 0.997,
        baseVelocity: 11
    };
    
    // Calcular trayectoria
    function calculateTrajectory(startX, startY, targetX, targetY) {
        const points = [];
        
        const dx = targetX - startX;
        const dy = targetY - startY;
        const angleRad = Math.atan2(dy, dx);
        
        const velocity = physics.baseVelocity;
        let vx = velocity * Math.cos(angleRad);
        let vy = velocity * Math.sin(angleRad);
        
        let x = startX;
        let y = startY;
        
        for (let t = 0; t < 500; t++) {
            points.push({ x, y });
            
            vy += physics.gravity;
            vx *= physics.airResistance;
            vy *= physics.airResistance;
            
            x += vx;
            y += vy;
            
            if (y > window.innerHeight + 50 || x < -50 || x > window.innerWidth + 50) break;
        }
        
        // Calcular ángulo para mostrar
        let angleDeg = -angleRad * (180 / Math.PI);
        if (angleDeg < 0) angleDeg += 360;
        
        return { points, angle: angleDeg.toFixed(1) };
    }
    
    // Dibujar en el overlay
    function drawOverlay(overlayCanvas) {
        const ctx = overlayCanvas.getContext('2d');
        ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
        
        // Si no hay posición del jugador, mostrar instrucciones
        if (playerX === null || playerY === null) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(10, 10, 300, 80);
            ctx.fillStyle = '#00ffff';
            ctx.font = 'bold 16px Arial';
            ctx.fillText('🎯 DragonBound Hack Activo', 20, 35);
            ctx.fillStyle = '#ffff00';
            ctx.font = '14px Arial';
            ctx.fillText('CLIC DERECHO sobre tu personaje', 20, 55);
            ctx.fillText('para fijar el punto de disparo', 20, 75);
            return;
        }
        
        // Calcular trayectoria
        const { points, angle } = calculateTrajectory(playerX, playerY, mouseX, mouseY);
        
        if (points.length < 2) return;
        
        // Dibujar trayectoria con gradiente
        const gradient = ctx.createLinearGradient(playerX, playerY, mouseX, mouseY);
        gradient.addColorStop(0, '#00ffff');
        gradient.addColorStop(0.5, '#ffff00');
        gradient.addColorStop(1, '#ff8800');
        
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 5]);
        ctx.lineCap = 'round';
        
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#00ffff';
        
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
            ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.stroke();
        
        ctx.shadowBlur = 0;
        ctx.setLineDash([]);
        
        // Dibujar punto de inicio (TÚ)
        ctx.fillStyle = '#00ffff';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(playerX, playerY, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        ctx.fillStyle = '#000';
        ctx.font = 'bold 8px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TÚ', playerX, playerY);
        
        // Punto de impacto
        const impactPoint = points[points.length - 1];
        ctx.fillStyle = '#ff8800';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(impactPoint.x, impactPoint.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Cruz en impacto
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(impactPoint.x - 8, impactPoint.y);
        ctx.lineTo(impactPoint.x + 8, impactPoint.y);
        ctx.moveTo(impactPoint.x, impactPoint.y - 8);
        ctx.lineTo(impactPoint.x, impactPoint.y + 8);
        ctx.stroke();
        
        // Panel de información
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(10, 10, 180, 100);
        ctx.strokeStyle = '#e94560';
        ctx.lineWidth = 2;
        ctx.strokeRect(10, 10, 180, 100);
        
        ctx.fillStyle = '#e94560';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'left';
        ctx.fillText('🎯 DragonBound Hack', 20, 30);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px Arial';
        ctx.fillText(`Ángulo: ${angle}°`, 20, 50);
        ctx.fillText(`Posición: ${Math.round(playerX)}, ${Math.round(playerY)}`, 20, 70);
        
        ctx.fillStyle = '#4caf50';
        ctx.fillText('✓ Posición fijada', 20, 90);
    }
    
    // Inicializar
    function init() {
        console.log('🚀 Inicializando DragonBound Hack...');
        
        // Crear overlay
        const overlay = createInGameOverlay();
        
        // Eventos del mouse
        document.addEventListener('mousemove', (e) => {
            mouseX = e.clientX;
            mouseY = e.clientY;
        });
        
        document.addEventListener('mousedown', (e) => {
            if (e.button === 2) { // Clic derecho
                playerX = e.clientX;
                playerY = e.clientY;
                console.log('📍 Posición fijada:', playerX, playerY);
            }
        });
        
        document.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            return false;
        });
        
        // Loop de renderizado
        function render() {
            drawOverlay(overlay);
            requestAnimationFrame(render);
        }
        render();
        
        // Buscar canvas del juego
        setTimeout(() => {
            findGameCanvas();
            const gameVars = findGameVariables();
            console.log('Variables del juego encontradas:', Object.keys(gameVars));
        }, 2000);
        
        console.log('✅ DragonBound Hack iniciado correctamente');
        console.log('📌 Usa CLIC DERECHO sobre tu personaje para fijar posición');
    }
    
    // Esperar a que el DOM esté listo
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

