// pedestal: indice do pedestal no arco do Social (0..7, a cada 180°/7; 0 = Leste, 1 removido)
export default [
    { name: 'X', url: 'https://x.com/voaneves', align: 'right', pedestal: 0 },
    { name: 'YouTube', url: 'https://youtube.com/c/voaneves', align: 'right', pedestal: 2 },
    { name: 'Contato', nameKey: 'prompt.contact', modal: 'contact', align: 'right', pedestal: 3 },
    { name: 'Site', nameKey: 'social.website', url: 'https://voaneves.com/#contato', align: 'right', pedestal: 4 },
    { name: 'GitHub', url: 'https://github.com/voaneves', align: 'left', pedestal: 5 },
    { name: 'LinkedIn', url: 'https://linkedin.com/in/voaneves', align: 'left', pedestal: 6 },
    { name: 'Repositório', nameKey: 'social.repo', url: 'https://github.com/voaneves/timeline', align: 'left', pedestal: 7 },
]
