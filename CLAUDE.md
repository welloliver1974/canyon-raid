# CLAUDE.md — Canyon Strike 25D (canyon-strike-25d)

Instruções para o agente. Leia antes de tocar em qualquer arquivo.

## Regra número um: prove, não afirme

Nunca diga que algo está "pronto", "completo" ou "funcionando" sem colar a saída do comando que prova.

```bash
npm run verify     # tsc --noEmit + npm run build
```

Se você não rodou, escreva "não verificado". **Afirmação sem saída de terminal é opinião.**

## Antes de começar qualquer tarefa

```bash
git fetch origin
git log --oneline origin/main -15
git merge-base --is-ancestor origin/main HEAD && echo "em dia" || echo "BRANCH ATRASADA"
```

Branch atrasada: avise **antes** de escrever código. Feature nascida de base velha gera conflito em arquivos que você não conhece e desfaz consertos silenciosamente.

## Verificação obrigatória

| Você mexeu em | Rode antes de dizer "pronto" |
|---|---|
| `src/**` | `npx tsc --noEmit` |
| qualquer coisa visual | `npm run build` + pedir ao humano para jogar |

**Cole a saída inteira.** Não filtre com `grep '^src/'`: isso esconde erro em outros diretórios.

> Este projeto **não tem suíte de testes**. Não invente `npm test` — ele não existe.
> Se for criar uma, use `node:assert` (`scripts/run-tests.mjs`), não Jest.

## Não diga que existe o que não existe

Antes de escrever em changelog ou doc que uma feature está ativa:

```bash
grep -rn "<NomeDoComponente" src/ | grep -v "export function"
```

Componente exportado e nunca montado **não está no jogo**.

## Performance: teto de luzes

Cena em renderização direta: cada luz custa em **todo pixel iluminado**.

- Máximo absoluto: **5 luzes** na cena.
- **Nunca** `pointLight`/`spotLight` dentro de loop de pool de objetos.
- Brilho de farol/lanterna/neon = **material não-iluminado** (`meshBasicMaterial` + textura aditiva), não luz.
- Em `useFrame`, saia cedo quando não houver nada para animar.

## Versionamento

```
package.json                  "version"
android/app/build.gradle      versionCode (+1) e versionName
src-tauri/tauri.conf.json     version
src-tauri/Cargo.toml          version
```

`versionCode` **tem que incrementar**. Android recusa instalar APK com o código já instalado: o build passa, a instalação falha, e parece bug do jogo.

**Nunca** commite `android/gradle.properties` com `org.gradle.java.home`. Isso prende o projeto a uma máquina; o CI quebrou exatamente por causa disso.

## Build: não compile no notebook

```bash
git add -A
git commit -m "tipo(escopo): descrição"
git push
```

O GitHub Actions roda `verify` → APK → MSI/EXE e publica os artefatos. **Você não precisa de Java nem de Android SDK.**

Para release, crie a tag e dê push nela:

```bash
git tag v1.0.1 && git push origin v1.0.1
```

## Artefatos: confira a data antes de anunciar

`cp` e `Copy-Item` preservam a data do original: renomear um APK antigo faz ele parecer novo. Um binário só é válido se for **mais novo que o `src/`**.

## Git

- Trabalhe em `feature/*`, nunca direto na `main`.
- Feature com mais de 2 dias: rebase na `main` **diariamente**.
- Antes de mergear, leia os dois lados de cada conflito. Aceitar "theirs" por ser o lado novo já desfez conserto.
- Não force-push em `main`.

## Documentação

Separe **comando** de **resultado**.

- Certo: "Para buildar: `npm run build`"
- Errado: "O build foi executado e gerou 4 artefatos"

O segundo exige prova, e sem prova é mentira.

## Estilo

- Mudanças pequenas e jogáveis, não overhauls de 25 arquivos.
- Mais de 5 arquivos: pare e confirme o escopo.
- Ao terminar: o que mudou, o que foi verificado (com saída), o que ficou pendente.
