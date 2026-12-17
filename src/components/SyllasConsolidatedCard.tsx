import React, { useState } from 'react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { SyllasConsolidatedMetrics, formatBRL, formatPercent } from '../utils/biMeasures';

interface SyllasConsolidatedCardProps {
  metrics: SyllasConsolidatedMetrics;
}

export const SyllasConsolidatedCard: React.FC<SyllasConsolidatedCardProps> = ({ metrics }) => {
  const [showTable, setShowTable] = useState(false);

  const isSuperado = metrics.realizadoConsolidado >= metrics.metaConsolidada;

  return (
    <div className="bg-gradient-to-br from-[#0d1117] via-[#111827] to-[#0f172a] p-6 rounded-3xl border-2 border-emerald-500/40 shadow-2xl relative overflow-hidden mb-8">
      {/* Glow highlight */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 relative z-10 border-b border-gray-800/80 pb-5">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <span className="px-3 py-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[10px] font-black uppercase tracking-widest rounded-full">
              ⚡ Indicador Consolidado
            </span>
            <span className="px-3 py-1 bg-amber-500/20 text-amber-400 border border-amber-500/40 text-[10px] font-black uppercase tracking-widest rounded-full">
              Syllas (Direto) + SK-G (Funil/Loja)
            </span>
          </div>
          <h2 className="text-2xl lg:text-3xl font-black italic text-white uppercase tracking-tight flex items-center gap-3">
            PERFORMANCE REAL — SYLLAS (SYLLAS + SK-G)
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Consolidação oficial: Os orçamentos gerados via funil <span className="text-amber-400 font-mono">jundiai@skgautomacao.com.br</span> pertencem à carteira do Syllas.
          </p>
        </div>

        {/* Big percentage badge */}
        <div className="flex items-center gap-4 bg-gray-950/80 px-5 py-3 rounded-2xl border border-emerald-500/30">
          <div className="text-right">
            <p className="text-[10px] text-gray-400 uppercase font-black tracking-widest">Atingimento Real</p>
            <p className="text-3xl lg:text-4xl font-black font-mono text-emerald-400">
              {formatPercent(metrics.atingimentoReal, 1)}
            </p>
          </div>
          <div className="w-px h-10 bg-gray-800"></div>
          <div>
            <span
              className="text-xs font-black uppercase px-2.5 py-1 rounded-lg border block text-center"
              style={{
                backgroundColor: `${metrics.statusColor}20`,
                borderColor: `${metrics.statusColor}50`,
                color: metrics.statusColor,
              }}
            >
              {metrics.status}
            </span>
            <p className="text-[9px] text-gray-500 font-mono mt-1 text-center">
              Direto: {formatPercent(metrics.atingimentoDireto, 1)}
            </p>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 relative z-10">
        <div className="bg-[#161b22] p-4 rounded-2xl border border-gray-800/80">
          <p className="text-[10px] text-gray-400 font-black uppercase tracking-wider mb-1">
            Realizado Consolidado
          </p>
          <p className="text-xl lg:text-2xl font-black text-white font-mono">
            {formatBRL(metrics.realizadoConsolidado)}
          </p>
          <div className="mt-2 text-[10px] text-gray-400 flex flex-col gap-0.5 pt-2 border-t border-gray-800">
            <span>• Syllas Direto: <strong className="text-emerald-400 font-mono">{formatBRL(metrics.realizadoSyllas)}</strong></span>
            <span>• Funil SK-G: <strong className="text-amber-400 font-mono">{formatBRL(metrics.realizadoSKG)}</strong></span>
          </div>
        </div>

        <div className="bg-[#161b22] p-4 rounded-2xl border border-gray-800/80">
          <p className="text-[10px] text-gray-400 font-black uppercase tracking-wider mb-1">
            Meta Consolidada
          </p>
          <p className="text-xl lg:text-2xl font-black text-white font-mono">
            {formatBRL(metrics.metaConsolidada)}
          </p>
          <div className="mt-2 text-[10px] text-gray-400 flex flex-col gap-0.5 pt-2 border-t border-gray-800">
            <span>• Meta Syllas: <span className="font-mono text-gray-300">{formatBRL(metrics.metaSyllas)}</span></span>
            <span>• Meta SK-G: <span className="text-gray-500 italic">R$ 0,00 (Compartilhada)</span></span>
          </div>
        </div>

        <div className="bg-[#161b22] p-4 rounded-2xl border border-gray-800/80">
          <p className="text-[10px] text-gray-400 font-black uppercase tracking-wider mb-1">
            {isSuperado ? 'Excedente da Meta' : 'Saldo / GAP para a Meta'}
          </p>
          <p className={`text-xl lg:text-2xl font-black font-mono ${isSuperado ? 'text-emerald-400' : 'text-amber-500'}`}>
            {formatBRL(Math.abs(metrics.gapConsolidado))}
          </p>
          <div className="mt-2 text-[10px] text-gray-400 flex flex-col gap-0.5 pt-2 border-t border-gray-800">
            <span>Status: <strong className={isSuperado ? 'text-emerald-400' : 'text-amber-400'}>{isSuperado ? 'Meta Superada' : 'Faltante no Ano'}</strong></span>
            <span>Média Mensal: <strong className="text-white font-mono">{formatBRL(metrics.ticketMedioMensal)}</strong></span>
          </div>
        </div>

        <div className="bg-[#161b22] p-4 rounded-2xl border border-gray-800/80">
          <p className="text-[10px] text-gray-400 font-black uppercase tracking-wider mb-1">
            Composição da Carteira
          </p>
          <div className="flex items-center justify-between text-xs font-mono mb-2">
            <span className="text-emerald-400 font-bold">{formatPercent(metrics.shareSyllas, 1)} Direto</span>
            <span className="text-amber-400 font-bold">{formatPercent(metrics.shareSKG, 1)} Loja</span>
          </div>
          {/* Proportional bar */}
          <div className="w-full h-3 bg-gray-800 rounded-full overflow-hidden flex">
            <div className="bg-emerald-500 h-full transition-all" style={{ width: `${metrics.shareSyllas}%` }} title={`Syllas Direto: ${formatPercent(metrics.shareSyllas)}`}></div>
            <div className="bg-amber-500 h-full transition-all" style={{ width: `${metrics.shareSKG}%` }} title={`Funil SK-G: ${formatPercent(metrics.shareSKG)}`}></div>
          </div>
          <p className="text-[9px] text-gray-400 mt-2 italic">
            {metrics.mesesComLancamento} meses com faturamento ativo em 2026.
          </p>
        </div>
      </div>

      {/* Monthly Chart */}
      <div className="bg-gray-950/60 p-4 rounded-2xl border border-gray-800/70 mb-4 relative z-10">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-xs text-gray-300 font-black uppercase tracking-wider flex items-center gap-2">
            <span>📊 Evolução Mensal Consolidada (Direto vs Funil Loja)</span>
          </h3>
          <div className="flex items-center gap-4 text-[10px] font-bold">
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 bg-emerald-500 rounded"></span> Syllas (Direto)</div>
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 bg-amber-500 rounded"></span> SK-G (Funil da Loja)</div>
            <div className="flex items-center gap-1.5"><span className="w-3 h-1 bg-white inline-block"></span> Meta Mensal</div>
            <button
              onClick={() => setShowTable(!showTable)}
              className="ml-3 px-2.5 py-1 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded text-[10px] transition-colors"
            >
              {showTable ? 'Ocultar Tabela' : 'Ver Tabela Mensal'}
            </button>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={metrics.monthlyBreakdown} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
              <XAxis dataKey="month" stroke="#666" fontSize={11} tick={{ fill: '#888', fontWeight: 'bold' }} />
              <YAxis stroke="#444" fontSize={10} width={80} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: '12px' }}
                formatter={(v: number, name: string) => {
                  const labelMap: Record<string, string> = {
                    syllas: 'Syllas (Direto)',
                    skg: 'SK-G (Funil da Loja)',
                    total: 'Total Consolidado',
                    metaMensal: 'Meta Mensal',
                  };
                  return [formatBRL(v), labelMap[name] || name];
                }}
              />
              <Bar dataKey="syllas" name="syllas" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
              <Bar dataKey="skg" name="skg" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Line type="monotone" dataKey="metaMensal" name="metaMensal" stroke="#ffffff" strokeWidth={2} strokeDasharray="4 4" dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Optional Monthly Table View */}
      {showTable && (
        <div className="overflow-x-auto mt-4 bg-gray-950 p-4 rounded-xl border border-gray-800">
          <table className="w-full text-left text-xs text-gray-300">
            <thead className="text-[10px] uppercase font-bold text-gray-500 border-b border-gray-800">
              <tr>
                <th className="py-2 px-3">Mês</th>
                <th className="py-2 px-3 text-right">Syllas (Direto)</th>
                <th className="py-2 px-3 text-right">SK-G (Funil Loja)</th>
                <th className="py-2 px-3 text-right text-white font-bold">Total Consolidado</th>
                <th className="py-2 px-3 text-right">Meta Proporcional</th>
                <th className="py-2 px-3 text-right">% Atingimento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60 font-mono">
              {metrics.monthlyBreakdown.map((row, idx) => (
                <tr key={idx} className="hover:bg-gray-900/50">
                  <td className="py-2 px-3 font-sans font-bold text-white">{row.month}</td>
                  <td className="py-2 px-3 text-right text-emerald-400">{formatBRL(row.syllas)}</td>
                  <td className="py-2 px-3 text-right text-amber-400">{formatBRL(row.skg)}</td>
                  <td className="py-2 px-3 text-right font-bold text-white">{formatBRL(row.total)}</td>
                  <td className="py-2 px-3 text-right text-gray-400">{formatBRL(row.metaMensal)}</td>
                  <td className={`py-2 px-3 text-right font-bold ${row.atingimentoMensal >= 100 ? 'text-emerald-400' : row.atingimentoMensal >= 70 ? 'text-amber-400' : 'text-gray-500'}`}>
                    {row.total > 0 ? formatPercent(row.atingimentoMensal, 1) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
