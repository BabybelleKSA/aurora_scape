import * as THREE from 'https://unpkg.com/three@0.158.0/build/three.module.js';
import { OrbitControls } from 'https://unpkg.com/three@0.158.0/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'https://unpkg.com/three@0.158.0/examples/jsm/loaders/GLTFLoader.js';
import {
    TERRAIN_SIZE,
    TERRAIN_SEGMENTS,
    generateBalancedHeightMap,
    applyHeightMapToGeometry,
    buildFractalTexture,
    hexToArray,
    lerpColor
} from './world.js';
import { AudioManager } from './AudioManager.js';
const canvas = document.getElementById('aurora-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 600);
camera.position.set(0, 120, 150);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 10, 0);
controls.maxDistance = 260;
controls.minDistance = 60;
controls.maxPolarAngle = Math.PI / 2.1;
controls.enablePan = false;
const clock = new THREE.Clock();
const hemiLight = new THREE.HemisphereLight('#b6ddff', '#2a1740', 0.9);
scene.add(hemiLight);
const dirLight = new THREE.DirectionalLight('#ffffff', 1.1);
dirLight.position.set(45, 120, -35);
dirLight.castShadow = true;
scene.add(dirLight);
const terrainGeometry = new THREE.PlaneGeometry(220, 220, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
terrainGeometry.rotateX(-Math.PI / 2);
const terrainMaterial = new THREE.MeshStandardMaterial({
    color: '#5ce1e6',
    roughness: 0.9,
    metalness: 0.1,
    side: THREE.DoubleSide,
    flatShading: false
});
const terrainMesh = new THREE.Mesh(terrainGeometry, terrainMaterial);
terrainMesh.receiveShadow = true;
terrainMesh.name = 'terrain';
scene.add(terrainMesh);
const terrainState = {
    heightMap: null,
    seed: 1337
};
let avatar;
let avatarMixer;
let avatarClips = [];
let avatarIdleTime = 0;
let avatarTarget = null;
const avatarSpeed = 20;
const avatarGroup = new THREE.Group();
avatarGroup.name = 'auroraAvatar';
scene.add(avatarGroup);
const audioManager = new AudioManager();
let audioPrimed = false;
const skyGroup = new THREE.Group();
scene.add(skyGroup);
let activeSky = null;
let fadingSkies = [];
const adventureGroup = new THREE.Group();
adventureGroup.name = 'adventures';
scene.add(adventureGroup);
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const sceneLabel = document.getElementById('scene-label');
const adventures = {
    zoo: {
        name: 'Aurora Zoo',
        palette: ['#11224d', '#1a3c6d', '#45f0df', '#f5c16c'],
        audioScale: ['C4', 'D#4', 'G4', 'A#4', 'C5', 'D#5'],
        fogColor: '#11224d',
        build(group) {
            spawnTrees(group, 8, 70, '#3ddad7');
            spawnAnimals(group);
            const pond = buildPond({ radius: 12, color: '#40e9dc' });
            pond.position.set(-25, 0.05, 18);
            group.add(pond);
            const exit = createExitNode(new THREE.Vector3(50, 6, -40), 'park', '#f5c16c');
            group.add(exit);
        }
    },
    park: {
        name: 'Starlit Park',
        palette: ['#203a43', '#2c5364', '#9be7ff', '#f9f871'],
        audioScale: ['A3', 'C4', 'E4', 'G4', 'A4', 'C5'],
        fogColor: '#203a43',
        build(group) {
            spawnGrass(group, 80, 100, '#6df7c1');
            const pond = buildPond({ radius: 16, color: '#6cf1ff' });
            pond.position.set(15, 0.05, -20);
            group.add(pond);
            const gazebo = buildGazebo();
            gazebo.position.set(-30, 0, 25);
            group.add(gazebo);
            const exit = createExitNode(new THREE.Vector3(-60, 7, 45), 'space', '#f9f871');
            group.add(exit);
        }
    },
    space: {
        name: 'Comet Playground',
        palette: ['#04020f', '#0a1747', '#7b6cff', '#f5b7ff'],
        audioScale: ['G3', 'A#3', 'D4', 'F4', 'G4', 'A#4'],
        fogColor: '#04020f',
        build(group) {
            spawnStars(group, 120, 180);
            const planet = buildPlanet('#7b6cff');
            planet.position.set(-15, 25, -30);
            group.add(planet);
            const moon = buildPlanet('#f5b7ff', 8);
            moon.position.set(35, 40, 25);
            group.add(moon);
            const exit = createExitNode(new THREE.Vector3(0, 10, 70), 'birthday', '#f5b7ff');
            group.add(exit);
        }
    },
    birthday: {
        name: 'Aurora Birthday Bash',
        palette: ['#3f1d63', '#ff82d3', '#ffd7ef', '#8ff0e1'],
        audioScale: ['C4', 'E4', 'G4', 'A4', 'B4', 'C5'],
        fogColor: '#3f1d63',
        build(group) {
            spawnBalloons(group, 14);
            spawnConfetti(group, 80);
            const cake = buildCake();
            cake.position.set(0, 4, 0);
            group.add(cake);
            const exit = createExitNode(new THREE.Vector3(-45, 9, -50), 'zoo', '#ffd7ef');
            group.add(exit);
        }
    }
};
let currentAdventureKey = 'zoo';
initTerrain();
loadAdventure(currentAdventureKey, { immediate: true });
loadAvatar();
window.addEventListener('resize', handleResize);
window.addEventListener('pointermove', onPointerMove);
window.addEventListener('click', onClick);
window.addEventListener('keydown', onKeyDown);
function handleResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}
function initTerrain() {
    terrainState.heightMap = generateBalancedHeightMap({ seed: terrainState.seed });
    applyHeightMapToGeometry(terrainGeometry, terrainState.heightMap);
}
function regenerateTerrain(focus) {
    const newSeed = Math.floor(Math.random() * 1000000) * (Math.random() > 0.5 ? 1 : -1);
    terrainState.heightMap = generateBalancedHeightMap({
        seed: newSeed,
        previousMap: terrainState.heightMap,
        focusPoint: focus
    });
    applyHeightMapToGeometry(terrainGeometry, terrainState.heightMap);
}
function createSkyMesh(palette) {
    const fractalCanvas = buildFractalTexture({ palette });
    const texture = new THREE.CanvasTexture(fractalCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
    texture.repeat.set(2, 1);
    const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide, transparent: true, opacity: 0 });
    const geometry = new THREE.SphereGeometry(400, 32, 32);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    return mesh;
}
function loadAdventure(key, { immediate = false } = {}) {
    if (!adventures[key]) return;
    currentAdventureKey = key;
    sceneLabel.textContent = adventures[key].name;
    audioManager.setScale(adventures[key].audioScale);
    scene.fog = new THREE.Fog(adventures[key].fogColor, 80, 420);
    renderer.setClearColor(adventures[key].fogColor, 1);
    transitionSky(adventures[key].palette);
    fadeOutAdventureGroup();
    adventures[key].build(adventureGroup);
    updateTerrainColor(adventures[key].palette);
    if (immediate) {
        finalizeAdventureImmediate();
    }
}
function finalizeAdventureImmediate() {
    for (const sky of fadingSkies) {
        disposeSky(sky.mesh);
    }
    fadingSkies = [];
    if (activeSky) {
        activeSky.material.opacity = 1;
    }
}
function fadeOutAdventureGroup() {
    while (adventureGroup.children.length) {
        const child = adventureGroup.children[0];
        disposeObject(child);
        adventureGroup.remove(child);
    }
}
function updateTerrainColor(palette) {
    const base = hexToArray(palette[0]);
    const accent = hexToArray(palette[2] || palette[palette.length - 1]);
    const mixed = lerpColor(base, accent, 0.35);
    terrainMaterial.color = new THREE.Color(mixed[0] / 255, mixed[1] / 255, mixed[2] / 255);
}
function transitionSky(palette) {
    const newSky = createSkyMesh(palette);
    skyGroup.add(newSky);
    if (activeSky) {
        fadingSkies.push({ mesh: activeSky, opacity: activeSky.material.opacity });
    }
    activeSky = newSky;
}
function disposeSky(mesh) {
    skyGroup.remove(mesh);
    mesh.geometry.dispose();
    if (mesh.material.map) mesh.material.map.dispose();
    mesh.material.dispose();
}
function loadAvatar() {
    const loader = new GLTFLoader();
    loader.load(
        './assets/models/aurora_avatar.glb',
        (gltf) => {
            avatar = gltf.scene;
            avatar.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });
            avatar.scale.set(10, 10, 10);
            avatar.position.set(0, 0, 0);
            avatarGroup.add(avatar);
            if (gltf.animations && gltf.animations.length) {
                avatarMixer = new THREE.AnimationMixer(avatar);
                avatarClips = gltf.animations;
                avatarMixer.clipAction(avatarClips[0]).play();
            }
        },
        undefined,
        (error) => {
            console.warn('Avatar model missing. Add assets/models/aurora_avatar.glb to bring Aurora to life.', error);
            const placeholder = buildAvatarPlaceholder();
            avatarGroup.add(placeholder);
            avatar = placeholder;
        }
    );
}
function buildAvatarPlaceholder() {
    const mat = new THREE.MeshStandardMaterial({ color: '#ff82d3', roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(2.5, 4, 6, 12), mat);
    body.castShadow = true;
    body.receiveShadow = true;
    return body;
}
function spawnTrees(group, count, radius, color) {
    for (let i = 0; i < count; i++) {
        const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.7, 1.2, 5, 6),
            new THREE.MeshStandardMaterial({ color: '#8b5a2b' })
        );
        const foliage = new THREE.Mesh(
            new THREE.ConeGeometry(3.8, 7, 8),
            new THREE.MeshStandardMaterial({ color })
        );
        trunk.position.y = 2.5;
        foliage.position.y = 6.5;
        const tree = new THREE.Group();
        tree.add(trunk);
        tree.add(foliage);
        placeAround(tree, radius);
        group.add(tree);
    }
}
function spawnAnimals(group) {
    const colors = ['#ffb3ba', '#ffdfba', '#ffffba', '#baffc9'];
    for (let i = 0; i < 6; i++) {
        const body = new THREE.Mesh(
            new THREE.SphereGeometry(2.2, 16, 16),
            new THREE.MeshStandardMaterial({ color: colors[i % colors.length] })
        );
        const head = new THREE.Mesh(
            new THREE.SphereGeometry(1.2, 16, 16),
            new THREE.MeshStandardMaterial({ color: colors[i % colors.length] })
        );
        head.position.set(0, 1.8, 1.9);
        body.add(head);
        body.position.y = 2.3;
        placeAround(body, 40);
        group.add(body);
    }
}
function spawnGrass(group, count, radius, color) {
    for (let i = 0; i < count; i++) {
        const blade = new THREE.Mesh(
            new THREE.ConeGeometry(0.4, 2.5, 5),
            new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.85 })
        );
        blade.position.y = 1.2;
        placeAround(blade, radius);
        group.add(blade);
    }
}
function spawnStars(group, count, radius) {
    for (let i = 0; i < count; i++) {
        const star = new THREE.Mesh(
            new THREE.SphereGeometry(0.8, 8, 8),
            new THREE.MeshBasicMaterial({ color: '#ffffff' })
        );
        placeAround(star, radius, { yRange: [30, 120] });
        group.add(star);
    }
}
function spawnBalloons(group, count) {
    const colors = ['#ff82d3', '#8ff0e1', '#ffd166', '#9bf6ff'];
    for (let i = 0; i < count; i++) {
        const balloon = new THREE.Mesh(
            new THREE.SphereGeometry(2.4, 16, 16),
            new THREE.MeshStandardMaterial({ color: colors[i % colors.length], metalness: 0.1, roughness: 0.2 })
        );
        const string = new THREE.Mesh(
            new THREE.CylinderGeometry(0.05, 0.05, 6, 3),
            new THREE.MeshStandardMaterial({ color: '#ffffff' })
        );
        string.position.y = -4;
        balloon.add(string);
        balloon.position.y = 10 + Math.random() * 6;
        placeAround(balloon, 45);
        group.add(balloon);
    }
}
function spawnConfetti(group, count) {
    const colors = ['#ff82d3', '#ffd166', '#8ff0e1', '#9bf6ff'];
    for (let i = 0; i < count; i++) {
        const sprite = new THREE.Mesh(
            new THREE.PlaneGeometry(0.8, 0.8),
            new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide })
        );
        sprite.position.set(
            (Math.random() - 0.5) * 80,
            8 + Math.random() * 20,
            (Math.random() - 0.5) * 80
        );
        sprite.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        group.add(sprite);
    }
}
function buildPond({ radius, color }) {
    const geometry = new THREE.CylinderGeometry(radius, radius, 0.5, 32);
    const material = new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.75, metalness: 0.2, roughness: 0.1 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = 0.1;
    mesh.receiveShadow = true;
    return mesh;
}
function buildGazebo() {
    const group = new THREE.Group();
    const base = new THREE.Mesh(
        new THREE.CylinderGeometry(6, 6, 1, 12),
        new THREE.MeshStandardMaterial({ color: '#ffe066' })
    );
    base.position.y = 0.5;
    group.add(base);
    const roof = new THREE.Mesh(
        new THREE.ConeGeometry(6.5, 3.5, 12),
        new THREE.MeshStandardMaterial({ color: '#f9f871' })
    );
    roof.position.y = 4;
    group.add(roof);
    return group;
}
function buildPlanet(color, size = 12) {
    const geometry = new THREE.SphereGeometry(size, 32, 32);
    const material = new THREE.MeshStandardMaterial({
        color,
        emissive: '#ffffff',
        emissiveIntensity: 0.1,
        roughness: 0.3
    });
    const mesh = new THREE.Mesh(geometry, material);
    return mesh;
}
function buildCake() {
    const group = new THREE.Group();
    const base = new THREE.Mesh(
        new THREE.CylinderGeometry(8, 8, 4, 32),
        new THREE.MeshStandardMaterial({ color: '#ffd7ef' })
    );
    base.position.y = 2;
    group.add(base);
    const icing = new THREE.Mesh(
        new THREE.CylinderGeometry(6, 6, 2, 32),
        new THREE.MeshStandardMaterial({ color: '#ff82d3' })
    );
    icing.position.y = 4;
    group.add(icing);
    const candle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.5, 3, 12),
        new THREE.MeshStandardMaterial({ color: '#fff1ba' })
    );
    candle.position.y = 6;
    group.add(candle);
    const flame = new THREE.Mesh(
        new THREE.SphereGeometry(0.6, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#ffbf69' })
    );
    flame.position.y = 7.5;
    group.add(flame);
    return group;
}
function createExitNode(position, targetKey, color) {
    const exitMaterial = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.4,
        transparent: true,
        opacity: 0.85
    });
    const exit = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 24), exitMaterial);
    exit.position.copy(position);
    exit.castShadow = true;
    exit.userData = { type: 'exit', targetKey };
    return exit;
}
function placeAround(object, radius, options = {}) {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * radius;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    const yRange = options.yRange || [0, 0];
    object.position.set(x, yRange[0] + Math.random() * (yRange[1] - yRange[0]), z);
}
const pointerState = { x: 0, y: 0 };
function onPointerMove(event) {
    pointerState.x = event.clientX;
    pointerState.y = event.clientY;
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
}
function onClick(event) {
    if (!audioPrimed) {
        audioManager.start();
        audioPrimed = true;
    }
    raycaster.setFromCamera(pointer, camera);
    const intersects = raycaster.intersectObjects(adventureGroup.children, true);
    if (intersects.length) {
        const target = intersects[0].object;
        if (target.userData && target.userData.type === 'exit') {
            loadAdventure(target.userData.targetKey);
            return;
        }
    }
    const terrainHit = raycaster.intersectObject(terrainMesh);
    if (terrainHit.length) {
        const hitPoint = terrainHit[0].point;
        moveAvatarTo(hitPoint);
        regenerateTerrain(toHeightMapCoordinates(hitPoint));
    }
}
function toHeightMapCoordinates(point) {
    const size = TERRAIN_SIZE;
    const halfWidth = terrainGeometry.parameters.width / 2;
    const halfDepth = terrainGeometry.parameters.height / 2;
    const x = Math.floor(((point.x + halfWidth) / (halfWidth * 2)) * (size - 1));
    const y = Math.floor(((point.z + halfDepth) / (halfDepth * 2)) * (size - 1));
    return { x, y };
}
function moveAvatarTo(point) {
    if (!avatarGroup) return;
    avatarTarget = point.clone();
}
function onKeyDown(event) {
    if (!avatarGroup) return;
    const step = 6;
    switch (event.key) {
        case 'ArrowUp':
        case 'w':
            avatarGroup.position.z -= step;
            break;
        case 'ArrowDown':
        case 's':
            avatarGroup.position.z += step;
            break;
        case 'ArrowLeft':
        case 'a':
            avatarGroup.position.x -= step;
            break;
        case 'ArrowRight':
        case 'd':
            avatarGroup.position.x += step;
            break;
    }
}
const keysPressed = {};
window.addEventListener('keydown', (event) => {
    keysPressed[event.key.toLowerCase()] = true;
});
window.addEventListener('keyup', (event) => {
    keysPressed[event.key.toLowerCase()] = false;
});
function updateAvatar(delta) {
    if (avatarMixer) {
        avatarMixer.update(delta);
    } else if (avatar) {
        avatarIdleTime += delta;
        avatar.position.y = Math.sin(avatarIdleTime * 1.5) * 0.5 + 0.5;
    }
    if (avatarTarget) {
        const direction = avatarTarget.clone().sub(avatarGroup.position);
        const distance = direction.length();
        if (distance > 0.5) {
            direction.normalize();
            avatarGroup.position.add(direction.multiplyScalar(delta * avatarSpeed));
        } else {
            avatarTarget = null;
        }
    }
    const moveVector = new THREE.Vector3();
    if (keysPressed['arrowup'] || keysPressed['w']) moveVector.z -= 1;
    if (keysPressed['arrowdown'] || keysPressed['s']) moveVector.z += 1;
    if (keysPressed['arrowleft'] || keysPressed['a']) moveVector.x -= 1;
    if (keysPressed['arrowright'] || keysPressed['d']) moveVector.x += 1;
    if (moveVector.lengthSq() > 0) {
        moveVector.normalize();
        avatarGroup.position.add(moveVector.multiplyScalar(delta * avatarSpeed));
    }
}
function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();
    updateAvatar(delta);
    updateSkies(delta);
    controls.update();
    renderer.render(scene, camera);
}
animate();
function updateSkies(delta) {
    if (activeSky && activeSky.material.opacity < 1) {
        activeSky.material.opacity = Math.min(1, activeSky.material.opacity + delta * 0.5);
    }
    fadingSkies = fadingSkies.filter((entry) => {
        entry.mesh.material.opacity = Math.max(0, entry.mesh.material.opacity - delta * 0.5);
        if (entry.mesh.material.opacity <= 0.01) {
            disposeSky(entry.mesh);
            return false;
        }
        return true;
    });
}
function disposeObject(object) {
    object.traverse((child) => {
        if (child.isMesh) {
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
                if (Array.isArray(child.material)) {
                    child.material.forEach((mat) => mat.dispose());
                } else {
                    child.material.dispose();
                }
            }
        }
    });
}
// Utility comments for future customization:
// - Swap Aurora's avatar by replacing assets/models/aurora_avatar.glb with your own .glb file.
// - Add new adventures by extending the adventures object with a new key and build() function.
// - Plug in new ambient music by copying a track to assets/audio/ambient.mp3.
