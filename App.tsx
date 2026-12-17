// Update: Fix logic for status colors and Vercel sync (2026-05-15)
import React, { useState, useMemo, useEffect } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  ComposedChart, Line, AreaChart, Area, PieChart, Pie, Cell, Legend
} from 'recharts';
import { initialClients, initialMonthlyData, initialSalespersonData, initialCustosEficiencia, initialGestaoTop20, initialQuarterlyHistory, QuarterlyData, initialSalespeopleConfig } from './src/data';
import { ChartWrapper } from './components/ChartWrapper';
import { DatabaseManager } from './src/components/DatabaseManager';
import { GaugeChart } from './src/components/GaugeChart';
import { YoYComparison } from './src/components/YoYComparison';
import { SyllasConsolidatedCard } from './src/components/SyllasConsolidatedCard';
import { Top20Manager } from './src/components/Top20Manager';
import { QuarterlyForecastEngine } from './src/components/QuarterlyForecastEngine';
import { calculateSyllasConsolidated, formatPercent } from './src/utils/biMeasures';

const formatBRL = (value: number): string => 
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 }).format(value || 0);

const getClienteStatus = (c: any, currentYearBilling: number) => {
  const h = c.history || {};
  const historyArray = Object.values(h) as number[];
  const real2022 = historyArray[0] || h[2022] || 0;
  const real2023 = historyArray[1] || h[2023] || 0;
  const real2024 = historyArray[2] || h[2024] || 0;
  const real2025 = historyArray[3] || h[2025] || 0;
  
  const hArr = [real2022, real2023, real2024, real2025];
  const mediaValue = hArr.reduce((a, b) => a + b, 0) / 4;

  const current = currentYearBilling || 0;
  
  const isZero = current === 0;
  const isDeclining = (real2025 < real2024 && real2024 < real2023) || (real2025 < real2024 && real2025 < 5000) || (real2025 < mediaValue * 0.5);
  const isVeryLow = real2025 < 5000 && current < 5000;
  const growthRate = real2025 > 0 ? (current / real2025) - 1 : (current > 0 ? 1 : 0);

  if (isZero) {
    return { status: 'ALERTA OCIOSIDADE', colorText: 'text-red-500', colorBg: 'bg-red-950', colorBorder: 'border-red-900' };
  } else if (isDeclining && current < mediaValue * 0.8) {
    return { status: 'ALERTA RECUO', colorText: 'text-red-500', colorBg: 'bg-red-950', colorBorder: 'border-red-900' };
  } else if (isDeclining && current >= real2025 && current > 5000) {
    return { status: 'EM RECUPERAÇÃO', colorText: 'text-amber-400', colorBg: 'bg-amber-950', colorBorder: 'border-amber-900' };
  } else if (current < mediaValue * 0.7) {
    return { status: 'ALERTA OCIOSIDADE', colorText: 'text-red-500', colorBg: 'bg-red-950', colorBorder: 'border-red-900' };
  } else if (growthRate > 0.05 && current > mediaValue * 1.2 && current >= 100000) {
    return { status: 'TOP PERFORMANCE', colorText: 'text-blue-400', colorBg: 'bg-blue-950', colorBorder: 'border-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]' };
  } else if (growthRate > 0.05 && !isVeryLow) {
    return { status: 'EXPANSÃO', colorText: 'text-emerald-400', colorBg: 'bg-emerald-950', colorBorder: 'border-emerald-900' };
  } else if (Math.abs(growthRate) <= 0.15 && current >= 5000) {
    return { status: 'ESTABILIDADE', colorText: 'text-gray-400', colorBg: 'bg-gray-900', colorBorder: 'border-gray-800' };
  } else if (isVeryLow) {
    return { status: 'BAIXO VOLUME', colorText: 'text-gray-500', colorBg: 'bg-gray-900', colorBorder: 'border-gray-800' };
  }
  
  return { status: 'ESTABILIDADE', colorText: 'text-emerald-400', colorBg: 'bg-emerald-950', colorBorder: 'border-emerald-900' };
};

export const metaMensal = [
  { month: 'Jan', meta: 136250.00, r2026: 74919.58, r2027: 0, r2028: 0 },
  { month: 'Fev', meta: 154416.67, r2026: 128909.00, r2027: 0, r2028: 0 },
  { month: 'Mar', meta: 163500.00, r2026: 66982.35, r2027: 0, r2028: 0 },
  { month: 'Abr', meta: 172583.33, r2026: 143492.89, r2027: 0, r2028: 0 },
  { month: 'Mai', meta: 172583.33, r2026: 131965.14, r2027: 0, r2028: 0 },
  { month: 'Jun', meta: 163500.00, r2026: 0, r2027: 0, r2028: 0 },
  { month: 'Jul', meta: 190750.00, r2026: 0, r2027: 0, r2028: 0 },
  { month: 'Ago', meta: 199833.33, r2026: 0, r2027: 0, r2028: 0 },
  { month: 'Set', meta: 208916.67, r2026: 0, r2027: 0, r2028: 0 },
  { month: 'Out', meta: 218000.00, r2026: 0, r2027: 0, r2028: 0 },
  { month: 'Nov', meta: 227083.33, r2026: 0, r2027: 0, r2028: 0 },
  { month: 'Dez', meta: 172583.34, r2026: 0, r2027: 0, r2028: 0 },
];

const CustomRentabilidadeTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const isProfitable = data.lucro >= 0;
    return (
      <div className="bg-gray-950 border border-gray-800 p-4 rounded-xl shadow-2xl space-y-2 text-white">
        <p className="text-gray-300 font-black text-sm uppercase tracking-wider">{data.mes}</p>
        <div className="space-y-1">
          <div className="flex justify-between gap-8 text-xs font-bold text-gray-400">
            <span>Faturamento:</span>
            <span className="text-emerald-400">{formatBRL(data.faturamento)}</span>
          </div>
          <div className="flex justify-between gap-8 text-xs font-bold text-gray-400">
            <span>Custo Geral:</span>
            <span className="text-rose-400">{formatBRL(data.custoGeral)}</span>
          </div>
          <div className="border-t border-gray-800 my-1 pt-1 flex justify-between gap-8 text-xs font-black text-gray-300">
            <span>Resultado:</span>
            <span className={isProfitable ? 'text-emerald-400' : 'text-rose-400'}>
              {formatBRL(data.lucro)}
            </span>
          </div>
          <div className="flex justify-between gap-8 text-[10px] font-black uppercase tracking-wider text-gray-500">
            <span>Margem:</span>
            <span className={isProfitable ? 'text-emerald-500' : 'text-rose-500'}>
              {data.margem.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('FATURAMENTO E CUSTOS');
  const [metas, setMetas] = useState(() => JSON.parse(localStorage.getItem('skg-metas') || JSON.stringify(metaMensal)));
  const [vendedoresConfig, setVendedoresConfig] = useState(() => JSON.parse(localStorage.getItem('skg-vendedores-config') || JSON.stringify(initialSalespeopleConfig)));
  const [vendedorData, setVendedorData] = useState(() => JSON.parse(localStorage.getItem('skg-vendedores') || JSON.stringify(initialSalespersonData['2026'])));
  const [quarterlyHistory, setQuarterlyHistory] = useState<QuarterlyData[]>(() => JSON.parse(localStorage.getItem('skg-quarterly') || JSON.stringify(initialQuarterlyHistory)));
  const [custos, setCustos] = useState(() => JSON.parse(localStorage.getItem('skg-custos') || JSON.stringify(initialCustosEficiencia)));
  const [gestaoTop20, setGestaoTop20] = useState(() => {
    const saved = localStorage.getItem('skg-gestao-top20');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.clientes && parsed.clientes.length >= 20 && parsed.clientes[0].history) {
          return parsed;
        }
      } catch (e) {
        console.error("Erro ao carregar Gestão Top 20", e);
      }
    }
    return initialGestaoTop20;
  });

  const handleRestoreTop20 = () => {
    if (confirm("Deseja restaurar a base completa dos 20 clientes para os dados originais? Isso resetará edições manuais desta tabela.")) {
      setGestaoTop20(initialGestaoTop20);
      localStorage.setItem('skg-gestao-top20', JSON.stringify(initialGestaoTop20));
      localStorage.setItem('skg-last-update', new Date().toISOString());
      alert('Base Top 20 restaurada com sucesso!');
    }
  };
  const [selectedYear, setSelectedYear] = useState('2026');
  const [selectedClientT10, setSelectedClientT10] = useState('Consolidado T10');
  const [selectedQuarterAnalysis, setSelectedQuarterAnalysis] = useState('1º');
  const [rentabilidadeChartType, setRentabilidadeChartType] = useState('composed');

  // Migrate to exact 2026 meta goal and custos structure
  useEffect(() => {
     setMetas((prev: typeof metaMensal) => {
         const currentTotal = prev.reduce((acc, m) => acc + m.meta, 0);
         if (currentTotal !== 2180000) {
             return prev.map((m, idx) => ({ ...m, meta: metaMensal[idx]?.meta || m.meta }));
         }
         return prev;
     });
     
     setCustos((prev: any[]) => {
         if (!prev || prev.length === 0) return initialCustosEficiencia;
         const needsMigration = prev.some(c => ('materiaPrima' in c) || !('Camozzi' in c) || !('Outros Fornecedores' in c) || ('eficiencia' in c || !('metaCamozzi' in c)));
         if (needsMigration) {
             return initialCustosEficiencia.map((initItem, idx) => {
                 const prevItem = prev[idx] || {};
                 const copy = { ...initItem };
                 if ('faturamento' in prevItem) copy.faturamento = prevItem.faturamento;
                 if ('zmExpress' in prevItem) copy.zmExpress = prevItem.zmExpress;
                 if ('tercExpress' in prevItem) copy.tercExpress = prevItem.tercExpress;
                 if ('correios' in prevItem) copy.correios = prevItem.correios;
                 
                 if ('materiaPrima' in prevItem) {
                     copy.Camozzi = prevItem.materiaPrima;
                 } else if ('Camozzi' in prevItem) {
                     copy.Camozzi = prevItem.Camozzi;
                 }
                 
                 if ('Outros Fornecedores' in prevItem) {
                     copy['Outros Fornecedores'] = prevItem['Outros Fornecedores'];
                 }
                 
                 return copy;
             });
         }
         return prev;
     });
     
     // Migrate V3 to SKG
     setVendedorData((prev: any[]) => {
         const needsMigration = prev.some(v => v.V3 !== undefined);
         if (needsMigration) {
             return prev.map(v => {
                 if (v.V3 !== undefined) {
                     const copy = { ...v, SKG: v.V3 };
                     delete copy.V3;
                     return copy;
                 }
                 return v;
             });
         }
         return prev;
     });
     
     setVendedoresConfig((prev: any[]) => {
         const needsMigration = prev.some(v => v.id === 'V3');
         if (needsMigration) {
             return prev.map(v => {
                 if (v.id === 'V3') {
                     return { ...v, id: 'SKG', label: 'SK-G' };
                 }
                 return v;
             });
         }
         return prev;
     });
  }, []);

  // Auto-sync from vendedorData to metas.r2026 (cascading truth)
  useEffect(() => {
     setMetas((prev: any[]) => {
         let changed = false;
         const next = prev.map((m, idx) => {
             const vRow = vendedorData[idx];
             if (vRow) {
                 const vendorSum = (Number(vRow.Syllas) || 0) + (Number(vRow.V1) || 0) + (Number(vRow.V2) || 0) + (Number(vRow.SKG) || 0);
                 if (vendorSum > 0 && Math.abs(vendorSum - (m.r2026 || 0)) > 0.05) {
                     changed = true;
                     return { ...m, r2026: vendorSum };
                 }
             }
             return m;
         });
         return changed ? next : prev;
     });
  }, [vendedorData]);

  useEffect(() => {
     setCustos((prev: any[]) => {
         let changed = false;
         const next = prev.map((c, idx) => {
             const m = metas[idx];
             if (m && c.faturamento !== m.r2026) {
                 changed = true;
                 return { ...c, faturamento: m.r2026 };
             }
             return c;
         });
         return changed ? next : prev;
     });
  }, [metas]);

  const totalBilling2026 = useMemo(() => metas.reduce((acc: any, m: any) => acc + m.r2026, 0), [metas]);
  const metaAno = useMemo(() => metas.reduce((acc: any, m: any) => acc + m.meta, 0), [metas]);
  const atingimento = useMemo(() => (metaAno > 0 ? (totalBilling2026 / metaAno) * 100 : 0), [totalBilling2026, metaAno]);

  const syllasConsolidated = useMemo(() => {
    return calculateSyllasConsolidated(vendedorData, vendedoresConfig, metas);
  }, [vendedorData, vendedoresConfig, metas]);
  
  // Migration: Reset local data if stale or incorrect

  const metaAnualCamozzi = useMemo(() => custos.reduce((acc: any, m: any) => acc + m.metaCamozzi, 0), [custos]);
  const custoTotalCamozzi = useMemo(() => custos.reduce((acc: any, m: any) => acc + (m.Camozzi || 0), 0), [custos]);
  const custoTotalOutrosFornecedores = useMemo(() => custos.reduce((acc: any, m: any) => acc + (m['Outros Fornecedores'] || 0), 0), [custos]);
  const custoTotalOutros = useMemo(() => custos.reduce((acc: any, m: any) => acc + (m.zmExpress + m.tercExpress + m.correios), 0), [custos]);
  const percCamozziGlobal = metaAnualCamozzi > 0 ? (custoTotalCamozzi / metaAnualCamozzi) * 100 : 0;
  
  const faturamentoVsCustoData = useMemo(() => {
    return metas.map((item: any, idx: number) => {
      const monthName = item.month || item.mes;
      const faturamento = item[`r${selectedYear}`] !== undefined ? item[`r${selectedYear}`] : (item.r2026 || 0);
      const c = custos[idx] || {};
      const custoGeral = (c.Camozzi || 0) + (c['Outros Fornecedores'] || 0) + (c.zmExpress || 0) + (c.tercExpress || 0) + (c.correios || 0);
      const lucro = faturamento - custoGeral;
      const margem = faturamento > 0 ? (lucro / faturamento) * 100 : 0;
      return {
        mes: monthName,
        faturamento,
        custoGeral,
        lucro,
        margem: parseFloat(margem.toFixed(1))
      };
    });
  }, [metas, custos, selectedYear]);

  const { avgMargin, totalLucro, bestMonth, highestCostMonth } = useMemo(() => {
    let sumMargin = 0;
    let sumFaturamento = 0;
    let sumCustoGeral = 0;
    let best = { mes: '-', margem: -999 };
    let highestCost = { mes: '-', custoGeral: 0 };
    let validMonthsCount = 0;

    faturamentoVsCustoData.forEach(d => {
      if (d.faturamento > 0 || d.custoGeral > 0) {
        sumMargin += d.margem;
        sumFaturamento += d.faturamento;
        sumCustoGeral += d.custoGeral;
        validMonthsCount++;
        
        if (d.faturamento > 0 && d.margem > best.margem) {
          best = { mes: d.mes, margem: d.margem };
        }
        if (d.custoGeral > highestCost.custoGeral) {
          highestCost = { mes: d.mes, custoGeral: d.custoGeral };
        }
      }
    });

    const avgMarginVal = validMonthsCount > 0 ? (sumMargin / validMonthsCount) : 0;
    const totalLucroVal = sumFaturamento - sumCustoGeral;

    return {
      avgMargin: avgMarginVal,
      totalLucro: totalLucroVal,
      bestMonth: best.mes !== '-' ? best : { mes: 'Sem dados', margem: 0 },
      highestCostMonth: highestCost.mes !== '-' ? highestCost : { mes: 'Sem dados', custoGeral: 0 }
    };
  }, [faturamentoVsCustoData]);
  
  const quarterlySummaries = useMemo(() => {
    const byYear: Record<string, number> = {};
    quarterlyHistory.forEach(d => {
      if (!byYear[d.ano]) byYear[d.ano] = 0;
      byYear[d.ano] += d.faturamento;
    });
    return Object.entries(byYear).map(([year, total]) => ({ year, total }));
  }, [quarterlyHistory]);

  const quarterlyDistribution = useMemo(() => {
     const dist: Record<string, number> = { '1º': 0, '2º': 0, '3º': 0, '4º': 0 };
     quarterlyHistory.forEach(d => {
       dist[d.trimestre] += d.faturamento;
     });
     return Object.entries(dist).map(([name, value]) => ({ name, value }));
  }, [quarterlyHistory]);

  const handleSave = () => {
    localStorage.setItem('skg-metas', JSON.stringify(metas));
    localStorage.setItem('skg-vendedores-config', JSON.stringify(vendedoresConfig));
    localStorage.setItem('skg-vendedores', JSON.stringify(vendedorData));
    localStorage.setItem('skg-quarterly', JSON.stringify(quarterlyHistory));
    localStorage.setItem('skg-custos', JSON.stringify(custos));
    localStorage.setItem('skg-gestao-top20', JSON.stringify(gestaoTop20));
    localStorage.setItem('skg-last-update', new Date().toISOString());
    alert('Dados salvos e sincronizados com sucesso no cache local!');
  };

  // Sync 2026 Quarterly data from Monthly Billing
  useEffect(() => {
    const q1 = (metas[0]?.r2026 || 0) + (metas[1]?.r2026 || 0) + (metas[2]?.r2026 || 0);
    const q2 = (metas[3]?.r2026 || 0) + (metas[4]?.r2026 || 0) + (metas[5]?.r2026 || 0);
    const q3 = (metas[6]?.r2026 || 0) + (metas[7]?.r2026 || 0) + (metas[8]?.r2026 || 0);
    const q4 = (metas[9]?.r2026 || 0) + (metas[10]?.r2026 || 0) + (metas[11]?.r2026 || 0);

    setQuarterlyHistory(prev => {
      let changed = false;
      const next = prev.map(d => {
        if (d.ano === 2026) {
          let newVal = 0;
          if (d.trimestre === '1º') newVal = q1;
          else if (d.trimestre === '2º') newVal = q2;
          else if (d.trimestre === '3º') newVal = q3;
          else if (d.trimestre === '4º') newVal = q4;
          
          if (d.faturamento !== newVal) {
            changed = true;
            return { ...d, faturamento: newVal };
          }
        }
        return d;
      });
      return changed ? next : prev;
    });
  }, [metas]);

  return (
    <div className="min-h-screen bg-gray-950 text-white font-sans p-2">
      <header className="bg-gradient-to-r from-red-700 via-red-800 to-red-900 p-4 rounded-2xl mb-6 flex flex-wrap justify-between items-center shadow-2xl border border-red-700/50 gap-4">
        <div className="flex items-center gap-4">
          <img src="https://imgur.com/Ky5zDy2.png" alt="Logo SK-G" className="h-10 bg-white p-1 rounded-lg shadow" />
          <div>
            <h1 className="text-xl font-black italic tracking-tight text-white flex items-center gap-2">
              SK-G INDUSTRIAL INTELLIGENCE
              <span className="text-[9px] font-sans font-black uppercase tracking-widest bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-2 py-0.5 rounded-full not-italic">
                Power BI Model
              </span>
            </h1>
            <p className="text-[10px] text-red-200 font-mono">Modelo Relacional e Medidas Dinâmicas • Camozzi & Automação</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          {['FATURAMENTO E CUSTOS', 'VENDEDORES', 'DASHBOARD T10', 'GESTÃO TOP 20', 'ANÁLISE TRIMESTRAL', 'ANÁLISE YOY', 'BANCO DE DADOS (PLANILHAS)'].map(tab => (
            <button 
              key={tab} 
              onClick={() => setActiveTab(tab)} 
              className={`px-3.5 py-2 text-xs font-black rounded-xl transition-all shadow-sm ${
                activeTab === tab 
                  ? 'bg-white text-red-800 shadow-md scale-105' 
                  : 'bg-red-950/70 text-red-100 hover:bg-red-900 border border-red-800/60'
              }`}
            >
              {tab}
            </button>
          ))}
          {(() => {
            const availableYears = Object.keys(metas[0] || {})
               .filter(k => k.startsWith('r20'))
               .map(k => k.replace('r', ''));
            
            return (
              <select 
                value={selectedYear} 
                onChange={(e) => setSelectedYear(e.target.value)} 
                className="bg-gray-950 text-white font-bold px-3 py-2 text-xs rounded-xl border border-red-800/80 outline-none cursor-pointer"
                title="Filtrar Ano Base"
              >
                {availableYears.map(y => <option key={y} value={y}>Ano {y}</option>)}
              </select>
            );
          })()}
          <button 
            onClick={handleSave} 
            className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl font-black text-xs flex items-center gap-1.5 transition-all shadow-lg active:scale-95"
            title="Salvar todas as alterações e sincronizar com o cache"
          >
            💾 SALVAR
          </button>
        </div>
      </header>

      {activeTab === 'FATURAMENTO E CUSTOS' && (
        <div className="space-y-6 animate-in fade-in duration-500">
           <section className="grid grid-cols-5 gap-4">
              <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-xl">
                <p className="text-[10px] text-gray-400 uppercase font-bold">Meta Anual Camozzi</p>
                <p className="text-xl font-black mt-2 text-emerald-400">{formatBRL(metaAnualCamozzi)}</p>
              </div>
              <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-xl">
                <p className="text-[10px] text-gray-400 uppercase font-bold">Faturamento Total</p>
                <p className="text-xl font-black mt-2 text-emerald-400">{formatBRL(metas.reduce((a,c) => a + c.r2026, 0))}</p>
              </div>
              <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-xl">
                <p className="text-[10px] text-gray-400 uppercase font-bold">Custo Total Geral</p>
                <p className="text-xl font-black mt-2 text-amber-500">{formatBRL(custos.reduce((a,c) => a + (c.Camozzi || 0) + (c['Outros Fornecedores'] || 0) + c.zmExpress + c.tercExpress + c.correios, 0))}</p>
              </div>
              <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-xl">
                <p className="text-[10px] text-gray-400 uppercase font-bold">Custo Matéria-Prima Real</p>
                <p className="text-xl font-black mt-2 text-red-500">{formatBRL(custoTotalCamozzi + custoTotalOutrosFornecedores)}</p>
              </div>
              <div className="bg-gray-900 p-6 rounded-2xl border border-gray-800 shadow-xl">
                <p className="text-[10px] text-gray-400 uppercase font-bold">Custos Logísticos</p>
                <p className="text-xl font-black mt-2 text-red-400">{formatBRL(custoTotalOutros)}</p>
              </div>
           </section>

           <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <section className="bg-gray-900 p-6 rounded-2xl border border-gray-800">
                <h2 className="text-emerald-400 font-bold italic mb-6">FATURAMENTO VS META</h2>
                <ChartWrapper height={350}>
                    <ComposedChart data={metas}>
                        <CartesianGrid stroke="#374151" strokeDasharray="3 3"/>
                        <XAxis dataKey="month" stroke="#9ca3af"/>
                        <YAxis tickFormatter={v => formatBRL(v)} stroke="#9ca3af" width={100} />
                        <Tooltip formatter={(v: number) => formatBRL(v)} />
                        <Bar dataKey="r2026" fill="#10b981" name="Realizado 2026" />
                        <Line dataKey="meta" stroke="#374151" strokeWidth={3} name="Meta" />
                    </ComposedChart>
                </ChartWrapper>
              </section>
              
              <section className="bg-gray-900 p-6 rounded-2xl border border-gray-800 flex flex-col justify-center">
                <h2 className="text-amber-400 font-bold italic mb-6 uppercase tracking-wider text-center">
                  ATINGIMENTO META CAMOZZI
                </h2>
                <div className="flex-1 min-h-[300px] flex items-center justify-center">
                   <GaugeChart value={percCamozziGlobal} />
                </div>
              </section>
           </section>

           <section className="grid grid-cols-1 gap-8">
              <section className="bg-gray-900 p-6 rounded-2xl border border-gray-800">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 border-b border-gray-800 pb-4">
                  <div>
                    <h2 className="text-amber-500 font-black italic uppercase tracking-tighter text-xl">
                      ANÁLISE DE RENTABILIDADE: FATURAMENTO VS CUSTO GERAL ({selectedYear})
                    </h2>
                    <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest mt-1">Comparativo Mensal de Receitas, Custos Totais e Margem de Contribuição</p>
                  </div>
                  <div className="flex gap-1.5 bg-gray-950 p-1.5 rounded-xl border border-gray-800">
                    <button 
                      onClick={() => setRentabilidadeChartType('composed')} 
                      className={`px-3 py-1 text-[10px] font-black uppercase rounded-lg transition-all ${rentabilidadeChartType === 'composed' ? 'bg-amber-600 text-white' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                      Misto
                    </button>
                    <button 
                      onClick={() => setRentabilidadeChartType('bar')} 
                      className={`px-3 py-1 text-[10px] font-black uppercase rounded-lg transition-all ${rentabilidadeChartType === 'bar' ? 'bg-amber-600 text-white' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                      Barras
                    </button>
                    <button 
                      onClick={() => setRentabilidadeChartType('area')} 
                      className={`px-3 py-1 text-[10px] font-black uppercase rounded-lg transition-all ${rentabilidadeChartType === 'area' ? 'bg-amber-600 text-white' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                      Áreas
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                  {/* Chart Column */}
                  <div className="lg:col-span-3">
                    <ChartWrapper height={380}>
                      {rentabilidadeChartType === 'composed' && (
                        <ComposedChart data={faturamentoVsCustoData}>
                          <defs>
                            <linearGradient id="colorFaturamento" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                              <stop offset="95%" stopColor="#10b981" stopOpacity={0.1}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid stroke="#1f2937" strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="mes" stroke="#9ca3af" fontSize={11} tickLine={false} />
                          <YAxis tickFormatter={v => `R$ ${(v / 1000).toFixed(0)}k`} stroke="#9ca3af" fontSize={11} width={80} tickLine={false} />
                          <Tooltip content={<CustomRentabilidadeTooltip />} />
                          <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                          <Bar dataKey="faturamento" fill="url(#colorFaturamento)" stroke="#10b981" strokeWidth={1} name="Faturamento Real" radius={[4, 4, 0, 0]} />
                          <Line dataKey="custoGeral" stroke="#ef4444" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#111827' }} activeDot={{ r: 6 }} name="Custo Geral" />
                        </ComposedChart>
                      )}
                      {rentabilidadeChartType === 'bar' && (
                        <BarChart data={faturamentoVsCustoData}>
                          <CartesianGrid stroke="#1f2937" strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="mes" stroke="#9ca3af" fontSize={11} tickLine={false} />
                          <YAxis tickFormatter={v => `R$ ${(v / 1000).toFixed(0)}k`} stroke="#9ca3af" fontSize={11} width={80} tickLine={false} />
                          <Tooltip content={<CustomRentabilidadeTooltip />} />
                          <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                          <Bar dataKey="faturamento" fill="#10b981" name="Faturamento Real" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="custoGeral" fill="#ef4444" name="Custo Geral" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      )}
                      {rentabilidadeChartType === 'area' && (
                        <AreaChart data={faturamentoVsCustoData}>
                          <defs>
                            <linearGradient id="colorFaturamentoArea" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                              <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                            </linearGradient>
                            <linearGradient id="colorCustoArea" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4}/>
                              <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid stroke="#1f2937" strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="mes" stroke="#9ca3af" fontSize={11} tickLine={false} />
                          <YAxis tickFormatter={v => `R$ ${(v / 1000).toFixed(0)}k`} stroke="#9ca3af" fontSize={11} width={80} tickLine={false} />
                          <Tooltip content={<CustomRentabilidadeTooltip />} />
                          <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                          <Area type="monotone" dataKey="faturamento" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorFaturamentoArea)" name="Faturamento Real" />
                          <Area type="monotone" dataKey="custoGeral" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#colorCustoArea)" name="Custo Geral" />
                        </AreaChart>
                      )}
                    </ChartWrapper>
                  </div>

                  {/* Stats Column */}
                  <div className="flex flex-col justify-between space-y-3">
                    <div className="bg-gray-950 p-4 rounded-2xl border border-gray-800 shadow-lg flex-1 flex flex-col justify-center">
                      <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-1">Média de Margem</p>
                      <p className={`text-2xl font-black ${avgMargin >= 30 ? 'text-emerald-400' : avgMargin >= 15 ? 'text-amber-400' : 'text-rose-500'}`}>
                        {avgMargin.toFixed(1)}%
                      </p>
                      <p className="text-[8px] text-gray-600 mt-1 uppercase font-bold italic">Rentabilidade Média Geral</p>
                    </div>

                    <div className="bg-gray-950 p-4 rounded-2xl border border-gray-800 shadow-lg flex-1 flex flex-col justify-center">
                      <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-1">Resultado Líquido</p>
                      <p className={`text-2xl font-black ${totalLucro >= 0 ? 'text-emerald-400' : 'text-rose-500'}`}>
                        {formatBRL(totalLucro)}
                      </p>
                      <p className="text-[8px] text-gray-600 mt-1 uppercase font-bold italic">Acumulado Receitas vs Despesas</p>
                    </div>

                    <div className="bg-gray-950 p-4 rounded-2xl border border-gray-800 shadow-lg flex-1 flex flex-col justify-center">
                      <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-1">Melhor Margem</p>
                      <p className="text-xl font-black text-blue-400">
                        {bestMonth.mes} ({bestMonth.margem.toFixed(1)}%)
                      </p>
                      <p className="text-[8px] text-gray-600 mt-1 uppercase font-bold italic">Mês Mais Eficiente</p>
                    </div>

                    <div className="bg-gray-950 p-4 rounded-2xl border border-gray-800 shadow-lg flex-1 flex flex-col justify-center">
                      <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-1">Maior Custo Geral</p>
                      <p className="text-xl font-black text-rose-500">
                        {highestCostMonth.mes} ({formatBRL(highestCostMonth.custoGeral).split(',')[0]})
                      </p>
                      <p className="text-[8px] text-gray-600 mt-1 uppercase font-bold italic">Pico de Despesas do Ano</p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="bg-gray-900 p-6 rounded-2xl border border-gray-800">
                <h2 className="text-blue-400 font-bold italic mb-6">MÉTRICA 1: DESEMPENHO DOS VENDEDORES</h2>
                <ChartWrapper height={400}>
                  <BarChart data={vendedorData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="mes" stroke="#aaa" />
                    <YAxis tickFormatter={v => formatBRL(v).split(',')[0]} stroke="#aaa" fontSize={10} width={80} />
                    <Tooltip contentStyle={{backgroundColor: '#000', border: '1px solid #333'}} labelStyle={{color: '#fff'}} formatter={(v: number) => formatBRL(v)} />
                    <Legend wrapperStyle={{ paddingTop: '20px' }} />
                    {vendedoresConfig.map((v: any, idx: number) => (
                      <Bar key={v.id} dataKey={v.id} name={v.label} fill={v.color || ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'][idx % 4]} radius={[4, 4, 0, 0]} />
                    ))}
                  </BarChart>
                </ChartWrapper>
              </section>

              <section className="bg-gray-900 p-6 rounded-2xl border border-gray-800">
                <h2 className="text-pink-400 font-bold italic mb-6">MÉTRICA 2: DESEMPENHO MENSAL MATÉRIA-PRIMA CAMOZZI</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm text-gray-400">
                    <thead className="bg-[#1f2937] text-gray-400 text-xs uppercase font-bold">
                       <tr>
                          <th className="px-4 py-3">MÊS</th>
                          <th className="px-4 py-3">VALOR CONSUMIDO (R$)</th>
                          <th className="px-4 py-3">META (R$)</th>
                          <th className="px-4 py-3">% DA META</th>
                          <th className="px-4 py-3 w-1/3">MINI GRÁFICO</th>
                       </tr>
                    </thead>
                    <tbody>
                       {custos.map((row: any, i: number) => {
                          const meta = row.metaCamozzi || 0;
                          const consumido = row.Camozzi || 0;
                          let perc = 0;
                          if (meta > 0) {
                              perc = (consumido / meta) * 100;
                          } else if (consumido > 0) {
                              perc = 100;
                          }
                          
                          let progressColor = "bg-red-500";
                          if (perc >= 100) progressColor = "bg-emerald-500";
                          else if (perc >= 50) progressColor = "bg-amber-500";
                          
                          return (
                             <tr key={i} className="border-b border-gray-800 hover:bg-gray-800/50">
                                <td className="px-4 py-3 font-medium text-white">{row.mes}</td>
                                <td className="px-4 py-3 text-white">{formatBRL(consumido)}</td>
                                <td className="px-4 py-3">{formatBRL(meta)}</td>
                                <td className="px-4 py-3 font-black text-white">{perc.toFixed(2)}%</td>
                                <td className="px-4 py-3 font-mono text-xs flex items-center gap-2">
                                   <div className="flex-1 h-3 bg-gray-800 rounded-full overflow-hidden relative">
                                      <div className={`h-full ${progressColor} transition-all duration-500`} style={{ width: `${Math.min(perc, 100)}%` }}></div>
                                      {perc > 100 && (
                                          <div className="absolute top-0 bottom-0 right-0 left-0 bg-emerald-500 opacity-50" style={{ width: `${Math.min(perc - 100, 100)}%`, left: '100%' }}></div>
                                      )}
                                   </div>
                                   <span className="min-w-[40px] text-right">{perc.toFixed(0)}%</span>
                                </td>
                             </tr>
                          );
                       })}
                    </tbody>
                  </table>
                </div>
              </section>
           </section>


        </div>
      )}

      {activeTab === 'VENDEDORES' && (
        <div className="space-y-8 animate-in fade-in duration-500">
           {/* Section 1: Performance Real do Syllas (Consolidação Syllas + SK-G) */}
           <SyllasConsolidatedCard metrics={syllasConsolidated} />

           {/* Section 2: Cards Individuais Transparentes (4 Colunas) */}
           <div>
             <div className="flex justify-between items-center mb-4">
               <div>
                 <h3 className="text-white font-black italic text-lg uppercase tracking-tight">
                   👤 Lançamentos Individuais por Canal / Vendedor
                 </h3>
                 <p className="text-xs text-gray-400">
                   Acompanhamento isolado das contas diretas e do canal de vendas da loja (funil).
                 </p>
               </div>
               <span className="text-xs text-gray-400 font-mono bg-gray-900 px-3 py-1 rounded-full border border-gray-800">
                 4 Canais de Faturamento Ativos
               </span>
             </div>

             <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
               {(() => {
                  const salespeople = vendedoresConfig;
                  const totalMetaEmpresa = salespeople.reduce((acc: any, s: any) => acc + s.meta, 0);

                  return salespeople.map((s: any) => {
                    const totalRealizado = vendedorData.reduce((acc: number, m: any) => acc + (m[s.id] || 0), 0);
                    const isSKG = s.id === 'SKG';
                    const isSyllas = s.id === 'Syllas';
                    const percAtingimento = s.meta > 0 ? (totalRealizado / s.meta) * 100 : 0;
                    
                    // Monthly chart data
                    const chartData = vendedorData.map((m: any, idx: number) => {
                      const share = totalMetaEmpresa > 0 ? s.meta / totalMetaEmpresa : 0;
                      const monthlyTarget = metaMensal[idx]?.meta * share;
                      return {
                        month: m.month,
                        real: m[s.id] || 0,
                        target: isSKG ? 0 : monthlyTarget
                      };
                    });

                    return (
                      <div 
                        key={s.id} 
                        className={`p-6 rounded-3xl border shadow-2xl relative overflow-hidden flex flex-col group transition-all ${
                          isSKG 
                            ? 'bg-gradient-to-b from-[#13161c] to-[#0d1017] border-amber-500/30' 
                            : isSyllas
                            ? 'bg-gradient-to-b from-[#101b17] to-[#0d1217] border-emerald-500/30'
                            : 'bg-[#0f1218] border-gray-800'
                        }`}
                      >
                        {/* Card Header */}
                        <div className="flex justify-between items-start mb-4">
                          <div>
                            <div className="flex items-center gap-1.5 mb-1">
                              {isSKG ? (
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                                  Funil Loja
                                </span>
                              ) : isSyllas ? (
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                  Vendas Diretas
                                </span>
                              ) : (
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
                                  Comercial
                                </span>
                              )}
                            </div>
                            <h3 className="text-white font-black italic text-base uppercase tracking-tighter">
                              {isSKG ? 'SK-G (LOJA)' : s.label}
                            </h3>
                            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">
                              {isSKG ? 'Orçamentos Internos' : 'Performance Individual'}
                            </p>
                          </div>
                          <div className="text-right">
                            {isSKG ? (
                              <span className="text-xs font-black italic text-amber-400 bg-amber-950/70 border border-amber-800/80 px-2.5 py-1 rounded-lg block">
                                Meta Syllas
                              </span>
                            ) : (
                              <span className="text-xl font-black italic font-mono" style={{ color: s.color }}>
                                {percAtingimento.toFixed(1)}%
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Sparkline/Area Chart */}
                        <div className="flex-1 h-36 -mx-6">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartData} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
                              <defs>
                                <linearGradient id={`grad-${s.id}`} x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor={s.color} stopOpacity={0.3}/>
                                  <stop offset="95%" stopColor={s.color} stopOpacity={0}/>
                                </linearGradient>
                              </defs>
                              <Tooltip 
                                contentStyle={{ backgroundColor: '#111827', border: '1px solid #374151', borderRadius: '8px' }}
                                labelStyle={{ display: 'none' }}
                                formatter={(v: number) => formatBRL(v)}
                              />
                              <Area 
                                type="monotone" 
                                dataKey="real" 
                                stroke={s.color} 
                                strokeWidth={3} 
                                fillOpacity={1} 
                                fill={`url(#grad-${s.id})`} 
                                isAnimationActive={true}
                              />
                              {!isSKG && (
                                <Line 
                                  type="monotone" 
                                  dataKey="target" 
                                  stroke="#374151" 
                                  strokeWidth={2} 
                                  strokeDasharray="5 5" 
                                  dot={false}
                                />
                              )}
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>

                        {/* Bottom KPI Boxes */}
                        <div className="grid grid-cols-2 gap-3 mt-4">
                          <div className="bg-[#161b22] px-3 py-2.5 rounded-xl border border-gray-800">
                            <p className="text-[8px] text-gray-500 font-bold uppercase tracking-widest mb-0.5">Realizado</p>
                            <p className="text-xs lg:text-sm font-black text-white font-mono">{formatBRL(totalRealizado)}</p>
                          </div>
                          <div className="bg-[#161b22] px-3 py-2.5 rounded-xl border border-gray-800">
                            <p className="text-[8px] text-gray-500 font-bold uppercase tracking-widest mb-0.5">Meta Anual</p>
                            <p className="text-xs lg:text-sm font-black text-white font-mono">
                              {isSKG ? <span className="text-gray-400 text-[10px]">Compartilhada</span> : formatBRL(s.meta)}
                            </p>
                          </div>
                        </div>

                        {/* Context note for SK-G / Syllas */}
                        {isSKG ? (
                          <p className="text-[9px] text-amber-400/80 mt-3 italic leading-tight">
                            Leads do funil jundiai@skgautomacao.com.br. Soma integralmente na meta do Syllas.
                          </p>
                        ) : isSyllas ? (
                          <p className="text-[9px] text-emerald-400/80 mt-3 italic leading-tight">
                            Vendas diretas. Consolidado real (Direto + SK-G): {formatPercent(syllasConsolidated.atingimentoReal, 1)}.
                          </p>
                        ) : (
                          <div className="mt-3 w-full h-1 bg-gray-800 rounded-full overflow-hidden">
                            <div className="h-full transition-all duration-1000" style={{ width: `${Math.min(percAtingimento, 100)}%`, backgroundColor: s.color }}></div>
                          </div>
                        )}
                      </div>
                    );
                  });
               })()}
             </section>
           </div>

           {/* Section 3: Quadro Geral Consolidado da Equipe Comercial */}
           <section className="bg-gray-900 p-6 rounded-3xl border border-gray-800 shadow-xl overflow-hidden">
             <div className="flex justify-between items-center mb-4">
               <div>
                 <h3 className="text-white font-black italic text-lg uppercase tracking-tight">
                   📊 Resumo Executivo de Performance da Equipe Comercial
                 </h3>
                 <p className="text-xs text-gray-400">
                   Visão comparativa com destaque para a consolidação Syllas (Direto + SK-G).
                 </p>
               </div>
               <span className="text-xs font-mono text-gray-400 bg-gray-950 px-3 py-1 rounded-full border border-gray-800">
                 Ano {selectedYear}
               </span>
             </div>

             <div className="overflow-x-auto">
               <table className="w-full text-left text-xs text-gray-300">
                 <thead className="bg-gray-950 text-gray-400 text-[10px] uppercase font-bold tracking-wider border-b border-gray-800">
                   <tr>
                     <th className="py-3 px-4">Canal / Vendedor</th>
                     <th className="py-3 px-4">Classificação</th>
                     <th className="py-3 px-4 text-right">Realizado Total</th>
                     <th className="py-3 px-4 text-right">Meta Anual</th>
                     <th className="py-3 px-4 text-right">% Atingimento</th>
                     <th className="py-3 px-4 text-right">Saldo / GAP</th>
                     <th className="py-3 px-4 text-center">Status</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-gray-800/60 font-mono">
                   {/* Syllas Direto */}
                   <tr className="hover:bg-gray-800/30">
                     <td className="py-3 px-4 font-sans font-bold text-white flex items-center gap-2">
                       <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                       Syllas (Vendas Diretas)
                     </td>
                     <td className="py-3 px-4 font-sans text-gray-400">Diretoria / Campo</td>
                     <td className="py-3 px-4 text-right text-emerald-400 font-bold">{formatBRL(syllasConsolidated.realizadoSyllas)}</td>
                     <td className="py-3 px-4 text-right text-gray-400">{formatBRL(syllasConsolidated.metaSyllas)}</td>
                     <td className="py-3 px-4 text-right font-bold text-emerald-400">{formatPercent(syllasConsolidated.atingimentoDireto, 1)}</td>
                     <td className="py-3 px-4 text-right text-gray-400">
                       {formatBRL(syllasConsolidated.metaSyllas - syllasConsolidated.realizadoSyllas)}
                     </td>
                     <td className="py-3 px-4 text-center font-sans">
                       <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-950/60 text-blue-400 border border-blue-800">
                         Direto
                       </span>
                     </td>
                   </tr>

                   {/* SK-G Loja */}
                   <tr className="hover:bg-gray-800/30">
                     <td className="py-3 px-4 font-sans font-bold text-white flex items-center gap-2">
                       <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                       SK-G (Funil da Loja / Leads)
                     </td>
                     <td className="py-3 px-4 font-sans text-gray-400">Orçamentos Internos</td>
                     <td className="py-3 px-4 text-right text-amber-400 font-bold">{formatBRL(syllasConsolidated.realizadoSKG)}</td>
                     <td className="py-3 px-4 text-right text-gray-500 italic">R$ 0,00 (Compartilhada)</td>
                     <td className="py-3 px-4 text-right font-bold text-amber-400">
                       {formatPercent((syllasConsolidated.realizadoSKG / (totalBilling2026 || 1)) * 100, 1)} <span className="text-[10px] font-normal text-gray-500">(share empresa)</span>
                     </td>
                     <td className="py-3 px-4 text-right text-emerald-400 font-bold">
                       +{formatBRL(syllasConsolidated.realizadoSKG)}
                     </td>
                     <td className="py-3 px-4 text-center font-sans">
                       <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950/60 text-amber-400 border border-amber-800">
                         Funil Loja
                       </span>
                     </td>
                   </tr>

                   {/* ★ SYLLAS CONSOLIDADO (Destaque) */}
                   <tr className="bg-emerald-950/30 border-y-2 border-emerald-500/50 hover:bg-emerald-950/40 font-bold">
                     <td className="py-3.5 px-4 font-sans text-emerald-300 flex items-center gap-2">
                       <span className="text-base">★</span>
                       SYLLAS CONSOLIDADO (Syllas + SK-G)
                     </td>
                     <td className="py-3.5 px-4 font-sans text-emerald-400">Carteira Total Syllas</td>
                     <td className="py-3.5 px-4 text-right text-emerald-300 font-black text-sm">{formatBRL(syllasConsolidated.realizadoConsolidado)}</td>
                     <td className="py-3.5 px-4 text-right text-emerald-400">{formatBRL(syllasConsolidated.metaConsolidada)}</td>
                     <td className="py-3.5 px-4 text-right font-black text-emerald-300 text-sm">{formatPercent(syllasConsolidated.atingimentoReal, 1)}</td>
                     <td className={`py-3.5 px-4 text-right font-black ${syllasConsolidated.gapConsolidado <= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                       {syllasConsolidated.gapConsolidado <= 0 ? `+${formatBRL(Math.abs(syllasConsolidated.gapConsolidado))}` : `-${formatBRL(syllasConsolidated.gapConsolidado)}`}
                     </td>
                     <td className="py-3.5 px-4 text-center font-sans">
                       <span className="px-2.5 py-1 rounded text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/50">
                         {syllasConsolidated.status}
                       </span>
                     </td>
                   </tr>

                   {/* Vendedora 01 */}
                   {(() => {
                     const v1Config = vendedoresConfig.find((v: any) => v.id === 'V1') || { meta: 465000 };
                     const v1Real = vendedorData.reduce((acc: number, m: any) => acc + (m.V1 || 0), 0);
                     const v1Meta = Number(v1Config.meta) || 0;
                     const v1Ating = v1Meta > 0 ? (v1Real / v1Meta) * 100 : 0;
                     return (
                       <tr className="hover:bg-gray-800/30">
                         <td className="py-3 px-4 font-sans font-bold text-white flex items-center gap-2">
                           <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                           Vendedora 01
                         </td>
                         <td className="py-3 px-4 font-sans text-gray-400">Vendas Internas</td>
                         <td className="py-3 px-4 text-right text-blue-400 font-bold">{formatBRL(v1Real)}</td>
                         <td className="py-3 px-4 text-right text-gray-400">{formatBRL(v1Meta)}</td>
                         <td className="py-3 px-4 text-right font-bold text-blue-400">{formatPercent(v1Ating, 1)}</td>
                         <td className="py-3 px-4 text-right text-gray-400">{formatBRL(v1Meta - v1Real)}</td>
                         <td className="py-3 px-4 text-center font-sans">
                           <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${v1Ating >= 85 ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800' : 'bg-amber-950/60 text-amber-400 border border-amber-800'}`}>
                             {v1Ating >= 100 ? 'Superado' : v1Ating >= 70 ? 'Em Linha' : 'Atenção'}
                           </span>
                         </td>
                       </tr>
                     );
                   })()}

                   {/* Vendedora 02 */}
                   {(() => {
                     const v2Config = vendedoresConfig.find((v: any) => v.id === 'V2') || { meta: 339000 };
                     const v2Real = vendedorData.reduce((acc: number, m: any) => acc + (m.V2 || 0), 0);
                     const v2Meta = Number(v2Config.meta) || 0;
                     const v2Ating = v2Meta > 0 ? (v2Real / v2Meta) * 100 : 0;
                     return (
                       <tr className="hover:bg-gray-800/30">
                         <td className="py-3 px-4 font-sans font-bold text-white flex items-center gap-2">
                           <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                           Vendedora 02
                         </td>
                         <td className="py-3 px-4 font-sans text-gray-400">Vendas Internas</td>
                         <td className="py-3 px-4 text-right text-rose-400 font-bold">{formatBRL(v2Real)}</td>
                         <td className="py-3 px-4 text-right text-gray-400">{formatBRL(v2Meta)}</td>
                         <td className="py-3 px-4 text-right font-bold text-rose-400">{formatPercent(v2Ating, 1)}</td>
                         <td className="py-3 px-4 text-right text-gray-400">{formatBRL(v2Meta - v2Real)}</td>
                         <td className="py-3 px-4 text-center font-sans">
                           <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${v2Ating >= 85 ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800' : 'bg-red-950/60 text-red-400 border border-red-800'}`}>
                             {v2Ating >= 100 ? 'Superado' : v2Ating >= 70 ? 'Em Linha' : 'Déficit'}
                           </span>
                         </td>
                       </tr>
                     );
                   })()}
                 </tbody>

                 {/* Totals Footer */}
                 <tfoot className="bg-gray-950 text-white font-bold font-mono border-t-2 border-gray-700 text-xs">
                   <tr>
                     <td className="py-3 px-4 font-sans text-amber-400 uppercase">TOTAL EMPRESA</td>
                     <td className="py-3 px-4 font-sans text-gray-400">Consolidado Comercial</td>
                     <td className="py-3 px-4 text-right text-emerald-400 font-black">{formatBRL(totalBilling2026)}</td>
                     <td className="py-3 px-4 text-right text-white">{formatBRL(metaAno)}</td>
                     <td className="py-3 px-4 text-right text-emerald-400 font-black">{formatPercent(atingimento, 1)}</td>
                     <td className="py-3 px-4 text-right text-gray-300">{formatBRL(metaAno - totalBilling2026)}</td>
                     <td className="py-3 px-4 text-center font-sans">
                       <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-gray-800 text-white">
                         Meta 2026
                       </span>
                     </td>
                   </tr>
                 </tfoot>
               </table>
             </div>
           </section>
        </div>
      )}

      {activeTab === 'DASHBOARD T10' && (
        <div className="space-y-8 animate-in slide-in-from-right duration-500">
          {(() => {
            const t10Clients = gestaoTop20.clientes.slice(0, 10);
            
            // Evolution Chart Data
            const evolutionDataT10 = [2022, 2023, 2024, 2025, 2026, 2027, 2028].map(year => {
              let value = 0;
              if (selectedClientT10 === 'Consolidado T10') {
                value = t10Clients.reduce((acc: number, c: any) => {
                  if (year <= 2025) return acc + (c.history[year] || 0);
                  return acc + (c[`projection${year}`] || 0);
                }, 0);
              } else {
                const c = t10Clients.find((cli: any) => cli.nome === selectedClientT10);
                if (c) {
                  if (year <= 2025) value = c.history[year] || 0;
                  else value = c[`projection${year}`] || 0;
                }
              }
              return { year: String(year), total: value };
            });

            // YoY comparing Current Year to Previous Year
            const currentVal = evolutionDataT10.find(y => y.year === selectedYear)?.total || 0;
            const prevVal = evolutionDataT10.find(y => y.year === String(Number(selectedYear) - 1))?.total || 0;
            const yoyGrowth = prevVal > 0 ? ((currentVal / prevVal) - 1) * 100 : 0;
            const isNegative = yoyGrowth < 0;

            // Ranking and ABC Analysis for T10
            const t10Ranking = [...t10Clients].map((c: any) => ({
                name: c.nome,
                shortName: c.nome.split(' ').slice(0, 2).join(' '),
                value: c[`projection${selectedYear}`] || c.history?.[selectedYear] || 0,
                prevValue: c.history?.[Number(selectedYear)-1] || 0
            })).sort((a, b) => b.value - a.value);

            const totalT10 = t10Ranking.reduce((acc, c) => acc + c.value, 0);
            let acum = 0;
            const curvaABC = t10Ranking.map(c => {
                acum += c.value;
                const perc = (acum / totalT10) * 100;
                let classe = 'C';
                if (perc <= 70) classe = 'A';
                else if (perc <= 90) classe = 'B';
                return { ...c, classe, perc };
            });

            return (
              <>
                <section className="bg-[#0a0c10] p-8 rounded-3xl border border-gray-800 shadow-2xl">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
                    <div>
                      <h2 className="text-white font-black italic text-3xl uppercase tracking-tighter">DASHBOARD EVOLUTIVO T10</h2>
                      <p className="text-xs text-gray-500 mt-1 uppercase font-bold italic tracking-widest">Inteligência 360° - Análise de Comportamento e Ciclo de Vida</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <select 
                        value={selectedClientT10} 
                        onChange={(e) => setSelectedClientT10(e.target.value)}
                        className="bg-gray-950 text-white font-bold p-3 rounded-xl border border-gray-700 outline-none focus:ring-1 focus:ring-red-500"
                      >
                        <option value="Consolidado T10">Consolidado T10 (Total)</option>
                        {t10Clients.map((c: any) => (
                          <option key={c.id} value={c.nome}>{c.nome}</option>
                        ))}
                      </select>
                      
                      <div className="bg-gray-950 p-3 px-6 rounded-xl border border-gray-800 flex flex-col items-end">
                        <p className="text-[10px] text-gray-500 font-bold uppercase mb-1">Status {selectedYear}</p>
                        <div className="flex items-center gap-2">
                          <span className={`w-3 h-3 rounded-full ${isNegative ? 'bg-red-500 animate-pulse' : 'bg-emerald-500'}`}></span>
                          <span className={`font-black text-lg ${isNegative ? 'text-red-500' : 'text-emerald-500'}`}>
                            {isNegative ? 'ALERTA (CHURN)' : 'SAUDÁVEL'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                    {/* The "ASCII" and Chart Area */}
                    <div className="lg:col-span-3 bg-gray-950/50 p-6 rounded-2xl border border-gray-800 relative">
                      <ChartWrapper height={400}>
                         <ComposedChart data={evolutionDataT10}>
                           <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                           <XAxis dataKey="year" stroke="#444" fontSize={12} tick={{ fill: '#666', fontWeight: 'bold' }} />
                           <YAxis stroke="#444" fontSize={10} width={80} tickFormatter={v => `R$${(v/1000).toFixed(0)}k`} />
                           <Tooltip 
                              contentStyle={{ backgroundColor: '#000', border: '1px solid #333' }}
                              formatter={(v: number) => formatBRL(v)}
                           />
                           <Area type="monotone" dataKey="total" fill={isNegative ? '#ef4444' : '#10b981'} stroke={isNegative ? '#ef4444' : '#10b981'} fillOpacity={0.1} strokeWidth={4} />
                           <Bar dataKey="total" fill={isNegative ? '#ef4444' : '#10b981'} radius={[4, 4, 0, 0]} opacity={0.3} barSize={40} />
                           <Line type="monotone" dataKey="total" stroke="#fff" strokeWidth={2} dot={{ r: 6, fill: isNegative ? '#ef4444' : '#10b981', stroke: '#fff', strokeWidth: 2 }} />
                         </ComposedChart>
                      </ChartWrapper>
                    </div>

                    {/* Trend Analysis Side Panel */}
                    <div className={`bg-gray-900/50 p-6 rounded-2xl border border-gray-800 border-l-4 ${isNegative ? 'border-l-red-600' : 'border-l-emerald-600'} flex flex-col`}>
                      <h3 className="text-white font-black italic text-sm mb-6 uppercase">Mentoria de Negociação</h3>
                      <div className="flex-1 space-y-4">
                        <div className={`p-4 border rounded-xl ${isNegative ? 'bg-red-950/20 border-red-900/50' : 'bg-emerald-950/20 border-emerald-900/50'}`}>
                          <p className={`text-[10px] font-black uppercase ${isNegative ? 'text-red-400' : 'text-emerald-400'}`}>Desempenho YoY ({selectedYear})</p>
                          <p className="text-2xl font-black text-white mt-1">{yoyGrowth > 0 ? '+' : ''}{yoyGrowth.toFixed(1)}%</p>
                          <p className="text-xs text-gray-400 mt-2">
                             Anterior: {formatBRL(prevVal)} <br/>
                             Atual: {formatBRL(currentVal)}
                          </p>
                        </div>
                        
                        <div className="p-4 bg-gray-950 border border-gray-800 rounded-xl">
                          <p className={`text-[10px] font-black uppercase ${isNegative ? 'text-amber-400' : 'text-blue-400'}`}>Ação Recomendada (Gatilho)</p>
                          <p className="text-xs text-gray-400 mt-2 italic leading-relaxed">
                            {isNegative 
                              ? `"Alerta de Ociosidade: Acione o Follow-up Técnico urgentemente. Use Spin Selling focando nos custos de inércia e agende reunião."`
                              : `"Saúde estendida. Momento ideal para Cross-sell e expansão de novos produtos para a planta do cliente."`}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
                
                {/* Ranking e Curva ABC */}
                <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-8">
                   <div className="bg-[#0a0c10] p-6 rounded-3xl border border-gray-800 shadow-xl">
                     <h2 className="text-white font-bold italic text-sm uppercase tracking-widest text-emerald-100 mb-6 border-b border-gray-800 pb-2">Ranking Atual: Top 10 Clientes ({selectedYear})</h2>
                     <ChartWrapper height={350}>
                        <BarChart data={t10Ranking} layout="vertical" margin={{ left: 80, right: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#222" horizontal={false} />
                          <XAxis type="number" stroke="#444" fontSize={10} tickFormatter={v => `R$${(v/1000).toFixed(0)}k`} />
                          <YAxis type="category" dataKey="shortName" stroke="#9ca3af" fontSize={10} interval={0} width={80} />
                          <Tooltip 
                            contentStyle={{ backgroundColor: '#000', border: '1px solid #333' }}
                            formatter={(v: number) => formatBRL(v)}
                          />
                          <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={20} />
                        </BarChart>
                     </ChartWrapper>
                   </div>
                   
                   <div className="bg-[#0a0c10] p-6 rounded-3xl border border-gray-800 shadow-xl overflow-hidden flex flex-col">
                     <h2 className="text-white font-bold italic text-sm uppercase tracking-widest text-amber-100 mb-6 border-b border-gray-800 pb-2">Análise de Segmentação: Curva ABC (T10)</h2>
                     <div className="flex-1 overflow-x-auto">
                        <table className="w-full text-left text-sm text-gray-300">
                           <thead className="bg-gray-950 text-gray-400 text-[10px] uppercase font-bold tracking-wider">
                              <tr>
                                 <th className="px-4 py-3">Cliente</th>
                                 <th className="px-4 py-3 text-right">Faturamento</th>
                                 <th className="px-4 py-3 text-right">Acumulado</th>
                                 <th className="px-4 py-3 text-center">Classe</th>
                              </tr>
                           </thead>
                           <tbody className="divide-y divide-gray-800">
                              {curvaABC.map((c, idx) => (
                                <tr key={idx} className="hover:bg-gray-800/30">
                                   <td className="px-4 py-3 font-bold text-xs">{c.name}</td>
                                   <td className="px-4 py-3 text-right font-mono text-emerald-400 text-xs">{formatBRL(c.value)}</td>
                                   <td className="px-4 py-3 text-right font-mono text-xs">{c.perc.toFixed(1)}%</td>
                                   <td className="px-4 py-3 text-center">
                                      <span className={`px-2 py-1 rounded text-[10px] font-black 
                                        ${c.classe === 'A' ? 'bg-emerald-950 text-emerald-500 border border-emerald-900' : 
                                          c.classe === 'B' ? 'bg-amber-950 text-amber-500 border border-amber-900' : 
                                          'bg-gray-800 text-gray-400 border border-gray-700'}`}
                                      >
                                        CLASSE {c.classe}
                                      </span>
                                   </td>
                                </tr>
                              ))}
                           </tbody>
                        </table>
                     </div>
                   </div>
                </section>
              </>
            );
          })()}
        </div>
      )}

      {activeTab === 'ANÁLISE TRIMESTRAL' && (
        <QuarterlyForecastEngine 
          metas={metas} 
          quarterlyHistory={quarterlyHistory} 
          selectedYear={Number(selectedYear) || 2026} 
        />
      )}

      {activeTab === 'GESTÃO TOP 20' && (
        <Top20Manager 
          gestaoTop20={gestaoTop20} 
          onRestoreBase={handleRestoreTop20} 
        />
      )}
      
      {activeTab === 'ANÁLISE YOY' && (
        <div className="space-y-8 animate-in slide-in-from-right duration-500">
           <YoYComparison metas={metas} />
        </div>
      )}

      {activeTab === 'BANCO DE DADOS (PLANILHAS)' && (
         <DatabaseManager 
            vendedoresConfig={vendedoresConfig} setVendedoresConfig={setVendedoresConfig}
            metas={metas} setMetas={setMetas}
            vendedorData={vendedorData} setVendedorData={setVendedorData}
            custos={custos} setCustos={setCustos}
            quarterlyHistory={quarterlyHistory} setQuarterlyHistory={setQuarterlyHistory}
            gestaoTop20={gestaoTop20} setGestaoTop20={setGestaoTop20}
            handleSave={handleSave}
         />
      )}

    </div>
  );
};
export default App;
