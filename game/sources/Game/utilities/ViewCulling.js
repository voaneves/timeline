import * as THREE from 'three/webgpu'

// Frustum da camera do jogo para compactar instancias na CPU. So recalcula quando a
// camera se move ou gira alem de um passo; quem usa soma esse passo na margem.
export class ViewCulling
{
    static MOVE_STEP = 0.5
    static TURN_STEP = 0.01

    constructor(game)
    {
        this.game = game
        this.frustum = new THREE.Frustum()
        this.matrix = new THREE.Matrix4()
        this.sphere = new THREE.Sphere()
        this.position = new THREE.Vector3()
        this.direction = new THREE.Vector3()
        this.lastPosition = new THREE.Vector3(Infinity, 0, 0)
        this.lastDirection = new THREE.Vector3()
        this.lastProjection = new THREE.Matrix4()
    }

    // offset: origem em relacao a qual a camera e medida (instancias que seguem a camera)
    update(offset = null)
    {
        const camera = this.game.view.camera
        camera.updateMatrixWorld()
        camera.getWorldPosition(this.position)
        camera.getWorldDirection(this.direction)
        if(offset)
            this.position.sub(offset)

        if(
            this.position.distanceToSquared(this.lastPosition) < ViewCulling.MOVE_STEP ** 2 &&
            this.direction.distanceToSquared(this.lastDirection) < ViewCulling.TURN_STEP ** 2 &&
            this.lastProjection.equals(camera.projectionMatrix)
        )
            return false

        this.lastPosition.copy(this.position)
        this.lastDirection.copy(this.direction)
        this.lastProjection.copy(camera.projectionMatrix)

        this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        this.frustum.setFromProjectionMatrix(this.matrix, camera.coordinateSystem, camera.reversedDepth)

        return true
    }

    isVisible(x, y, z, radius)
    {
        this.sphere.center.set(x, y, z)
        this.sphere.radius = radius
        return this.frustum.intersectsSphere(this.sphere)
    }
}
