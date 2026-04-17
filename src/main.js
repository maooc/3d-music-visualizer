import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

class MusicVisualizer {
    constructor() {
        this.container = document.getElementById('container');
        this.audioContext = null;
        this.analyser = null;
        this.dataArray = null;
        this.source = null;
        this.audioSource = null;
        this.mediaStream = null;
        this.isPlaying = false;
        this.audioMode = null;
        this.visualMode = 'bars';
        this.colorTheme = 'rainbow';
        this.sensitivity = 1.5;
        this.particleSize = 0.3;
        this.motionSpeed = 1.0;
        this.rotationSpeed = 1.0;
        this.responseCurve = 'linear';
        this.smoothness = 0.8;
        this.customColorStart = '#ff0000';
        this.customColorEnd = '#0000ff';
        this.clock = new THREE.Clock();
        this.frameCount = 0;
        this.lastTime = performance.now();
        this.previousData = null;
        this.currentVolume = 0;
        
        this.init();
        this.createVisualizers();
        this.setupEventListeners();
        this.loadTemplates();
        this.animate();
    }
    
    init() {
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(0x000000, 0.015);
        
        this.camera = new THREE.PerspectiveCamera(
            75,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );
        this.camera.position.set(0, 30, 60);
        
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.container.appendChild(this.renderer.domElement);
        
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.maxDistance = 150;
        this.controls.minDistance = 20;
        
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
        this.scene.add(ambientLight);
        
        const pointLight = new THREE.PointLight(0x4fc3f7, 1, 100);
        pointLight.position.set(0, 50, 0);
        this.scene.add(pointLight);
        
        window.addEventListener('resize', () => this.onWindowResize());
    }
    
    createVisualizers() {
        this.bars = [];
        this.wavePoints = [];
        this.spherePoints = [];
        this.particles = [];
        
        this.createBars();
        this.createWave();
        this.createSphere();
        this.createParticles();
        
        this.showVisualizer('bars');
    }
    
    createBars() {
        const barCount = 64;
        const radius = 25;
        
        for (let i = 0; i < barCount; i++) {
            const angle = (i / barCount) * Math.PI * 2;
            const geometry = new THREE.BoxGeometry(1.5, 1, 1.5);
            const material = new THREE.MeshPhongMaterial({
                color: this.getBarColor(i / barCount),
                emissive: this.getBarColor(i / barCount),
                emissiveIntensity: 0.3,
                shininess: 100
            });
            
            const bar = new THREE.Mesh(geometry, material);
            bar.position.x = Math.cos(angle) * radius;
            bar.position.z = Math.sin(angle) * radius;
            bar.rotation.y = -angle;
            bar.userData.baseY = 0;
            bar.userData.index = i;
            
            this.bars.push(bar);
            this.scene.add(bar);
        }
    }
    
    createWave() {
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        const colors = [];
        const segments = 128;
        
        for (let i = 0; i < segments; i++) {
            const x = (i / segments - 0.5) * 80;
            positions.push(x, 0, 0);
            
            const color = new THREE.Color();
            color.setHSL(i / segments, 1, 0.5);
            colors.push(color.r, color.g, color.b);
        }
        
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        
        const material = new THREE.LineBasicMaterial({
            vertexColors: true,
            linewidth: 2
        });
        
        this.waveLine = new THREE.Line(geometry, material);
        this.waveLine.visible = false;
        this.scene.add(this.waveLine);
    }
    
    createSphere() {
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        const colors = [];
        const pointCount = 512;
        
        for (let i = 0; i < pointCount; i++) {
            const phi = Math.acos(-1 + (2 * i) / pointCount);
            const theta = Math.sqrt(pointCount * Math.PI) * phi;
            
            const x = 20 * Math.cos(theta) * Math.sin(phi);
            const y = 20 * Math.sin(theta) * Math.sin(phi);
            const z = 20 * Math.cos(phi);
            
            positions.push(x, y, z);
            
            const color = new THREE.Color();
            color.setHSL(i / pointCount, 1, 0.5);
            colors.push(color.r, color.g, color.b);
        }
        
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        
        const material = new THREE.PointsMaterial({
            size: this.particleSize,
            vertexColors: true,
            transparent: true,
            opacity: 0.8
        });
        
        this.spherePoints = new THREE.Points(geometry, material);
        this.spherePoints.visible = false;
        this.scene.add(this.spherePoints);
    }
    
