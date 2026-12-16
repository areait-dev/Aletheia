# Alètheia Srl - sito ufficiale

Sito di Alètheia Srl (formazione professionale e Agenzia per il Lavoro): corsi, calendario, aiuti di Stato, news, agenzia per il lavoro, moduli di contatto e iscrizione, chatbot.

Tecnologie: Next.js 16 (Pages Router, build con webpack), React 19, Tailwind CSS. Dati locali, con WordPress headless opzionale (`WP_URL`); moduli via Resend; chatbot con Gemini.

## Avvio

```bash
npm install
cp .env.example .env.local   # poi compilare le variabili che servono (senza, il sito funziona con i dati locali)
npm run dev                  # http://localhost:3000
```

## Comandi

| Comando | Cosa fa |
| --- | --- |
| `npm run dev` | server di sviluppo |
| `npm run build` / `npm start` | build di produzione e avvio in locale |
| `npm run build:test` | build di prova in `.next-test`, necessaria ai test |
| `npm run test:rapido` | `build:test` + test marcati `@rapido` |
| `npm run test:regressione` | suite Playwright completa (circa 18 minuti) |

## Documentazione

- `CLAUDE.md`: regole di lavoro, struttura del progetto, stili, dark mode, componenti condivisi.
- `MIGRAZIONE.md`: stato del lancio, cosa fare al passaggio dei DNS, storia delle decisioni.
- `wordpress/README.md`: collegamento al WordPress headless.
