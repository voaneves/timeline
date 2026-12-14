import * as THREE from 'three/webgpu'
import { pass, mrt, output, emissive, renderOutput, vec4 } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { Game } from './Game.js'
import { cheapDOF } from './Passes/cheapDOF.js'

export class Rendering
{
    constructor()
    {
        this.game = Game.getInstance()
        this.contextLost = false
        this.consecutiveRenderErrors = 0
        this.maxRenderErrors = 5

        if(this.game.debug.active)
        {
            this.debugPanel = this.game.debug.panel.addFolder({
                title: '📸 Rendering',
                expanded: false,
            })
        }
    }

    start()
    {
        this.setStats()

        this.game.ticker.events.on('tick', () =>
        {
            this.render()
        }, 998)

        this.game.viewport.events.on('change', () =>
        {
            this.resize()
        })
    }

    async setRenderer()
    {
        this.renderer = new THREE.WebGPURenderer({
            canvas: this.game.canvasElement,
            powerPreference: 'high-performance',
            forceWebGL: false,
            antialias: this.game.viewport.pixelRatio < 2
        })
        this.renderer.setSize(this.game.viewport.width, this.game.viewport.height)
        this.renderer.setPixelRatio(this.game.viewport.pixelRatio)
        this.renderer.sortObjects = false

        this.renderer.domElement.classList.add('experience')
        this.renderer.shadowMap.enabled = true
        // this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
        this.renderer.setOpaqueSort((a, b) =>
        {
            return a.renderOrder - b.renderOrder
        })
        this.renderer.setTransparentSort((a, b) =>
        {
            return a.renderOrder - b.renderOrder
        })

        if(import.meta.env.DEV && location.hash.match(/inspector/i))
        {
            const { Inspector } = await import('three/addons/inspector/Inspector.js')
            this.renderer.inspector = new Inspector()
        }

        // Make the renderer control the ticker
        this.renderer.onDeviceLost = (info) => this.handleContextLost(info)
        this.renderer.domElement.addEventListener('webglcontextlost', (event) =>
        {
            event.preventDefault()
            this.handleContextLost({ reason: 'webglcontextlost', message: 'WebGL context lost' })
        })
        this.renderer.domElement.addEventListener('webglcontextrestored', () =>
        {
            this.handleContextRestored()
        })
        this.renderer.setAnimationLoop((elapsedTime) => { this.game.ticker.update(elapsedTime) })

        return this.renderer
            .init()
    }

    handleContextLost(info = {})
    {
        if(this.contextLost)
            return
        this.contextLost = true
        console.error('GPU device/context lost:', info)
        this.renderer?.setAnimationLoop(null)
        this.game.showContextLostOverlay?.(info)
    }

    handleContextRestored()
    {
        // Three.js WebGLBackend nao reconstroi buffers/VAOs/shaders apos perda de contexto:
        // manter o card de recuperacao visivel para o visitante recarregar ou ir para ./texto.html
        this.game.showContextLostOverlay?.({ reason: 'webglcontextrestored' })
    }

    setPostprocessing()
    {
        this.postProcessing = new THREE.RenderPipeline(this.renderer)

        const scenePass = pass(this.game.scene, this.game.view.camera)
        const scenePassColor = scenePass.getTextureNode('output')

        this.bloomPass = bloom(scenePassColor)
        this.bloomPass._nMips = this.game.quality.level === 0 ? 3 : 2
        this.bloomPass.threshold.value = 1
        this.bloomPass.strength.value = 0.25
        this.bloomPass.smoothWidth.value = 1

        this.cheapDOFPass = cheapDOF(renderOutput(scenePass))

        // Quality
        const qualityChange = (level) =>
        {
            if(level === 0)
            {
                this.postProcessing.outputNode = this.cheapDOFPass.add(this.bloomPass)
            }
            else if(level === 1)
            {
                this.postProcessing.outputNode = scenePassColor.add(this.bloomPass)
            }

            this.postProcessing.needsUpdate = true
        }
        qualityChange(this.game.quality.level)
        this.game.quality.events.on('change', qualityChange)

        // Debug
        if(this.game.debug.active)
        {
            const bloomPanel = this.debugPanel.addFolder({
                title: 'bloom',
                expanded: false,
            })

            bloomPanel.addBinding(this.bloomPass.threshold, 'value', { label: 'threshold', min: 0, max: 2, step: 0.01 })
            bloomPanel.addBinding(this.bloomPass.strength, 'value', { label: 'strength', min: 0, max: 3, step: 0.01 })
            bloomPanel.addBinding(this.bloomPass.radius, 'value', { label: 'radius', min: 0, max: 1, step: 0.01 })
            bloomPanel.addBinding(this.bloomPass.smoothWidth, 'value', { label: 'smoothWidth', min: 0, max: 1, step: 0.01 })

            const blurPanel = this.debugPanel.addFolder({
                title: 'blur',
                expanded: true,
            })

            blurPanel.addBinding(this.cheapDOFPass.start, 'value', { label: 'start', min: 0, max: 0.5, step: 0.001 })
            blurPanel.addBinding(this.cheapDOFPass.end, 'value', { label: 'end', min: 0, max: 0.5, step: 0.001 })
            // blurPanel.addBinding(this.cheapDOFPass.size, 'value', { label: 'size', min: 1, max: 5, step: 1 })
            // blurPanel.addBinding(this.cheapDOFPass.separation, 'value', { label: 'separation', min: 0, max: 5, step: 0.001 })
            blurPanel.addBinding(this.cheapDOFPass.repeats, 'value', { label: 'repeats', min: 1, max: 12, step: 1 })
            blurPanel.addBinding(this.cheapDOFPass.amount, 'value', { label: 'amount', min: 0, max: 0.02, step: 0.0001 })
        }
    }

