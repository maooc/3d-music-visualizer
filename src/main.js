import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

class MusicVisualizer {
    constructor() {
        this.container = document.getElementById('container');
        this.audioContext = null;
        this.analyser = null;
        this.dataArray = null;
        this.source = null;
        this.isPlaying = false;
        this.visualMode = 'bars';
        this.colorTheme = 'rainbow';
        this.sensitivity = 1.5;
        this.clock = new THREE.Clock();
        this.frameCount = 0;
        this.lastTime = performance.now();
        
        this.init();
        this.createVisualizers();
        this.setupEventListeners();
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
            size: 0.5,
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
            size: 0.3,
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
        const themes = {
            rainbow: () => new THREE.Color().setHSL(t, 1, 0.5),
            fire: () => new THREE.Color().setHSL(0.05 - t * 0.05, 1, 0.5),
            ocean: () => new THREE.Color().setHSL(0.55 + t * 0.1, 1, 0.5),
            neon: () => new THREE.Color().setHSL(0.8 + t * 0.2, 1, 0.5)
        };
        
        return themes[this.colorTheme]();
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
            this.updateColors();
        });
        
        document.getElementById('sensitivity').addEventListener('input', (e) => {
            this.sensitivity = parseFloat(e.target.value);
        });
    }
    
    async loadAudioFile(file) {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        
        if (this.source) {
            this.source.stop();
        }
        
        const arrayBuffer = await file.arrayBuffer();
        const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
        
        this.source = this.audioContext.createBufferSource();
        this.source.buffer = audioBuffer;
        this.source.loop = true;
        
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 256;
        this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
        
        this.source.connect(this.analyser);
        this.analyser.connect(this.audioContext.destination);
        this.source.start();
        
        this.isPlaying = true;
    }
    
    async useMicrophone() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            
            if (!this.audioContext) {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            
            if (this.source) {
                this.source.stop();
            }
            
            this.source = this.audioContext.createMediaStreamSource(stream);
            
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
            
            this.source.connect(this.analyser);
            this.isPlaying = true;
        } catch (err) {
            console.error('麦克风访问失败:', err);
            alert('无法访问麦克风，请检查权限设置');
        }
    }
    
    updateVisualizers() {
        if (!this.analyser || !this.dataArray) return;
        
        this.analyser.getByteFrequencyData(this.dataArray);
        
        const time = this.clock.getElapsedTime();
        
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
            bar.material.emissiveIntensity = intensity * 0.5;
            
            bar.rotation.y += 0.001;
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
        this.waveLine.rotation.y = time * 0.1;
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
            
            positions[i * 3] = radius * Math.cos(theta + time * 0.2) * Math.sin(phi);
            positions[i * 3 + 1] = radius * Math.sin(theta + time * 0.2) * Math.sin(phi);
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
            positions[i * 3] += velocities[i * 3] * intensity * 2;
            positions[i * 3 + 1] += velocities[i * 3 + 1] * intensity * 2;
            positions[i * 3 + 2] += velocities[i * 3 + 2] * intensity * 2;
            
            if (Math.abs(positions[i * 3]) > 50) velocities[i * 3] *= -1;
            if (Math.abs(positions[i * 3 + 1]) > 50) velocities[i * 3 + 1] *= -1;
            if (Math.abs(positions[i * 3 + 2]) > 50) velocities[i * 3 + 2] *= -1;
        }
        
        this.particleSystem.geometry.attributes.position.needsUpdate = true;
        this.particleSystem.rotation.y = time * 0.1;
        this.particleSystem.rotation.x = time * 0.05;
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
        this.updateFPS();
        
        this.renderer.render(this.scene, this.camera);
    }
}

new MusicVisualizer();
