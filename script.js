const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const COLS = 3;
const ROWS = 3;

let displayWidth = 0;
let displayHeight = 0;
let charX = 0;
let charY = 0;

const state = {
    SING: 'sing',
    DANCE: 'dance',
    WAVE: 'wave'
};

let currentState = state.SING;
let currentFrameIdx = 0;
let totalElapsedTime = 0;
let lastTime = 0;

let isFading = false;
let fadeTimer = 0;

// frame interval for 100-150ms per frame -> 125ms (~8 FPS)
const frameInterval = 125; 

// Offscreen canvases for preprocessed (transparent) sprite sheets
const offscreenIdle = document.createElement('canvas');
const offscreenAttack = document.createElement('canvas');
const offscreenWave = document.createElement('canvas');

const idleImage = new Image();
const attackImage = new Image();
const waveImage = new Image();

let idleLoaded = false;
let attackLoaded = false;
let waveLoaded = false;

function removeBackground(imageElement, targetCanvas) {
    targetCanvas.width = imageElement.width;
    targetCanvas.height = imageElement.height;
    const tCtx = targetCanvas.getContext('2d');
    tCtx.drawImage(imageElement, 0, 0);
    
    // Safety check if image is broken
    if (imageElement.width === 0) return;

    const imageData = tCtx.getImageData(0, 0, targetCanvas.width, targetCanvas.height);
    const data = imageData.data;
    
    // Pick the top-left pixel as the background color
    const bgR = data[0];
    const bgG = data[1];
    const bgB = data[2];
    
    // Minor tolerance for compression artifacts
    const isBg = (idx) => {
        return Math.abs(data[idx] - bgR) < 10 && 
               Math.abs(data[idx+1] - bgG) < 10 && 
               Math.abs(data[idx+2] - bgB) < 10 && 
               data[idx+3] > 0;
    };
    
    const width = targetCanvas.width;
    const height = targetCanvas.height;
    const visited = new Uint8Array(width * height);
    const stack = [0]; 
    
    while(stack.length > 0) {
        const vIdx = stack.pop();
        const idx = vIdx * 4;
        
        if (visited[vIdx]) continue;
        visited[vIdx] = 1;
        
        if (isBg(idx)) {
            data[idx+3] = 0; // Make transparent
            
            const x = vIdx % width;
            const y = Math.floor(vIdx / width);
            
            if (x + 1 < width && !visited[vIdx + 1]) stack.push(vIdx + 1);
            if (x - 1 >= 0 && !visited[vIdx - 1]) stack.push(vIdx - 1);
            if (y + 1 < height && !visited[vIdx + width]) stack.push(vIdx + width);
            if (y - 1 >= 0 && !visited[vIdx - width]) stack.push(vIdx - width);
        }
    }
    
    tCtx.putImageData(imageData, 0, 0);
}

function setAnimation(newState) {
    if (currentState === newState) return;
    currentState = newState;
    currentFrameIdx = 0;
    totalElapsedTime = 0;
    
    // UI Update
    document.querySelectorAll('.control-btn').forEach(btn => btn.classList.remove('active'));
    if (newState === state.SING) document.getElementById('btnSing').classList.add('active');
    if (newState === state.DANCE) document.getElementById('btnDance').classList.add('active');
    if (newState === state.WAVE) document.getElementById('btnWave').classList.add('active');

    // Simple transition flag
    isFading = true;
    fadeTimer = 300; // 300ms fade
}

// Add event listeners for UI Buttons
document.getElementById('btnSing').addEventListener('click', () => setAnimation(state.SING));
document.getElementById('btnDance').addEventListener('click', () => setAnimation(state.DANCE));
document.getElementById('btnWave').addEventListener('click', () => setAnimation(state.WAVE));

function init() {
    if (idleLoaded && attackLoaded && waveLoaded) {
        // Preprocess to remove backgrounds continuously
        removeBackground(idleImage, offscreenIdle);
        removeBackground(attackImage, offscreenAttack);
        removeBackground(waveImage, offscreenWave);
        
        resizeCanvas();
        requestAnimationFrame(animate);
    }
}

