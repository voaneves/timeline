import * as THREE from 'three/webgpu'
import { color, float, Fn, sin, smoothstep, uv, vec4 } from 'three/tsl'
import { InteractivePoints } from '../../InteractivePoints.js'
import { MeshDefaultMaterial } from '../../Materials/MeshDefaultMaterial.js'
import { ABYSS, CORAL_GARDEN, sampleTrail, seabedHeight } from '../../../data/underwaterLayout.js'

/**
 * Biomas e marcos do mundo subaquatico. Cada funcao recebe o UnderwaterWorld
 * (`world`) e adiciona objetos ao seu grupo na mesma ordem de antes do fatiamento.
 */

export function buildCoralsAndArches(world)
{
    const coralMats = [ '#ff6f91', '#ff9f43', '#34cfc4', '#ffd166', '#9b72ff' ].map(h => world.mat(h))
    const rockMat = world.mat('#476b82')

    // Clusters variados: Cerebro, Prato em camadas e Galhos — todos com colisao solida
    const clusters = [
        [ -16, 6 ], [ 16, 4 ], [ -24, 24 ], [ 22, 22 ], [ -48, -22 ], [ 48, -22 ],
        [ -12, -24 ], [ 14, -26 ], [ -46, 20 ], [ 46, 16 ], [ 0, -64 ], [ -54, -44 ], [ 54, -44 ],
        // Jardim de Corais na metade sul (data/underwaterLayout.js)
        ...CORAL_GARDEN
    ]

    const sculptGeometry = (geometry, amp = 0.16, ySquash = 1, seed = 0) =>
    {
        const pos = geometry.attributes.position
        for(let v = 0; v < pos.count; v++)
        {
            const x = pos.getX(v)
            const y = pos.getY(v)
            const z = pos.getZ(v)
            const n = Math.sin(x * 2.1 + seed) * Math.cos(z * 1.9 - y * 1.4 + seed * 0.5)
            const factor = 1 + n * amp
            pos.setXYZ(v, x * factor, y * ySquash * (1 + n * amp * 0.6), z * factor)
        }
        pos.needsUpdate = true
        geometry.computeVertexNormals()
        return geometry
    }

    const rockGeos = [
        sculptGeometry(new THREE.DodecahedronGeometry(1.85, 1), 0.18, 0.78, 0.4),
        sculptGeometry(new THREE.DodecahedronGeometry(1.75, 1), 0.22, 0.72, 2.3),
    ]
    const brainGeo = sculptGeometry(new THREE.IcosahedronGeometry(1.05, 1), 0.14, 0.78, 1.1)
    const fanGeo = new THREE.CylinderGeometry(0.92, 0.22, 0.08, 7, 1)
    fanGeo.rotateX(Math.PI * 0.5)
    const stalkGeo = new THREE.CylinderGeometry(0.24, 0.42, 1.85, 7)
    const capGeo = sculptGeometry(new THREE.DodecahedronGeometry(0.68, 0), 0.14, 0.85, 0.9)
    const discGeo = new THREE.CylinderGeometry(1.35, 0.65, 0.28, 10)

    for(let i = 0; i < clusters.length; i++)
    {
        const [ cx, cz ] = clusters[i]
        const yBase = seabedHeight(cx, cz)
        const mat = coralMats[i % coralMats.length]

        const rock = new THREE.Mesh(rockGeos[i % rockGeos.length], rockMat)
        rock.scale.set(1.22, 0.88, 1.12)
        rock.rotation.y = i * 1.37
        rock.position.set(cx, yBase + 0.48, cz)
        rock.castShadow = true
        rock.receiveShadow = true
        world.group.add(rock)

        const rockSupport = new THREE.Mesh(rockGeos[(i + 1) % rockGeos.length], rockMat)
        const supportAng = i * 2.1
        rockSupport.scale.set(0.55, 0.48, 0.52)
        rockSupport.rotation.y = supportAng
        rockSupport.position.set(cx + Math.cos(supportAng) * 1.35, yBase + 0.22, cz + Math.sin(supportAng) * 1.35)
        rockSupport.receiveShadow = true
        world.group.add(rockSupport)

        // Colisor solido de cilindro cobrindo toda a altura do recife de coral e rocha de apoio
        world.addSolidCylinder(cx, cz, 2.45, yBase - 1, yBase + 3.4)

        if(i % 3 === 0)
        {
            // Coral-cerebro + leques laterais
            const brain = new THREE.Mesh(brainGeo, mat)
            brain.scale.set(1.12, 0.92, 1.02)
            brain.rotation.y = i * 0.9
            brain.position.set(cx, yBase + 1.55, cz)
            world.group.add(brain)

            const fan = new THREE.Mesh(fanGeo, coralMats[(i + 2) % coralMats.length])
            fan.position.set(cx - Math.sin(supportAng) * 1.15, yBase + 1.3, cz + Math.cos(supportAng) * 1.15)
            fan.rotation.y = supportAng + 0.4
            world.group.add(fan)
        }
        else if(i % 3 === 1)
        {
            // Coral-prato em 3 degraus
            for(let l = 0; l < 3; l++)
            {
                const d = new THREE.Mesh(discGeo, mat)
                d.scale.setScalar(1 - l * 0.24)
                d.position.set(cx + (l - 1) * 0.35, yBase + 1.15 + l * 0.55, cz + (l % 2) * 0.25)
                world.group.add(d)
            }
        }
        else
        {
            // Corais tubulares
            for(let k = 0; k < 3; k++)
            {
                const ang = (k / 3) * Math.PI * 2 + i
                const sx = cx + Math.cos(ang) * 1.1
                const sz = cz + Math.sin(ang) * 1.1
                const sy = seabedHeight(sx, sz)
                const stalk = new THREE.Mesh(stalkGeo, mat)
                stalk.position.set(sx, sy + 0.9, sz)
                stalk.rotation.z = Math.cos(ang) * 0.25
                world.group.add(stalk)

                const cap = new THREE.Mesh(capGeo, mat)
                cap.rotation.y = ang
                cap.position.set(sx, sy + 1.9, sz)
                world.group.add(cap)
            }
        }
    }

    // 3 Arcos de pedra naturais com pilares + lintel superiores solidos!
    const archSpecs = [
        { x:   0, z: -28, rotY: 0 },
        { x: -38, z: -32, rotY: 0.7 },
        { x:  36, z:  18, rotY: -0.55 },
    ]
    const archGeo = new THREE.TorusGeometry(6.2, 1.15, 8, 22, Math.PI)
    for(const spec of archSpecs)
    {
        const y = seabedHeight(spec.x, spec.z)
        const arch = new THREE.Mesh(archGeo, rockMat)
        arch.position.set(spec.x, y, spec.z)
        arch.rotation.y = spec.rotY
        arch.castShadow = true
        arch.receiveShadow = true
        world.group.add(arch)

        const ca = Math.cos(spec.rotY)
        const sa = Math.sin(spec.rotY)
        for(const side of [ -1, 1 ])
        {
            const px = spec.x + side * 6.0 * ca
            const pz = spec.z - side * 6.0 * sa
            world.addSolidCylinder(px, pz, 1.35, y - 1, y + 4.4)
        }
        // Arco superior em esferas solidas
        for(let k = -2; k <= 2; k++)
        {
            const a = Math.PI * 0.5 + k * 0.34
            const ax = spec.x + Math.cos(a) * 6.2 * ca
            const az = spec.z - Math.cos(a) * 6.2 * sa
            const ay = y + Math.sin(a) * 6.2
            world.addSolidSphere(ax, ay, az, 1.2)
        }
    }
}

