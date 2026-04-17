import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

class MusicVisualizer {
    constructor() {
        this.container = document.getElementById('container');
        this.audioContext = null;
        this.analyser = null;
        this.dataArray = null;
        this.source = null;
        this.mediaStream = null;
        this.isPlaying = false;
        this.isMicActive = false;
        this.visualMode = 'bars';
        this.colorTheme = 'rainbow';
        this.sensitivity = 1.5;
        this.smoothing = 0.8;
        this.particleSize = 0.5;
        this.motionSpeed = 1;
        this.rotationIntensity = 1;
        this.glowIntensity = 0.5;
        this.customColorStart = '#ff0000';
        this.customColorEnd = '#00ffff';
        this.clock = new THREE.Clock();
        this.frameCount = 0;
        this.lastTime = performance.now();
        this.templates = this.loadTemplates();
        
        this.init();
        this.createVisualizers();
        this.setupEventListeners();
        this.updateTemplateList();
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
                emissiveIntensity: this.glowIntensity,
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
            
            const color = this.getBarColor(i / segments);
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
            
            const color = this.getBarColor(i / pointCount);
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
            
            const color = this.getBarColor(Math.random());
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
    
    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16) / 255,
            g: parseInt(result[2], 16) / 255,
            b: parseInt(result[3], 16) / 255
        } : null;
    }
    
    lerpColor(color1, color2, t) {
        const c1 = this.hexToRgb(color1);
        const c2 = this.hexToRgb(color2);
        return new THREE.Color(
            c1.r + (c2.r - c1.r) * t,
            c1.g + (c2.g - c1.g) * t,
            c1.b + (c2.b - c1.b) * t
        );
    }
    
    getBarColor(t) {
        const themes = {
            rainbow: () => new THREE.Color().setHSL(t, 1, 0.5),
            fire: () => new THREE.Color().setHSL(0.05 - t * 0.05, 1, 0.5),
            ocean: () => new THREE.Color().setHSL(0.55 + t * 0.1, 1, 0.5),
            neon: () => new THREE.Color().setHSL(0.8 + t * 0.2, 1, 0.5),
            custom: () => this.lerpColor(this.customColorStart, this.customColorEnd, t)
        };
        
        return themes[this.colorTheme]();
    }
    
    showVisualizer(mode) {
        this.bars.forEach(bar => bar.visible = mode === 'bars');
        if (this.waveLine) this.waveLine.visible = mode === 'wave';
        if (this.spherePoints) this.spherePoints.visible = mode === 'sphere';
        if (this.particleSystem) this.particleSystem.visible = mode === 'particles';
        this.visualMode = mode;
    }
    
    updateColors() {
        this.bars.forEach((bar, i) => {
            bar.material.color = this.getBarColor(i / this.bars.length);
            bar.material.emissive = this.getBarColor(i / this.bars.length);
        });
        
        if (this.spherePoints) {
            const colors = this.spherePoints.geometry.attributes.color.array;
            for (let i = 0; i < colors.length / 3; i++) {
                const color = this.getBarColor(i / (colors.length / 3));
                colors[i * 3] = color.r;
                colors[i * 3 + 1] = color.g;
                colors[i * 3 + 2] = color.b;
            }
            this.spherePoints.geometry.attributes.color.needsUpdate = true;
        }
        
        if (this.particleSystem) {
            const colors = this.particleSystem.geometry.attributes.color.array;
            for (let i = 0; i < colors.length / 3; i++) {
                const color = this.getBarColor(Math.random());
                colors[i * 3] = color.r;
                colors[i * 3 + 1] = color.g;
                colors[i * 3 + 2] = color.b;
            }
            this.particleSystem.geometry.attributes.color.needsUpdate = true;
        }
    }
    
    updateParticleSize() {
        if (this.spherePoints) {
            this.spherePoints.material.size = this.particleSize;
        }
        if (this.particleSystem) {
            this.particleSystem.material.size = this.particleSize;
        }
    }
    
    updateGlowIntensity() {
        this.bars.forEach(bar => {
            bar.material.emissiveIntensity = this.glowIntensity;
        });
    }
    
    setupEventListeners() {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.panel-content').forEach(p => p.classList.remove('active'));
                e.target.classList.add('active');
                document.getElementById(e.target.dataset.panel + 'Panel').classList.add('active');
            });
        });
        
        document.getElementById('audioFile').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) this.loadAudioFile(file);
        });
        
        document.getElementById('micBtn').addEventListener('click', () => {
            this.toggleMicrophone();
        });
        
        document.getElementById('visualMode').addEventListener('change', (e) => {
            this.showVisualizer(e.target.value);
        });
        
        document.getElementById('colorTheme').addEventListener('change', (e) => {
            this.colorTheme = e.target.value;
            this.updateColors();
            document.getElementById('customColors').style.display = e.target.value === 'custom' ? 'block' : 'none';
        });
        
        document.getElementById('sensitivity').addEventListener('input', (e) => {
            this.sensitivity = parseFloat(e.target.value);
            document.getElementById('sensitivityValue').textContent = this.sensitivity.toFixed(1);
        });
        
        document.getElementById('smoothing').addEventListener('input', (e) => {
            this.smoothing = parseFloat(e.target.value);
            document.getElementById('smoothingValue').textContent = this.smoothing.toFixed(2);
            if (this.analyser) {
                this.analyser.smoothingTimeConstant = this.smoothing;
            }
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
        
        document.getElementById('rotationIntensity').addEventListener('input', (e) => {
            this.rotationIntensity = parseFloat(e.target.value);
            document.getElementById('rotationValue').textContent = this.rotationIntensity.toFixed(1);
        });
        
        document.getElementById('glowIntensity').addEventListener('input', (e) => {
            this.glowIntensity = parseFloat(e.target.value);
            document.getElementById('glowValue').textContent = this.glowIntensity.toFixed(2);
            this.updateGlowIntensity();
        });
        
        document.getElementById('colorStart').addEventListener('input', (e) => {
            this.customColorStart = e.target.value;
            this.updateColors();
        });
        
        document.getElementById('colorEnd').addEventListener('input', (e) => {
            this.customColorEnd = e.target.value;
            this.updateColors();
        });
        
        document.getElementById('saveTemplate').addEventListener('click', () => {
            this.saveCurrentTemplate();
        });
        
        document.getElementById('customColors').style.display = 'none';
    }
    
    updateMicStatus(status, text) {
        const dot = document.querySelector('.status-dot');
        const btn = document.getElementById('micBtn');
        
        dot.classList.remove('active', 'listening');
        
        if (status === 'active') {
            dot.classList.add('active');
            btn.classList.add('active');
        } else if (status === 'listening') {
            dot.classList.add('listening');
        }
        
        document.getElementById('micStatusText').textContent = text;
    }
    
    updateVolumeMeter() {
        if (!this.analyser || !this.dataArray) return;
        
        this.analyser.getByteFrequencyData(this.dataArray);
        const average = this.dataArray.reduce((a, b) => a + b, 0) / this.dataArray.length;
        const volumePercent = Math.min(100, (average / 255) * 100);
        document.getElementById('volumeBar').style.width = volumePercent + '%';
    }
    
    async toggleMicrophone() {
        if (this.isMicActive) {
            this.stopMicrophone();
        } else {
            await this.useMicrophone();
        }
    }
    
    async useMicrophone() {
        try {
            this.updateMicStatus('listening', '正在连接...');
            
            this.mediaStream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false
                }
            });
            
            if (!this.audioContext) {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            
            if (this.source && this.source.stop) {
                this.source.stop();
            }
            
            this.source = this.audioContext.createMediaStreamSource(this.mediaStream);
            
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            this.analyser.smoothingTimeConstant = this.smoothing;
            this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
            
            this.source.connect(this.analyser);
            this.isPlaying = true;
            this.isMicActive = true;
            
            this.updateMicStatus('active', '正在监听');
            document.getElementById('micBtn').textContent = '关闭麦克风';
            document.getElementById('audioSource').textContent = '音频源: 麦克风';
            
        } catch (err) {
            console.error('麦克风访问失败:', err);
            this.updateMicStatus('', '连接失败');
            document.getElementById('micBtn').textContent = '使用麦克风';
            
            if (err.name === 'NotAllowedError') {
                alert('麦克风权限被拒绝，请在浏览器设置中允许访问麦克风');
            } else if (err.name === 'NotFoundError') {
                alert('未检测到麦克风设备，请检查您的音频设备');
            } else {
                alert('无法访问麦克风: ' + err.message);
            }
        }
    }
    
    stopMicrophone() {
        if (this.mediaStream) {
            this.mediaStream.getTracks().forEach(track => track.stop());
            this.mediaStream = null;
        }
        
        if (this.source) {
            this.source.disconnect();
            this.source = null;
        }
        
        this.isMicActive = false;
        this.isPlaying = false;
        
        this.updateMicStatus('', '未连接');
        document.getElementById('micBtn').textContent = '使用麦克风';
        document.getElementById('micBtn').classList.remove('active');
        document.getElementById('audioSource').textContent = '音频源: 无';
        document.getElementById('volumeBar').style.width = '0%';
    }
    
    async loadAudioFile(file) {
        if (this.isMicActive) {
            this.stopMicrophone();
        }
        
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        
        if (this.source && this.source.stop) {
            this.source.stop();
        }
        
        const arrayBuffer = await file.arrayBuffer();
        const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
        
        this.source = this.audioContext.createBufferSource();
        this.source.buffer = audioBuffer;
        this.source.loop = true;
        
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 256;
        this.analyser.smoothingTimeConstant = this.smoothing;
        this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
        
        this.source.connect(this.analyser);
        this.analyser.connect(this.audioContext.destination);
        this.source.start();
        
        this.isPlaying = true;
        document.getElementById('audioSource').textContent = '音频源: ' + file.name.substring(0, 20);
    }
    
    getCurrentSettings() {
        return {
            visualMode: this.visualMode,
            colorTheme: this.colorTheme,
            sensitivity: this.sensitivity,
            smoothing: this.smoothing,
            particleSize: this.particleSize,
            motionSpeed: this.motionSpeed,
            rotationIntensity: this.rotationIntensity,
            glowIntensity: this.glowIntensity,
            customColorStart: this.customColorStart,
            customColorEnd: this.customColorEnd
        };
    }
    
    applySettings(settings) {
        this.visualMode = settings.visualMode;
        this.colorTheme = settings.colorTheme;
        this.sensitivity = settings.sensitivity;
        this.smoothing = settings.smoothing;
        this.particleSize = settings.particleSize;
        this.motionSpeed = settings.motionSpeed;
        this.rotationIntensity = settings.rotationIntensity;
        this.glowIntensity = settings.glowIntensity;
        this.customColorStart = settings.customColorStart;
        this.customColorEnd = settings.customColorEnd;
        
        document.getElementById('visualMode').value = this.visualMode;
        document.getElementById('colorTheme').value = this.colorTheme;
        document.getElementById('sensitivity').value = this.sensitivity;
        document.getElementById('smoothing').value = this.smoothing;
        document.getElementById('particleSize').value = this.particleSize;
        document.getElementById('motionSpeed').value = this.motionSpeed;
        document.getElementById('rotationIntensity').value = this.rotationIntensity;
        document.getElementById('glowIntensity').value = this.glowIntensity;
        document.getElementById('colorStart').value = this.customColorStart;
        document.getElementById('colorEnd').value = this.customColorEnd;
        
        document.getElementById('sensitivityValue').textContent = this.sensitivity.toFixed(1);
        document.getElementById('smoothingValue').textContent = this.smoothing.toFixed(2);
        document.getElementById('particleSizeValue').textContent = this.particleSize.toFixed(1);
        document.getElementById('motionSpeedValue').textContent = this.motionSpeed.toFixed(1);
        document.getElementById('rotationValue').textContent = this.rotationIntensity.toFixed(1);
        document.getElementById('glowValue').textContent = this.glowIntensity.toFixed(2);
        
        this.showVisualizer(this.visualMode);
        this.updateColors();
        this.updateParticleSize();
        this.updateGlowIntensity();
        
        document.getElementById('customColors').style.display = this.colorTheme === 'custom' ? 'block' : 'none';
    }
    
    saveCurrentTemplate() {
        const name = document.getElementById('templateName').value.trim();
        if (!name) {
            alert('请输入模板名称');
            return;
        }
        
        const template = {
            id: Date.now(),
            name: name,
            settings: this.getCurrentSettings()
        };
        
        this.templates.push(template);
        this.saveTemplates();
        this.updateTemplateList();
        document.getElementById('templateName').value = '';
    }
    
    applyTemplate(id) {
        const template = this.templates.find(t => t.id === id);
        if (template) {
            this.applySettings(template.settings);
        }
    }
    
    deleteTemplate(id) {
        this.templates = this.templates.filter(t => t.id !== id);
        this.saveTemplates();
        this.updateTemplateList();
    }
    
    saveTemplates() {
        localStorage.setItem('visualizerTemplates', JSON.stringify(this.templates));
    }
    
    loadTemplates() {
        const saved = localStorage.getItem('visualizerTemplates');
        return saved ? JSON.parse(saved) : [];
    }
    
    updateTemplateList() {
        const container = document.getElementById('templateList');
        container.innerHTML = '';
        
        if (this.templates.length === 0) {
            container.innerHTML = '<p style="color:#888; font-size:12px; padding:10px;">暂无保存的模板</p>';
            return;
        }
        
        this.templates.forEach(template => {
            const item = document.createElement('div');
            item.className = 'template-item';
            item.innerHTML = `
                <span class="template-item-name">${template.name}</span>
                <div class="template-item-actions">
                    <button class="template-btn apply" data-id="${template.id}">应用</button>
                    <button class="template-btn delete" data-id="${template.id}">删除</button>
                </div>
            `;
            
            item.querySelector('.apply').addEventListener('click', (e) => {
                e.stopPropagation();
                this.applyTemplate(template.id);
            });
            
            item.querySelector('.delete').addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteTemplate(template.id);
            });
            
            container.appendChild(item);
        });
    }
    
    updateVisualizers() {
        if (!this.analyser || !this.dataArray) return;
        
        this.analyser.getByteFrequencyData(this.dataArray);
        
        const time = this.clock.getElapsedTime() * this.motionSpeed;
        
        switch (this.visualMode) {
            case 'bars':
                this.updateBars(time);
                break;
            case 'wave':
                this.updateWave(time);
                break;
            case 'sphere':
                this.updateSphere(time);
                break;
            case 'particles':
                this.updateParticles(time);
                break;
        }
    }
    
    updateBars(time) {
        const step = Math.floor(this.dataArray.length / this.bars.length);
        
        this.bars.forEach((bar, i) => {
            const value = this.dataArray[i * step] || 0;
            const height = (value / 255) * 30 * this.sensitivity;
            
            bar.scale.y = Math.max(0.1, height);
            bar.position.y = bar.scale.y / 2;
            
            const intensity = value / 255;
            bar.material.emissiveIntensity = intensity * this.glowIntensity;
            
            bar.rotation.y += 0.001 * this.rotationIntensity;
        });
    }
    
    updateWave(time) {
        const positions = this.waveLine.geometry.attributes.position.array;
        const step = Math.floor(this.dataArray.length / (positions.length / 3));
        
        for (let i = 0; i < positions.length / 3; i++) {
            const value = this.dataArray[i * step] || 0;
            positions[i * 3 + 1] = (value / 255) * 20 * this.sensitivity;
        }
        
        this.waveLine.geometry.attributes.position.needsUpdate = true;
        this.waveLine.rotation.y = time * 0.1 * this.rotationIntensity;
    }
    
    updateSphere(time) {
        const positions = this.spherePoints.geometry.attributes.position.array;
        const step = Math.floor(this.dataArray.length / (positions.length / 3));
        
        for (let i = 0; i < positions.length / 3; i++) {
            const value = this.dataArray[i * step] || 0;
            const scale = 1 + (value / 255) * 0.5 * this.sensitivity;
            
            const phi = Math.acos(-1 + (2 * i) / (positions.length / 3));
            const theta = Math.sqrt((positions.length / 3) * Math.PI) * phi;
            
            const baseRadius = 20;
            const radius = baseRadius * scale;
            
            positions[i * 3] = radius * Math.cos(theta + time * 0.2 * this.rotationIntensity) * Math.sin(phi);
            positions[i * 3 + 1] = radius * Math.sin(theta + time * 0.2 * this.rotationIntensity) * Math.sin(phi);
            positions[i * 3 + 2] = radius * Math.cos(phi);
        }
        
        this.spherePoints.geometry.attributes.position.needsUpdate = true;
    }
    
    updateParticles(time) {
        const positions = this.particleSystem.geometry.attributes.position.array;
        const velocities = this.particleSystem.geometry.userData.velocities;
        const avgFreq = this.dataArray.reduce((a, b) => a + b, 0) / this.dataArray.length;
        const intensity = (avgFreq / 255) * this.sensitivity;
        
        for (let i = 0; i < positions.length / 3; i++) {
            positions[i * 3] += velocities[i * 3] * intensity * 2 * this.motionSpeed;
            positions[i * 3 + 1] += velocities[i * 3 + 1] * intensity * 2 * this.motionSpeed;
            positions[i * 3 + 2] += velocities[i * 3 + 2] * intensity * 2 * this.motionSpeed;
            
            if (Math.abs(positions[i * 3]) > 50) velocities[i * 3] *= -1;
            if (Math.abs(positions[i * 3 + 1]) > 50) velocities[i * 3 + 1] *= -1;
            if (Math.abs(positions[i * 3 + 2]) > 50) velocities[i * 3 + 2] *= -1;
        }
        
        this.particleSystem.geometry.attributes.position.needsUpdate = true;
        this.particleSystem.rotation.y = time * 0.1 * this.rotationIntensity;
        this.particleSystem.rotation.x = time * 0.05 * this.rotationIntensity;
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
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        this.controls.update();
        this.updateVisualizers();
        this.updateVolumeMeter();
        this.updateFPS();
        
        this.renderer.render(this.scene, this.camera);
    }
}

new MusicVisualizer();