idleImage.onload = () => { idleLoaded = true; init(); };
attackImage.onload = () => { attackLoaded = true; init(); };
waveImage.onload = () => { waveLoaded = true; init(); };

idleImage.src = 'samurai_sing.png';
attackImage.src = 'samurai_dance.png';
waveImage.src = 'samurai_wave.png';

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    if (idleLoaded && attackLoaded && waveLoaded) {
        const frameHeightOrig = idleImage.height / ROWS;
        const frameWidthOrig = idleImage.width / COLS;
        
        // Size properly on screen and anchor to center
        const scale = (window.innerHeight * 0.8) / frameHeightOrig;
        displayHeight = frameHeightOrig * scale;
        displayWidth = frameWidthOrig * scale;
        
        charY = (window.innerHeight / 2) - (displayHeight / 2);
        charX = (window.innerWidth / 2) - (displayWidth / 2);
    }
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function animate(timeStamp) {
    if (!lastTime) lastTime = timeStamp;
    const deltaTime = timeStamp - lastTime;
    lastTime = timeStamp;

    // Prevent massive time jumps
    const cappedDelta = Math.min(deltaTime, 50);
    totalElapsedTime += cappedDelta;
    
    const totalFrames = COLS * ROWS; 
    
    // Animation sequencer
    if (totalElapsedTime >= frameInterval) {
        totalElapsedTime %= frameInterval;
        currentFrameIdx++;
        
        if (currentFrameIdx >= totalFrames) {
            currentFrameIdx = 0;
            // No automatic transition; loop the selected animation
        }
    }
    
    const col = currentFrameIdx % COLS;
    const row = Math.floor(currentFrameIdx / COLS);
    
    // Use active image dimension structure
    let activeImage;
    let activeCanvas;
    
    if (currentState === state.SING) {
        activeImage = idleImage;
        activeCanvas = offscreenIdle;
    } else if (currentState === state.DANCE) {
        activeImage = attackImage;
        activeCanvas = offscreenAttack;
    } else {
        activeImage = waveImage;
        activeCanvas = offscreenWave;
    }
    
    const frameWidthOrig = activeImage.width / COLS;
    const frameHeightOrig = activeImage.height / ROWS;
    const sourceX = col * frameWidthOrig;
    const sourceY = row * frameHeightOrig;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const renderX = charX;
    const renderY = charY;
    const renderWidth = displayWidth;
    const renderHeight = displayHeight;

    // Soft graphical shadow under feet aligned perfectly
    const shadowCx = renderX + (renderWidth / 2);
    const shadowCy = renderY + displayHeight * 0.82; 
    const shadowRx = renderWidth * 0.15;
    const shadowRy = renderHeight * 0.02;

    ctx.save();
    ctx.translate(shadowCx, shadowCy);
    ctx.scale(1, shadowRy / shadowRx);

    const shadowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, shadowRx);
    shadowGrad.addColorStop(0, 'rgba(255, 255, 255, 0.2)'); 
    shadowGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');    

    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(0, 0, shadowRx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw the active state frame onto canvas
    ctx.save();
    const snappedX = Math.round(renderX);
    const snappedY = Math.round(renderY);
    const snappedWidth = Math.round(renderWidth);
    const snappedHeight = Math.round(renderHeight);

    // Fade-in easing for smooth state transition
    if (isFading) {
        fadeTimer -= cappedDelta;
        if (fadeTimer <= 0) {
            isFading = false;
            ctx.globalAlpha = 1.0;
        } else {
            ctx.globalAlpha = 1.0 - (fadeTimer / 300); // fade in from 0 to 1 over 300ms
        }
    } else {
        ctx.globalAlpha = 1.0;
    }

    ctx.drawImage(
        activeCanvas,
        sourceX, sourceY, frameWidthOrig, frameHeightOrig,
        snappedX, snappedY, snappedWidth, snappedHeight
    );

    ctx.restore();

    requestAnimationFrame(animate);
}
