// Renderizador compartilhado (build Node no Vite + hidratacao no browser) para texto.html
import dictionaries from './data/i18n.js'
import timeline from './data/timeline.js'
import yearFacts from './data/yearFacts.js'
import projects from './data/projects.js'
import social from './data/social.js'

const DEFAULT_LANG = 'pt-BR'

const esc = (str) => String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

const t = (lang, key) => dictionaries[lang]?.[key] ?? dictionaries[DEFAULT_LANG]?.[key] ?? key

const pick = (lang, value) =>
{
    if(value === null || typeof value !== 'object' || Array.isArray(value))
        return value
    return value[lang] ?? value[DEFAULT_LANG]
}

const isExternal = (href) => /^https?:/.test(href)

const renderLink = (label, href, className = '', extraAttrs = '') =>
{
    const ext = isExternal(href) ? ' target="_blank" rel="noopener noreferrer"' : ''
    const cls = className ? ` class="${esc(className)}"` : ''
    const extra = extraAttrs ? ` ${extraAttrs}` : ''
    return `<a${cls} href="${esc(href)}"${ext}${extra}>${esc(label)}</a>`
}

const SUN_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>'
const MOON_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'

const YEAR_GROUPS = [
    { id: 'group1', min: 2020, max: 2099, open: true },
    { id: 'group2', min: 2017, max: 2019, open: false },
    { id: 'group3', min: 2012, max: 2016, open: false },
    { id: 'group4', min: 1994, max: 2011, open: false },
]

export const getTextoMeta = (lang = DEFAULT_LANG) => ({
    lang,
    title: `Victor Neves — ${t(lang, 'text.title')}`,
})