export function buildShipwreck(world)
{
    const cx = -36
    const cz = -4
    const yBase = seabedHeight(cx, cz)
    const wood = world.mat('#6b4423')
    const darkWood = world.mat('#3d2514')
    const iron = world.mat('#475569')
    const glowChest = world.glowMat('#34cfc4', 1.8)

    const wreck = new THREE.Group()
    wreck.position.set(cx, yBase + 0.5, cz)
    wreck.rotation.y = 0.42
    wreck.rotation.z = 0.22 // Adornado inclinado na areia

    // Quilha & casco
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.5, 9.6), darkWood)
    hull.position.y = 0.65
    wreck.add(hull)
    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.8, 5), darkWood)
    bow.rotation.x = Math.PI * 0.5
    bow.position.set(0, 1.0, 6.2)
    wreck.add(bow)
    const stern = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.3, 2.6), wood)
    stern.position.set(0, 1.45, -3.9)
    wreck.add(stern)

    // 5 cavernas (costelas) arqueadas
    const ribGeo = new THREE.TorusGeometry(2.0, 0.16, 6, 12, Math.PI)
    for(let r = -2; r <= 2; r++)
    {
        const rib = new THREE.Mesh(ribGeo, wood)
        rib.rotation.x = Math.PI
        rib.position.set(0, 2.4, r * 1.75)
        wreck.add(rib)
    }

    // Mastro partido + cesto da gavea
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 6.8, 8), wood)
    mast.position.set(0, 4.1, 0.4)
    mast.rotation.z = -0.14
    wreck.add(mast)
    const yard = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 0.16), darkWood)
    yard.position.set(0, 5.4, 0.4)
    yard.rotation.z = 0.2
    wreck.add(yard)

    // Ancora de ferro + 2 baus cintilantes
    const anchor = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.1, 6, 12), iron)
    anchor.position.set(2.1, 0.4, 4.5)
    wreck.add(anchor)
    const chestGeo = new THREE.BoxGeometry(0.95, 0.65, 0.65)
    for(const bz of [ -1.4, 1.8 ])
    {
        const chest = new THREE.Mesh(chestGeo, glowChest)
        chest.position.set(2.4, 0.1, bz)
        wreck.add(chest)
    }

    world.group.add(wreck)

    // Colisores solidos ao longo de toda a extensao do galeao
    const ca = Math.cos(0.42)
    const sa = Math.sin(0.42)
    for(const localZ of [ -3.6, 0, 3.8 ])
    {
        const wx = cx + localZ * sa
        const wz = cz + localZ * ca
        world.addSolidCylinder(wx, wz, 2.35, yBase - 1, yBase + 4.8)
    }
}

