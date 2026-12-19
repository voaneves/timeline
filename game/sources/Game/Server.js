import { Events } from './Events.js'
import { getGame } from './gameInstance.js'
import { storageGet, storageSet } from './utilities/storage.js'

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

function generateUuid()
{
    if(typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
        return crypto.randomUUID()
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    bytes[6] = (bytes[6] & 0x0f) | 0x40
    bytes[8] = (bytes[8] & 0x3f) | 0x80
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export class Server
{
    constructor()
    {
        this.game = getGame()

        this.connected = false
        this.initData = null
        this.events = new Events()
        // Standalone (no server configured): local-only mode, first-class citizen
        this.isStandalone = !import.meta.env.VITE_SERVER_URL

        // Unique session ID: only needed (and only persisted) when a server is configured
        this.uuid = null
        if(!this.isStandalone)
        {
            this.uuid = storageGet('uuid')
            if(!this.uuid)
            {
                this.uuid = generateUuid()
                storageSet('uuid', this.uuid)
            }
        }
        if(this.isStandalone)
        {
            document.documentElement.classList.add('is-standalone')
            document.documentElement.classList.add('is-server-online') // Shows .online-element (local leaderboard)
        }
        else
        {
            document.documentElement.classList.add('is-server-offline')
        }
    }

    start()
    {
        if(import.meta.env.VITE_SERVER_URL)
        {
            // First connect attempt
            this.connect()
            
            // Try connect
            setInterval(() =>
            {
                // Um socket por vez: sem isso, um CONNECTING lento ganhava um irmao a cada 2 s
                const pending = this.socket && this.socket.readyState === WebSocket.CONNECTING
                if(!this.connected && !pending)
                    this.connect()
            }, 2000)
        }
    }

    connect()
    {
        const socket = new WebSocket(import.meta.env.VITE_SERVER_URL)
        socket.binaryType = 'arraybuffer'
        this.socket = socket

        socket.addEventListener('open', () =>
        {
            if(this.socket !== socket)
            {
                socket.close()
                return
            }

            this.connected = true
            document.documentElement.classList.remove('is-server-offline')
            document.documentElement.classList.add('is-server-online')
            this.events.trigger('connected')

            // On message
            socket.addEventListener('message', (message) =>
            {
                this.onReceive(message)
            })

            // Notification (only if been running for a while)
            if(this.game.ticker.elapsed > 10)
            {
                const html = /* html */`
                    <div class="top">
                        <div class="title">${this.game.i18n.t('server.connected')}</div>
                    </div>
                `

                this.game.notifications.show(
                    html,
                    'server-connected',
                    8,
                    null,
                    'server-connected'
                )
            }

            // On close
            socket.addEventListener('close', () =>
            {
                if(this.socket !== socket)
                    return

                document.documentElement.classList.add('is-server-offline')
                document.documentElement.classList.remove('is-server-online')
                this.connected = false

                // Notification
                const html = /* html */`
                    <div class="top">
                        <div class="title">${this.game.i18n.t('server.disconnected')}</div>
                    </div>
                `

                this.game.notifications.show(
                    html,
                    'server-disconnected',
                    8,
                    null,
                    'server-disconnected'
                )
                
                this.events.trigger('disconnected')
            })
        })
    }

    onReceive(message)
    {
        const data = this.decode(message.data)
    
    
        if(this.initData === null)
            this.initData = data

        this.events.trigger('message', [ data ])
    }

    send(message)
    {
        if(!this.connected)
            return false

        this.socket.send(this.encode({ uuid: this.uuid, ...message }))
    }

    decode(data)
    {
        return JSON.parse(textDecoder.decode(new Uint8Array(data)))
    }

    encode(data)
    {
        return textEncoder.encode(JSON.stringify(data))
    }
}
