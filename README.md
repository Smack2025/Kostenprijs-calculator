
# Colombia Vida Kostencalculator (Offline‑first PWA)

Bereken **kostprijs per batch/portie**, zet **marge** en **BTW**, en krijg een **bruto adviesprijs** (met nette afronding). 
Genereer direct een **offerte** voor events met hoeveelheid en (optionele) korting.

## Features
- Ingrediëntenlijst met hoeveelheid, eenheid en kostprijs per eenheid
- Overhead vast + overhead % + afval/krimp %
- Marge % (netto) en BTW % → bruto adviesprijs per portie
- Afronding (€0,01/0,05/0,10/0,50/€1) en valuta (EUR/USD/COP)
- Event-hoeveelheid + korting % → totaal incl. btw
- Offerteblok (printbaar) en localStorage **opslaan/laden**
- PWA (offline), geen backend nodig → ideaal voor **Vercel** of **Cloudflare Pages**

## Gebruik
1. Open `index.html` (lokaal of gedeployed).
2. Vul je ingrediënten en parameters in. Klik **Herbereken**.
3. Print de offerte of sla je configuratie lokaal op.

## Deploy
- **Vercel/Cloudflare Pages** → geen build. Framework: None. Output: `/`.
- `vercel.json` inbegrepen voor SPA-compat.

© 2025 Colombia Vida
