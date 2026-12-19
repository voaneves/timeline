const FOCUSABLE_SELECTOR = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
const BACKGROUND_EXEMPT = [ '.js-menu', '.js-modals', '.js-notifications', '.js-context-lost-fallback', '.js-fatal-fallback' ]

/**
 * Returns visible, non-inert focusable descendants within a dialog/overlay container.
 */
export function getFocusableElements(container)
{
    if(!container)
        return []

    return [ ...container.querySelectorAll(FOCUSABLE_SELECTOR) ].filter((node) =>
        !node.disabled &&
        !node.closest('[inert]') &&
        node.getClientRects().length > 0
    )
}

/**
 * Mantém a navegação por Tab/Shift+Tab presa dentro de um contêiner de overlay aberto.
 */
export function trapTabNavigation(event, container)
{
    if(event.key !== 'Tab' || !container)
        return

    const nodes = getFocusableElements(container)
    if(!nodes.length)
        return

    const first = nodes[0]
    const last = nodes[nodes.length - 1]
    const inside = container.contains(document.activeElement)

    if(!inside || (event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last))
    {
        event.preventDefault()
        const target = event.shiftKey ? last : first
        target.focus({ preventScroll: true })
    }
}

/**
 * Marca como inert os filhos diretos de `.game` (exceto menu, modais e notificações ao vivo) enquanto um overlay está ativo.
 */
export function syncGameBackgroundInert(game)
{
    const host = game?.domElement
    if(!host)
        return

    // Estado 3 === CLOSED tanto para Menu quanto para Modals
    const anyOverlayActive =
        (game.menu && game.menu.state !== 3) ||
        (game.modals && game.modals.state !== 3)

    for(const child of host.children)
    {
        if(BACKGROUND_EXEMPT.some((selector) => child.matches(selector)))
            continue

        child.inert = anyOverlayActive
    }

    for(const hud of document.querySelectorAll('.park-arcade-hud, .park-result-card'))
    {
        if(anyOverlayActive)
            hud.inert = true
        else
            hud.inert = !hud.classList.contains('is-active')
    }
}

/**
 * Devolve o foco do teclado ao elemento que abriu o overlay quando ele fecha, a menos que outro overlay tenha tomado o foco.
 */
export function restoreOpenerFocus(opener, container)
{
    const active = document.activeElement
    if(active && active !== document.body && container && !container.contains(active))
        return null

    if(opener?.isConnected && opener !== document.body)
        opener.focus({ preventScroll: true })
    else
        document.activeElement?.blur?.()

    return null
}