export const renderTextoBody = (lang = DEFAULT_LANG) =>
{
    const safeLang = lang === 'en' ? 'en' : DEFAULT_LANG
    const oppositeLangLabel = safeLang === 'pt-BR' ? 'English' : 'Português'

    // 1. Trajetoria reversa (2026 -> 1994)
    const reversedChapters = [ ...timeline ].reverse()
    const chaptersHtml = reversedChapters.map((chapter, index) =>
    {
        const isCurrent = index === 0
        const rawPeriod = String(pick(safeLang, chapter.period))
        const endLabel = rawPeriod.split(/\s*[–-]\s*/)[1] ?? ''
        const periodHtml = chapter.to
            ? `<time datetime="${chapter.from}">${chapter.from}</time> – <time datetime="${chapter.to}">${chapter.to}</time>`
            : `<time datetime="${chapter.from}">${chapter.from}</time>${endLabel ? ` – ${esc(endLabel)}` : ''}`
        const currentAttr = isCurrent ? ' data-current="true"' : ''
        const currentBadge = isCurrent
            ? ` <span class="vn-chip timeline-current">${esc(t(safeLang, 'text.timeline.current'))}</span>`
            : ''
        const highlights = pick(safeLang, chapter.highlights).map((item) => `<li>${esc(item)}</li>`).join('')

        return `<li class="vn-timeline-item"${currentAttr}>
            <article class="timeline-card">
                <p class="vn-type-tag timeline-period">${periodHtml}${currentBadge}</p>
                <h3 class="vn-type-h4 timeline-title">${esc(pick(safeLang, chapter.title))}</h3>
                <p class="vn-type-body-sm timeline-subtitle">${esc(pick(safeLang, chapter.subtitle))}</p>
                <ul class="timeline-highlights">${highlights}</ul>
            </article>
        </li>`
    }).join('')

    // 2. Ano a ano (1994-2026) agrupado em blocos <details> sem cabecalhos no <summary>
    const yearEntries = Object.entries(yearFacts)
        .map(([ year, facts ]) => ({ year: Number(year), facts }))
        .sort((a, b) => b.year - a.year)

    // Mesmo criterio de syncToggleAllButton em texto.js: expandido = todos os grupos renderizados abertos
    const renderedGroups = YEAR_GROUPS.filter((group) => yearEntries.some((entry) => entry.year >= group.min && entry.year <= group.max))
    const allYearsOpen = renderedGroups.length > 0 && renderedGroups.every((group) => group.open)
    const yearGroupsHtml = YEAR_GROUPS.map((group) =>
    {
        const items = yearEntries.filter((entry) => entry.year >= group.min && entry.year <= group.max)
        if(!items.length)
            return ''

        const listHtml = items.map(({ year, facts }) =>
        {
            const text = facts.map((fact) => pick(safeLang, fact)).join(' · ')
            return `<li class="year-entry"><time class="year-entry__year" datetime="${year}">${year}</time><span class="year-entry__facts">${esc(text)}</span></li>`
        }).join('')

        const openAttr = group.open ? ' open' : ''
        return `<details class="year-group" data-group="${esc(group.id)}"${openAttr}>
            <summary class="year-group__summary">
                <span class="year-group__label">${esc(t(safeLang, `text.years.${group.id}`))}</span>
                <span class="vn-chip year-group__count">${items.length}</span>
            </summary>
            <div class="year-group__panel">
                <ol class="year-list">${listHtml}</ol>
            </div>
        </details>`
    }).join('')

    // 3. Projetos em .vn-work-row com link unico no titulo cobrindo a linha e chips deduplicados
    const projectsHtml = projects.map((project) =>
    {
        const rawChips = [ pick(safeLang, project.attributes.at), ...pick(safeLang, project.attributes.role) ]
        const seen = new Set([ project.title.toLowerCase() ])
        const chips = rawChips.filter((chip) =>
        {
            const key = String(chip).trim().toLowerCase()
            if(!key || seen.has(key))
                return false
            seen.add(key)
            return true
        })
        const summary = pick(safeLang, project.summary) || ''
        const chipsHtml = chips.map((chip) => `<span class="vn-chip">${esc(chip)}</span>`).join('')

        return `<li class="vn-work-row work-row">
            <div class="work-row__main">
                <h3 class="vn-type-h4 work-row__title">${renderLink(project.title, project.url, 'work-row__link')}</h3>
                <p class="vn-type-body-sm work-row__summary">${esc(summary)}</p>
            </div>
            <div class="work-row__chips">${chipsHtml}</div>
        </li>`
    }).join('')

    // 4. Contato
    const contactItems = social
        .filter((item) => item.url)
        .map((item) =>
        {
            const label = item.nameKey ? t(safeLang, item.nameKey) : item.name
            return `<li>${renderLink(label, item.url, 'contact-link')}</li>`
        }).join('')

    // 5. Rodape
    const footerSocialHtml = social
        .filter((item) => item.url)
        .slice(0, 5)
        .map((item) =>
        {
            const label = item.nameKey ? t(safeLang, item.nameKey) : item.name
            return `<li>${renderLink(label, item.url, 'vn-footer__link')}</li>`
        }).join('')

    return `<div class="reading-progress" aria-hidden="true"></div>
<a class="vn-skip-link" href="#conteudo">${esc(t(safeLang, 'text.skip'))}</a>

<header class="vn-navbar">
    <div class="vn-container vn-navbar__inner">
        <a class="vn-navbar__brand" href="./" aria-label="${esc(t(safeLang, 'text.brandAria'))}">
            <img class="brand-mark brand-mark--light" src="./brand/mark.svg" width="28" height="28" alt="" aria-hidden="true">
            <img class="brand-mark brand-mark--dark" src="./brand/mark-reverse.svg" width="28" height="28" alt="" aria-hidden="true">
            <span class="vn-type-wordmark wordmark">VOANEVES<span class="wordmark-dot" aria-hidden="true">.</span></span>
        </a>

        <nav class="vn-navbar__nav" aria-label="${esc(t(safeLang, 'text.navAria'))}">
            <a class="nav-link" href="#trajetoria">${esc(t(safeLang, 'text.nav.timeline'))}</a>
            <a class="nav-link" href="#projetos">${esc(t(safeLang, 'text.nav.projects'))}</a>
            <a class="nav-link" href="#contato">${esc(t(safeLang, 'text.nav.contact'))}</a>
        </nav>

        <div class="vn-navbar__actions">
            <button class="vn-btn vn-btn--ghost vn-btn--sm lang-btn" type="button" data-action="lang">${esc(oppositeLangLabel)}</button>
            <button class="vn-icon-btn theme-btn" type="button" data-action="theme">
                <span class="theme-icon theme-to-dark" aria-hidden="true">${MOON_ICON}</span>
                <span class="theme-icon theme-to-light" aria-hidden="true">${SUN_ICON}</span>
                <span class="vn-sr-only theme-label theme-to-dark">${esc(t(safeLang, 'text.theme.toDark'))}</span>
                <span class="vn-sr-only theme-label theme-to-light">${esc(t(safeLang, 'text.theme.toLight'))}</span>
            </button>
        </div>
    </div>
</header>

<main id="conteudo" tabindex="-1">
    <header class="hero vn-container">
        <p class="vn-type-tag hero-eyebrow">${esc(t(safeLang, 'text.hero.eyebrow'))}</p>
        <h1 class="vn-type-h1 hero-title">Victor <em>Neves</em></h1>
        <p class="vn-type-lead hero-tagline">${esc(t(safeLang, 'text.hero.tagline'))}</p>
        <p class="vn-type-body hero-bio">${esc(t(safeLang, 'text.hero.bio'))}</p>
        <div class="hero-actions">
            ${renderLink(t(safeLang, 'contact.direct.cta'), 'https://voaneves.com/#contato', 'vn-btn vn-btn--signal vn-btn--md')}
            ${renderLink(t(safeLang, 'text.hero.open3d'), './', 'vn-btn vn-btn--secondary vn-btn--md')}
            <button class="vn-btn vn-btn--ghost vn-btn--md print-btn" type="button" data-action="print">${esc(t(safeLang, 'text.hero.print'))}</button>
        </div>
        <dl class="quick-facts" aria-label="${esc(t(safeLang, 'text.facts.aria'))}">
            <div class="quick-fact">
                <dt>${esc(t(safeLang, 'text.facts.roleLabel'))}</dt>
                <dd>${esc(t(safeLang, 'text.facts.roleValue'))}</dd>
            </div>
            <div class="quick-fact">
                <dt>${esc(t(safeLang, 'text.facts.locationLabel'))}</dt>
                <dd>${esc(t(safeLang, 'text.facts.locationValue'))}</dd>
            </div>
            <div class="quick-fact">
                <dt>${esc(t(safeLang, 'text.facts.educationLabel'))}</dt>
                <dd>${esc(t(safeLang, 'text.facts.educationValue'))}</dd>
            </div>
            <div class="quick-fact">
                <dt>${esc(t(safeLang, 'text.facts.stackLabel'))}</dt>
                <dd>${esc(t(safeLang, 'text.facts.stackValue'))}</dd>
            </div>
        </dl>
    </header>

    <div class="wave-wrap" aria-hidden="true">
        <img class="wave-divider" src="./brand/timeline_wave.svg" width="960" height="540" alt="" aria-hidden="true" loading="lazy">
    </div>

    <section id="trajetoria" class="vn-container page-section" aria-labelledby="heading-timeline">
        <h2 id="heading-timeline" class="vn-type-h2 section-heading">${esc(t(safeLang, 'text.timeline'))}</h2>
        <ol class="timeline-list">${chaptersHtml}</ol>
    </section>

    <section id="ano-a-ano" class="vn-container page-section" aria-labelledby="heading-years">
        <div class="section-header-row">
            <h2 id="heading-years" class="vn-type-h2 section-heading">${esc(t(safeLang, 'text.yearByYear'))}</h2>
            <button class="vn-btn vn-btn--ghost vn-btn--sm years-toggle-all" type="button" data-action="toggle-years" aria-expanded="${allYearsOpen}">
                <span class="years-toggle__expand">${esc(t(safeLang, 'text.years.expandAll'))}</span>
                <span class="years-toggle__collapse">${esc(t(safeLang, 'text.years.collapseAll'))}</span>
            </button>
        </div>
        <div class="years-accordion">${yearGroupsHtml}</div>
    </section>

    <section id="projetos" class="vn-container page-section" aria-labelledby="heading-projects">
        <h2 id="heading-projects" class="vn-type-h2 section-heading">${esc(t(safeLang, 'text.projects'))}</h2>
        <ul class="projects-list">${projectsHtml}</ul>
    </section>

    <section id="contato" class="vn-container page-section" aria-labelledby="heading-contact">
        <h2 id="heading-contact" class="vn-type-h2 section-heading">${esc(t(safeLang, 'contact.title'))}</h2>
        <p class="vn-type-lead contact-lead">${esc(t(safeLang, 'contact.lead'))}</p>
        <ul class="contact-list">${contactItems}</ul>
    </section>
</main>

<footer class="vn-footer">
    <div class="vn-container">
        <div class="vn-footer__inner">
            <div>
                <p class="vn-footer__title">${esc(t(safeLang, 'text.footer.navTitle'))}</p>
                <ul class="vn-footer__list">
                    <li><a class="vn-footer__link" href="#trajetoria">${esc(t(safeLang, 'text.nav.timeline'))}</a></li>
                    <li><a class="vn-footer__link" href="#projetos">${esc(t(safeLang, 'text.nav.projects'))}</a></li>
                    <li><a class="vn-footer__link" href="#contato">${esc(t(safeLang, 'text.nav.contact'))}</a></li>
                </ul>
            </div>
            <div>
                <p class="vn-footer__title">${esc(t(safeLang, 'text.footer.linksTitle'))}</p>
                <ul class="vn-footer__list">${footerSocialHtml}</ul>
            </div>
            <div>
                <p class="vn-footer__title">${esc(t(safeLang, 'text.footer.versionTitle'))}</p>
                <ul class="vn-footer__list">
                    <li><a class="vn-footer__link" href="./">${esc(t(safeLang, 'text.hero.open3d'))}</a></li>
                    <li><a class="vn-footer__link" href="#conteudo">${esc(t(safeLang, 'text.footer.top'))}</a></li>
                </ul>
            </div>
        </div>
        <div class="vn-footer__meta">
            <span>VOANEVES · Victor Neves</span>
            <span>${esc(t(safeLang, 'text.footer.colophon'))}</span>
        </div>
    </div>
</footer>`
}
