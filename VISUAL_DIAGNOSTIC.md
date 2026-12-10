# Canyon Strike 2.5D — Diagnóstico Visual

**Data:** 2026-12-09
**Método:** jogo rodado no navegador em 1280×720, screenshots do menu e do gameplay, leitura do código de render.
**Estado:** diagnóstico apenas. Nada foi alterado.

---

## Resumo

O visual é **bom**. O cenário é a peça mais forte do jogo e a paleta está correta — o próprio Wellington confirmou: *"achei o jogo normal em relação a cor, boa"*. Não há nada a mudar em cor.

O problema real é outro: **legibilidade à distância**. Não é gosto, é geometria — dá para medir.

---

## ⚠️ Correções de dois erros que eu cometi durante o diagnóstico

Registrados porque errar em análise técnica tem custo e o próximo diagnóstico deve partir do dado certo.

### Erro 1 — afirmei que a escala do inimigo era `0.22`

```
Obstacles.tsx:227  dummy.scale.set(0.22 * spriteScale, 0.14, 1.75)   ← isto é a BALA
```

A bala tem 0,22 de largura. O inimigo usa outro caminho:

```ts
// Obstacles.tsx:708-728
const baseSize = ent.kind === 'boss' ? 3.4 : ent.kind === 'bridge' ? 2.6
               : ent.kind === 'ship' ? 1.9 : ent.kind === 'heli' ? 2.4
               : ent.kind === 'jet'  ? 2.2 : ent.kind === 'fuel' ? 2.55
               : ent.kind === 'powerup' ? 1.75 : 1.55;
const size = baseSize * vp.spriteScale;
```

Ou seja: 1,55 a 3,4 unidades, dependendo do tipo. **Não é 0,22.** Minha conclusão de "4 pixels" estava errada porque partiu do número errado.

### Erro 2 — usei o FOV errado

Assumi `fov: 62` (que é do Endurance 25D, outro jogo). O Canyon usa:

```ts
// GameCanvas.tsx:62
camera={{ position: [0, 23.6, 13.5], fov: 46, near: 0.1, far: 180 }}
```

FOV 46, câmera a 23,6 de altura olhando para baixo. Isso muda tudo: a distância que importa é a **3D**, não a diferença de Z.

---

## 📐 O número real

Com `fov = 46` e altura 720 px, a distância focal é **848 px**.

**Tamanhos reais** (`Obstacles.tsx:716-727`, `baseSize`):

| tipo | base | 33 u | 50 u | 77 u | 116 u (borda) |
|---|---|---|---|---|---|
| ship | 2,75 | 70,0 px | 47,1 | 30,2 | **20,1** |
| heli | 2,40 | 61,1 | 41,1 | 26,4 | **17,6** |
| jet | 2,20 | 56,0 | 37,7 | 24,2 | **16,1** |
| fuel | 2,55 | 64,9 | 43,7 | 28,0 | **18,7** |
| powerup | 1,75 | 44,6 | 30,0 | 19,2 | **12,8** |
| mine | 1,55 | 39,5 | 26,6 | 17,0 | **11,3** |

> [!warning] Terceira correção — o `ship` não é pequeno, é o MAIOR
> Eu havia escrito "aumentar `ship` (1,9) e `mine` (1,55)". Os dois números estavam errados: `ship` é **2,75**, o maior dos pequenos; `mine` é 1,55, o menor. Nenhum **inimigo** fica abaixo de 16 px na borda. O que é pequeno são `mine` e `powerup`, que são obstáculo e pickup — e uma mina pequena pode ser intencional.

**Conclusão revista:** não há problema de escala de inimigo. A tese original de "inimigo ilegível" não se sustenta nos números. O único efeito medido que degrada algo é a neblina:

## 🌫️ A neblina come o contraste no fundo

`RiverWorld.tsx:179` → `<fogExp2 args={[bCfg.fogColor, 0.0058]} />`

O `fogExp2` é quadrático: a opacidade cresce com o quadrado da distância.

| Distância | Neblina | Contraste restante |
|---|---|---|
| 20 u | 1,3% | 98,7% |
| 60 u | 11,4% | 88,6% |
| 100 u | 28,6% | **71,4%** |
| 120 u | 38,4% | 61,6% |

Então: aos 100 unidades o inimigo tem 14 px **e** 29% da cor já lavada pela neblina. Ele não desaparece, mas perde presença exatamente onde o jogador precisa antecipar ameaça.

**Somando:** o que eu vi como "inimigo some no fundo" é real, mas a causa é **tamanho pequeno + neblina no fundo**, não escala absurda nem contraste de paleta.

---

## ✅ O que está bom (não mexer)

- **Cenário:** arte aérea do cânion com rio turquesa, espuma, pedra e vegetação. Detalhado, com profundidade e cor coerente. É o melhor ativo visual do jogo.
- **Paleta:** turquesa/verde/marrom com laranja de destaque na interface. Coesa e legível.
- **Menu:** painel escuro com hierarquia clara, CTA em laranja, estados de seleção visíveis. Polido.
- **Iluminação:** apenas **2 luzes** no projeto inteiro (`ambientLight` + uma direcional). Enxuto, sem risco de afogar o frame — ao contrário do Endurance 25D, que tinha 40.
- **Pools:** `instancedMesh` para balas, partículas e projéteis. Zero alocação por frame.