export function buildThermalVents(world)
{
    const basalt = world.mat('#1e293b')
    const lavaGlow = world.glowMat('#ff6b2b', 2.2)

    const spots = [
        [ 34, -4 ], [ 28, 12 ], [ 38, -22 ], [ 18, -28 ], [ -18, 18 ]
    ]
    world.vents = []

    const coneGeo = new THREE.CylinderGeometry(0.85, 2.1, 2.9, 9)
    const craterGeo = new THREE.CylinderGeometry(0.68, 0.52, 0.25, 9)
    const plumeGeo = new THREE.CylinderGeometry(1.5, 0.75, 7.6, 12, 1, true)
    for(const [ vx, vz ] of spots)
    {
        const yBase = seabedHeight(vx, vz)
        const g = new THREE.Group()
        g.position.set(vx, yBase, vz)

        const cone = new THREE.Mesh(coneGeo, basalt)
        cone.position.y = 1.45
        g.add(cone)

        const crater = new THREE.Mesh(craterGeo, lavaGlow)
        crater.position.y = 2.86
        g.add(crater)

        const plumeMat = new THREE.MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide
        })
        plumeMat.outputNode = Fn(() =>
        {
            const fade = smoothstep(float(0), float(0.18), uv().y).mul(smoothstep(float(1), float(0.25), uv().y))
            return vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(world.game, color('#68e1fd').mul(1.6)), fade.mul(0.24))
        })()
        const plume = new THREE.Mesh(plumeGeo, plumeMat)
        plume.position.y = 6.6
        g.add(plume)

        world.group.add(g)
        world.addSolidCylinder(vx, vz, 1.85, yBase - 1, yBase + 3.0)
        world.updrafts.push({ x: vx, z: vz, baseY: yBase, radius: 3.8 })
        world.vents.push({ plume, crater })
    }
}