    setStats()
    {
        if(!location.hash.match(/stats/i))
            return
            
        this.stats = {}
        this.stats.feed = {}
        this.stats.update = () =>
        {
            this.stats.feed.drawCalls = this.renderer.info.render.drawCalls.toLocaleString()
            this.stats.feed.triangles = this.renderer.info.render.triangles.toLocaleString()
            this.stats.feed.geometries = this.renderer.info.memory.geometries.toLocaleString()
            this.stats.feed.textures = this.renderer.info.memory.textures.toLocaleString()
        }

        this.stats.update()

        // Debug
        if(this.game.debug.active)
        {
             const debugPanel = this.debugPanel.addFolder({
                title: 'Stats',
                expanded: true,
            })

            for(const feedName in this.stats.feed)
            {
                debugPanel.addBinding(this.stats.feed, feedName, { readonly: true })
            }
        }
    }

    resize()
    {
        this.renderer.setSize(this.game.viewport.width, this.game.viewport.height)
        this.renderer.setPixelRatio(this.game.viewport.pixelRatio)
    }

    // Compila os shaders antes de o objeto entrar em cena (engasgava o voo de abertura): poucos objetos
    // por quadro passam sem recorte. Em regra estão fora da câmera, e o convite não atrasa
    warmUp(batchSize = 6)
    {
        const hideables = new Map()
        for(const area of Object.values(this.game.world.areas ?? {}))
        {
            for(const object of area?.objects?.hideable ?? [])
                hideables.set(object, area)
        }

        const queue = []
        this.game.scene.traverse(object =>
        {
            if((object.isMesh || object.isSprite || object.isLine || object.isPoints) && object.frustumCulled)
                queue.push(object)
        })

        let batch = []
        const shown = new Set()

        const step = () =>
        {
            for(const object of batch)
                object.frustumCulled = true

            // A área pode ter entrado em cena nesse meio tempo: só reesconde o que segue fora
            for(const object of shown)
            {
                if(hideables.get(object).frustum?.isIn === false)
                    object.visible = false
            }
            shown.clear()

            batch = []

            // No mergulho o recorte das áreas congela e o WorldManager guarda o visible de cada um: espera
            const world = this.game.worldManager
            if(world?.isUnderwater || world?.transitioning)
                return

            batch = queue.splice(0, batchSize)

            if(!batch.length)
            {
                this.game.ticker.events.off('tick', step)
                return
            }

            for(const object of batch)
            {
                object.frustumCulled = false

                for(let parent = object; parent; parent = parent.parent)
                {
                    // Só o que a área deu como fora de cena, para poder reesconder depois
                    if(hideables.get(parent)?.frustum?.isIn === false && !parent.visible)
                    {
                        parent.visible = true
                        shown.add(parent)
                    }
                }
            }
        }

        // Logo antes do render (998)
        this.game.ticker.events.on('tick', step, 997)
    }

    render()
    {
        if(this.contextLost || !this.postProcessing)
            return

        try
        {
            // this.renderer.render(this.game.scene, this.game.view.camera)
            this.postProcessing.render()
            this.consecutiveRenderErrors = 0

            if(this.stats)
                this.stats.update()

            if(this.game.monitoring?.stats)
            {
                this.game.rendering.renderer.resolveTimestampsAsync(THREE.TimestampQuery.RENDER)
                this.game.monitoring.stats.update()
            }
        }
        catch(error)
        {
            this.consecutiveRenderErrors++
            if(this.consecutiveRenderErrors === 1 || this.consecutiveRenderErrors >= this.maxRenderErrors)
                console.error('Render loop error:', error)

            if(this.consecutiveRenderErrors >= this.maxRenderErrors)
                this.handleContextLost({ reason: 'render-error', message: error?.message || String(error) })
        }
    }
}