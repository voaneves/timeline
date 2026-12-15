import { defineConfig } from '@playwright/test'

// Sem BASE_URL, testa o dist local servido em /timeline/; com ela, testa o site publicado
const baseURL = process.env.BASE_URL || 'http://127.0.0.1:4173/timeline/'

export default defineConfig({
    testDir: 'e2e',
    // Cenarios de runtime (secao 8.2) sao do build: com BASE_URL (smoke em producao) ficam de fora,
    // porque so pesariam no tempo do job. RUNTIME=1 os inclui numa execucao manual contra um site.
    testIgnore: process.env.BASE_URL && process.env.RUNTIME !== '1' ? [ 'runtime.spec.js' ] : [],
    timeout: 240_000,
    expect: { timeout: 120_000 },
    workers: 1,
    retries: process.env.CI ? 1 : 0,
    // No CI, 'line' imprime cada falha na hora: se o job estourar o tempo, o erro ja esta no log
    // O JSON alimenta os pesos das fatias (scripts/ci/e2e-weights.mjs)
    reporter: [ [ process.env.CI ? 'line' : 'list' ], [ 'html', { open: 'never' } ], ...process.env.CI ? [ [ 'json', { outputFile: 'test-results/results.json' } ] ] : [] ],
    use: {
        baseURL,
        viewport: { width: 1280, height: 720 },
        locale: 'pt-BR',
        trace: 'retain-on-failure',
        // 'only-on-failure' tira uma captura ao fim de TODO teste (e a descarta se passou), o que segura o fechamento do contexto por 3-5 s com o render ocupado; o trace ja guarda o diagnostico
        screenshot: 'off',
        // Runner sem GPU: WebGL 2 por software (SwiftShader)
        launchOptions: { args: [ '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio' ] },
    },
    webServer: process.env.BASE_URL ? undefined : {
        command: 'node scripts/ci/serve-dist.mjs 4173',
        url: 'http://127.0.0.1:4173/timeline/',
        reuseExistingServer: !process.env.CI,
    },
})
