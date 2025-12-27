// DragonBound Hack v4.0 - Control por Teclado (sin interferir con el juego)
// Mueve el mouse y usa teclas 1 y 2 para fijar posiciones

(function() {
    if (window.__dbHackV4) return;
    window.__dbHackV4 = true;
    
    console.log('%c🎯 DragonBound Hack v4.0', 'color: #e94560; font-size: 24px; font-weight: bold;');
    
    // ============================================
    // CONFIGURACIÓN
    // ============================================
    const config = {
        gravity: 0.10,
        airResistance: 0.999,
        velocityScale: 0.18,
        minPower: 5,
        maxPower: 100,
        wind: 0
    };
    
    // ============================================
    // ESTADO
    // ============================================
    let mouseX = 0, mouseY = 0;
    let playerPos = null;
    let targetPos = null;
    let panelVisible = true;
    let overlayCanvas = null;
    
    let result = { angle: 0, power: 0, points: [], valid: false };
    
    // ============================================
    // CREAR OVERLAY (siempre click-through)
    // ============================================
    function createOverlay() {
        overlayCanvas = document.createElement('canvas');
        overlayCanvas.id = 'db-hack-v4';
        overlayCanvas.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            z-index: 999999;
            pointer-events: none;
        `;
        document.body.appendChild(overlayCanvas);
        
        function resize() {
            overlayCanvas.width = window.innerWidth;
            overlayCanvas.height = window.innerHeight;
        }
        resize();
        window.addEventListener('resize', resize);
    }
    
    // ============================================
    // FÍSICA
    // ============================================
    function simulateShot(startX, startY, angleDeg, power) {
        const points = [];
        const angleRad = angleDeg * (Math.PI / 180);
        const velocity = power * config.velocityScale;
        let vx = velocity * Math.cos(angleRad);
        let vy = -velocity * Math.sin(angleRad);
        let x = startX, y = startY;
        const windEffect = config.wind * 0.003;
        
        for (let t = 0; t < 800; t++) {
            points.push({ x, y });
            vy += config.gravity;
            vx += windEffect;
            vx *= config.airResistance;
            vy *= config.airResistance;
            x += vx;
            y += vy;
            if (y > window.innerHeight + 50 || x < -50 || x > window.innerWidth + 50) break;
        }
        return points;
    }
    
    function calculateOptimalShot() {
        if (!playerPos || !targetPos) {
            result.valid = false;
            return;
        }
        
        const dx = targetPos.x - playerPos.x;
        const direction = dx >= 0 ? 1 : -1;
        
        let bestPower = 50, bestAngle = 45, bestDist = Infinity, bestPoints = [];
        
        for (let power = config.minPower; power <= config.maxPower; power += 1) {
            for (let angle = 15; angle <= 85; angle += 0.5) {
                const realAngle = direction > 0 ? angle : (180 - angle);
                const points = simulateShot(playerPos.x, playerPos.y, realAngle, power);
                
                let minDist = Infinity;
                for (const p of points) {
                    const dist = Math.sqrt((p.x - targetPos.x) ** 2 + (p.y - targetPos.y) ** 2);
                    if (dist < minDist) minDist = dist;
                }
                
                if (minDist < bestDist) {
                    bestDist = minDist;
                    bestPower = power;
                    bestAngle = angle;
                    bestPoints = points;
                }
                if (minDist < 10) break;
            }
            if (bestDist < 10) break;
        }
        
        result = { angle: bestAngle, power: bestPower, points: bestPoints, valid: true };
    }
    
    // ============================================
    // DIBUJAR
    // ============================================
    function draw() {
        if (!overlayCanvas) return;
        const ctx = overlayCanvas.getContext('2d');
        ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
        
        if (!panelVisible) {
            // Solo mostrar indicador pequeño
            ctx.fillStyle = 'rgba(0,0,0,0.7)';
            ctx.fillRect(10, 10, 120, 25);
            ctx.fillStyle = '#e94560';
            ctx.font = '12px Arial';
            ctx.fillText('🎯 [H] Mostrar', 20, 27);
            return;
        }
        
        // Calcular
        if (playerPos && targetPos) {
            calculateOptimalShot();
        }
        
        // Cursor fantasma (donde está el mouse)
        drawGhostCursor(ctx);
        
        // Marcadores fijos
        if (playerPos) {
            drawMarker(ctx, playerPos.x, playerPos.y, 'TÚ', '#00ffff');
        }
        if (targetPos) {
            drawMarker(ctx, targetPos.x, targetPos.y, '🎯', '#ff4444');
        }
        
        // Trayectoria
        if (result.valid && result.points.length > 0) {
            drawTrajectory(ctx, result.points);
        }
        
        // Paneles de información
        if (playerPos && targetPos) {
            drawMainPanel(ctx);
            drawBigPowerIndicator(ctx);
        } else {
            drawInstructions(ctx);
        }
        
        // Controles siempre visibles
        drawControls(ctx);
    }
    
    function drawGhostCursor(ctx) {
        // Círculo que sigue al mouse
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(mouseX, mouseY, 15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        
        // Texto de ayuda
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.font = '11px Arial';
        ctx.textAlign = 'center';
        
        if (!playerPos) {
            ctx.fillText('[1] = Fijar TÚ aquí', mouseX, mouseY + 30);
        } else if (!targetPos) {
            ctx.fillText('[2] = Fijar OBJETIVO aquí', mouseX, mouseY + 30);
        } else {
            ctx.fillText('[1] TÚ  [2] Objetivo', mouseX, mouseY + 30);
        }
    }
    
    function drawMarker(ctx, x, y, label, color) {
        const r = 18;
        
        // Pulso
        const pulse = Math.sin(Date.now() / 200) * 4 + r + 6;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.4;
        ctx.beginPath();
        ctx.arc(x, y, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        
        // Sombra
        ctx.shadowBlur = 15;
        ctx.shadowColor = color;
        
        // Círculo
        ctx.fillStyle = color;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        
        // Label
        ctx.fillStyle = label === 'TÚ' ? '#000' : '#fff';
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x, y);
    }
    
    function drawTrajectory(ctx, points) {
        if (points.length < 2) return;
        
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#00ff00';
        
        const gradient = ctx.createLinearGradient(
            points[0].x, points[0].y,
            points[points.length - 1].x, points[points.length - 1].y
        );
        gradient.addColorStop(0, '#00ffff');
        gradient.addColorStop(0.5, '#00ff00');
        gradient.addColorStop(1, '#ffff00');
        
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
            ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
        
        // Puntos
        for (let i = 0; i < points.length; i += 20) {
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.beginPath();
            ctx.arc(points[i].x, points[i].y, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // Línea al objetivo
        if (targetPos) {
            ctx.strokeStyle = 'rgba(255, 68, 68, 0.3)';
            ctx.setLineDash([5, 5]);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(playerPos.x, playerPos.y);
            ctx.lineTo(targetPos.x, targetPos.y);
            ctx.stroke();
            ctx.setLineDash([]);
        }
    }
    
    function drawInstructions(ctx) {
        const w = 350, h = 160;
        const x = (overlayCanvas.width - w) / 2;
        const y = 80;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.strokeStyle = '#e94560';
        ctx.lineWidth = 2;
        roundRect(ctx, x, y, w, h, 12);
        ctx.fill();
        ctx.stroke();
        
        ctx.fillStyle = '#e94560';
        ctx.font = 'bold 20px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('🎯 DragonBound Hack v4.0', x + w/2, y + 30);
        
        ctx.font = '14px Arial';
        let textY = y + 60;
        
        if (!playerPos) {
            ctx.fillStyle = '#00ffff';
            ctx.fillText('👆 Mueve el mouse a TU TANQUE', x + w/2, textY);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 16px Arial';
            ctx.fillText('y presiona [1]', x + w/2, textY + 25);
        } else {
            ctx.fillStyle = '#00ffff';
            ctx.fillText('✓ TÚ fijado', x + w/2, textY);
            textY += 30;
            ctx.fillStyle = '#ff4444';
            ctx.font = '14px Arial';
            ctx.fillText('👆 Mueve el mouse al ENEMIGO', x + w/2, textY);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 16px Arial';
            ctx.fillText('y presiona [2]', x + w/2, textY + 25);
        }
        
        ctx.fillStyle = '#666';
        ctx.font = '11px Arial';
        ctx.fillText('El juego sigue funcionando normalmente', x + w/2, y + h - 15);
    }
    
    function drawMainPanel(ctx) {
        const x = 15, y = 15;
        const w = 180, h = 130;
        
        ctx.fillStyle = 'rgba(20, 20, 40, 0.95)';
        ctx.strokeStyle = '#e94560';
        ctx.lineWidth = 2;
        roundRect(ctx, x, y, w, h, 10);
        ctx.fill();
        ctx.stroke();
        
        ctx.fillStyle = '#e94560';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'left';
        ctx.fillText('🎯 DB Hack v4', x + 10, y + 22);
        
        // Ángulo grande
        ctx.fillStyle = '#00ffff';
        ctx.font = 'bold 28px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(Math.round(result.angle) + '°', x + w/2, y + 55);
        ctx.fillStyle = '#888';
        ctx.font = '10px Arial';
        ctx.fillText('ÁNGULO', x + w/2, y + 70);
        
        // Potencia
        ctx.textAlign = 'left';
        ctx.fillStyle = '#888';
        ctx.font = '12px Arial';
        ctx.fillText('Potencia:', x + 10, y + 95);
        ctx.fillStyle = '#00ff00';
        ctx.font = 'bold 16px Arial';
        ctx.fillText(Math.round(result.power) + '%', x + 80, y + 95);
        
        // Viento
        ctx.fillStyle = '#888';
        ctx.font = '12px Arial';
        ctx.fillText('Viento:', x + 10, y + 118);
        ctx.fillStyle = '#ffff00';
        const windText = config.wind === 0 ? '0' : (config.wind > 0 ? '→' + config.wind : '←' + Math.abs(config.wind));
        ctx.fillText(windText, x + 80, y + 118);
    }
    
    function drawBigPowerIndicator(ctx) {
        const panelW = 280;
        const panelH = 80;
        const x = overlayCanvas.width / 2 - panelW / 2;
        const y = overlayCanvas.height - panelH - 130;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.strokeStyle = '#00ff00';
        ctx.lineWidth = 3;
        roundRect(ctx, x, y, panelW, panelH, 12);
        ctx.fill();
        ctx.stroke();
        
        ctx.fillStyle = '#00ff00';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('⚡ PARA LA BARRA EN:', x + panelW/2, y + 22);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 36px Arial';
        ctx.fillText(Math.round(result.power) + '%', x + panelW/2, y + 58);
        
        // Barra visual
        const barX = x + 20;
        const barY = y + panelH - 12;
        const barW = panelW - 40;
        const barH = 8;
        
        ctx.fillStyle = '#333';
        roundRect(ctx, barX, barY, barW, barH, 4);
        ctx.fill();
        
        const gradient = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        gradient.addColorStop(0, '#00ff00');
        gradient.addColorStop(0.5, '#ffff00');
        gradient.addColorStop(1, '#ff0000');
        ctx.fillStyle = gradient;
        roundRect(ctx, barX, barY, barW, barH, 4);
        ctx.fill();
        
        // Indicador
        const indicatorX = barX + (barW * result.power / 100);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(indicatorX, barY - 4);
        ctx.lineTo(indicatorX, barY + barH + 4);
        ctx.stroke();
        
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.moveTo(indicatorX, barY - 6);
        ctx.lineTo(indicatorX - 5, barY - 12);
        ctx.lineTo(indicatorX + 5, barY - 12);
        ctx.closePath();
        ctx.fill();
    }
    
    function drawControls(ctx) {
        const x = overlayCanvas.width - 170;
        const y = 15;
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        roundRect(ctx, x, y, 155, 100, 8);
        ctx.fill();
        
        ctx.fillStyle = '#fff';
        ctx.font = '11px Arial';
        ctx.textAlign = 'left';
        
        let textY = y + 18;
        ctx.fillStyle = '#00ffff';
        ctx.fillText('[1] Fijar TÚ', x + 10, textY); textY += 16;
        ctx.fillStyle = '#ff4444';
        ctx.fillText('[2] Fijar OBJETIVO', x + 10, textY); textY += 16;
        ctx.fillStyle = '#ffff00';
        ctx.fillText('[←][→] Viento', x + 10, textY); textY += 16;
        ctx.fillStyle = '#ff9800';
        ctx.fillText('[R] Reset', x + 10, textY); textY += 16;
        ctx.fillStyle = '#888';
        ctx.fillText('[H] Ocultar panel', x + 10, textY);
    }
    
    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }
    
    // ============================================
    // CONTROLES (solo teclado)
    // ============================================
    function setupControls() {
        // Trackear posición del mouse (sin interferir)
        document.addEventListener('mousemove', (e) => {
            mouseX = e.clientX;
            mouseY = e.clientY;
        });
        
        // Controles por teclado
        document.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();
            
            switch(key) {
                case '1':
                    // Fijar posición TÚ
                    playerPos = { x: mouseX, y: mouseY };
                    console.log('%c📍 TÚ fijado:', 'color: #00ffff;', playerPos);
                    break;
                    
                case '2':
                    // Fijar posición OBJETIVO
                    targetPos = { x: mouseX, y: mouseY };
                    console.log('%c🎯 OBJETIVO fijado:', 'color: #ff4444;', targetPos);
                    break;
                    
                case 'r':
                    // Reset
                    playerPos = null;
                    targetPos = null;
                    result = { angle: 0, power: 0, points: [], valid: false };
                    console.log('%c🔄 Reset', 'color: #ff9800;');
                    break;
                    
                case 'h':
                    // Toggle panel
                    panelVisible = !panelVisible;
                    break;
                    
                case 'arrowleft':
                    config.wind = Math.max(-20, config.wind - 1);
                    console.log('%c💨 Viento:', 'color: #ffff00;', config.wind);
                    break;
                    
                case 'arrowright':
                    config.wind = Math.min(20, config.wind + 1);
                    console.log('%c💨 Viento:', 'color: #ffff00;', config.wind);
                    break;
            }
        });
    }
    
    // ============================================
    // LOOP
    // ============================================
    function gameLoop() {
        draw();
        requestAnimationFrame(gameLoop);
    }
    
    // ============================================
    // INIT
    // ============================================
    function init() {
        createOverlay();
        setupControls();
        gameLoop();
        
        console.log('%c✅ DragonBound Hack v4.0', 'color: #00ff00; font-size: 18px;');
        console.log('%c', 'color: #fff;');
        console.log('🎮 NO INTERFIERE CON EL JUEGO');
        console.log('');
        console.log('📌 Instrucciones:');
        console.log('   1. Mueve el mouse a TU TANQUE');
        console.log('   2. Presiona [1] para fijar');
        console.log('   3. Mueve el mouse al ENEMIGO');
        console.log('   4. Presiona [2] para fijar');
        console.log('   5. ¡Listo! Usa el ángulo y fuerza indicados');
        console.log('');
        console.log('⌨️ Controles:');
        console.log('   [1] = Fijar TÚ');
        console.log('   [2] = Fijar OBJETIVO');
        console.log('   [←/→] = Ajustar viento');
        console.log('   [R] = Reset');
        console.log('   [H] = Ocultar/mostrar');
    }
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
    
})();
