import * as THREE from 'three/webgpu'
import { getGame } from './gameInstance.js'
import { VisualVehicle } from './World/VisualVehicle.js'

export class KonamiCode
{
    constructor(once = false)
    {
        this.game = getGame()

        let index = 0
        this.activationCount = 0
        const sequence = [
            [ 'ArrowUp', 'KeyW' ],
            [ 'ArrowUp', 'KeyW' ],
            [ 'ArrowDown', 'KeyS' ],
            [ 'ArrowDown', 'KeyS' ],
            [ 'ArrowLeft', 'KeyA' ],
            [ 'ArrowRight', 'KeyD' ],
            [ 'ArrowLeft', 'KeyA' ],
            [ 'ArrowRight', 'KeyD' ],
            [ 'KeyB' ],
            [ 'KeyQ', 'KeyA' ],
        ]

        const callback = (event) =>
        {
            // Ignora digitação dentro de campos de formulário
            const target = event.target
            if(target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))
            {
                index = 0
                return
            }

            const sequenceItem = sequence[index]

            if(sequenceItem.indexOf(event.code) !== -1)
            {
                index++

                if(index === sequence.length)
                {
                    this.activate()

                    if(once)
                        document.removeEventListener('keydown', callback)

                    index = 0
                }
            }
            else
            {
                index = 0
            }
        }
        document.addEventListener('keydown', callback)
    }

    async activate()
    {
        if(this.activating)
            return

        this.activating = true

        try
        {
            await this.swapVehicle()
        }
        catch(error)
        {
            console.warn('Konami vehicle swap failed', error)
        }
        finally
        {
            this.activating = false
        }
    }

    async swapVehicle()
    {
        const compressed = import.meta.env.VITE_COMPRESSED === '1' || import.meta.env.VITE_COMPRESSED === 'true'
        const compressedModels = compressed || import.meta.env.VITE_COMPRESSED_MODELS === '1' || import.meta.env.VITE_COMPRESSED_MODELS === 'true'
        const suffix = compressedModels ? '-compressed' : ''
        const files = [
            `vehicle/oldSchool${suffix}.glb`,
            `vehicle/default${suffix}.glb`
        ]
        
        const vehicleFile = `${files[this.activationCount % 2]}?cb=${this.activationCount}`
        const resources = await this.game.resourcesLoader.load([
            [ 'vehicle', vehicleFile, 'gltf' ],
        ])

        // A cena é consumida (e descartada no destroy): não mantém no cache do loader
        this.game.resourcesLoader.cache.delete(vehicleFile)
            
        this.game.world.visualVehicle.destroy()
        this.game.world.visualVehicle = new VisualVehicle(resources.vehicle.scene)
        if(this.game.worldManager?.isUnderwater)
            this.game.world.visualVehicle.setSubmarineMode(true)

        if(this.game.world.confetti)
        {
            this.game.world.confetti.pop(this.game.player.position.clone())
            this.game.world.confetti.pop(this.game.player.position.clone().add(new THREE.Vector3(1, -1, 1.5)))
            this.game.world.confetti.pop(this.game.player.position.clone().add(new THREE.Vector3(1, -1, -1.5)))
        }

        this.activationCount++

        // Conquista
        this.game.achievements.setProgress('konami', 1)
    }
}