    createParticles() {
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        const colors = [];
        const velocities = [];
        const particleCount = 2000;
        
        for (let i = 0; i < particleCount; i++) {
            positions.push(
                (Math.random() - 0.5) * 100,
                (Math.random() - 0.5) * 100,
                (Math.random() - 0.5) * 100
            );
            
            velocities.push(
                (Math.random() - 0.5) * 0.5,
                (Math.random() - 0.5) * 0.5,
                (Math.random() - 0.5) * 0.5
            );
            
            const color = new THREE.Color();
            color.setHSL(Math.random(), 1, 0.5);
            colors.push(color.r, color.g, color.b);
        }
        
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.userData.velocities = velocities;
        
        const material = new THREE.PointsMaterial({
            size: this.particleSize,
            vertexColors: true,
            transparent: true,
            opacity: 0.6,
            blending: THREE.AdditiveBlending
        });
        
        this.particleSystem = new THREE.Points(geometry, material);
        this.particleSystem.visible = false;
        this.scene.add(this.particleSystem);
    }
    
    getBarColor(t) {
        if (this.colorTheme === 'custom') {
            const startColor = new THREE.Color(this.customColorStart);
            const endColor = new THREE.Color(this.customColorEnd);
            return startColor.lerp(endColor, t);
        }
        
        const themes = {
            rainbow: () => new THREE.Color().setHSL(t, 1, 0.5),
            fire: () => new THREE.Color().setHSL(0.05 - t * 0.05, 1, 0.5),
            ocean: () => new THREE.Color().setHSL(0.55 + t * 0.1, 1, 0.5),
            neon: () => new THREE.Color().setHSL(0.8 + t * 0.2, 1, 0.5)
        };
        
        return themes[this.colorTheme] ? themes[this.colorTheme]() : new THREE.Color().setHSL(t, 1, 0.5);
    }
    
    showVisualizer(mode) {
        this.bars.forEach(bar => bar.visible = mode === 'bars');
        this.waveLine.visible = mode === 'wave';
        this.spherePoints.visible = mode === 'sphere';
        this.particleSystem.visible = mode === 'particles';
        this.visualMode = mode;
    }
    
    updateColors() {
        this.bars.forEach((bar, i) => {
            bar.material.color = this.getBarColor(i / this.bars.length);
            bar.material.emissive = this.getBarColor(i / this.bars.length);
        });
        
        const waveColors = this.waveLine.geometry.attributes.color.array;
        for (let i = 0; i < waveColors.length / 3; i++) {
            const color = this.getBarColor(i / (waveColors.length / 3));
            waveColors[i * 3] = color.r;
            waveColors[i * 3 + 1] = color.g;
            waveColors[i * 3 + 2] = color.b;
        }
        this.waveLine.geometry.attributes.color.needsUpdate = true;
        
        const sphereColors = this.spherePoints.geometry.attributes.color.array;
        for (let i = 0; i < sphereColors.length / 3; i++) {
            const color = this.getBarColor(i / (sphereColors.length / 3));
            sphereColors[i * 3] = color.r;
            sphereColors[i * 3 + 1] = color.g;
            sphereColors[i * 3 + 2] = color.b;
        }
        this.spherePoints.geometry.attributes.color.needsUpdate = true;
    }
    
    updateParticleSize() {
        const size = this.particleSize;
        if (this.spherePoints.material) {
            this.spherePoints.material.size = size;
        }
        if (this.particleSystem.material) {
            this.particleSystem.material.size = size;
        }
    }
    
    applyResponseCurve(value) {
        const normalized = value / 255;
        let result;
        
        switch (this.responseCurve) {
            case 'easeIn':
                result = normalized * normalized;
                break;
            case 'easeOut':
                result = 1 - Math.pow(1 - normalized, 2);
                break;
            case 'easeInOut':
                result = normalized < 0.5 
                    ? 2 * normalized * normalized 
                    : 1 - Math.pow(-2 * normalized + 2, 2) / 2;
                break;
            default:
                result = normalized;
        }
        
        return result * 255;
    }
    
