'use client';

import { useGameStore } from '@/store/gameStore';
import { strings } from '@/i18n/strings';
import {
  MAX_UPGRADE_LEVEL,
  nextUpgradeCost,
  UPGRADE_COSTS,
  type UpgradeBranch,
} from '@/game/economy';

const BRANCHES: UpgradeBranch[] = ['hull', 'tank', 'engine', 'weapons', 'luck'];

/**
 * Hangar: árvore de upgrades 5 ramos × 3 níveis.
 *
 * Só aparece no menu. Compra com sucata ganha no jogo. Cada célula mostra o custo
 * do PRÓXIMO nível — nunca o custo do nível atual, que é o erro clássico de UI.
 */
export function HangarPanel() {
  const language = useGameStore((s) => s.language);
  const scrap = useGameStore((s) => s.scrap);
  const totalScrapEarned = useGameStore((s) => s.totalScrapEarned);
  const upgrades = useGameStore((s) => s.upgrades);
  const buyUpgrade = useGameStore((s) => s.buyUpgrade);

  const t = strings[language] as Record<string, string>;
  const pt = language === 'pt';

  return (
    <div className="mb-3 text-left">
      <div className="mb-1.5 flex items-center justify-between">
        <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
          {pt ? 'Hangar · Upgrades' : 'Hangar · Upgrades'}
        </div>
        <div className="flex items-baseline gap-1 rounded-full border border-violet-400/40 bg-violet-500/15 px-2 py-0.5">
          <span className="text-[10px] font-bold uppercase text-violet-300">
            {pt ? 'Sucata' : 'Scrap'}
          </span>
          <span className="text-xs font-black text-white">{scrap.toLocaleString('en-US')}</span>
        </div>
      </div>

      <div className="space-y-1">
        {BRANCHES.map((branch) => {
          const level = upgrades[branch] ?? 0;
          const cost = nextUpgradeCost(branch, level);
          const maxed = level >= MAX_UPGRADE_LEVEL;
          const canBuy = cost !== null && scrap >= cost;

          return (
            <div
              key={branch}
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-zinc-200">
                    {t[`upg_${branch}`] ?? branch}
                  </span>
                  <span className="text-[10px] font-black text-zinc-500">
                    {level}/{MAX_UPGRADE_LEVEL}
                  </span>
                </div>

                {/* Barra de 3 segmentos: lê o nível de relance */}
                <div className="mt-1 flex gap-1">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className={`h-1 flex-1 rounded-full ${
                        i < level ? 'bg-amber-400' : 'bg-zinc-700'
                      }`}
                    />
                  ))}
                </div>

                <div className="mt-0.5 text-[9px] leading-tight text-zinc-500">
                  {t[`upg_${branch}_desc`] ?? ''}
                </div>
              </div>

              <button
                onClick={() => buyUpgrade(branch)}
                disabled={!canBuy}
                className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-black uppercase tracking-wider transition ${
                  maxed
                    ? 'bg-amber-400/20 text-amber-300'
                    : canBuy
                      ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                      : 'bg-zinc-800 text-zinc-500'
                }`}
              >
                {maxed ? 'MAX' : cost?.toLocaleString('en-US')}
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-1 text-[9px] text-zinc-600">
        {pt ? 'Sucata total ganha' : 'Total scrap earned'}:{' '}
        {totalScrapEarned.toLocaleString('en-US')}
      </div>
    </div>
  );
}
