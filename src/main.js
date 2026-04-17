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
        this.isMicActive = false;
        this.micStream = null;
        this.visualMode = 'bars';
        this.colorTheme = 'rainbow';
        
        // 可视化参数
        this.params = {
            sensitivity: 1.5,
            particleSize: 0.3,
            particleCount: 2000,
            barHeight: 30,
            waveAmplitude: 20,
            sphereRadius: 20,
            rotationSpeed: 0.1,
            colorIntensity: 0.5,
            bloomStrength: 0.3,
            motionTrail: 0.6
        };
        
        // 保存的模板
        this.savedTemplates = JSON.parse(localStorage.getItem('visualizerTemplates') || '[]');
        
        this.clock = new THREE.Clock();
        this.frameCount = 0;
        this.lastTime = performance.now();
        
        this.init();
        this.createVisualizers();
        this.setupEventListeners();
        this.loadTemplateList();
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
        // 清除旧的柱状图
        this.bars.forEach(bar => this.scene.remove(bar));
        this.bars = [];
        
        const barCount = 64;
        const radius = 25;
        
        for (let i = 0; i < barCount; i++) {
            const angle = (i / barCount) * Math.PI * 2;
            const geometry = new THREE.BoxGeometry(1.5, 1, 1.5);
            const material = new THREE.MeshPhongMaterial({
                color: this.getBarColor(i / barCount),
                emissive: this.getBarColor(i / barCount),
                emissiveIntensity: this.params.colorIntensity,
                shininess: 100,
                transparent: true,
                opacity: this.params.motionTrail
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
        if (this.waveLine) {
            this.scene.remove(this.waveLine);
        }
        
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
            linewidth: 2,
            transparent: true,
            opacity: this.params.motionTrail
        });
        
        this.waveLine = new THREE.Line(geometry, material);
        this.waveLine.visible = false;
        this.scene.add(this.waveLine);
    }
    
    createSphere() {
        if (this.spherePoints) {
            this.scene.remove(this.spherePoints);
        }
        
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        const colors = [];
        const pointCount = 512;
        
        for (let i = 0; i < pointCount; i++) {
            const phi = Math.acos(-1 + (2 * i) / pointCount);
            const theta = Math.sqrt(pointCount * Math.PI) * phi;
            
            const x = this.params.sphereRadius * Math.cos(theta) * Math.sin(phi);
            const y = this.params.sphereRadius * Math.sin(theta) * Math.sin(phi);
            const z = this.params.sphereRadius * Math.cos(phi);
            
            positions.push(x, y, z);
            
            const color = new THREE.Color();
            color.setHSL(i / pointCount, 1, 0.5);
            colors.push(color.r, color.g, color.b);
        }
        
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        
        const material = new THREE.PointsMaterial({
            size: this.params.particleSize,
            vertexColors: true,
            transparent: true,
            opacity: this.params.motionTrail,
            blending: THREE.AdditiveBlending
        });
        
        this.spherePoints = new THREE.Points(geometry, material);
        this.spherePoints.visible = false;
        this.scene.add(this.spherePoints);
    }
    
    createParticles() {
        if (this.particleSystem) {
            this.scene.remove(this.particleSystem);
        }
        
        const geometry = new THREE.BufferGeometry();
        const positions = [];
        const colors = [];
        const velocities = [];
        const particleCount = this.params.particleCount;
        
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
            size: this.params.particleSize,
            vertexColors: true,
            transparent: true,
            opacity: this.params.motionTrail,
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
    
    updateParamsFromUI() {
        this.params.sensitivity = parseFloat(document.getElementById('sensitivity').value);
        this.params.particleSize = parseFloat(document.getElementById('particleSize').value);
        this.params.particleCount = parseInt(document.getElementById('particleCount').value);
        this.params.barHeight = parseFloat(document.getElementById('barHeight').value);
        this.params.waveAmplitude = parseFloat(document.getElementById('waveAmplitude').value);
        this.params.sphereRadius = parseFloat(document.getElementById('sphereRadius').value);
        this.params.rotationSpeed = parseFloat(document.getElementById('rotationSpeed').value);
        this.params.colorIntensity = parseFloat(document.getElementById('colorIntensity').value);
        this.params.motionTrail = parseFloat(document.getElementById('motionTrail').value);
        
        // 更新显示值
        document.getElementById('sensitivityValue').textContent = this.params.sensitivity.toFixed(1);
        document.getElementById('particleSizeValue').textContent = this.params.particleSize.toFixed(2);
        document.getElementById('particleCountValue').textContent = this.params.particleCount;
        document.getElementById('barHeightValue').textContent = this.params.barHeight.toFixed(0);
        document.getElementById('waveAmplitudeValue').textContent = this.params.waveAmplitude.toFixed(0);
        document.getElementById('sphereRadiusValue').textContent = this.params.sphereRadius.toFixed(0);
        document.getElementById('rotationSpeedValue').textContent = this.params.rotationSpeed.toFixed(2);
        document.getElementById('colorIntensityValue').textContent = this.params.colorIntensity.toFixed(2);
        document.getElementById('motionTrailValue').textContent = this.params.motionTrail.toFixed(2);
    }
    
    applyParams() {
        // 根据参数重新创建可视化对象
        this.createParticles();
        this.createSphere();
        this.createBars();
        this.showVisualizer(this.visualMode);
        this.updateColors();
    }
    
    setupEventListeners() {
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
        });
        
        // 参数控制面板事件
        const paramInputs = [
            'sensitivity', 'particleSize', 'particleCount', 
            'barHeight', 'waveAmplitude', 'sphereRadius',
            'rotationSpeed', 'colorIntensity', 'motionTrail'
        ];
        
        paramInputs.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.addEventListener('input', () => {
                    this.updateParamsFromUI();
                    if (id === 'particleSize' || id === 'particleCount') {
                        this.applyParams();
                    }
                });
            }
        });
        
        // 模板保存和加载
        document.getElementById('saveTemplateBtn').addEventListener('click', () => {
            this.saveTemplate();
        });
        
        document.getElementById('loadTemplateBtn').addEventListener('click', () => {
            this.loadTemplate();
        });
        
        document.getElementById('deleteTemplateBtn').addEventListener('click', () => {
            this.deleteTemplate();
        });
        
        // 展开/收起参数面板
        document.getElementById('toggleParamsBtn').addEventListener('click', () => {
            const panel = document.getElementById('paramsPanel');
            panel.classList.toggle('collapsed');
        });
    }
    
    async loadAudioFile(file) {
        try {
            this.stopMic();
            
            if (!this.audioContext) {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            
            // 如果音频上下文被暂停，恢复它（浏览器自动播放策略）
            if (this.audioContext.state === 'suspended') {
                await this.audioContext.resume();
            }
            
            // 停止之前的音频源
            if (this.source) {
                try {
                    this.source.stop();
                } catch (e) {
                    // 忽略已经停止的源的错误
                }
                this.source.disconnect();
                this.source = null;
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
            this.source.start(0);
            
            this.isPlaying = true;
            this.isMicActive = false;
            this.updateStatus(`正在播放: ${file.name}`);
        } catch (err) {
            console.error('加载音频文件失败:', err);
            this.updateStatus(`加载失败: ${err.message}`, 'error');
            alert(`音频文件加载失败: ${err.message}`);
        }
    }
    
    async toggleMicrophone() {
        if (this.isMicActive) {
            this.stopMic();
        } else {
            await this.startMic();
        }
    }
    
    async startMic() {
        try {
            // 停止当前播放的音频
            if (this.source && !this.isMicActive) {
                this.source.stop();
                this.isPlaying = false;
            }
            
            // 请求麦克风权限
            this.micStream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false,
                    sampleRate: 44100
                }
            });
            
            if (!this.audioContext) {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            
            // 如果音频上下文被暂停，恢复它
            if (this.audioContext.state === 'suspended') {
                await this.audioContext.resume();
            }
            
            this.source = this.audioContext.createMediaStreamSource(this.micStream);
            
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            this.analyser.smoothingTimeConstant = 0.8;
            this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
            
            this.source.connect(this.analyser);
            
            this.isMicActive = true;
            this.isPlaying = true;
            
            // 更新UI
            const micBtn = document.getElementById('micBtn');
            micBtn.textContent = '停止麦克风';
            micBtn.classList.add('active');
            this.updateStatus('麦克风已激活 - 正在实时捕获音频');
            
        } catch (err) {
            console.error('麦克风访问失败:', err);
            let errorMsg = '无法访问麦克风';
            
            if (err.name === 'NotAllowedError') {
                errorMsg = '麦克风权限被拒绝，请在浏览器设置中允许访问麦克风';
            } else if (err.name === 'NotFoundError') {
                errorMsg = '未找到麦克风设备';
            } else if (err.name === 'NotSupportedError') {
                errorMsg = '浏览器不支持麦克风访问';
            }
            
            this.updateStatus(errorMsg, 'error');
            alert(errorMsg);
        }
    }
    
    stopMic() {
        if (this.micStream) {
            this.micStream.getTracks().forEach(track => track.stop());
            this.micStream = null;
        }
        
        // 断开麦克风源连接
        if (this.source && this.isMicActive) {
            try {
                this.source.disconnect();
            } catch (e) {
                // 忽略错误
            }
            this.source = null;
        }
        
        this.isMicActive = false;
        this.isPlaying = false;
        
        // 更新UI
        const micBtn = document.getElementById('micBtn');
        if (micBtn) {
            micBtn.textContent = '使用麦克风';
            micBtn.classList.remove('active');
        }
        this.updateStatus('麦克风已停止');
    }
    
    updateStatus(message, type = 'info') {
        const statusEl = document.getElementById('status');
        if (statusEl) {
            statusEl.textContent = message;
            statusEl.className = type;
        }
    }
    
    saveTemplate() {
        const name = document.getElementById('templateName').value.trim();
        if (!name) {
            alert('请输入模板名称');
            return;
        }
        
        const template = {
            id: Date.now(),
            name: name,
            timestamp: new Date().toLocaleString(),
            params: { ...this.params },
            visualMode: this.visualMode,
            colorTheme: this.colorTheme
        };
        
        // 检查是否已存在同名模板
        const existingIndex = this.savedTemplates.findIndex(t => t.name === name);
        if (existingIndex >= 0) {
            if (confirm('模板名称已存在，是否覆盖？')) {
                this.savedTemplates[existingIndex] = template;
            } else {
                return;
            }
        } else {
            this.savedTemplates.push(template);
        }
        
        localStorage.setItem('visualizerTemplates', JSON.stringify(this.savedTemplates));
        this.loadTemplateList();
        alert('模板保存成功！');
    }
    
    loadTemplate() {
        const select = document.getElementById('templateSelect');
        const templateId = parseInt(select.value);
        
        if (!templateId) {
            alert('请选择一个模板');
            return;
        }
        
        const template = this.savedTemplates.find(t => t.id === templateId);
        if (!template) {
            alert('模板不存在');
            return;
        }
        
        // 应用模板参数
        this.params = { ...template.params };
        this.visualMode = template.visualMode;
        this.colorTheme = template.colorTheme;
        
        // 更新UI
        document.getElementById('visualMode').value = this.visualMode;
        document.getElementById('colorTheme').value = this.colorTheme;
        
        // 更新参数滑块
        Object.keys(this.params).forEach(key => {
            const element = document.getElementById(key);
            if (element) {
                element.value = this.params[key];
            }
        });
        
        this.updateParamsFromUI();
        this.applyParams();
        this.updateColors();
        
        this.updateStatus(`已加载模板: ${template.name}`);
    }
    
    deleteTemplate() {
        const select = document.getElementById('templateSelect');
        const templateId = parseInt(select.value);
        
        if (!templateId) {
            alert('请选择一个模板');
            return;
        }
        
        const template = this.savedTemplates.find(t => t.id === templateId);
        if (!template) {
            alert('模板不存在');
            return;
        }
        
        if (confirm(`确定要删除模板 "${template.name}" 吗？`)) {
            this.savedTemplates = this.savedTemplates.filter(t => t.id !== templateId);
            localStorage.setItem('visualizerTemplates', JSON.stringify(this.savedTemplates));
            this.loadTemplateList();
            alert('模板已删除');
        }
    }
    
    loadTemplateList() {
        const select = document.getElementById('templateSelect');
        select.innerHTML = '<option value="">选择已保存的模板...</option>';
        
        this.savedTemplates.forEach(template => {
            const option = document.createElement('option');
            option.value = template.id;
            option.textContent = `${template.name} (${template.timestamp})`;
            select.appendChild(option);
        });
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
            const height = (value / 255) * this.params.barHeight * this.params.sensitivity;
            
            bar.scale.y = Math.max(0.1, height);
            bar.position.y = bar.scale.y / 2;
            
            const intensity = value / 255;
            bar.material.emissiveIntensity = intensity * this.params.colorIntensity;
            bar.material.opacity = this.params.motionTrail;
            
            bar.rotation.y += 0.001 * this.params.rotationSpeed;
        });
    }
    
    updateWave(time) {
        const positions = this.waveLine.geometry.attributes.position.array;
        const step = Math.floor(this.dataArray.length / (positions.length / 3));
        
        for (let i = 0; i < positions.length / 3; i++) {
            const value = this.dataArray[i * step] || 0;
            positions[i * 3 + 1] = (value / 255) * this.params.waveAmplitude * this.params.sensitivity;
        }
        
        this.waveLine.geometry.attributes.position.needsUpdate = true;
        this.waveLine.rotation.y = time * this.params.rotationSpeed;
        this.waveLine.material.opacity = this.params.motionTrail;
    }
    
    updateSphere(time) {
        const positions = this.spherePoints.geometry.attributes.position.array;
        const step = Math.floor(this.dataArray.length / (positions.length / 3));
        
        for (let i = 0; i < positions.length / 3; i++) {
            const value = this.dataArray[i * step] || 0;
            const scale = 1 + (value / 255) * 0.5 * this.params.sensitivity;
            
            const phi = Math.acos(-1 + (2 * i) / (positions.length / 3));
            const theta = Math.sqrt((positions.length / 3) * Math.PI) * phi;
            
            const radius = this.params.sphereRadius * scale;
            
            positions[i * 3] = radius * Math.cos(theta + time * this.params.rotationSpeed * 2) * Math.sin(phi);
            positions[i * 3 + 1] = radius * Math.sin(theta + time * this.params.rotationSpeed * 2) * Math.sin(phi);
            positions[i * 3 + 2] = radius * Math.cos(phi);
        }
        
        this.spherePoints.geometry.attributes.position.needsUpdate = true;
        this.spherePoints.material.size = this.params.particleSize;
        this.spherePoints.material.opacity = this.params.motionTrail;
    }
    
    updateParticles(time) {
        const positions = this.particleSystem.geometry.attributes.position.array;
        const velocities = this.particleSystem.geometry.userData.velocities;
        const avgFreq = this.dataArray.reduce((a, b) => a + b, 0) / this.dataArray.length;
        const intensity = (avgFreq / 255) * this.params.sensitivity;
        
        for (let i = 0; i < positions.length / 3; i++) {
            positions[i * 3] += velocities[i * 3] * intensity * 2;
            positions[i * 3 + 1] += velocities[i * 3 + 1] * intensity * 2;
            positions[i * 3 + 2] += velocities[i * 3 + 2] * intensity * 2;
            
            if (Math.abs(positions[i * 3]) > 50) velocities[i * 3] *= -1;
            if (Math.abs(positions[i * 3 + 1]) > 50) velocities[i * 3 + 1] *= -1;
            if (Math.abs(positions[i * 3 + 2]) > 50) velocities[i * 3 + 2] *= -1;
        }
        
        this.particleSystem.geometry.attributes.position.needsUpdate = true;
        this.particleSystem.rotation.y = time * this.params.rotationSpeed;
        this.particleSystem.rotation.x = time * this.params.rotationSpeed * 0.5;
        this.particleSystem.material.size = this.params.particleSize;
        this.particleSystem.material.opacity = this.params.motionTrail;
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
