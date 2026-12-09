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

| Entidade a frente | Distância 3D | Largura na tela (ship, 1,9 u) |
|---|---|---|
| 10 u | 33 u | **48 px** |
| 20 u | 41 u | 39 px |
| 30 u | 50 u | 33 px |
| 45 u | 63 u | 26 px |
| 60 u | 77 u | 21 px |
| 80 u | 96 px | 17 px |
| 100 u | 116 u | **14 px** |

**Conclusão:** o inimigo mais distante tem ~14 px de largura. Não é ilegível — 14 px dá para ver. Mas junto com a neblina, o problema aparece:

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

### 1. Escala dos inimigos pequenos — o mais barato

`ship` (1,9) e `mine` (1,55) são os menores. Aumentar `baseSize` em 15–25% melhora a leitura a 60–100 u sem tocar em nada mais.

**Risco:** inimigo maior = hitbox visual maior que a hitbox real, ou colisão mais fácil. Precisa verificar que a colisão usa o mesmo `size`.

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

Uma variável por vez, com prova visual do mesmo frame:

| # | Mudança | Arquivo | Como provo |
|---|---|---|---|
| 1 | `baseSize` de ship/mine +20% | `Obstacles.tsx:708` | screenshot mesma posição, antes/depois |
| 2 | contorno 1 px nos sprites < 2 u | a definir (shader) | screenshot + medição de frame time |
| 3 | neblina 0.0058 → 0.004 | `RiverWorld.tsx:179` | screenshot do horizonte |

**Regra:** só passo para o item seguinte depois que o anterior for aprovado jogando. Se um piorar, reverto e não sigo.

---

## Pendência de verificação

Antes do item 1, confirmar **o que a colisão usa** — se `baseSize` alimenta a hitbox, aumentar o sprite sem ajustar a colisão cria a sensação de "passei raspando e morri" ou o inverso.
