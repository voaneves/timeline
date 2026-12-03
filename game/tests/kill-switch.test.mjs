// O worker que desativa o antigo so pode apagar caches da pagina antiga: a origem e compartilhada
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const SCOPE = 'https://voaneves.github.io/timeline/'

const runActivate = async (stored) =>
{
    const listeners = {}
    const deleted = []
    const navigated = []
    let unregistered = false
    let pending = null

    const context = {
        self: {
            addEventListener: (type, listener) => { listeners[type] = listener },
            skipWaiting: () => {},
            registration: { scope: SCOPE, unregister: async () => { unregistered = true } },
            clients: { matchAll: async () => [ { url: SCOPE, navigate: async (url) => navigated.push(url) } ] },
        },
        caches: {
            keys: async () => Object.keys(stored),
            open: async (name) => ({ keys: async () => stored[name].map((url) => ({ url })) }),
            delete: async (name) => deleted.push(name),
        },
    }

    vm.runInNewContext(readFileSync(new URL('../static/worker.min.js', import.meta.url), 'utf8'), context)
    listeners.activate({ waitUntil: (promise) => { pending = promise } })
    await pending

    return { deleted, navigated, unregistered }
}

test('apaga so os caches da pagina antiga, desregistra e recarrega', async () =>
{
    const result = await runActivate({
        'precache-v9': [ `${SCOPE}index.html` ],
        'runtime-v9': [ `${SCOPE}assets/styles/main.css` ],
        'runtime': [ `${SCOPE}index.html` ],
        'runtime-v2': [ 'https://voaneves.github.io/js-games/index.html' ],
        'js-games-cache': [ `${SCOPE}x` ],
    })

    assert.deepEqual(result.deleted, [ 'precache-v9', 'runtime-v9', 'runtime' ])
    assert.equal(result.unregistered, true)
    assert.deepEqual(result.navigated, [ SCOPE ])
})