export function buildCrystalRuins(world)
{
    const marble = world.mat('#cbd5e1')
    const cryColors = [ '#38bdf8', '#a855f7', '#34cfc4' ].map(h => world.glowMat(h, 1.85))
    world.crystals = []

    // Aglomerados de cristais bioluminescentes no Canion Norte
    const clusters = [
        [ -16, -42 ], [ 14, -42 ], [ -42, -50 ], [ 40, -48 ], [ -4, -60 ]
    ]
    for(let i = 0; i < clusters.length; i++)
    {
        const [ cx, cz ] = clusters[i]
        const yBase = seabedHeight(cx, cz)
        const mat = cryColors[i % cryColors.length]

        for(let s = 0; s < 3; s++)
        {
            const a = (s / 3) * Math.PI * 2 + i * 0.5
            const h = 3.2 + (s % 2) * 1.6
            const shard = new THREE.Mesh(new THREE.ConeGeometry(0.65, h, 5), mat)
            shard.position.set(cx + Math.cos(a) * 0.85, yBase + h * 0.45, cz + Math.sin(a) * 0.85)
            shard.rotation.z = (s - 1) * 0.22
            shard.rotation.x = (s % 2 === 0 ? 0.16 : -0.16)
            world.group.add(shard)
            world.crystals.push(shard)
        }
        world.addSolidCylinder(cx, cz, 1.55, yBase - 1, yBase + 5.2)
    }

    // Colunas classicas submersas perto das ruinas
    const colCoords = [
        [ -22, -52, 4.4 ], [ -12, -56, 2.2 ], [ 12, -56, 4.4 ], [ 22, -52, 2.6 ]
    ]
    for(const [ px, pz, h ] of colCoords)
    {
        const yBase = seabedHeight(px, pz)
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, h, 10), marble)
        col.position.set(px, yBase + h * 0.5, pz)
        world.group.add(col)
        world.addSolidCylinder(px, pz, 0.9, yBase - 1, yBase + h + 0.3)
    }
}

