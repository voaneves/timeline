// Versao em texto do portfolio: mesmos dados do jogo, sem 3D (recrutador, leitor de tela e falha de WebGL)
import dictionaries from './data/i18n.js'
import timeline from './data/timeline.js'
import yearFacts from './data/yearFacts.js'
import projects from './data/projects.js'
import social from './data/social.js'
import { DEFAULT_LANG, initialLang, LANG_STORAGE_KEY } from './Game/utilities/lang.js'
import { storageSet } from './Game/utilities/storage.js'

const root = document.querySelector('.js-content')
let lang = initialLang()

const t = (key) => dictionaries[lang]?.[key] ?? dictionaries[DEFAULT_LANG][key] ?? key
const pick = (value) => (value === null || typeof value !== 'object' || Array.isArray(value)) ? value : (value[lang] ?? value[DEFAULT_LANG])

const element = (tag, text = '', attributes = {}) =>
{
    const node = document.createElement(tag)
    node.textContent = text
    for(const [ name, value ] of Object.entries(attributes))
        node.setAttribute(name, value)
    return node
}

const link = (text, href, className = '') =>
{
    const external = /^https?:/.test(href)
    return element('a', text, { href, ...(className && { class: className }), ...(external && { target: '_blank', rel: 'noopener noreferrer' }) })
}

const section = (title, ...children) =>
{
    const node = element('section')
    node.append(element('h2', title), ...children)
    return node
}

const list = (items) =>
{
    const node = element('ul')
    for(const item of items)
    {
        const li = element('li')
        li.append(item)
        node.append(li)
    }
    return node
}

const render = () =>
{
    document.documentElement.lang = lang
    document.title = `Victor Neves — ${t('text.title')}`

    const header = element('header')
    const toggle = element('button', lang === 'pt-BR' ? 'English' : 'Português', { type: 'button' })
    toggle.addEventListener('click', () =>
    {
        lang = lang === 'pt-BR' ? 'en' : 'pt-BR'
        storageSet(LANG_STORAGE_KEY, lang)
        render()
        root.querySelector('button').focus()
    })

    const lead = element('p')
    lead.innerHTML = t('home.p2') // string interna do dicionario

    const actions = element('p', '', { class: 'actions' })
    actions.append(
        link(t('contact.direct.cta'), 'https://voaneves.com/#contato', 'primary'),
        link(t('text.play'), './'),
        toggle
    )
    header.append(element('h1', 'Victor Neves'), lead, actions)

    const chapters = timeline.map((chapter) =>
    {
        const article = element('article')
        article.append(
            element('p', pick(chapter.period), { class: 'period' }),
            element('h3', pick(chapter.title)),
            element('p', pick(chapter.subtitle)),
            list(pick(chapter.highlights))
        )
        return article
    })

    const years = Object.entries(yearFacts).map(([ year, facts ]) => `${year} · ${facts.map(pick).join(' · ')}`)

    const projectItems = projects.map((project) =>
    {
        const node = element('span')
        const rawParts = [ pick(project.attributes.at), ...pick(project.attributes.role) ]
        const seen = new Set([ project.title.toLowerCase() ])
        const parts = rawParts.filter((part) =>
        {
            const key = String(part).trim().toLowerCase()
            if(!key || seen.has(key))
                return false
            seen.add(key)
            return true
        })
        node.append(link(project.title, project.url), parts.length ? ` · ${parts.join(' · ')}` : '')
        return node
    })

    const contacts = social.filter((item) => item.url).map((item) => link(item.nameKey ? t(item.nameKey) : item.name, item.url))

    root.replaceChildren(
        header,
        section(t('text.timeline'), ...chapters),
        section(t('text.yearByYear'), list(years)),
        section(t('text.projects'), list(projectItems)),
        section(t('contact.title'), element('p', t('contact.lead')), list(contacts))
    )
}

render()
