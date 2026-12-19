import * as THREE from 'three/webgpu'
import { Events } from './Events.js'
import { getGame } from './gameInstance.js'

export class Zones
{
    constructor()
    {
        this.game = getGame()

        this.items = []

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 8)

        this.previewGroup = new THREE.Group()
        this.previewGroup.visible = false
        this.game.scene.add(this.previewGroup)

        if(this.game.debug.active)
        {
            this.debugPanel = this.game.debug.panel.addFolder({
                title: '🌐 Zones',
                expanded: false,
            })
            this.debugPanel.addBinding(this.previewGroup, 'visible', { label: 'previewVisible' })
        }
    }

    create(type = 'sphere', position, radius, realm = 'surface')
    {
        const zone = { type, position, radius, realm, isIn: false }
        zone.events = new Events()
        this.items.push(zone)

        // Preview (so no debug: cria geometria e material por zona)
        if(this.game.debug.active)
        {
            zone.preview = new THREE.Mesh(
                new THREE.SphereGeometry(radius, 16, 16),
                new THREE.MeshBasicNodeMaterial({ color: '#ffffff', wireframe: true })
            )
            zone.preview.position.copy(position)
            this.previewGroup.add(zone.preview)
        }

        return zone
    }

    update()
    {
        const currentRealm = this.game.worldManager?.activeRealm ?? 'surface'

        for(const zone of this.items)
        {
            if(zone.realm !== currentRealm)
            {
                if(zone.isIn)
                {
                    zone.isIn = false
                    zone.events.trigger('leave', [ zone ])
                }
                continue
            }
            const playerPosition = this.game.player.position
            const distance = zone.type === 'cylinder'
                ? Math.hypot(playerPosition.x - zone.position.x, playerPosition.z - zone.position.z)
                : playerPosition.distanceTo(zone.position)

            if(distance < zone.radius)
            {
                if(!zone.isIn)
                {
                    zone.isIn = true
                    zone.events.trigger('enter', [ zone ])
                }
            }
            else
            {
                if(zone.isIn)
                {
                    zone.isIn = false
                    zone.events.trigger('leave', [ zone ])
                }
            }
        }
    }
}