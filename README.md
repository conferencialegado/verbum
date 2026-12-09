# Verbum — palavra viva

App para pastores: esboços de pregação, Bíblia, agenda com mapas, avisos e planos de leitura.
Funciona no celular como app instalado e envia notificações dos compromissos da agenda.

**Endereço do app:** https://conferencialegado.github.io/verbum/

## Como instalar

- **iPhone:** abra o endereço no Safari → Compartilhar → *Adicionar à Tela de Início*. Abra pelo ícone e toque em *Ativar notificações*.
- **Android:** abra no Chrome → ⋮ → *Instalar app*. Abra pelo ícone e toque em *Ativar notificações*.

## Como funciona

| Pasta | O quê | Onde roda |
| --- | --- | --- |
| `app/` | O app (HTML, CSS, JS, service worker) | GitHub Pages |
| `worker/` | Servidor de notificações (Web Push + Durable Objects com alarmes) | Cloudflare Workers, plano gratuito |

Cada aparelho envia ao servidor só a lista de lembretes da própria agenda (horário, título e local).
Esboços, anotações e o resto dos dados ficam apenas no celular de cada pessoa.

## Publicação

Todo `push` na branch `main` publica tudo pelo GitHub Actions (`.github/workflows/deploy.yml`).
Segredos necessários no repositório (*Settings → Secrets and variables → Actions*):

- `CLOUDFLARE_API_TOKEN` — token do Cloudflare criado com o modelo **Edit Cloudflare Workers**
- `VAPID_PRIVATE_KEY` — chave privada das notificações (a pública está em `worker/wrangler.toml` e `app/config.js`)

Sem os segredos, o app é publicado normalmente, só sem notificações.

## Versões da Bíblia

As Bíblias ficam em `app/bible/*.json` e são baixadas pelo app sob demanda (guardadas no IndexedDB do aparelho).
Todas são de domínio público ou Creative Commons, convertidas dos arquivos USFX do projeto
[open-bibles](https://github.com/seven1m/open-bibles) (eBible.org) com `tools/usfx2json.py`; a KJV vem de
[bible_databases](https://github.com/scrollmapper/bible_databases). Os créditos de cada versão aparecem no app.
Versões com direitos autorais (ARC, ARA, NVI, NVT, NAA…) não são distribuídas; o usuário pode importar o próprio texto.

## Bíblia de estudo

`app/study/` tem o texto original palavra por palavra (hebraico no AT, grego no NT) com números de Strong,
gerado de [STEPBible-Data](https://github.com/STEPBible/STEPBible-Data) (Tyndale House, Cambridge, CC BY 4.0)
por `tools/step_parse.py` e `tools/step_build.py`. Os significados em português (`tools/pt*.txt`, formato
`CHAVE|significado|explicação`) foram escritos para o Verbum e cobrem as ~2.400 palavras mais frequentes;
as demais mostram o significado em inglês. Para revisar ou acrescentar, edite os `pt*.txt` e rode os dois scripts.
