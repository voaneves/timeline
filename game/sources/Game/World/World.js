import { getGame } from '../gameInstance.js'
import { Floor } from './Floor.js'
import { Grid } from './Grid.js'
import { Grass } from './Grass.js'
import { WaterSurface } from './WaterSurface.js'
import { Areas } from './Areas/Areas.js'
import { WindLines } from './WindLines.js'
import { Leaves } from './Leaves.js'
import { Lightnings } from './Lightnings.js'
import { Snow } from './Snow.js'
import { Whispers } from './Whispers.js'
import { VisualVehicle } from './VisualVehicle.js'
import { VisualTornado } from './VisualTornado.js'
import { Flowers } from './Flowers.js'
import { Bricks } from './Bricks.js'
import { Trees } from './Trees.js'
import { Bushes } from './Bushes.js'
import { Fireballs } from './Fireballs.js'
import { ExplosiveCrates } from './ExplosiveCrates.js'
import { RainLines } from './RainLines.js'
import { Confetti } from './Confetti.js'
import { Butterflies } from './Butterflies.js'
import { Birds } from './Birds.js'
import { BrakeDust } from './BrakeDust.js'
import { Intro } from './Intro.js'
import { PoleLights } from './PoleLights.js'
import { Lanterns } from './Lanterns.js'
import { Fences } from './Fences.js'
import { Benches } from './Benches.js'
import { Scenery } from './Scenery.js'
import { StuntPark } from './StuntPark.js'
import { TimelineRoad } from './TimelineRoad.js'
import { FormationLandmark } from './FormationLandmark.js'
import { HeavenlySky } from './HeavenlySky.js'
import { OceanPassage } from './OceanPassage.js'

export class World
{
    constructor()
    {
        this.game = getGame()
        this.underwaterWorld = null
        this.underwaterWorldPromise = null

        this.step(0)

        // this.setAxesHelper()
        // this.setCollisionGroupsTest()
        // this.setNormalTest()
        // this.setTestMesh()
        // this.setTestShadow()
    }

    step(step)
    {
        if(step === 0)
        {
            this.grid = new Grid()
            this.intro = new Intro()
        }
        else if(step === 1)
        {
            this.visualVehicle = new VisualVehicle(this.game.resources.vehicle.scene)
            this.floor = new Floor()
            this.waterSurface = new WaterSurface()
            this.grass = new Grass()
            this.windLines = new WindLines()
            this.confetti = new Confetti()
            this.leaves = new Leaves()
            this.rain = new RainLines()
            this.lightnings = new Lightnings()
            this.fireballs = new Fireballs()
            this.snow = new Snow()
            this.visualTornado = new VisualTornado()
            this.bushes = new Bushes()
            this.birchTrees = new Trees('Birch Tree', this.game.resources.birchTreesVisualModel.scene, this.game.resources.birchTreesReferencesModel.scene.children, '#2fa866', '#6cd464')
            this.oakTrees = new Trees('Oak Tree', this.game.resources.oakTreesVisualModel.scene, this.game.resources.oakTreesReferencesModel.scene.children, '#f2b705', '#ffe066')
            this.cherryTrees = new Trees('Cherry Tree', this.game.resources.cherryTreesVisualModel.scene, this.game.resources.cherryTreesReferencesModel.scene.children, '#ff6f91', '#ffb3c6')
            this.flowers = new Flowers()
            this.butterflies = new Butterflies()
            this.birds = new Birds()
            this.brakeDust = new BrakeDust()
            this.bricks = new Bricks()
            this.fences = new Fences()
            this.benches = new Benches()
            this.explosiveCrates = new ExplosiveCrates()
            this.poleLights = new PoleLights()
            this.lanterns = new Lanterns()
            this.scenery = new Scenery()
            this.areas = new Areas()
            this.stuntPark = new StuntPark()
            this.timelineRoad = new TimelineRoad()
            this.formationLandmark = new FormationLandmark()
            this.heavenlySky = new HeavenlySky(this.areas.altar?.position)
            this.oceanPassage = new OceanPassage()
        }
        else if(step === 2)
        {
            this.areas?.ensureCircuit?.()?.catch?.((error) =>
            {
                console.error('Failed to preload PassionParkArea:', error)
            })
            if(!this.game.server.isStandalone)
                this.whispers = new Whispers()
        }
    }

    async ensureUnderwaterWorld()
    {
        if(this.underwaterWorld)
            return this.underwaterWorld

        if(!this.underwaterWorldPromise)
        {
            this.underwaterWorldPromise = import('./Underwater/UnderwaterWorld.js').then(({ UnderwaterWorld }) =>
            {
                if(!this.underwaterWorld)
                    this.underwaterWorld = new UnderwaterWorld()
                return this.underwaterWorld
            }).catch((error) =>
            {
                this.underwaterWorldPromise = null
                throw error
            })
        }

        return this.underwaterWorldPromise
    }
}
