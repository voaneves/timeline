// Junta excecoes, erros de console e respostas com falha da pagina
export const monitor = (page) =>
{
    const problems = []
    page.on('pageerror', (error) => problems.push(`excecao: ${error.message}`))
    page.on('console', (message) =>
    {
        if(message.type() === 'error')
            problems.push(`console: ${message.text()}`)
    })
    page.on('response', (response) =>
    {
        if(response.status() >= 400)
            problems.push(`HTTP ${response.status()}: ${response.url()}`)
    })
    return problems
}
