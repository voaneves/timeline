import { getGame } from '../../gameInstance.js'
import { AltarArea } from './AltarArea.js'
import { LandingArea } from './LandingArea.js'
import { ProjectsArea } from './ProjectsArea.js'
import { CareerArea } from './CareerArea.js'
import { SocialArea } from './SocialArea.js'
import { AchievementsArea } from './AchievementsArea.js'
import { TimeMachineArea } from './TimeMachineArea.js'

export class Areas
{
    constructor()
    {
        this.game = getGame()
        this.circuit = null
        this.circuitModel = null
        this.circuitPromise = null

        const list = [
            [ 'achievements', AchievementsArea ],
            [ 'altar', AltarArea ],
            [ 'career', CareerArea ],
            [ 'landing', LandingArea ],
            [ 'projects', ProjectsArea ],
            [ 'social', SocialArea ],
            [ 'timeMachine', TimeMachineArea ],
        ]

        const model = [...this.game.resources.areasModel.scene.children]
        
        for(const child of model)
        {
            if(child.name.startsWith('circuit'))
            {
                this.circuitModel = child
                continue
            }

            for(const [ name, AreaClass ] of list)
            {
                if(child.name.startsWith(name))
                    this[name] = new AreaClass(child)
            }
        }
    }

    async ensureCircuit()
    {
        if(this.circuit || !this.circuitModel)
            return this.circuit

        if(!this.circuitPromise)
        {
            this.circuitPromise = import('./PassionParkArea.js').then(({ PassionParkArea }) =>
            {
                if(!this.circuit)
                {
                    const bodiesBefore = this.game.physics?.physicals?.length ?? 0
                    this.circuit = new PassionParkArea(this.circuitModel)
                    if(this.game.worldManager?.isUnderwater)
                    {
                        const lateBodies = (this.game.physics?.physicals ?? []).slice(bodiesBefore).map((p) => p.body)
                        this.game.worldManager.registerLateSurfaceObjects(
                            [ this.circuit.parkGroup, this.circuit.fxGroup ],
                            lateBodies
                        )
                    }
                }
                return this.circuit
            }).catch((error) =>
            {
                this.circuitPromise = null
                throw error
            })
        }

        return this.circuitPromise
    }

        // // Test how many areas are visible
        // this.game.ticker.events.on('tick', () =>
        // {
        //     let i = 0
        //     if(this.achievements.frustum.isIn)
        //         i++
        //     if(this.altar.frustum.isIn)
        //         i++
        //     if(this.behindTheScene.frustum.isIn)
        //         i++
        //     if(this.bowling.frustum.isIn)
        //         i++
        //     if(this.career.frustum.isIn)
        //         i++
        //     if(this.circuit.frustum.isIn)
        //         i++
        //     if(this.cookie.frustum.isIn)
        //         i++
        //     if(this.lab.frustum.isIn)
        //         i++
        //     if(this.landing.frustum.isIn)
        //         i++
        //     if(this.projects.frustum.isIn)
        //         i++
        //     if(this.social.frustum.isIn)
        //         i++
        //     if(this.toilet.frustum.isIn)
        //         i++

        //     console.log(i)
        // }, 6)
}