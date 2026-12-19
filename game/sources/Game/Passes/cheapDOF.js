import { hashBlur } from 'three/addons/tsl/display/hashBlur.js'
import { convertToTexture, Fn, mix, nodeObject, uniform, uv } from 'three/tsl'
import { Node } from 'three/webgpu'

class CheapDOFNode extends Node
{
	static get type()
	{
		return 'CheapDOFNode'
	}

	constructor(textureNode)
	{
		super('vec4')

		this.textureNode = textureNode
		this.size = uniform(2)
		this.separation = uniform(1.25)
		this.start = uniform(0.2)
		this.end = uniform(0.5)

		this.repeats = uniform(12)
		this.amount = uniform(0.003)
		// Intensidade geral: 0 no modo de leitura dos paineis (View.cinematic)
		this.strength = uniform(1)
	}

	setup()
	{
		const outputNode = Fn( () =>
		{
			// Intensidade
			const strength = uv().y.sub(0.5).abs().smoothstep(this.start, this.end).mul(this.strength)
			// return vec4(vec3(strength), 1)

			// Blur com hash
			const blurOutput = hashBlur(this.textureNode, strength.mul(this.amount), {
				repeats: this.repeats,
				premultipliedAlpha: true
			})

			// // Box blur
			// const blurOutput = boxBlur(this.textureNode, {
			// 	size: this.size,
			// 	separation: this.separation
			// })

			// return blurOutput

			return mix(this.textureNode, blurOutput, strength)
		} )()

		return outputNode
	}
}

export default CheapDOFNode

export const cheapDOF = (node) => nodeObject(new CheapDOFNode(convertToTexture(node)))