import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import * as THREE from 'three/webgpu'
import { getGame } from './gameInstance.js'

export class ResourcesLoader
{
    constructor()
    {
        this.game = getGame()
        this.loaders = new Map()
        this.cache = new Map()
    }

    async initKtx2()
    {
        if(this.loaders.has('textureKtx'))
            return this.loaders.get('textureKtx')

        const { KTX2Loader } = await import('three/addons/loaders/KTX2Loader.js')
        const loader = new KTX2Loader()
        loader.detectSupport(this.game.rendering.renderer)

        // O worker padrão do KTX2Loader nasce de um blob:, herda a CSP da página e o transcoder
        // (que usa new Function) não inicia sem 'unsafe-eval'. basis/ktx2-worker.js tem o mesmo
        // corpo (gerado no build pelo ktx2TranscoderPlugin do vite.config.js) e é carregado por URL.
        // Preencher transcoderPending antes do primeiro load faz o init() do loader não montar o
        // blob; workerPool, workerConfig e a mensagem 'init' são do KTX2Loader do three r187.
        const binaryLoader = new THREE.FileLoader()
        binaryLoader.setResponseType('arraybuffer')
        loader.transcoderPending = binaryLoader.loadAsync('./basis/basis_transcoder.wasm').then((transcoderBinary) =>
        {
            loader.transcoderBinary = transcoderBinary
            loader.workerPool.setWorkerCreator(() =>
            {
                const worker = new Worker('./basis/ktx2-worker.js')
                // O WorkerPool só escuta 'message': se o script do worker falhar (404, CSP), as texturas
                // ficariam pendentes sem erro. Toda tarefa deste worker passa a responder com erro.
                worker.addEventListener('error', (event) =>
                {
                    const error = `ktx2-worker.js falhou: ${event.message || 'erro ao carregar'}`
                    // data: {} porque o _createTextureFrom do r187 desestrutura data antes de checar o tipo
                    const fail = () => queueMicrotask(() => worker.dispatchEvent(new MessageEvent('message', { data: { type: 'error', error, data: {} } })))
                    worker.postMessage = fail
                    // Só responde se houver tarefa em curso: num worker ocioso a resposta inverteria o bit de
                    // ocupado do pool e o worker ficaria preso como ocupado
                    const pool = loader.workerPool
                    const workerId = pool.workers.indexOf(worker)
                    if(workerId >= 0 && (pool.workerStatus & (1 << workerId)))
                        fail()
                })
                const binary = loader.transcoderBinary.slice(0)
                worker.postMessage({ type: 'init', config: loader.workerConfig, transcoderBinary: binary }, [ binary ])
                return worker
            })
        })
        // Sem textura pedida ainda, a falha do .wasm não deve virar unhandledrejection (o load trata)
        loader.transcoderPending.catch(() => {})

        this.loaders.set('textureKtx', loader)
        return loader
    }

    getLoader(_type)
    {
        if(this.loaders.has(_type))
            return this.loaders.get(_type)

        let loader = null
        
        if(_type === 'texture')
        {
            loader = new THREE.TextureLoader()
        }
        else if(_type === 'draco')
        {
            loader = new DRACOLoader()
            loader.preload()
        }
        else if(_type === 'gltf')
        {
            const dracoLoader = this.getLoader('draco')
            loader = new GLTFLoader()
            loader.setDRACOLoader(dracoLoader)

            if(this.loaders.has('textureKtx'))
                loader.setKTX2Loader(this.loaders.get('textureKtx'))
        }

        if(loader)
            this.loaders.set(_type, loader)

        return loader
    }

    load(_files, _progressCallback = null, _options = {})
    {
        return new Promise((resolve, reject) =>
        {
            if(!Array.isArray(_files) || _files.length === 0)
            {
                if(typeof _progressCallback === 'function')
                    _progressCallback(0, 0)
                resolve({})
                return
            }

            const { stallTimeoutMs = 25000, batchTimeoutMs = 90000, onStall = null } = _options
            let toLoad = _files.length
            const loadedResources = {}
            const pending = new Set(_files.map((_file) => _file[1]))
            let settled = false
            let stallTimer = null
            let batchTimer = null

            const cleanup = () =>
            {
                if(stallTimer)
                {
                    clearTimeout(stallTimer)
                    stallTimer = null
                }
                if(batchTimer)
                {
                    clearTimeout(batchTimer)
                    batchTimer = null
                }
            }

            const fail = (err) =>
            {
                if(settled)
                    return
                settled = true
                cleanup()
                reject(err)
            }

            const armStallTimer = () =>
            {
                if(stallTimer)
                    clearTimeout(stallTimer)
                if(stallTimeoutMs > 0 && typeof onStall === 'function')
                {
                    stallTimer = setTimeout(() =>
                    {
                        if(!settled && pending.size > 0)
                            onStall([...pending])
                    }, stallTimeoutMs)
                }
            }

            if(batchTimeoutMs > 0)
            {
                batchTimer = setTimeout(() =>
                {
                    fail(new Error(`Resource loading timed out (${[...pending].join(', ')})`))
                }, batchTimeoutMs)
            }
            armStallTimer()

            // Progresso
            const progress = (_file) =>
            {
                if(settled)
                    return

                if(_file)
                    pending.delete(_file[1])
                toLoad--

                if(typeof _progressCallback === 'function')
                    _progressCallback(toLoad, _files.length)

                if(toLoad === 0)
                {
                    settled = true
                    cleanup()
                    resolve(loadedResources)
                }
                else
                {
                    armStallTimer()
                }
            }

            // Salva
            const save = (_file, _resource) =>
            {
                // Aplica o modificador
                if(typeof _file[3] !== 'undefined')
                    _file[3](_resource)
                    
                // Salva no objeto de recursos
                loadedResources[_file[0]] = _resource

                // Salva no cache
                this.cache.set(_file[1], _resource)
            }

            // Erro
            const error = (_file, cause) =>
            {
                const filePath = _file?.[1] ?? String(_file)
                console.error(`Resources > Couldn't load file ${filePath}`, cause)
                fail(new Error(`Failed to load resource: ${filePath}`, { cause }))
            }

            // Cada arquivo
            for(const _file of _files)
            {
                if(settled)
                    break

                // No cache
                if(this.cache.has(_file[1]))
                {
                    // Salva o arquivo em cache direto no objeto de recursos
                    loadedResources[_file[0]] = this.cache.get(_file[1])

                    progress(_file)
                }

                // Fora do cache
                else
                {
                    const loader = this.getLoader(_file[2])
                    if(!loader)
                    {
                        error(_file, new Error(`Unknown loader type: ${_file[2]}`))
                        return
                    }
                    try
                    {
                        loader.load(
                            _file[1],
                            resource => {
                                if(settled)
                                    return
                                try
                                {
                                    save(_file, resource)
                                    progress(_file)
                                }
                                catch(err)
                                {
                                    error(_file, err)
                                }
                            },
                            undefined,
                            (err) => error(_file, err)
                        )
                    }
                    catch(err)
                    {
                        error(_file, err)
                        return
                    }
                }
            }
        })
    }
}