export function buildReturnBeacon(world)
{
    // Base Submarina com Domo de Vidro Ciano & Anel de Atracacao (0, 24)
    world.beaconPos = new THREE.Vector3(0, 0, 24)
    const baseY = seabedHeight(world.beaconPos.x, world.beaconPos.z)

    const steel = world.mat('#334155')
    const ivory = world.mat('#e9f4ff')
    const gold = world.mat('#ffd166')
    const glassMat = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
    })
    glassMat.outputNode = Fn(() => vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(world.game, color('#67e8f9').mul(1.35)), 0.36))()

    // Plataforma de atracacao em z = 21..24 e Domo Habitat atras em z = 27.2
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.0, 0.24, 16), ivory)
    plinth.position.set(0, baseY + 0.12, 23.8)
    world.group.add(plinth)

    const dockRing = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.14, 8, 32), gold)
    dockRing.rotation.x = Math.PI * 0.5
    dockRing.position.set(0, baseY + 0.25, 22.8)
    world.group.add(dockRing)

    // Domo Habitat em (0, baseY, 27.6)
    const domeX = 0
    const domeZ = 27.8
    const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.3, 0.6, 12), steel)
    domeBase.position.set(domeX, baseY + 0.3, domeZ)
    world.group.add(domeBase)

    const glassDome = new THREE.Mesh(new THREE.SphereGeometry(2.7, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), glassMat)
    glassDome.position.set(domeX, baseY + 0.55, domeZ)
    world.group.add(glassDome)

    const coreGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.5, 10), world.glowMat('#ffe066', 1.6))
    coreGlow.position.set(domeX, baseY + 1.3, domeZ)
    world.group.add(coreGlow)

    world.addSolidCylinder(domeX, domeZ, 2.85, baseY - 1, baseY + 3.6)

    // Feixe guia vertical para voltar a superficie
    const colMat = new THREE.MeshBasicNodeMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
    })
    colMat.outputNode = Fn(() =>
    {
        const vFade = smoothstep(float(0.0), float(0.15), uv().y)
        const pulse = sin(uv().y.mul(16.0).sub(world.timeUniform.mul(4.0))).mul(0.5).add(0.5)
        return vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(world.game, color('#9beeff').mul(1.15)), vFade.mul(0.18).add(pulse.mul(0.07)))
    })()
    const column = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.2, 22, 24, 1, true), colMat)
    column.position.set(0, baseY + 11, 22.8)
    world.group.add(column)

    const haloMat = world.glowMat('#ffe066', 2.1)
    world.beaconBaseY = baseY
    world.returnHalo = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.11, 8, 32), haloMat)
    world.returnHalo.rotation.x = Math.PI * 0.5
    world.returnHalo.position.set(0, baseY + 6.5, 22.8)
    world.group.add(world.returnHalo)

    world.game.interactivePoints.create(
        new THREE.Vector3(0, baseY + 1.8, 22.8),
        () => world.game.i18n.t('prompt.underwater.surface'),
        InteractivePoints.ALIGN_RIGHT,
        InteractivePoints.STATE_CONCEALED,
        () => { world.game.worldManager?.exitUnderwater() },
        () => world.game.inputs.interactiveButtons.addItems([ 'interact' ]),
        () => world.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
        () => world.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
        'underwater'
    )
}

export function buildCapsules(world)
{
    const specs = [
        { id: 'gitops', x: -32, z: -10, key: 'underwater.capsule.gitops', color: '#34cfc4' },
        { id: 'data',   x:  32, z: -12, key: 'underwater.capsule.data',   color: '#ffd166' },
        { id: 'webgpu', x: -28, z: -48, key: 'underwater.capsule.webgpu', color: '#7ce8ff' },
        { id: 'oss',    x:  28, z: -48, key: 'underwater.capsule.oss',    color: '#ff9f68' },
    ]

    const shellMat = new MeshDefaultMaterial({ colorNode: color('#e9f4ff'), transparent: true, hasWater: false, hasLightBounce: false })
    world.capsules = []

    const pedestalGeo = new THREE.CylinderGeometry(1.6, 2.0, 0.7, 12)
    const orbGeo = new THREE.OctahedronGeometry(0.9, 1)
    for(const spec of specs)
    {
        const y = seabedHeight(spec.x, spec.z)
        const pedestal = new THREE.Mesh(pedestalGeo, shellMat)
        pedestal.position.set(spec.x, y + 0.35, spec.z)
        world.group.add(pedestal)

        // Pedestal solido (submarino nao atravessa o cilindro central)
        world.addSolidCylinder(spec.x, spec.z, 1.45, y - 1, y + 1.55)

        const coreMat = world.glowMat(spec.color, 1.8)
        const orb = new THREE.Mesh(orbGeo, coreMat)
        orb.position.set(spec.x, y + 2.2, spec.z)
        world.group.add(orb)
        world.capsules.push({ orb, baseY: y + 2.2, phase: spec.x * 0.2, pos: new THREE.Vector3(spec.x, y + 2.2, spec.z) })

        world.game.interactivePoints.create(
            new THREE.Vector3(spec.x, y + 2.4, spec.z),
            () => world.game.i18n.t(`${spec.key}.title`),
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                world.sounds.capsule.play()
                world.game.achievements.setProgress('underwaterCapsules', spec.id)
                const title = world.game.i18n.t(`${spec.key}.title`)
                const desc = world.game.i18n.t(`${spec.key}.desc`)
                world.game.notifications.show(
                    /* html */`<div class="discovery"><strong>${title}</strong> — ${desc}</div>`,
                    'discovery',
                    5,
                    null,
                    `uw-${spec.id}`
                )
            },
            () => world.game.inputs.interactiveButtons.addItems([ 'interact' ]),
            () => world.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
            () => world.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
            'underwater'
        )
    }
}

