import * as THREE from 'three/webgpu'
import { Events } from './Events.js'
import dictionaries from '../data/i18n.js'
import { initialLang } from './utilities/lang.js'
import { storageSet } from './utilities/storage.js'

export class I18n
{
    static DEFAULT = 'pt-BR'
    static LANGS = [ 'pt-BR', 'en' ]
    static STORAGE_KEY = 'vn_lang'

    constructor()
    {
        this.events = new Events()
        this.lang = initialLang()

        this.apply()
    }

    t(key, params = {})
    {
        let value = dictionaries[this.lang]?.[key] ?? dictionaries[I18n.DEFAULT][key] ?? key

        for(const name in params)
            value = value.replaceAll(`{${name}}`, params[name])

        return value
    }

    // Picks the current language from a { 'pt-BR': '...', en: '...' } object
    pick(object)
    {
        if(object === null || typeof object !== 'object' || Array.isArray(object))
            return object

        return object[this.lang] ?? object[I18n.DEFAULT]
    }

    applyToDOM(root = document)
    {
        for(const element of root.querySelectorAll('[data-i18n]'))
            element.textContent = this.t(element.dataset.i18n)

        for(const element of root.querySelectorAll('[data-i18n-html]'))
            element.innerHTML = this.t(element.dataset.i18nHtml, { revision: THREE.REVISION })

        for(const element of root.querySelectorAll('[data-i18n-placeholder]'))
            element.setAttribute('placeholder', this.t(element.dataset.i18nPlaceholder))

        for(const element of root.querySelectorAll('[data-i18n-title]'))
            element.setAttribute('title', this.t(element.dataset.i18nTitle))

        for(const element of root.querySelectorAll('[data-i18n-aria]'))
            element.setAttribute('aria-label', this.t(element.dataset.i18nAria))
    }

    apply()
    {
        document.documentElement.lang = this.lang
        this.applyToDOM()
    }

    set(lang)
    {
        if(!I18n.LANGS.includes(lang) || lang === this.lang)
            return

        this.lang = lang

        storageSet(I18n.STORAGE_KEY, lang)

        this.apply()
        this.events.trigger('change', [ this.lang ])
    }

    toggle()
    {
        this.set(this.lang === 'pt-BR' ? 'en' : 'pt-BR')
    }
}
