// Hidratacao minima de texto.html: troca de idioma (lazy), tema (light/dark via meta) e controles editoriais
import { initialLang, LANG_STORAGE_KEY } from './Game/utilities/lang.js'
import { storageGet, storageRemove, storageSet } from './Game/utilities/storage.js'

const COLOR_KEY = 'vn-color-scheme'
const metaScheme = document.querySelector('meta[name="color-scheme"]')
const mql = window.matchMedia?.('(prefers-color-scheme: dark)')

const systemScheme = () => (mql?.matches ? 'dark' : 'light')
const currentScheme = () =>
{
    const stored = storageGet(COLOR_KEY, null)
    return (stored === 'light' || stored === 'dark') ? stored : systemScheme()
}

const syncSchemeMeta = () =>
{
    if(!metaScheme)
        return
    const stored = storageGet(COLOR_KEY, null)
    metaScheme.content = (stored === 'light' || stored === 'dark') ? stored : 'light dark'
}

const syncToggleAllButton = () =>
{
    const btn = document.querySelector('[data-action="toggle-years"]')
    if(!btn)
        return
    const items = document.querySelectorAll('#ano-a-ano details.year-group')
    const allOpen = items.length > 0 && Array.prototype.every.call(items, (d) => d.open)
    btn.setAttribute('aria-expanded', String(allOpen))
}

let lang = initialLang()
let rendererPromise = null
let renderSeq = 0

const loadRenderer = () =>
{
    if(!rendererPromise)
    {
        rendererPromise = import('./textoRender.js').catch((err) =>
        {
            rendererPromise = null
            throw err
        })
    }
    return rendererPromise
}

const applyLang = async (nextLang, restoreFocusSelector = null) =>
{
    const seq = ++renderSeq
    const prevLang = lang
    const targetLang = nextLang === 'en' ? 'en' : 'pt-BR'
    lang = targetLang
    try
    {
        const { getTextoMeta, renderTextoBody } = await loadRenderer()
        if(seq !== renderSeq)
            return

        const openStates = new Map()
        for(const d of document.querySelectorAll('#ano-a-ano details.year-group[data-group]'))
            openStates.set(d.dataset.group, d.open)

        const meta = getTextoMeta(lang)
        document.documentElement.lang = meta.lang
        document.title = meta.title
        const container = document.getElementById('app') ?? document.body
        container.innerHTML = renderTextoBody(lang)

        if(openStates.size > 0)
        {
            for(const d of container.querySelectorAll('#ano-a-ano details.year-group[data-group]'))
            {
                if(openStates.has(d.dataset.group))
                    d.open = openStates.get(d.dataset.group)
            }
        }

        syncToggleAllButton()
        if(restoreFocusSelector)
            container.querySelector(restoreFocusSelector)?.focus()
    }
    catch(err)
    {
        if(seq === renderSeq)
            lang = prevLang
        console.error('[texto] erro ao alternar idioma:', err)
    }
}

// A versao pre-renderizada em build ja entrega pt-BR completo; so importa o renderizador se en ou na troca
if(lang === 'en' || !document.querySelector('.vn-navbar'))
    void applyLang(lang)
else
    syncToggleAllButton()

syncSchemeMeta()

window.addEventListener('storage', (event) =>
{
    if(event.key === COLOR_KEY)
        syncSchemeMeta()
    else if(event.key === LANG_STORAGE_KEY && initialLang() !== lang)
        void applyLang(initialLang())
})

document.addEventListener('click', (event) =>
{
    const trigger = event.target.closest('[data-action]')
    if(!trigger)
        return

    const action = trigger.dataset.action
    if(action === 'lang')
    {
        const next = lang === 'pt-BR' ? 'en' : 'pt-BR'
        storageSet(LANG_STORAGE_KEY, next)
        void applyLang(next, '[data-action="lang"]')
    }
    else if(action === 'theme')
    {
        const target = currentScheme() === 'dark' ? 'light' : 'dark'
        if(target === systemScheme())
            storageRemove(COLOR_KEY)
        else
            storageSet(COLOR_KEY, target)
        syncSchemeMeta()
    }
    else if(action === 'print')
    {
        window.print()
    }
    else if(action === 'toggle-years')
    {
        const expand = trigger.getAttribute('aria-expanded') !== 'true'
        for(const details of document.querySelectorAll('#ano-a-ano details.year-group'))
            details.open = expand
        syncToggleAllButton()
    }
})

document.addEventListener('toggle', (event) =>
{
    if(event.target instanceof HTMLDetailsElement && event.target.classList.contains('year-group'))
        syncToggleAllButton()
}, { capture: true })
