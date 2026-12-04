import React from 'react';
import { Award, DollarSign, Cpu, CheckCircle2, Sparkles } from 'lucide-react';

export default function ProductComparisonResult({ payload }) {
  const comparison = payload?.comparison || payload;
  if (!comparison || !Array.isArray(comparison.products)) {
    return null;
  }

  const { products, highlights = {}, summary, comparisonId } = comparison;

  return (
    <div className="glass-panel p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-white">
              {comparison.title || `Product Comparison (${products.map((p) => p.productId).join(' vs ')})`}
            </h3>
            {(payload?.saved || comparisonId) && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <CheckCircle2 className="w-3 h-3" />
                Saved {comparisonId || ''}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">{summary}</p>
        </div>
      </div>

      {/* Highlights Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="glass-surface p-3.5 border-emerald-500/25">
          <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
            <DollarSign className="w-4 h-4" />
            Cheapest Option
          </div>
          <div className="mt-1 text-lg font-semibold text-white font-mono">
            {highlights.cheapestProductId}
          </div>
          <div className="text-xs text-slate-400">
            ${Number(highlights.cheapestPrice || 0).toLocaleString()}
          </div>
        </div>

        <div className="glass-surface p-3.5 border-indigo-500/25">
          <div className="flex items-center gap-2 text-xs text-indigo-400 font-medium">
            <Cpu className="w-4 h-4" />
            Best Specifications
          </div>
          <div className="mt-1 text-lg font-semibold text-white font-mono">
            {highlights.bestSpecsProductId}
          </div>
          <div className="text-xs text-slate-400">
            Spec Score: {highlights.bestSpecsScore}
          </div>
        </div>

        <div className="glass-surface p-3.5 border-sky-500/25">
          <div className="flex items-center gap-2 text-xs text-sky-400 font-medium">
            <Award className="w-4 h-4" />
            Best Overall Value
          </div>
          <div className="mt-1 text-lg font-semibold text-white font-mono">
            {highlights.bestValueProductId}
          </div>
          <div className="text-xs text-slate-400">
            Highest spec-to-price ratio
          </div>
        </div>
      </div>

      {payload?.aiNarrative && (
        <div className="glass-surface p-3.5 border-intent-500/25 flex items-start gap-2.5 text-xs text-slate-200">
          <Sparkles className="w-4 h-4 text-intent-400 shrink-0 mt-0.5" />
          <span>{payload.aiNarrative}</span>
        </div>
      )}

      {/* Comparison Matrix Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-xs text-slate-400 uppercase tracking-wider">
              <th className="py-2.5 px-3">Product</th>
              <th className="py-2.5 px-3">Brand</th>
              <th className="py-2.5 px-3">Price</th>
              <th className="py-2.5 px-3">RAM</th>
              <th className="py-2.5 px-3">Processor</th>
              <th className="py-2.5 px-3">Storage</th>
              <th className="py-2.5 px-3">Rating</th>
              <th className="py-2.5 px-3">Spec Score</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {products.map((p) => {
              const isCheapest = p.productId === highlights.cheapestProductId;
              const isBestSpecs = p.productId === highlights.bestSpecsProductId;
              const isBestValue = p.productId === highlights.bestValueProductId;

              return (
                <tr key={p.productId} className="hover:bg-slate-800/30 transition">
                  <td className="py-3 px-3">
                    <div className="font-mono text-xs text-intent-400">{p.productId}</div>
                    <div className="font-medium text-white">{p.name}</div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {isCheapest && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          Cheapest
                        </span>
                      )}
                      {isBestSpecs && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                          Best Specs
                        </span>
                      )}
                      {isBestValue && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] bg-sky-500/15 text-sky-300 border border-sky-500/30">
                          Best Value
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-slate-300">{p.brand}</td>
                  <td className="py-3 px-3 font-mono font-semibold text-white">
                    ${Number(p.price).toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-slate-300">{p.ram}</td>
                  <td className="py-3 px-3 text-slate-300">{p.processor}</td>
                  <td className="py-3 px-3 text-slate-300">{p.storage}</td>
                  <td className="py-3 px-3 font-mono text-amber-300">{p.rating} / 5</td>
                  <td className="py-3 px-3 font-mono text-sky-300">{p.specScore}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
