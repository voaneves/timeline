import * as THREE from 'three/webgpu'
import { storageSet } from '../../utilities/storage.js'
import { seabedHeight } from '../../../data/underwaterLayout.js'

export const UW_CIRCUIT_BEST_KEY = 'vn_uw_circuit_v1'

/**
 * Slalom subaquatico: argolas, seta guia e progresso. Funcoes recebem o
 * UnderwaterWorld (`world`); o estado continua em `world.course`.
 */

export function buildRingCourse(world)
{
    const ringCoords = [
        [ -14, 3.2,   2 ],
        [ -28, 5.0, -20 ],
        [ -16, 6.4, -42 ],
        [   0, 5.4, -56 ],
        [  18, 6.4, -42 ],
        [  30, 4.8, -20 ],
        [  22, 3.6,   4 ],
        [   8, 3.2,  10 ],
    ]

    const activeMat = world.glowMat('#ffe066', 2.4)
    const idleMat = world.glowMat('#34cfc4', 1.4)
    const doneMat = world.glowMat('#76e883', 1.8)

    const ringGeo = new THREE.TorusGeometry(3.2, 0.11, 10, 48)
    world.course = {
        activeMat,
        idleMat,
        doneMat,
        rings: [],
        nextIndex: 0,
        running: false,
        startTime: 0,
    }

    for(let i = 0; i < ringCoords.length; i++)
    {
        const [ x, yOffset, z ] = ringCoords[i]
        const groundY = seabedHeight(x, z)
        const pos = new THREE.Vector3(x, groundY + yOffset, z)

        const next = ringCoords[(i + 1) % ringCoords.length]
        const mesh = new THREE.Mesh(ringGeo, i === 0 ? activeMat : idleMat)
        mesh.position.copy(pos)
        mesh.lookAt(next[0], seabedHeight(next[0], next[2]) + next[1], next[2])
        world.group.add(mesh)

        world.course.rings.push({ index: i, position: pos, mesh })
    }
}

// Seta 3D flutuante apontando para a proxima argola do Slalom
export function buildGuideArrow(world)
{
    const arrowGroup = new THREE.Group()
    const mat = world.glowMat('#fde047', 2.1)
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.65), mat)
    shaft.position.z = -0.18
    arrowGroup.add(shaft)
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.56, 4), mat)
    tip.rotation.x = Math.PI * 0.5
    tip.position.z = 0.36
    arrowGroup.add(tip)
    arrowGroup.visible = false
    world.group.add(arrowGroup)
    world.guideArrow = arrowGroup
}

// Volta o percurso ao estado inicial (ao entrar no mundo subaquatico)
export function resetCourse(world)
{
    world.course.running = false
    world.course.nextIndex = 0
    for(let i = 0; i < world.course.rings.length; i++)
    {
        world.course.rings[i].mesh.material = i === 0 ? world.course.activeMat : world.course.idleMat
        world.course.rings[i].mesh.scale.setScalar(1)
    }
}

// Pulso visual, seta guia e checagem de progresso nas argolas (+ turbo)
export function updateCourse(world, t, playerPos)
{
    // Pulso visual no proximo anel + Seta Guia 3D do Slalom
    const target = world.course.rings[world.course.nextIndex]
    for(let i = 0; i < world.course.rings.length; i++)
    {
        const pulse = i === world.course.nextIndex
            ? (world.sonarPingTimer > 0 ? 1.18 : 1 + Math.sin(t * 4.2) * 0.065)
            : 1
        world.course.rings[i].mesh.scale.setScalar(pulse)
    }

    if(world.guideArrow && target && (world.course.running || playerPos.distanceTo(target.position) < 26))
    {
        world.guideArrow.visible = true
        world.guideArrow.position.set(playerPos.x, playerPos.y + 2.3 + Math.sin(t * 4) * 0.08, playerPos.z)
        world.guideArrow.lookAt(target.position)
    }
    else if(world.guideArrow)
    {
        world.guideArrow.visible = false
    }

    // Checar progresso nas argolas 3D (+ turbo surge 2.2s)
    if(target && playerPos.distanceTo(target.position) < 3.8)
    {
        if(target.index === 0)
        {
            world.course.running = true
            world.course.startTime = world.game.ticker.elapsed
        }

        world.turboTimer = 2.2
        target.mesh.material = world.course.doneMat
        target.mesh.scale.setScalar(1)
        world.sounds.checkpoint.play(target.index)
        if(world.game.world.confetti)
            world.game.world.confetti.pop(target.position.clone())

        world.course.nextIndex++
        if(world.course.nextIndex >= world.course.rings.length)
        {
            const elapsedMs = Math.round((world.game.ticker.elapsed - world.course.startTime) * 1000)
            const isNewBest = elapsedMs < world.bestMs
            if(isNewBest)
            {
                world.bestMs = elapsedMs
                storageSet(UW_CIRCUIT_BEST_KEY, String(elapsedMs))
            }

            world.sounds.finish.play()
            world.game.achievements.setProgress('underwaterCourse', 1)

            const timeStr = `${(elapsedMs / 1000).toFixed(2)}s`
            world.game.notifications.show(
                /* html */`<div class="discovery">${world.game.i18n.t(isNewBest ? 'underwater.course.best' : 'underwater.course.done', { time: timeStr })}</div>`,
                'discovery',
                4,
                null,
                'uw-course'
            )

            world.course.running = false
            world.course.nextIndex = 0
            for(let i = 0; i < world.course.rings.length; i++)
                world.course.rings[i].mesh.material = i === 0 ? world.course.activeMat : world.course.idleMat
        }
        else
        {
            world.course.rings[world.course.nextIndex].mesh.material = world.course.activeMat
        }
    }
}