export function buildPearlClams(world)
{
    const shellMat = world.mat('#cbd5e1')
    const lipMat = world.mat('#a78bfa')
    const pearlMat = world.glowMat('#fff3b0', 2.2)

    const clamCoords = [
        [ -34,   4 ], // Perto do Naufragio
        [ -42, -38 ], // Arco Oeste
        [   0, -52 ], // Ruinas Norte
        [  36, -10 ], // Fendas Hidrotermais
        [  28,  20 ], // Recife SE
    ]

    const bottomGeo = new THREE.CylinderGeometry(1.1, 0.85, 0.35, 8)
    const topGeo = new THREE.CylinderGeometry(0.85, 1.1, 0.32, 8)
    const pearlGeo = new THREE.SphereGeometry(0.42, 12, 10)
    world.pearls = []
    for(let i = 0; i < clamCoords.length; i++)
    {
        const [ x, z ] = clamCoords[i]
        const y = seabedHeight(x, z)
        const g = new THREE.Group()
        g.position.set(x, y + 0.15, z)

        const bottomShell = new THREE.Mesh(bottomGeo, shellMat)
        g.add(bottomShell)

        const upperPivot = new THREE.Group()
        upperPivot.position.set(0, 0.18, -0.75)
        const topShell = new THREE.Mesh(topGeo, lipMat)
        topShell.position.set(0, 0.16, 0.75)
        upperPivot.add(topShell)
        g.add(upperPivot)

        const pearl = new THREE.Mesh(pearlGeo, pearlMat)
        pearl.position.set(0, 0.48, 0)
        g.add(pearl)

        world.group.add(g)
        world.pearls.push({
            group: g,
            upperPivot,
            pearl,
            pos: new THREE.Vector3(x, y + 0.8, z),
            collected: false,
            openRatio: 0
        })
    }
}

// Trilha luminosa no fundo (chegada → Jardim de Corais → cápsulas → Abismo) e brilho bioluminescente
// no Abismo. Tudo em 2 InstancedMesh para não pesar nas draw calls.
export function buildTrailAndAbyss(world)
{
    const dummy = new THREE.Object3D()

    const trail = sampleTrail(3.2)
    const pebbles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.42, 0.12, 8), world.glowMat('#8beeff', 1.6), trail.length)
    trail.forEach(([ x, z ], i) =>
    {
        dummy.position.set(x, seabedHeight(x, z) + 0.08, z)
        dummy.rotation.set(0, i * 0.7, 0)
        const s = 0.8 + (i % 3) * 0.15
        dummy.scale.set(s, 1, s)
        dummy.updateMatrix()
        pebbles.setMatrixAt(i, dummy.matrix)
    })
    pebbles.instanceMatrix.needsUpdate = true
    world.group.add(pebbles)

    const glowCount = 26
    const glow = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.22, 0), world.glowMat('#7cf2c4', 2.6), glowCount)
    for(let i = 0; i < glowCount; i++)
    {
        const a = i * 2.39996
        const r = ABYSS.core + (i / glowCount) * (ABYSS.radius - ABYSS.core)
        const x = ABYSS.x + Math.cos(a) * r
        const z = ABYSS.z + Math.sin(a) * r
        dummy.position.set(x, seabedHeight(x, z) + 0.6 + (i % 5) * 0.55, z)
        dummy.rotation.set(0, 0, 0)
        dummy.scale.setScalar(0.7 + (i % 4) * 0.25)
        dummy.updateMatrix()
        glow.setMatrixAt(i, dummy.matrix)
    }
    glow.instanceMatrix.needsUpdate = true
    world.group.add(glow)
}