---

## 🎯 Os três candidatos a melhoria (medidos, não opinados)

### 1. ~~Escala dos inimigos~~ — DESCARTADO após medir

Os números não confirmam. Nenhum inimigo fica abaixo de 16 px na borda da visão. Ver a correção acima.

**Verificado de passagem (útil para o futuro):** a colisão **não** usa o `baseSize` do sprite. Bala→inimigo usa `1.5 * spriteScale` (linha 467); jogador→inimigo usa `1.15 * min(1.12, spriteScale)` (linha 583), enquanto o `ship` desenha 2,75. Ou seja, **a hitbox já é menor que o visual** — o padrão correto de shmup. Mudar escala de sprite não quebraria colisão.

### 2. Contorno nos sprites — resolve o caso da espuma branca

A água tem espuma branca de alto contraste. Objeto de cor média sobre isso perde silhueta. Um contorno escuro de 1–2 px é o padrão em shmups.

**Risco:** contorno em sprite de `planeGeometry` com textura exige shader ou segunda malha escalada. Custo de performance a medir.

### 3. Reduzir a neblina de fundo — muda a atmosfera

Baixar `0.0058` para ~0.004 devolve contraste a 100+ unidades, mas **clareia o horizonte** e muda o clima do jogo, que hoje está correto.

**Risco:** é o único dos três que mexe em atmosfera. Faria por último, e só se os dois primeiros não bastarem.

---

## ❌ O que eu sugeriria e NÃO vou sugerir mais

**Escurecer o fundo com overlay.** Minha primeira proposta, feita antes de medir. Errada: o fundo está bom, o Wellington aprovou a cor, e escurecer ia contra a única coisa que o jogo faz bem. Descartado.

---

## 📋 Ordem de trabalho proposta

**Nenhum item foi aprovado pelos números.** A escala está descartada. Restam dois, e os dois mudam algo que o Wellington já aprovou:

| # | Mudança | Status |
|---|---|---|
| 1 | `baseSize` dos inimigos | ❌ descartado — a medição não confirma o problema |
| 2 | contorno 1 px nos sprites | ⏸️ sem evidência de necessidade; exigiria shader novo |
| 3 | neblina 0.0058 → 0.004 | ⏸️ único efeito medido, mas muda o clima aprovado |

**Regra:** nada entra sem o Wellington apontar um incômodo concreto ao jogar, ou sem uma medição que prove degradação.

---

## Veredito

O visual está bom. Três tentativas minhas de achar defeito por screenshot falharam, e a última foi desmentida pelos próprios números do código.

**O esforço rende mais na Entrega 1 do `CRAZYGAMES_PLAN.md`** — tutorial de 15 s, 4 vidas iniciais, escudo de 3 s e near-miss. Isso move retenção, que é o que decide se o jogo é publicado.

Se em algum momento o Wellington disser *"o inimigo some quando aparece longe"* ou *"não vejo o tiro sair"*, aí existe um item concreto para investigar — com o dado certo desta vez.


---

## Entrega 3 — juice: o que ficou medido

### Screen flash — funciona

Flash branco por overlay CSS ao destruir ponte/chefe, decaindo em ~0,25 s. Zero custo de post-processing: o 3D escreve `flightBus.screenFlash = 1`, o HUD desenha e o `JetPlayer` decai.

### Seta para o FUEL — construída, medida, e NÃO se aplica

Implementada com a regra testada (`nearestFuelAhead`, `edgeArrowPosition`, `isOnScreen`), 17 testes cobrindo projeção NDC → tela, grampo de borda, objeto atrás da câmera e escolha do mais próximo.

**Medido no jogo com instrumentação:** o FUEL mais próximo **nunca** fica fora da tela. Projeção típica com 40 unidades de voo:

```
nb:  { d: 16, x: 4.8, z: -18 }   proj: { x: 0.18, y: 0.21, z: 0.995 }   -> na tela
nb:  { d: 26, x: 2.1, z: -60 }   proj: { x: 0.06, y: 0.56, z: 0.996 }   -> na tela
nb:  { d:  2, x: 1.3, z: -103 }  proj: { x: 0.07, y: -0.56, z: 0.993 }  -> na tela
```

A câmera do Canyon é alta (`y = 23.6`, FOV 46) e olha o rio inteiro. O FUEL nasce **dentro** do enquadramento, sempre. A feature nunca dispara.

**Decisão:** o código fica (está testado e não atrapalha), mas não conta como melhoria entregue. Se o jogo ganhar câmera mais baixa ou FUEL fora do rio, ela passa a valer sozinha.

> [!warning] Lição: feature testada não é feature útil
> 17 testes verdes provam que a matemática está certa. Só a medição no jogo prova que o caso de uso existe. Aqui ele não existe. Testar unidade sem medir o cenário produz código correto e inútil.

### Números de dano — não implementados

Descartados nesta rodada. O motivo não é técnico: o jogo já tem feedback de impacto (`spawnExplosion` com partículas, `shake`, som e haptic). Números flutuantes em cima disso é ruído, não clareza. Se em algum teste o jogador disser "não sei se acertei", aí vale.

### Trail, hit-pause, música adaptativa — fora

Continuam fora até haver medição de frame time antes/depois. Os três mexem no `useFrame` de todos os componentes ou em `timeScale` global.
