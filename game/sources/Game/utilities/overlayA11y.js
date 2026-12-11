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
 * Keeps Tab/Shift+Tab navigation trapped within an open overlay container.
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
 * Marks direct children of `.game` (except menu, modals, and live notifications) inert while an overlay is active.
 */
export function syncGameBackgroundInert(game)
{
    const host = game?.domElement
    if(!host)
        return

    // State 3 === CLOSED for both Menu and Modals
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
 * Restores keyboard focus to the opener element when an overlay closes, unless another overlay took focus.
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