    smoothData(currentData) {
        if (!this.previousData || this.smoothness === 0) {
            this.previousData = new Float32Array(currentData.length);
            for (let i = 0; i < currentData.length; i++) {
                this.previousData[i] = currentData[i];
            }
            return currentData;
        }
        
        const smoothed = new Float32Array(currentData.length);
        for (let i = 0; i < currentData.length; i++) {
            smoothed[i] = this.previousData[i] * this.smoothness + currentData[i] * (1 - this.smoothness);
            this.previousData[i] = smoothed[i];
        }
        
        return smoothed;
    }
    
    setupEventListeners() {
        document.getElementById('audioFile').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) this.loadAudioFile(file);
        });
        
        document.getElementById('micBtn').addEventListener('click', () => {
            this.useMicrophone();
        });
        
        document.getElementById('visualMode').addEventListener('change', (e) => {
            this.showVisualizer(e.target.value);
        });
        
        document.getElementById('colorTheme').addEventListener('change', (e) => {
            this.colorTheme = e.target.value;
            const customPanel = document.getElementById('customColorPanel');
            if (e.target.value === 'custom') {
                customPanel.classList.remove('hidden');
            } else {
                customPanel.classList.add('hidden');
            }
            this.updateColors();
        });
        
        document.getElementById('colorStart').addEventListener('input', (e) => {
            this.customColorStart = e.target.value;
            this.updateColors();
        });
        
        document.getElementById('colorEnd').addEventListener('input', (e) => {
            this.customColorEnd = e.target.value;
            this.updateColors();
        });
        
        document.getElementById('sensitivity').addEventListener('input', (e) => {
            this.sensitivity = parseFloat(e.target.value);
            document.getElementById('sensitivityValue').textContent = this.sensitivity.toFixed(1);
        });
        
        document.getElementById('particleSize').addEventListener('input', (e) => {
            this.particleSize = parseFloat(e.target.value);
            document.getElementById('particleSizeValue').textContent = this.particleSize.toFixed(1);
            this.updateParticleSize();
        });
        
        document.getElementById('motionSpeed').addEventListener('input', (e) => {
            this.motionSpeed = parseFloat(e.target.value);
            document.getElementById('motionSpeedValue').textContent = this.motionSpeed.toFixed(1);
        });
        
        document.getElementById('rotationSpeed').addEventListener('input', (e) => {
            this.rotationSpeed = parseFloat(e.target.value);
            document.getElementById('rotationSpeedValue').textContent = this.rotationSpeed.toFixed(1);
        });
        
        document.getElementById('responseCurve').addEventListener('change', (e) => {
            this.responseCurve = e.target.value;
        });
        
        document.getElementById('smoothness').addEventListener('input', (e) => {
            this.smoothness = parseFloat(e.target.value);
            document.getElementById('smoothnessValue').textContent = this.smoothness.toFixed(2);
        });
        
        document.getElementById('togglePanel').addEventListener('click', () => {
            const controls = document.getElementById('controls');
            const btn = document.getElementById('togglePanel');
            controls.classList.toggle('panel-collapsed');
            btn.textContent = controls.classList.contains('panel-collapsed') ? '+' : '−';
        });
        
        document.getElementById('saveTemplate').addEventListener('click', () => {
            this.saveTemplate();
        });
        
        document.getElementById('loadTemplate').addEventListener('click', () => {
            this.loadSelectedTemplate();
        });
        
        document.getElementById('deleteTemplate').addEventListener('click', () => {
            this.deleteSelectedTemplate();
        });
        
        document.getElementById('resetDefault').addEventListener('click', () => {
            this.resetToDefault();
        });
    }
    
    updateAudioStatus(status, isMic = false) {
        const statusDot = document.querySelector('.status-dot');
        const statusText = document.querySelector('.status-text');
        const audioModeEl = document.getElementById('audioMode');
        
        statusDot.className = 'status-dot';
        
        if (status === 'connected') {
            statusDot.classList.add(isMic ? 'mic' : 'active');
            statusText.textContent = isMic ? '麦克风已连接' : '音频文件播放中';
            audioModeEl.textContent = isMic ? '🎤 麦克风' : '🎵 文件';
            audioModeEl.className = isMic ? 'mic' : '';
        } else if (status === 'disconnected') {
            statusText.textContent = '未连接';
            audioModeEl.textContent = '';
        } else if (status === 'error') {
            statusText.textContent = '连接失败';
            audioModeEl.textContent = '❌ 错误';
        }
    }
    
    updateVolumeMeter(volume) {
        const volumeBar = document.querySelector('.volume-bar');
        const percentage = Math.min(100, volume * 100);
        volumeBar.style.width = percentage + '%';
    }
    
    async loadAudioFile(file) {
        try {
            if (!this.audioContext) {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            
            if (this.audioSource) {
                this.audioSource.stop();
                this.audioSource = null;
            }
            
            if (this.source) {
                this.source.disconnect();
                this.source = null;
            }
            
            if (this.mediaStream) {
                this.mediaStream.getTracks().forEach(track => track.stop());
                this.mediaStream = null;
            }
            
            const arrayBuffer = await file.arrayBuffer();
            const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
            
            this.audioSource = this.audioContext.createBufferSource();
            this.audioSource.buffer = audioBuffer;
            this.audioSource.loop = true;
            
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            this.analyser.smoothingTimeConstant = 0.8;
            this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
            this.previousData = null;
            
            this.audioSource.connect(this.analyser);
            this.analyser.connect(this.audioContext.destination);
            this.audioSource.start();
            
            this.isPlaying = true;
            this.audioMode = 'file';
            this.updateAudioStatus('connected', false);
            
        } catch (err) {
            console.error('音频文件加载失败:', err);
            this.updateAudioStatus('error');
            alert('音频文件加载失败，请检查文件格式');
        }
    }
    
    async useMicrophone() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false
                }
            });
            
            this.mediaStream = stream;
            
            if (!this.audioContext) {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            
            if (this.audioSource) {
                this.audioSource.stop();
                this.audioSource = null;
            }
            
            this.source = this.audioContext.createMediaStreamSource(stream);
            
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            this.analyser.smoothingTimeConstant = 0.8;
            this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
            this.previousData = null;
            
            this.source.connect(this.analyser);
            this.isPlaying = true;
            this.audioMode = 'mic';
            this.updateAudioStatus('connected', true);
            
        } catch (err) {
            console.error('麦克风访问失败:', err);
            this.updateAudioStatus('error');
            alert('无法访问麦克风，请检查权限设置');
        }
    }
    
    updateVisualizers() {
        if (!this.analyser || !this.dataArray) return;
        
        this.analyser.getByteFrequencyData(this.dataArray);
        
        const smoothedData = this.smoothData(this.dataArray);
        
        let sum = 0;
        for (let i = 0; i < smoothedData.length; i++) {
            sum += smoothedData[i];
        }
        this.currentVolume = sum / (smoothedData.length * 255);
        this.updateVolumeMeter(this.currentVolume);
        
        const time = this.clock.getElapsedTime();
        
        switch (this.visualMode) {
            case 'bars':
                this.updateBars(smoothedData, time);
                break;
            case 'wave':
                this.updateWave(smoothedData, time);
                break;
            case 'sphere':
                this.updateSphere(smoothedData, time);
                break;
            case 'particles':
                this.updateParticles(smoothedData, time);
                break;
        }
    }
    
    updateBars(data, time) {
        const step = Math.floor(data.length / this.bars.length);
        
        this.bars.forEach((bar, i) => {
            const rawValue = data[i * step] || 0;
            const value = this.applyResponseCurve(rawValue);
            const height = (value / 255) * 30 * this.sensitivity;
            
            bar.scale.y = Math.max(0.1, height);
            bar.position.y = bar.scale.y / 2;
            
            const intensity = value / 255;
            bar.material.emissiveIntensity = intensity * 0.5;
            
            bar.rotation.y += 0.001 * this.rotationSpeed;
        });
    }
    
    updateWave(data, time) {
        const positions = this.waveLine.geometry.attributes.position.array;
        const step = Math.floor(data.length / (positions.length / 3));
        
        for (let i = 0; i < positions.length / 3; i++) {
            const rawValue = data[i * step] || 0;
            const value = this.applyResponseCurve(rawValue);
            positions[i * 3 + 1] = (value / 255) * 20 * this.sensitivity;
        }
        
        this.waveLine.geometry.attributes.position.needsUpdate = true;
        this.waveLine.rotation.y = time * 0.1 * this.rotationSpeed;
    }
    
    updateSphere(data, time) {
        const positions = this.spherePoints.geometry.attributes.position.array;
        const step = Math.floor(data.length / (positions.length / 3));
        
        for (let i = 0; i < positions.length / 3; i++) {
            const rawValue = data[i * step] || 0;
            const value = this.applyResponseCurve(rawValue);
            const scale = 1 + (value / 255) * 0.5 * this.sensitivity;
            
            const phi = Math.acos(-1 + (2 * i) / (positions.length / 3));
            const theta = Math.sqrt((positions.length / 3) * Math.PI) * phi;
            
            const baseRadius = 20;
            const radius = baseRadius * scale;
            
            positions[i * 3] = radius * Math.cos(theta + time * 0.2 * this.rotationSpeed) * Math.sin(phi);
            positions[i * 3 + 1] = radius * Math.sin(theta + time * 0.2 * this.rotationSpeed) * Math.sin(phi);
            positions[i * 3 + 2] = radius * Math.cos(phi);
        }
        
        this.spherePoints.geometry.attributes.position.needsUpdate = true;
    }
    
    updateParticles(data, time) {
        const positions = this.particleSystem.geometry.attributes.position.array;
        const velocities = this.particleSystem.geometry.userData.velocities;
        const avgFreq = data.reduce((a, b) => a + b, 0) / data.length;
        const processedAvg = this.applyResponseCurve(avgFreq);
        const intensity = (processedAvg / 255) * this.sensitivity;
        
        for (let i = 0; i < positions.length / 3; i++) {
            positions[i * 3] += velocities[i * 3] * intensity * 2 * this.motionSpeed;
            positions[i * 3 + 1] += velocities[i * 3 + 1] * intensity * 2 * this.motionSpeed;
            positions[i * 3 + 2] += velocities[i * 3 + 2] * intensity * 2 * this.motionSpeed;
            
            if (Math.abs(positions[i * 3]) > 50) velocities[i * 3] *= -1;
            if (Math.abs(positions[i * 3 + 1]) > 50) velocities[i * 3 + 1] *= -1;
            if (Math.abs(positions[i * 3 + 2]) > 50) velocities[i * 3 + 2] *= -1;
        }
        
        this.particleSystem.geometry.attributes.position.needsUpdate = true;
        this.particleSystem.rotation.y = time * 0.1 * this.rotationSpeed;
        this.particleSystem.rotation.x = time * 0.05 * this.rotationSpeed;
    }
    
    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    
    updateFPS() {
        this.frameCount++;
        const currentTime = performance.now();
        
        if (currentTime - this.lastTime >= 1000) {
            document.getElementById('fps').textContent = `FPS: ${this.frameCount}`;
            this.frameCount = 0;
            this.lastTime = currentTime;
        }
    }
    
    getCurrentConfig() {
        return {
            visualMode: this.visualMode,
            colorTheme: this.colorTheme,
            sensitivity: this.sensitivity,
            particleSize: this.particleSize,
            motionSpeed: this.motionSpeed,
            rotationSpeed: this.rotationSpeed,
            responseCurve: this.responseCurve,
            smoothness: this.smoothness,
            customColorStart: this.customColorStart,
            customColorEnd: this.customColorEnd
        };
    }
    
    applyConfig(config) {
        if (config.visualMode) {
            this.visualMode = config.visualMode;
            document.getElementById('visualMode').value = config.visualMode;
            this.showVisualizer(config.visualMode);
        }
        
        if (config.colorTheme) {
            this.colorTheme = config.colorTheme;
            document.getElementById('colorTheme').value = config.colorTheme;
            const customPanel = document.getElementById('customColorPanel');
            if (config.colorTheme === 'custom') {
                customPanel.classList.remove('hidden');
            } else {
                customPanel.classList.add('hidden');
            }
        }
        
        if (config.sensitivity !== undefined) {
            this.sensitivity = config.sensitivity;
            document.getElementById('sensitivity').value = config.sensitivity;
            document.getElementById('sensitivityValue').textContent = config.sensitivity.toFixed(1);
        }
        
        if (config.particleSize !== undefined) {
            this.particleSize = config.particleSize;
            document.getElementById('particleSize').value = config.particleSize;
            document.getElementById('particleSizeValue').textContent = config.particleSize.toFixed(1);
            this.updateParticleSize();
        }
        
        if (config.motionSpeed !== undefined) {
            this.motionSpeed = config.motionSpeed;
            document.getElementById('motionSpeed').value = config.motionSpeed;
            document.getElementById('motionSpeedValue').textContent = config.motionSpeed.toFixed(1);
        }
        
        if (config.rotationSpeed !== undefined) {
            this.rotationSpeed = config.rotationSpeed;
            document.getElementById('rotationSpeed').value = config.rotationSpeed;
            document.getElementById('rotationSpeedValue').textContent = config.rotationSpeed.toFixed(1);
        }
        
        if (config.responseCurve) {
            this.responseCurve = config.responseCurve;
            document.getElementById('responseCurve').value = config.responseCurve;
        }
        
        if (config.smoothness !== undefined) {
            this.smoothness = config.smoothness;
            document.getElementById('smoothness').value = config.smoothness;
            document.getElementById('smoothnessValue').textContent = config.smoothness.toFixed(2);
        }
        
        if (config.customColorStart) {
            this.customColorStart = config.customColorStart;
            document.getElementById('colorStart').value = config.customColorStart;
        }
        
        if (config.customColorEnd) {
            this.customColorEnd = config.customColorEnd;
            document.getElementById('colorEnd').value = config.customColorEnd;
        }
        
        this.updateColors();
    }
    
    saveTemplate() {
        const name = document.getElementById('templateName').value.trim();
        if (!name) {
            alert('请输入模板名称');
            return;
        }
        
        const templates = this.getTemplates();
        templates[name] = this.getCurrentConfig();
        localStorage.setItem('visualizerTemplates', JSON.stringify(templates));
        
        this.loadTemplates();
        document.getElementById('templateName').value = '';
        alert(`模板 "${name}" 已保存`);
    }
    
    getTemplates() {
        try {
            const data = localStorage.getItem('visualizerTemplates');
            return data ? JSON.parse(data) : {};
        } catch {
            return {};
        }
    }
    
    loadTemplates() {
        const templates = this.getTemplates();
        const select = document.getElementById('templateList');
        
        select.innerHTML = '<option value="">选择已保存的模板</option>';
        
        Object.keys(templates).forEach(name => {
            const option = document.createElement('option');
            option.value = name;
            option.textContent = name;
            select.appendChild(option);
        });
    }
    
    loadSelectedTemplate() {
        const name = document.getElementById('templateList').value;
        if (!name) {
            alert('请选择要加载的模板');
            return;
        }
        
        const templates = this.getTemplates();
        if (templates[name]) {
            this.applyConfig(templates[name]);
            alert(`模板 "${name}" 已加载`);
        }
    }
    
    deleteSelectedTemplate() {
        const name = document.getElementById('templateList').value;
        if (!name) {
            alert('请选择要删除的模板');
            return;
        }
        
        if (confirm(`确定要删除模板 "${name}" 吗？`)) {
            const templates = this.getTemplates();
            delete templates[name];
            localStorage.setItem('visualizerTemplates', JSON.stringify(templates));
            this.loadTemplates();
            alert(`模板 "${name}" 已删除`);
        }
    }
    
    resetToDefault() {
        const defaultConfig = {
            visualMode: 'bars',
            colorTheme: 'rainbow',
            sensitivity: 1.5,
            particleSize: 0.3,
            motionSpeed: 1.0,
            rotationSpeed: 1.0,
            responseCurve: 'linear',
            smoothness: 0.8,
            customColorStart: '#ff0000',
            customColorEnd: '#0000ff'
        };
        
        this.applyConfig(defaultConfig);
        alert('已恢复默认设置');
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        this.controls.update();
        this.updateVisualizers();
        this.updateFPS();
        
        this.renderer.render(this.scene, this.camera);
    }
}

new MusicVisualizer();
