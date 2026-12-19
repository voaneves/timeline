import { getGame } from './gameInstance.js'

let i = 0
export class Objects
{
    constructor()
    {
        this.game = getGame()
        this.list = new Map()
        this.key = 0
        this.roundedViewPosition = { x: 0, z: 0 }
        this.tempPosition = { x: 0, y: 0, z: 0 }
        this.tempRotation = { x: 0, y: 0, z: 0, w: 1 }

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 4)
    }

    add(_visualDescription = null, _physicalDescription = null)
    {
        const object = {
            visual: null,
            physical: null,
            needsUpdate: false,
            reseting: false
        }

        /**
         * Visual
         */
        if(_visualDescription && _visualDescription.model)
        {
            // Parâmetros padrão
            const visualDescription = {
                updateMaterials: true,
                castShadow: true,
                receiveShadow: true,
                parent: this.game.scene,
                ..._visualDescription
            }
            
            // Visual
            const visual = {}
            visual.object3D = _visualDescription.model
            visual.parent = visualDescription.parent

            // Atualiza os materiais
            if(visualDescription.updateMaterials)
                this.game.materials.updateObject(visualDescription.model)

            // Atualiza as sombras
            if(visualDescription.castShadow || visualDescription.receiveShadow)
            {
                visualDescription.model.traverse(_child =>
                {
                    if(_child.isMesh)
                    {
                        // Brilhos sem luz e transparencias nao projetam sombra
                        if(visualDescription.castShadow && !_child.material.isMeshBasicNodeMaterial && !_child.material.transparent)
                            _child.castShadow = true

                        if(visualDescription.receiveShadow)
                            _child.receiveShadow = true
                    }
                })
            }

            // Adiciona à cena
            if(visualDescription.parent !== null)
                visualDescription.parent.add(visual.object3D)

            // Salva
            object.visual = visual
        }

        /**
         * Física
         */
        if(_physicalDescription)
        {
            object.physical = this.game.physics.getPhysical(_physicalDescription)
        }

        /**
         * Salva o físico no visual e vice-versa
         */
        if(object.physical)
        {
            object.physical.body.userData = { object: object }
        }
        if(object.visual)
        {
            object.visual.object3D.userData.object = object
        }

        /**
         * Salva
         */
        this.key++
        this.list.set(this.key, object)

        // Se estiver dormindo, desativado ou fixo, aplica a transformação direto
        if(object.visual && object.physical)
        {
            if(_physicalDescription.sleeping || !_physicalDescription.enabled || object.physical.type === 'fixed')
            {
                object.visual.object3D.position.copy(object.physical.body.translation())
                object.visual.object3D.quaternion.copy(object.physical.body.rotation())
            }
        }

        return object
    }

    getFromModel(_model, _visualDescription = {}, _physicalDescription = {})
    {
        let name = _model.name
        
        const physical = !!name.match(/physical/i)
        const cleanUpRegexp = /physical|fixed|dynamic|kinematicPositionBased/gi

        const colliders = []

        if(physical)
        {
            // Define o tipo
            if(typeof _physicalDescription.type === 'undefined')
            {
                _physicalDescription.type = 'fixed'

                if(_model.name.match(/dynamic/i))
                    _physicalDescription.type = 'dynamic'
                else if(_model.name.match(/kinematicPositionBased/i))
                    _physicalDescription.type = 'kinematicPositionBased'
            }

            // Restituição
            if(typeof _model.userData.restitution !== 'undefined')
                _physicalDescription.restitution = _model.userData.restitution

            // Atrito
            if(typeof _model.userData.friction !== 'undefined')
                _physicalDescription.friction = _model.userData.friction

            // Categoria
            if(typeof _model.userData.category !== 'undefined')
                _physicalDescription.category = _model.userData.category

            // // Collision (removed, too expensive)
            // if(_physicalDescription.type === 'dynamic')
            // {
            //     _physicalDescription.onCollision = (force, position) =>
            //     {
            //         this.game.audio.groups.get('hitDefault').playRandomNext(force, position)
            //     }
            // }

            _model.name = name.replaceAll(cleanUpRegexp, '')

            // Colliders
            const getPositionsArray = (geometry) =>
            {
                const pos = geometry.attributes.position
                if(!pos.isInterleavedBufferAttribute)
                    return pos.array

                const out = new Float32Array(pos.count * 3)
                for(let i = 0; i < pos.count; i++)
                {
                    out[i * 3 + 0] = pos.getX(i)
                    out[i * 3 + 1] = pos.getY(i)
                    out[i * 3 + 2] = pos.getZ(i)
                }
                return out
            }

            const children = [..._model.children]
            for(const _child of children)
            {
                const collider = {
                    position: _child.position,
                    quaternion: _child.quaternion,
                }
                if(_child.name.match(/^trimesh/i))
                {
                    collider.shape = 'trimesh'
                    collider.parameters = [ getPositionsArray(_child.geometry), _child.geometry.index.array ]
                }
                else if(_child.name.match(/^hull/i))
                {
                    collider.shape = 'hull'
                    collider.parameters = [ getPositionsArray(_child.geometry), _child.geometry.index.array ]
                }
                else if(_child.name.match(/^cuboid/i))
                {
                    collider.shape = 'cuboid'
                    collider.parameters = [ _child.scale.x * 0.5, _child.scale.y * 0.5, _child.scale.z * 0.5 ]
                }
                else if(_child.name.match(/^tube/i))
                {
                    collider.shape = 'cylinder'
                    collider.parameters = [ _child.scale.y * 0.5, _child.scale.x * 0.5 ]
                }
                else if(_child.name.match(/^ball/i))
                {
                    collider.shape = 'ball'
                    collider.parameters = [ _child.scale.y * 0.5 ]
                }

                if(typeof _child.userData.restitution !== 'undefined')
                    collider.restitution = _child.userData.restitution

                if(typeof _child.userData.friction !== 'undefined')
                    collider.friction = _child.userData.friction

                if(typeof _child.userData.category !== 'undefined')
                    collider.category = _child.userData.category

                // Collider encontrado
                if(collider.shape)
                {
                    // Salva
                    colliders.push(collider)

                    // Remove
                    _child.removeFromParent()
                }
            }
        }
        
        // Adiciona
        return [
            { ..._visualDescription, model: _model },
            physical ? { ..._physicalDescription, colliders: colliders } : null
        ]
    }

    addFromModel(_model, _visualDescription = {}, _physicalDescription = {})
    {
        // Adiciona
        return this.add(...this.getFromModel(_model, _visualDescription, _physicalDescription))
    }

    resetObject(object)
    {
        if(
            !object.physical ||
            (object.physical.type !== 'dynamic' && object.physical.type !== 'kinematicPositionBased') ||
            object.reseting
        )
            return

        object.reseting = true

        const isEnabled = object.physical.body.isEnabled()
        object.physical.body.setEnabled(false)
        object.physical.body.setTranslation(object.physical.initialState.position, false)
        object.physical.body.setRotation(object.physical.initialState.rotation, false)
        object.physical.body.setLinvel({ x: 0, y: 0, z: 0 }, false)
        object.physical.body.setAngvel({ x: 0, y: 0, z: 0 }, false)
        object.physical.body.resetForces()
        object.physical.body.resetTorques()

        // Espera um segundo e reativa
        this.game.ticker.wait(1, () =>
        {
            object.physical.body.setEnabled(isEnabled)

            // Dorme
            if(object.physical.initialState.sleeping)
                object.physical.body.sleep()

            object.reseting = false
            this.game.ticker.wait(1, () =>
            {
                object.needsUpdate = true
            })
        })
        
        if(object.visual)
        {
            if(object.visual.parent && object.visual.parent !== object.visual.object3D.parent)
                object.visual.parent.add(object.visual.object3D)
            object.visual.object3D.position.copy(object.physical.initialState.position)
            object.visual.object3D.quaternion.copy(object.physical.initialState.rotation)
        }
    }

    resetAll()
    {
        this.list.forEach((object) =>
        {
            this.resetObject(object)
        })
    }

    disable(object)
    {
        if(object.physical)
        {
            object.physical.body.setLinvel({ x: 0, y: 0, z: 0 }, false)
            object.physical.body.setAngvel({ x: 0, y: 0, z: 0 }, false)
            object.physical.body.resetForces()
            object.physical.body.resetTorques()
            object.physical.body.setEnabled(false)
        }

        if(object.visual)
            object.visual.object3D.removeFromParent()
    }

    enable(object)
    {
        if(object.physical)
            object.physical.body.setEnabled(true)

        if(object.visual && object.visual.parent !== object.visual.object3D.parent)
            object.visual.parent.add(object.visual.object3D)
    }

    update()
    {
        const roundedViewPosition = {
            x: Math.round(this.game.view.focusPoint.position.x),
            z: Math.round(this.game.view.focusPoint.position.z)
        }
        let objectsNeedDistanceTest = false

        if(roundedViewPosition.x !== this.roundedViewPosition.x || roundedViewPosition.z !== this.roundedViewPosition.z)
        {
            objectsNeedDistanceTest = true
            this.roundedViewPosition.x = roundedViewPosition.x
            this.roundedViewPosition.z = roundedViewPosition.z
        }
        this.list.forEach((_object) =>
        {
            const position = _object.physical ? _object.physical.body.translation(this.tempPosition) : null

            // Aplica o físico ao visual
            if(
                _object.visual &&
                _object.physical &&
                (
                    _object.needsUpdate ||
                    (
                        !_object.physical.body.isSleeping() &&
                        _object.physical.body.isEnabled()
                    )
                )
            )
            {
                _object.needsUpdate = false
                _object.visual.object3D.position.copy(position)
                _object.visual.object3D.quaternion.copy(_object.physical.body.rotation(this.tempRotation))
            }


            if(_object.physical)
            {
                if(!_object.physical.body.isEnabled())
                    return

                // Felt in the floor => reset (submerso, o piso é o fundo do mar, que desce até o Abismo)
                const floorY = this.game.worldManager?.isUnderwater
                    ? (this.game.world?.underwaterWorld?.sampleSeabedHeightAt?.(position.x, position.z) ?? 0) - 3
                    : this.game.water.depthElevation
                if(position.y < floorY)
                {
                    this.resetObject(_object)
                }

                // Longe da vista => Reinicia
                if(objectsNeedDistanceTest)
                {
                    const distanceToView = Math.hypot(this.roundedViewPosition.x - position.x, this.roundedViewPosition.z - position.z)
                
                    if(_object.physical.body.isEnabled() && !_object.physical.body.isSleeping() && distanceToView > this.game.view.optimalArea.radius)
                    {
                        _object.physical.body.sleep()
                    }
                }
            }
        })
    }
}
