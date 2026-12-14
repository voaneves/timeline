// Lighthouse da versao em texto (o jogo 3D nao e medivel sem GPU)
module.exports = {
    ci: {
        collect: {
            startServerCommand: 'node scripts/ci/serve-dist.mjs 4174',
            startServerReadyPattern: 'dist em',
            url: [ 'http://127.0.0.1:4174/timeline/texto.html' ],
            numberOfRuns: 3,
            // Mede a pagina pre-renderizada (pt-BR). O Chrome do CI vem em ingles, e em en a pagina e redesenhada no cliente
            settings: { chromeFlags: '--accept-lang=pt-BR' },
        },
        assert: {
            assertions: {
                'categories:performance': [ 'error', { minScore: 0.98, aggregationMethod: 'median-run' } ],
                'categories:accessibility': [ 'error', { minScore: 1 } ],
                'categories:best-practices': [ 'error', { minScore: 0.98 } ],
                'categories:seo': [ 'error', { minScore: 0.98 } ],
            },
        },
        upload: { target: 'filesystem', outputDir: '.lighthouseci/report' },
    },
}
