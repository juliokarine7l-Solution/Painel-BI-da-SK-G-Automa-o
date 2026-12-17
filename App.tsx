import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ComposedChart, Line, AreaChart, Area, Legend, ResponsiveContainer
} from 'recharts';
import {
  initialMetasMensais,
  initialSalespersonData,
  initialCustosEficiencia,
  initialGestaoTop20,
  initialQuarterlyHistory,
  initialSalespeopleConfig,
} from './src/data';
import {
  CustoLogisticaRow,
  GestaoTop20Data,
  MetaMensalRow,
  QuarterlyData,
  VendedorConfigItem,
  VendedorLancamentoRow,
} from './types';
import { ChartWrapper } from './components/ChartWrapper';
import { DatabaseManager } from './src/components/DatabaseManager';
import { GaugeChart } from './src/components/GaugeChart';
import { YoYComparison } from './src/components/YoYComparison';
import { SyllasConsolidatedCard } from './src/components/SyllasConsolidatedCard';
import { Top20Manager } from './src/components/Top20Manager';
import { QuarterlyForecastEngine } from './src/components/QuarterlyForecastEngine';
import {
  calculateFaturamentoECustosSummary,
  calculateQuarterlyForecast,
  calculateT10Dashboard,
  calculateTeamSalesMeasures,
  exportCompleteDatabaseToJSON,
  formatBRL,
  formatPercent,
  parseMoney,
  persistAllToStorage,
  SNAPSHOT_STORAGE_KEY,
} from './src/utils/biMeasures';

function safeLoadFromStorage<T>(key: string, fallback: T, validator?: (val: any) => boolean): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (validator && !validator(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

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
            <span className="text-emerald-400 font-mono">{formatBRL(data.faturamento)}</span>
          </div>
          <div className="flex justify-between gap-8 text-xs font-bold text-gray-400">
            <span>Custo Geral:</span>
            <span className="text-rose-400 font-mono">{formatBRL(data.custoGeral)}</span>
          </div>
          <div className="border-t border-gray-800 my-1 pt-1 flex justify-between gap-8 text-xs font-black text-gray-300">
            <span>Resultado:</span>
            <span className={`font-mono ${isProfitable ? 'text-emerald-400' : 'text-rose-400'}`}>
              {formatBRL(data.lucro)}
            </span>
          </div>
          <div className="flex justify-between gap-8 text-[10px] font-black uppercase tracking-wider text-gray-500">
            <span>Margem:</span>
            <span className={isProfitable ? 'text-emerald-500' : 'text-rose-500'}>
              {Number(data.margem || 0).toFixed(1)}%
            </span>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('GESTÃO TOP 20');
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(() => {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem('skg-last-update');
  });

  // Carregamento inicial com suporte a snapshot atômico e chaves individuais legadas
  const initialSnapshot = useMemo(
    () => safeLoadFromStorage<any>(SNAPSHOT_STORAGE_KEY, null),
    []
  );

  const [metas, setMetas] = useState<MetaMensalRow[]>(() =>
    safeLoadFromStorage(
      'skg-metas',
      Array.isArray(initialSnapshot?.metas) ? initialSnapshot.metas : initialMetasMensais,
      (v) => Array.isArray(v) && v.length === 12
    )
  );
  const [vendedoresConfig, setVendedoresConfig] = useState<VendedorConfigItem[]>(() =>
    safeLoadFromStorage(
      'skg-vendedores-config',
      Array.isArray(initialSnapshot?.vendedoresConfig)
        ? initialSnapshot.vendedoresConfig
        : initialSalespeopleConfig,
      (v) => Array.isArray(v) && v.length > 0
    )
  );
  const [vendedorData, setVendedorData] = useState<VendedorLancamentoRow[]>(() =>
    safeLoadFromStorage(
      'skg-vendedores',
      Array.isArray(initialSnapshot?.vendedorData)
        ? initialSnapshot.vendedorData
        : initialSalespersonData['2026'],
      (v) => Array.isArray(v) && v.length > 0
    )
  );
  const [quarterlyHistory, setQuarterlyHistory] = useState<QuarterlyData[]>(() =>
    safeLoadFromStorage(
      'skg-quarterly',
      Array.isArray(initialSnapshot?.quarterlyHistory)
        ? initialSnapshot.quarterlyHistory
        : initialQuarterlyHistory,
      (v) => Array.isArray(v) && v.length > 0
    )
  );
  const [custos, setCustos] = useState<CustoLogisticaRow[]>(() =>
    safeLoadFromStorage(
      'skg-custos',
      Array.isArray(initialSnapshot?.custos) ? initialSnapshot.custos : initialCustosEficiencia,
      (v) => Array.isArray(v) && v.length > 0
    )
  );
  const [gestaoTop20, setGestaoTop20] = useState<GestaoTop20Data>(() =>
    safeLoadFromStorage(
      'skg-gestao-top20',
      initialSnapshot?.gestaoTop20?.clientes?.length >= 20
        ? initialSnapshot.gestaoTop20
        : initialGestaoTop20,
      (v) => Boolean(v && Array.isArray(v.clientes) && v.clientes.length >= 20 && v.clientes[0]?.history)
    )
  );

  const [selectedYear, setSelectedYear] = useState('2026');
  const [selectedClientT10, setSelectedClientT10] = useState('Consolidado T10');
  const [rentabilidadeChartType, setRentabilidadeChartType] = useState('composed');

  // Migrações estruturais únicas no boot (compatibilidade com caches anteriores)
  useEffect(() => {
    setMetas((prev) => {
      const currentTotal = prev.reduce((acc, m) => acc + parseMoney(m.meta), 0);
      if (Math.abs(currentTotal - 2180000) > 1) {
        return prev.map((m, idx) => ({
          ...m,
          meta: initialMetasMensais[idx]?.meta || parseMoney(m.meta),
        }));
      }
      return prev;
    });

    setCustos((prev) => {
      if (!prev || prev.length === 0) return initialCustosEficiencia;
      const needsMigration = prev.some(
        (c: any) =>
          'materiaPrima' in c ||
          !('Camozzi' in c) ||
          !('Outros Fornecedores' in c) ||
          'eficiencia' in c ||
          !('metaCamozzi' in c)
      );
      if (needsMigration) {
        return initialCustosEficiencia.map((initItem, idx) => {
          const prevItem: any = prev[idx] || {};
          const copy: CustoLogisticaRow = { ...initItem };
          if ('faturamento' in prevItem) copy.faturamento = parseMoney(prevItem.faturamento);
          if ('zmExpress' in prevItem) copy.zmExpress = parseMoney(prevItem.zmExpress);
          if ('tercExpress' in prevItem) copy.tercExpress = parseMoney(prevItem.tercExpress);
          if ('correios' in prevItem) copy.correios = parseMoney(prevItem.correios);
          if ('materiaPrima' in prevItem) copy.Camozzi = parseMoney(prevItem.materiaPrima);
          else if ('Camozzi' in prevItem) copy.Camozzi = parseMoney(prevItem.Camozzi);
          if ('Outros Fornecedores' in prevItem) {
            copy['Outros Fornecedores'] = parseMoney(prevItem['Outros Fornecedores']);
          }
          return copy;
        });
      }
      return prev;
    });

    setVendedorData((prev) => {
      const needsMigration = prev.some((v: any) => v.V3 !== undefined);
      if (needsMigration) {
        return prev.map((v: any) => {
          if (v.V3 !== undefined) {
            const copy = { ...v, SKG: parseMoney(v.V3) };
            delete copy.V3;
            return copy;
          }
          return v;
        });
      }
      return prev;
    });

    setVendedoresConfig((prev) => {
      const needsMigration = prev.some((v) => v.id === 'V3');
      if (needsMigration) {
        return prev.map((v) => (v.id === 'V3' ? { ...v, id: 'SKG', label: 'SK-G' } : v));
      }
      return prev;
    });
  }, []);

  // Cascata Reativa 1: Vendedores (2026) -> Metas Mensais (r2026)
  useEffect(() => {
    setMetas((prev) => {
      let changed = false;
      const next = prev.map((m, idx) => {
        const vRow = vendedorData[idx];
        if (vRow) {
          const vendorSum = Number(
            (
              parseMoney(vRow.Syllas) +
              parseMoney(vRow.V1) +
              parseMoney(vRow.V2) +
              parseMoney(vRow.SKG)
            ).toFixed(2)
          );
          if (Math.abs(vendorSum - parseMoney(m.r2026)) > 0.01) {
            changed = true;
            return { ...m, r2026: vendorSum };
          }
        }
        return m;
      });
      return changed ? next : prev;
    });
  }, [vendedorData]);

  // Cascata Reativa 2: Metas Mensais -> Custos (faturamento) e Histórico Trimestral (2026)
  useEffect(() => {
    setCustos((prev) => {
      let changed = false;
      const next = prev.map((c, idx) => {
        const m = metas[idx];
        const fat = m ? parseMoney(m.r2026) : 0;
        if (m && Math.abs(parseMoney(c.faturamento) - fat) > 0.01) {
          changed = true;
          return { ...c, faturamento: fat };
        }
        return c;
      });
      return changed ? next : prev;
    });

    const q1 = parseMoney(metas[0]?.r2026) + parseMoney(metas[1]?.r2026) + parseMoney(metas[2]?.r2026);
    const q2 = parseMoney(metas[3]?.r2026) + parseMoney(metas[4]?.r2026) + parseMoney(metas[5]?.r2026);
    const q3 = parseMoney(metas[6]?.r2026) + parseMoney(metas[7]?.r2026) + parseMoney(metas[8]?.r2026);
    const q4 = parseMoney(metas[9]?.r2026) + parseMoney(metas[10]?.r2026) + parseMoney(metas[11]?.r2026);

    setQuarterlyHistory((prev) => {
      let changed = false;
      const next = prev.map((d) => {
        if (Number(d.ano) === 2026) {
          let newVal = 0;
          if (d.trimestre === '1º') newVal = Number(q1.toFixed(2));
          else if (d.trimestre === '2º') newVal = Number(q2.toFixed(2));
          else if (d.trimestre === '3º') newVal = Number(q3.toFixed(2));
          else if (d.trimestre === '4º') newVal = Number(q4.toFixed(2));

          if (Math.abs(parseMoney(d.faturamento) - newVal) > 0.01) {
            changed = true;
            return { ...d, faturamento: newVal };
          }
        }
        return d;
      });
      return changed ? next : prev;
    });
  }, [metas]);

  // Auto-persistência contínua para prevenir perda de dados ao navegar ou recarregar
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const savedIso = persistAllToStorage({
      vendedoresConfig,
      metas,
      vendedorData,
      custos,
      quarterlyHistory,
      gestaoTop20,
    });
    setLastSavedAt(savedIso);
  }, [vendedoresConfig, metas, vendedorData, custos, quarterlyHistory, gestaoTop20]);

  const showToast = (msg: string) => {
    setSaveToast(msg);
    setTimeout(() => {
      setSaveToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const handleSave = () => {
    const savedIso = persistAllToStorage({
      vendedoresConfig,
      metas,
      vendedorData,
      custos,
      quarterlyHistory,
      gestaoTop20,
    });
    setLastSavedAt(savedIso);
    showToast('Dados salvos e sincronizados com sucesso!');
  };

  const handleRestoreTop20 = () => {
    setGestaoTop20(initialGestaoTop20);
    const savedIso = persistAllToStorage({
      vendedoresConfig,
      metas,
      vendedorData,
      custos,
      quarterlyHistory,
      gestaoTop20: initialGestaoTop20,
    });
    setLastSavedAt(savedIso);
    showToast('Base Top 20 restaurada para o padrão original!');
  };

  const handleResetAll = () => {
    setMetas(initialMetasMensais);
    setVendedoresConfig(initialSalespeopleConfig);
    setVendedorData(initialSalespersonData['2026']);
    setQuarterlyHistory(initialQuarterlyHistory);
    setCustos(initialCustosEficiencia);
    setGestaoTop20(initialGestaoTop20);
    const savedIso = persistAllToStorage({
      vendedoresConfig: initialSalespeopleConfig,
      metas: initialMetasMensais,
      vendedorData: initialSalespersonData['2026'],
      custos: initialCustosEficiencia,
      quarterlyHistory: initialQuarterlyHistory,
      gestaoTop20: initialGestaoTop20,
    });
    setLastSavedAt(savedIso);
    showToast('Base completa restaurada ao padrão original!');
  };

  // Medidas centralizadas da camada semântica (src/utils/biMeasures.ts)
  const faturamentoSummary = useMemo(
    () => calculateFaturamentoECustosSummary(metas, custos, selectedYear),
    [metas, custos, selectedYear]
  );

  const teamMeasures = useMemo(
    () => calculateTeamSalesMeasures(vendedorData, vendedoresConfig, metas),
    [vendedorData, vendedoresConfig, metas]
  );

  const t10Metrics = useMemo(
    () => calculateT10Dashboard(gestaoTop20, selectedClientT10, selectedYear),
    [gestaoTop20, selectedClientT10, selectedYear]
  );

  const quarterlyForecast = useMemo(
    () => calculateQuarterlyForecast(metas, quarterlyHistory, Number(selectedYear) || 2026),
    [metas, quarterlyHistory, selectedYear]
  );

  const handleExportBI = () => {
    exportCompleteDatabaseToJSON({
      vendedoresConfig,
      metas,
      vendedorData,
      custos,
      quarterlyHistory,
      gestaoTop20,
    });
    showToast('Backup BI exportado em JSON com sucesso!');
  };

  const availableYears = useMemo(
    () =>
      Object.keys(metas[0] || {})
        .filter((k) => k.startsWith('r20'))
        .map((k) => k.replace('r', '')),
    [metas]
  );

  const selectedYearDataKey = `r${selectedYear}`;

  const navTabs = [
    { id: 'FATURAMENTO E CUSTOS', label: 'FATURAMENTO E CUSTOS' },
    { id: 'VENDEDORES', label: 'VENDEDORES' },
    { id: 'DASHBOARD T10', label: 'DASHBOARD T10' },
    { id: 'GESTÃO TOP 20', label: 'GESTÃO TOP 20 (COMPLETO)' },
    { id: 'ANÁLISE TRIMESTRAL', label: 'ANÁLISE TRIMESTRAL & PREVISÃO' },
    { id: 'ANÁLISE YOY', label: 'ANÁLISE YOY' },
    { id: 'BANCO DE DADOS (PLANILHAS)', label: 'BANCO DE DADOS (PLANILHAS)' },
  ];

  return (
    <div className="min-h-screen bg-[#0b0f17] text-slate-100 font-sans">
      {/* Top Industrial Header + Navigation Strip */}
      <header className="bg-[#0e131d] border-b border-slate-800/90">
        {/* Row 1: Brand (with original SK-G Logo) + Year & Sync Status */}
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap justify-between items-center gap-4 border-b border-slate-800/60">
          <div className="flex items-center gap-3.5 shrink-0">
            <img
              src="https://imgur.com/Ky5zDy2.png"
              alt="Logo SK-G Automação"
              referrerPolicy="no-referrer"
              className="h-9 w-auto bg-white px-1.5 py-0.5 rounded-md object-contain shadow-sm"
            />
            <div className="flex items-baseline gap-2.5">
              <span className="text-xl font-extrabold tracking-tight text-white whitespace-nowrap">
                SK-G
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-400 whitespace-nowrap hidden sm:inline">
                Industrial Intelligence
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="bg-[#111722] text-slate-200 font-mono text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-700/80 outline-none cursor-pointer hover:border-slate-600"
              title="Filtrar Ano Base"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 bg-[#111722] border border-slate-800 px-3 py-1.5 rounded-lg whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              <span className="text-slate-300 font-medium">
                {lastSavedAt
                  ? `Sincronizado · ${new Date(lastSavedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
                  : 'Sincronizado · Local'}
              </span>
            </div>
          </div>
        </div>

        {/* Row 2: Horizontal Underline Navigation + Primary Actions */}
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
          <nav className="flex items-center gap-5 lg:gap-6 overflow-x-auto custom-scrollbar">
            {navTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-3 text-xs font-semibold tracking-wide whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    isActive
                      ? 'border-red-500 text-white'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 py-2 shrink-0">
            <button
              onClick={handleSave}
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-1.5 rounded-lg font-bold text-xs uppercase tracking-wide transition-colors whitespace-nowrap shrink-0"
              title="Salvar e sincronizar todas as alterações"
            >
              Salvar Lançamentos
            </button>
            <button
              onClick={handleExportBI}
              className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-1.5 rounded-lg font-bold text-xs uppercase tracking-wide transition-colors whitespace-nowrap shrink-0"
              title="Exportar banco completo em JSON"
            >
              Exportar BI / Relatório
            </button>
          </div>
        </div>
      </header>

      {/* Non-blocking Toast */}
      {saveToast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#111722] border border-emerald-500/60 text-emerald-300 px-4 py-3 rounded-xl shadow-2xl text-xs font-semibold flex items-center gap-2">
          <span>{saveToast}</span>
          <button onClick={() => setSaveToast(null)} className="text-slate-400 hover:text-white ml-2">
            ×
          </button>
        </div>
      )}

      <main className="max-w-[1600px] mx-auto px-4 sm:px-6 py-5">
      {/* TAB 1: FATURAMENTO E CUSTOS */}
      {activeTab === 'FATURAMENTO E CUSTOS' && (
        <div className="space-y-5">
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-[#111722] p-5 rounded-xl border border-slate-800/90">
              <p className="text-[11px] text-slate-400 uppercase font-semibold tracking-wider">Meta Anual Camozzi</p>
              <p className="text-xl font-bold mt-2 text-emerald-400 font-mono tabular-nums">
                {formatBRL(faturamentoSummary.metaAnualCamozzi)}
              </p>
            </div>
            <div className="bg-[#111722] p-5 rounded-xl border border-slate-800/90">
              <p className="text-[11px] text-slate-400 uppercase font-semibold tracking-wider">Faturamento Total ({selectedYear})</p>
              <p className="text-xl font-bold mt-2 text-emerald-400 font-mono tabular-nums">
                {formatBRL(faturamentoSummary.faturamentoTotalAno)}
              </p>
            </div>
            <div className="bg-[#111722] p-5 rounded-xl border border-slate-800/90">
              <p className="text-[11px] text-slate-400 uppercase font-semibold tracking-wider">Custo Total Geral</p>
              <p className="text-xl font-bold mt-2 text-amber-400 font-mono tabular-nums">
                {formatBRL(faturamentoSummary.custoTotalGeral)}
              </p>
            </div>
            <div className="bg-[#111722] p-5 rounded-xl border border-slate-800/90">
              <p className="text-[11px] text-slate-400 uppercase font-semibold tracking-wider">Custo Matéria-Prima Real</p>
              <p className="text-xl font-bold mt-2 text-rose-400 font-mono tabular-nums">
                {formatBRL(faturamentoSummary.custoTotalMateriaPrimaReal)}
              </p>
            </div>
            <div className="bg-[#111722] p-5 rounded-xl border border-slate-800/90">
              <p className="text-[11px] text-slate-400 uppercase font-semibold tracking-wider">Custos Logísticos</p>
              <p className="text-xl font-bold mt-2 text-rose-300 font-mono tabular-nums">
                {formatBRL(faturamentoSummary.custoTotalLogistica)}
              </p>
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-[#111722] p-6 rounded-xl border border-slate-800/90">
              <h2 className="text-emerald-400 font-bold text-sm uppercase tracking-wide mb-5">
                Faturamento vs Meta ({selectedYear})
              </h2>
              <ChartWrapper height={350}>
                <ComposedChart data={metas}>
                  <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" stroke="#64748b" fontSize={11} tickLine={false} tick={{ fill: '#94a3b8' }} />
                  <YAxis tickFormatter={(v) => formatBRL(v)} stroke="#64748b" fontSize={11} width={100} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0b0f17', border: '1px solid #334155', borderRadius: '10px', fontSize: '12px' }}
                    formatter={(v: number) => formatBRL(v)}
                  />
                  <Bar
                    dataKey={metas[0]?.[selectedYearDataKey] !== undefined ? selectedYearDataKey : 'r2026'}
                    fill="#10b981"
                    name={`Realizado ${selectedYear}`}
                    radius={[4, 4, 0, 0]}
                  />
                  <Line dataKey="meta" stroke="#94a3b8" strokeWidth={2.5} name="Meta" />
                </ComposedChart>
              </ChartWrapper>
            </section>

            <section className="bg-[#111722] p-6 rounded-xl border border-slate-800/90 flex flex-col justify-center">
              <h2 className="text-amber-400 font-bold text-sm mb-6 uppercase tracking-wider text-center">
                Atingimento Meta Camozzi
              </h2>
              <div className="flex-1 min-h-[300px] flex items-center justify-center">
                <GaugeChart value={faturamentoSummary.percCamozziGlobal} />
              </div>
            </section>
          </section>

          <section className="grid grid-cols-1 gap-6">
            <section className="bg-[#111722] p-6 rounded-xl border border-slate-800/90">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-5 gap-4 border-b border-slate-800/80 pb-4">
                <div>
                  <h2 className="text-amber-400 font-bold uppercase tracking-tight text-lg">
                    Análise de Rentabilidade: Faturamento vs Custo Geral ({selectedYear})
                  </h2>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Comparativo mensal de receitas, custos totais e margem de contribuição
                  </p>
                </div>
                <div className="flex gap-1 bg-[#0b0f17] p-1 rounded-lg border border-slate-800">
                  <button
                    onClick={() => setRentabilidadeChartType('composed')}
                    className={`px-3 py-1 text-[10px] font-black uppercase rounded-lg transition-all ${
                      rentabilidadeChartType === 'composed'
                        ? 'bg-amber-600 text-white'
                        : 'text-gray-500 hover:text-gray-300'
                    }`}
                  >
                    Misto
                  </button>
                  <button
                    onClick={() => setRentabilidadeChartType('bar')}
                    className={`px-3 py-1 text-[10px] font-black uppercase rounded-lg transition-all ${
                      rentabilidadeChartType === 'bar'
                        ? 'bg-amber-600 text-white'
                        : 'text-gray-500 hover:text-gray-300'
                    }`}
                  >
                    Barras
                  </button>
                  <button
                    onClick={() => setRentabilidadeChartType('area')}
                    className={`px-3 py-1 text-[10px] font-black uppercase rounded-lg transition-all ${
                      rentabilidadeChartType === 'area'
                        ? 'bg-amber-600 text-white'
                        : 'text-gray-500 hover:text-gray-300'
                    }`}
                  >
                    Áreas
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                <div className="lg:col-span-3">
                  <ChartWrapper height={380}>
                    {rentabilidadeChartType === 'composed' && (
                      <ComposedChart data={faturamentoSummary.faturamentoVsCustoData}>
                        <defs>
                          <linearGradient id="colorFaturamento" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.8} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0.1} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="#1f2937" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="mes" stroke="#9ca3af" fontSize={11} tickLine={false} />
                        <YAxis tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} stroke="#9ca3af" fontSize={11} width={80} tickLine={false} />
                        <Tooltip content={<CustomRentabilidadeTooltip />} />
                        <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                        <Bar dataKey="faturamento" fill="url(#colorFaturamento)" stroke="#10b981" strokeWidth={1} name="Faturamento Real" radius={[4, 4, 0, 0]} />
                        <Line dataKey="custoGeral" stroke="#ef4444" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#111827' }} activeDot={{ r: 6 }} name="Custo Geral" />
                      </ComposedChart>
                    )}
                    {rentabilidadeChartType === 'bar' && (
                      <BarChart data={faturamentoSummary.faturamentoVsCustoData}>
                        <CartesianGrid stroke="#1f2937" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="mes" stroke="#9ca3af" fontSize={11} tickLine={false} />
                        <YAxis tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} stroke="#9ca3af" fontSize={11} width={80} tickLine={false} />
                        <Tooltip content={<CustomRentabilidadeTooltip />} />
                        <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                        <Bar dataKey="faturamento" fill="#10b981" name="Faturamento Real" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="custoGeral" fill="#ef4444" name="Custo Geral" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    )}
                    {rentabilidadeChartType === 'area' && (
                      <AreaChart data={faturamentoSummary.faturamentoVsCustoData}>
                        <defs>
                          <linearGradient id="colorFaturamentoArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="colorCustoArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="#1f2937" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="mes" stroke="#9ca3af" fontSize={11} tickLine={false} />
                        <YAxis tickFormatter={(v) => `R$ ${(v / 1000).toFixed(0)}k`} stroke="#9ca3af" fontSize={11} width={80} tickLine={false} />
                        <Tooltip content={<CustomRentabilidadeTooltip />} />
                        <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                        <Area type="monotone" dataKey="faturamento" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorFaturamentoArea)" name="Faturamento Real" />
                        <Area type="monotone" dataKey="custoGeral" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#colorCustoArea)" name="Custo Geral" />
                      </AreaChart>
                    )}
                  </ChartWrapper>
                </div>

                <div className="flex flex-col justify-between space-y-3">
                  <div className="bg-gray-950 p-4 rounded-2xl border border-gray-800 shadow-lg flex-1 flex flex-col justify-center">
                    <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-1">Média de Margem</p>
                    <p
                      className={`text-2xl font-black font-mono ${
                        faturamentoSummary.avgMargin >= 30
                          ? 'text-emerald-400'
                          : faturamentoSummary.avgMargin >= 15
                          ? 'text-amber-400'
                          : 'text-rose-500'
                      }`}
                    >
                      {faturamentoSummary.avgMargin.toFixed(1)}%
                    </p>
                    <p className="text-[8px] text-gray-600 mt-1 uppercase font-bold italic">Rentabilidade Média Geral</p>
                  </div>

                  <div className="bg-gray-950 p-4 rounded-2xl border border-gray-800 shadow-lg flex-1 flex flex-col justify-center">
                    <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-1">Resultado Líquido</p>
                    <p className={`text-2xl font-black font-mono ${faturamentoSummary.totalLucro >= 0 ? 'text-emerald-400' : 'text-rose-500'}`}>
                      {formatBRL(faturamentoSummary.totalLucro)}
                    </p>
                    <p className="text-[8px] text-gray-600 mt-1 uppercase font-bold italic">Acumulado Receitas vs Despesas</p>
                  </div>

                  <div className="bg-gray-950 p-4 rounded-2xl border border-gray-800 shadow-lg flex-1 flex flex-col justify-center">
                    <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-1">Melhor Margem</p>
                    <p className="text-xl font-black text-blue-400 font-mono">
                      {faturamentoSummary.bestMonth.mes} ({faturamentoSummary.bestMonth.margem.toFixed(1)}%)
                    </p>
                    <p className="text-[8px] text-gray-600 mt-1 uppercase font-bold italic">Mês Mais Eficiente</p>
                  </div>

                  <div className="bg-gray-950 p-4 rounded-2xl border border-gray-800 shadow-lg flex-1 flex flex-col justify-center">
                    <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest mb-1">Maior Custo Geral</p>
                    <p className="text-xl font-black text-rose-500 font-mono">
                      {faturamentoSummary.highestCostMonth.mes} ({formatBRL(faturamentoSummary.highestCostMonth.custoGeral).split(',')[0]})
                    </p>
                    <p className="text-[8px] text-gray-600 mt-1 uppercase font-bold italic">Pico de Despesas do Ano</p>
                  </div>
                </div>
              </div>
            </section>

            <section className="bg-[#111722] p-6 rounded-xl border border-slate-800/90">
              <h2 className="text-blue-400 font-bold text-sm uppercase tracking-wide mb-5">
                Métrica 1: Desempenho dos Vendedores
              </h2>
              <ChartWrapper height={380}>
                <BarChart data={vendedorData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="month" stroke="#64748b" fontSize={11} tickLine={false} tick={{ fill: '#94a3b8' }} />
                  <YAxis tickFormatter={(v) => formatBRL(v).split(',')[0]} stroke="#64748b" fontSize={11} width={80} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0b0f17', border: '1px solid #334155', borderRadius: '10px', fontSize: '12px' }}
                    labelStyle={{ color: '#fff' }}
                    formatter={(v: number) => formatBRL(v)}
                  />
                  <Legend wrapperStyle={{ paddingTop: '16px', fontSize: '12px' }} />
                  {vendedoresConfig.map((v, idx) => (
                    <Bar
                      key={v.id}
                      dataKey={v.id}
                      name={v.label}
                      fill={v.color || ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'][idx % 4]}
                      radius={[4, 4, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ChartWrapper>
            </section>

            {/* MÉTRICA 2: DESEMPENHO MENSAL MATÉRIA-PRIMA CAMOZZI */}
            <section className="bg-[#111722] p-6 rounded-xl border border-slate-800/90">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-5 gap-2">
                <div>
                  <h2 className="text-pink-400 font-bold text-base uppercase tracking-wide">
                    MÉTRICA 2: DESEMPENHO MENSAL MATÉRIA-PRIMA CAMOZZI
                  </h2>
                  <p className="text-xs text-gray-400">
                    Acompanhamento contínuo de compras e cota fabril acordada com a Camozzi
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase font-mono px-2.5 py-1 rounded bg-pink-950/70 text-pink-300 border border-pink-800/50 font-bold">
                    Reporte Oficial Camozzi
                  </span>
                </div>
              </div>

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
                    {custos.map((row, i) => {
                      const meta = parseMoney(row.metaCamozzi);
                      const consumido = parseMoney(row.Camozzi);
                      const perc = meta > 0 ? (consumido / meta) * 100 : consumido > 0 ? 100 : 0;

                      let progressColor = 'bg-red-500';
                      if (perc >= 100) progressColor = 'bg-emerald-500';
                      else if (perc >= 50) progressColor = 'bg-amber-500';

                      return (
                        <tr key={i} className="border-b border-gray-800 hover:bg-gray-800/50">
                          <td className="px-4 py-3 font-medium text-white">{row.mes}</td>
                          <td className="px-4 py-3 text-white font-mono">{formatBRL(consumido)}</td>
                          <td className="px-4 py-3 font-mono">{formatBRL(meta)}</td>
                          <td className="px-4 py-3 font-black text-white">{perc.toFixed(2)}%</td>
                          <td className="px-4 py-3 font-mono text-xs flex items-center gap-2">
                            <div className="flex-1 h-3 bg-gray-800 rounded-full overflow-hidden relative">
                              <div
                                className={`h-full ${progressColor} transition-all duration-500`}
                                style={{ width: `${Math.min(perc, 100)}%` }}
                              ></div>
                            </div>
                            <span className="min-w-[40px] text-right font-bold">{perc.toFixed(0)}%</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-[#111827] border-t-2 border-pink-500/60 text-xs font-bold text-gray-200">
                    <tr>
                      <td className="px-4 py-3.5 text-pink-400 font-black uppercase tracking-wider">
                        TOTAL CONSOLIDADO
                      </td>
                      <td className="px-4 py-3.5 text-emerald-400 font-black text-sm font-mono">
                        {formatBRL(faturamentoSummary.custoTotalCamozzi)}
                      </td>
                      <td className="px-4 py-3.5 text-gray-200 font-bold text-sm font-mono">
                        {formatBRL(faturamentoSummary.metaAnualCamozzi)}
                      </td>
                      <td className="px-4 py-3.5 font-black text-white text-sm">
                        <span
                          className={
                            faturamentoSummary.percCamozziGlobal >= 100
                              ? 'text-emerald-400'
                              : faturamentoSummary.percCamozziGlobal >= 75
                              ? 'text-amber-400'
                              : 'text-rose-400'
                          }
                        >
                          {faturamentoSummary.percCamozziGlobal.toFixed(2)}%
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-3.5 bg-gray-800 rounded-full overflow-hidden relative border border-gray-700">
                            <div
                              className={`h-full ${
                                faturamentoSummary.percCamozziGlobal >= 100
                                  ? 'bg-emerald-500'
                                  : faturamentoSummary.percCamozziGlobal >= 75
                                  ? 'bg-amber-500'
                                  : 'bg-red-500'
                              } transition-all duration-500`}
                              style={{ width: `${Math.min(faturamentoSummary.percCamozziGlobal, 100)}%` }}
                            ></div>
                          </div>
                          <span className="min-w-[40px] text-right font-black text-white">
                            {faturamentoSummary.percCamozziGlobal.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* PAINEL DE CONSOLIDAÇÃO EXECUTIVA ABAIXO DO GRÁFICO/TABELA */}
              <div className="mt-6 pt-6 border-t border-gray-800/80">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-gray-950 p-4 rounded-xl border border-pink-900/30 shadow-lg relative overflow-hidden">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-pink-500 to-rose-500"></div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                        Valor Total da Meta
                      </span>
                      <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-pink-950/80 text-pink-300 border border-pink-800/40 font-bold">
                        Meta Anual
                      </span>
                    </div>
                    <div className="text-2xl font-black text-white font-mono tracking-tight">
                      {formatBRL(faturamentoSummary.metaAnualCamozzi)}
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1">
                      Meta global de compras estipulada para a fábrica Camozzi
                    </p>
                  </div>

                  <div className="bg-gray-950 p-4 rounded-xl border border-emerald-900/30 shadow-lg relative overflow-hidden">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500"></div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                        Valor Total Atingido
                      </span>
                      <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800/40 font-bold">
                        Consumido
                      </span>
                    </div>
                    <div className="text-2xl font-black text-emerald-400 font-mono tracking-tight">
                      {formatBRL(faturamentoSummary.custoTotalCamozzi)}
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1">
                      Total acumulado de compras realizadas em Matéria-Prima Camozzi
                    </p>
                  </div>

                  <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 shadow-lg relative overflow-hidden">
                    <div
                      className={`absolute top-0 left-0 right-0 h-1 ${
                        faturamentoSummary.percCamozziGlobal >= 100
                          ? 'bg-emerald-500'
                          : faturamentoSummary.percCamozziGlobal >= 75
                          ? 'bg-amber-500'
                          : 'bg-red-500'
                      }`}
                    ></div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                        % da Meta Total
                      </span>
                      <span
                        className={`text-[9px] font-mono px-2 py-0.5 rounded font-bold ${
                          faturamentoSummary.percCamozziGlobal >= 100
                            ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/40'
                            : faturamentoSummary.percCamozziGlobal >= 75
                            ? 'bg-amber-950/80 text-amber-300 border border-amber-800/40'
                            : 'bg-rose-950/80 text-rose-300 border border-rose-800/40'
                        }`}
                      >
                        {faturamentoSummary.percCamozziGlobal >= 100
                          ? 'Superada'
                          : faturamentoSummary.percCamozziGlobal >= 75
                          ? 'Em Ritmo'
                          : 'Atenção'}
                      </span>
                    </div>
                    <div
                      className={`text-2xl font-black font-mono tracking-tight ${
                        faturamentoSummary.percCamozziGlobal >= 100
                          ? 'text-emerald-400'
                          : faturamentoSummary.percCamozziGlobal >= 75
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {faturamentoSummary.percCamozziGlobal.toFixed(2)}%
                    </div>
                    <div className="w-full bg-gray-800 h-1.5 rounded-full mt-2 overflow-hidden">
                      <div
                        className={`h-full ${
                          faturamentoSummary.percCamozziGlobal >= 100
                            ? 'bg-emerald-500'
                            : faturamentoSummary.percCamozziGlobal >= 75
                            ? 'bg-amber-500'
                            : 'bg-red-500'
                        }`}
                        style={{ width: `${Math.min(faturamentoSummary.percCamozziGlobal, 100)}%` }}
                      ></div>
                    </div>
                  </div>

                  <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 shadow-lg relative overflow-hidden">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-500"></div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                        {faturamentoSummary.saldoCamozzi >= 0
                          ? 'Excedente de Meta'
                          : 'Saldo Restante para Meta'}
                      </span>
                      <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-blue-950/80 text-blue-300 border border-blue-800/40 font-bold">
                        Diferencial
                      </span>
                    </div>
                    <div className="text-2xl font-black text-blue-400 font-mono tracking-tight">
                      {formatBRL(Math.abs(faturamentoSummary.saldoCamozzi))}
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1">
                      {faturamentoSummary.saldoCamozzi >= 0
                        ? 'Superávit acumulado acima da meta anual Camozzi'
                        : 'Saldo de compras restante para atingimento da cota anual'}
                    </p>
                  </div>
                </div>

                <div className="mt-4 p-3.5 rounded-xl bg-[#0b0f17] border border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <div className="w-2 h-2 rounded-full bg-pink-500 shrink-0" />
                    <div className="text-slate-300">
                      <span className="font-bold text-white">Consolidação Matéria-Prima Camozzi: </span>
                      Meta Total de{' '}
                      <strong className="text-pink-300 font-mono tabular-nums">
                        {formatBRL(faturamentoSummary.metaAnualCamozzi)}
                      </strong>{' '}
                      | Valor Total Atingido de{' '}
                      <strong className="text-emerald-400 font-mono">
                        {formatBRL(faturamentoSummary.custoTotalCamozzi)}
                      </strong>{' '}
                      ({faturamentoSummary.percCamozziGlobal.toFixed(2)}% atingido).
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-gray-400 shrink-0">
                    SK-G Automação • Reporte Fabril Camozzi
                  </div>
                </div>
              </div>
            </section>
          </section>
        </div>
      )}

      {/* TAB 2: VENDEDORES */}
      {activeTab === 'VENDEDORES' && (
        <div className="space-y-6">
          <SyllasConsolidatedCard metrics={teamMeasures.syllasConsolidated} />

          <div>
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-white font-bold text-base uppercase tracking-wide">
                  Lançamentos Individuais por Canal / Vendedor
                </h3>
                <p className="text-xs text-slate-400">
                  Acompanhamento isolado das contas diretas e do canal de vendas da loja (orçamentos internos).
                </p>
              </div>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {teamMeasures.sellers.length} Canais de Faturamento Ativos
              </span>
            </div>

            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
              {teamMeasures.sellers.map((s) => (
                <div
                  key={s.id}
                  className={`p-5 rounded-xl border flex flex-col justify-between ${
                    s.isSKG
                      ? 'bg-[#111722] border-amber-500/35'
                      : s.isSyllas
                      ? 'bg-[#111722] border-emerald-500/35'
                      : 'bg-[#111722] border-slate-800/90'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider block mb-1 ${
                          s.isSKG ? 'text-amber-400' : s.isSyllas ? 'text-emerald-400' : 'text-blue-400'
                        }`}
                      >
                        {s.isSKG ? 'Funil Loja' : s.isSyllas ? 'Vendas Diretas' : 'Comercial'}
                      </span>
                      <h3 className="text-white font-bold text-base uppercase tracking-tight">
                        {s.isSKG ? 'SK-G (LOJA)' : s.label}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        {s.isSKG ? 'Orçamentos Internos (Syllas)' : 'Performance Individual'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {s.isSKG && s.metaAnual === 0 ? (
                        <div>
                          <span className="text-[10px] font-bold text-amber-400 bg-amber-950/60 border border-amber-800/70 px-2 py-0.5 rounded block">
                            Meta Syllas
                          </span>
                          <span className="text-[11px] text-amber-300 font-mono tabular-nums block mt-1">
                            {formatPercent(s.shareEmpresa, 1)} share
                          </span>
                        </div>
                      ) : (
                        <span className="text-xl font-bold font-mono tabular-nums" style={{ color: s.color }}>
                          {formatPercent(s.atingimento, 1)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Fixed-height static sparkline wrapper (prevents Flexbox + ResponsiveContainer infinite expansion) */}
                  <div className="w-full h-[144px] min-h-[144px] max-h-[144px] shrink-0 overflow-hidden my-3">
                    <ResponsiveContainer width="100%" height={144}>
                      <AreaChart data={s.monthlyChartData} margin={{ top: 8, right: 4, left: 4, bottom: 4 }}>
                        <defs>
                          <linearGradient id={`grad-${s.id}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={s.color} stopOpacity={0.28} />
                            <stop offset="95%" stopColor={s.color} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0b0f17',
                            border: '1px solid #334155',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                          labelFormatter={(label, payload) => payload?.[0]?.payload?.month || label}
                          formatter={(v: number, name: string) => [
                            formatBRL(v),
                            name === 'real' ? 'Realizado' : 'Meta Proporcional',
                          ]}
                        />
                        <Area
                          type="monotone"
                          dataKey="real"
                          stroke={s.color}
                          strokeWidth={2.5}
                          fillOpacity={1}
                          fill={`url(#grad-${s.id})`}
                          isAnimationActive={false}
                        />
                        {!(s.isSKG && s.metaAnual === 0) && (
                          <Line
                            type="monotone"
                            dataKey="target"
                            stroke="#475569"
                            strokeWidth={1.5}
                            strokeDasharray="4 4"
                            dot={false}
                            isAnimationActive={false}
                          />
                        )}
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  <div>
                    <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800/80">
                      <div>
                        <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mb-0.5">
                          Realizado
                        </p>
                        <p className="text-sm font-bold text-white font-mono tabular-nums">
                          {formatBRL(s.realizadoTotal)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mb-0.5">
                          Meta Anual
                        </p>
                        <p className="text-sm font-bold text-white font-mono tabular-nums">
                          {s.isSKG && s.metaAnual === 0 ? (
                            <span className="text-slate-400 text-xs font-sans">Compartilhada</span>
                          ) : (
                            formatBRL(s.metaAnual)
                          )}
                        </p>
                      </div>
                    </div>

                    {s.isSKG ? (
                      <p className="text-[11px] text-amber-400/90 mt-3 leading-snug">
                        Leads de jundiai@skgautomacao.com.br. Soma integralmente no Syllas ({formatPercent(teamMeasures.syllasConsolidated.atingimentoReal, 1)} consolidado).
                      </p>
                    ) : s.isSyllas ? (
                      <p className="text-[11px] text-emerald-400/90 mt-3 leading-snug">
                        Vendas diretas · Consolidado (Direto + SK-G):{' '}
                        {formatPercent(teamMeasures.syllasConsolidated.atingimentoReal, 1)}.
                      </p>
                    ) : (
                      <div className="mt-3 w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full"
                          style={{ width: `${Math.min(s.atingimento, 100)}%`, backgroundColor: s.color }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </section>
          </div>

          {/* Section 3: Quadro Geral Consolidado da Equipe Comercial */}
          <section className="bg-[#111722] p-6 rounded-xl border border-slate-800/90 overflow-hidden">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-white font-bold text-base uppercase tracking-wide">
                  Resumo Executivo de Performance da Equipe Comercial
                </h3>
                <p className="text-xs text-slate-400">
                  Visão comparativa unificada com destaque para a consolidação Syllas (Direto + SK-G).
                </p>
              </div>
              <span className="text-xs font-mono text-slate-300 bg-[#0b0f17] px-3 py-1 rounded-lg border border-slate-800">
                Ano Base {selectedYear}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-[#0b0f17] text-slate-400 text-[10px] uppercase font-bold tracking-wider border-b border-slate-800">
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
                  <tr className="hover:bg-gray-800/30">
                    <td className="py-3 px-4 font-sans font-bold text-white flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                      Syllas (Vendas Diretas)
                    </td>
                    <td className="py-3 px-4 font-sans text-gray-400">Diretoria / Campo</td>
                    <td className="py-3 px-4 text-right text-emerald-400 font-bold">
                      {formatBRL(teamMeasures.syllasConsolidated.realizadoSyllas)}
                    </td>
                    <td className="py-3 px-4 text-right text-gray-400">
                      {formatBRL(teamMeasures.syllasConsolidated.metaSyllas)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-emerald-400">
                      {formatPercent(teamMeasures.syllasConsolidated.atingimentoDireto, 1)}
                    </td>
                    <td className="py-3 px-4 text-right text-gray-400">
                      {formatBRL(
                        teamMeasures.syllasConsolidated.metaSyllas -
                          teamMeasures.syllasConsolidated.realizadoSyllas
                      )}
                    </td>
                    <td className="py-3 px-4 text-center font-sans">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-950/60 text-blue-400 border border-blue-800">
                        Direto
                      </span>
                    </td>
                  </tr>

                  <tr className="hover:bg-gray-800/30">
                    <td className="py-3 px-4 font-sans font-bold text-white flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                      SK-G (Funil da Loja / Leads)
                    </td>
                    <td className="py-3 px-4 font-sans text-gray-400">Orçamentos Internos</td>
                    <td className="py-3 px-4 text-right text-amber-400 font-bold">
                      {formatBRL(teamMeasures.syllasConsolidated.realizadoSKG)}
                    </td>
                    <td className="py-3 px-4 text-right text-gray-500 italic">
                      {teamMeasures.syllasConsolidated.metaSKG > 0
                        ? formatBRL(teamMeasures.syllasConsolidated.metaSKG)
                        : 'R$ 0,00 (Compartilhada)'}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-amber-400">
                      {formatPercent(
                        (teamMeasures.syllasConsolidated.realizadoSKG /
                          (teamMeasures.teamTotals.totalRealizado || 1)) *
                          100,
                        1
                      )}{' '}
                      <span className="text-[10px] font-normal text-gray-500">(share empresa)</span>
                    </td>
                    <td className="py-3 px-4 text-right text-emerald-400 font-bold">
                      +{formatBRL(teamMeasures.syllasConsolidated.realizadoSKG)}
                    </td>
                    <td className="py-3 px-4 text-center font-sans">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950/60 text-amber-400 border border-amber-800">
                        Soma no Syllas
                      </span>
                    </td>
                  </tr>

                  <tr className="bg-emerald-950/30 border-y-2 border-emerald-500/50 hover:bg-emerald-950/40 font-bold">
                    <td className="py-3.5 px-4 font-sans text-emerald-300 flex items-center gap-2">
                      <span className="text-base">★</span>
                      SYLLAS CONSOLIDADO (Syllas + SK-G)
                    </td>
                    <td className="py-3.5 px-4 font-sans text-emerald-400">Carteira Total Syllas</td>
                    <td className="py-3.5 px-4 text-right text-emerald-300 font-black text-sm">
                      {formatBRL(teamMeasures.syllasConsolidated.realizadoConsolidado)}
                    </td>
                    <td className="py-3.5 px-4 text-right text-emerald-400">
                      {formatBRL(teamMeasures.syllasConsolidated.metaConsolidada)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-black text-emerald-300 text-sm">
                      {formatPercent(teamMeasures.syllasConsolidated.atingimentoReal, 1)}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-black ${
                        teamMeasures.syllasConsolidated.gapConsolidado <= 0
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {teamMeasures.syllasConsolidated.gapConsolidado <= 0
                        ? `+${formatBRL(Math.abs(teamMeasures.syllasConsolidated.gapConsolidado))}`
                        : `-${formatBRL(teamMeasures.syllasConsolidated.gapConsolidado)}`}
                    </td>
                    <td className="py-3.5 px-4 text-center font-sans">
                      <span className="px-2.5 py-1 rounded text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/50">
                        {teamMeasures.syllasConsolidated.status}
                      </span>
                    </td>
                  </tr>

                  {teamMeasures.sellers
                    .filter((s) => !s.isSyllas && !s.isSKG)
                    .map((s) => (
                      <tr key={s.id} className="hover:bg-gray-800/30">
                        <td className="py-3 px-4 font-sans font-bold text-white flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }}></span>
                          {s.label}
                        </td>
                        <td className="py-3 px-4 font-sans text-gray-400">Vendas Internas</td>
                        <td className="py-3 px-4 text-right font-bold" style={{ color: s.color }}>
                          {formatBRL(s.realizadoTotal)}
                        </td>
                        <td className="py-3 px-4 text-right text-gray-400">{formatBRL(s.metaAnual)}</td>
                        <td className="py-3 px-4 text-right font-bold" style={{ color: s.color }}>
                          {formatPercent(s.atingimento, 1)}
                        </td>
                        <td className="py-3 px-4 text-right text-gray-400">{formatBRL(s.gap)}</td>
                        <td className="py-3 px-4 text-center font-sans">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              s.atingimento >= 85
                                ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800'
                                : s.atingimento >= 50
                                ? 'bg-amber-950/60 text-amber-400 border border-amber-800'
                                : 'bg-red-950/60 text-red-400 border border-red-800'
                            }`}
                          >
                            {s.statusLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>

                <tfoot className="bg-gray-950 text-white font-bold font-mono border-t-2 border-gray-700 text-xs">
                  <tr>
                    <td className="py-3 px-4 font-sans text-amber-400 uppercase">TOTAL EMPRESA</td>
                    <td className="py-3 px-4 font-sans text-gray-400">Consolidado Comercial</td>
                    <td className="py-3 px-4 text-right text-emerald-400 font-black">
                      {formatBRL(teamMeasures.teamTotals.totalRealizado)}
                    </td>
                    <td className="py-3 px-4 text-right text-white">
                      {formatBRL(teamMeasures.teamTotals.totalMetaAnual)}
                    </td>
                    <td className="py-3 px-4 text-right text-emerald-400 font-black">
                      {formatPercent(teamMeasures.teamTotals.atingimentoGeral, 1)}
                    </td>
                    <td className="py-3 px-4 text-right text-gray-300">
                      {formatBRL(teamMeasures.teamTotals.gapGeral)}
                    </td>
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

      {/* TAB 3: DASHBOARD T10 */}
      {activeTab === 'DASHBOARD T10' && (
        <div className="space-y-6">
          <section className="bg-[#111722] p-6 rounded-xl border border-slate-800/90">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 border-b border-slate-800/80 pb-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-400">
                  Inteligência 360° · Análise de Comportamento e Ciclo de Vida
                </p>
                <h2 className="text-white font-bold text-xl lg:text-2xl tracking-tight mt-1">
                  Dashboard Evolutivo T10
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <select
                  value={selectedClientT10}
                  onChange={(e) => setSelectedClientT10(e.target.value)}
                  className="bg-[#0b0f17] text-white text-xs font-semibold px-3 py-2 rounded-lg border border-slate-700 outline-none focus:border-blue-500"
                >
                  <option value="Consolidado T10">Consolidado T10 (Total)</option>
                  {t10Metrics.t10Clients.map((c: any) => (
                    <option key={c.id} value={c.nome}>
                      {c.nome}
                    </option>
                  ))}
                </select>

                <div className="bg-[#0b0f17] px-4 py-2 rounded-lg border border-slate-800 flex items-center gap-3">
                  <span className="text-[11px] text-slate-400 font-semibold uppercase">Status {selectedYear}:</span>
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      t10Metrics.isNegative ? 'bg-rose-500' : 'bg-emerald-500'
                    }`}
                  />
                  <span
                    className={`font-bold text-xs tracking-wide ${
                      t10Metrics.isNegative ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {t10Metrics.isNegative ? 'ALERTA (CHURN)' : 'SAUDÁVEL'}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              <div className="lg:col-span-3 bg-[#0b0f17] p-5 rounded-xl border border-slate-800/80 relative">
                <ChartWrapper height={400}>
                  <ComposedChart data={t10Metrics.evolutionDataT10}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                    <XAxis dataKey="year" stroke="#444" fontSize={12} tick={{ fill: '#666', fontWeight: 'bold' }} />
                    <YAxis stroke="#444" fontSize={10} width={80} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#000', border: '1px solid #333' }}
                      formatter={(v: number) => formatBRL(v)}
                    />
                    <Area
                      type="monotone"
                      dataKey="total"
                      fill={t10Metrics.isNegative ? '#ef4444' : '#10b981'}
                      stroke={t10Metrics.isNegative ? '#ef4444' : '#10b981'}
                      fillOpacity={0.1}
                      strokeWidth={4}
                    />
                    <Bar
                      dataKey="total"
                      fill={t10Metrics.isNegative ? '#ef4444' : '#10b981'}
                      radius={[4, 4, 0, 0]}
                      opacity={0.3}
                      barSize={40}
                    />
                    <Line
                      type="monotone"
                      dataKey="total"
                      stroke="#fff"
                      strokeWidth={2}
                      dot={{
                        r: 6,
                        fill: t10Metrics.isNegative ? '#ef4444' : '#10b981',
                        stroke: '#fff',
                        strokeWidth: 2,
                      }}
                    />
                  </ComposedChart>
                </ChartWrapper>
              </div>

              <div className="bg-[#0b0f17] p-6 rounded-xl border border-slate-800/80 flex flex-col">
                <h3 className="text-white font-bold text-sm mb-5 uppercase tracking-wide">
                  Mentoria de Negociação
                </h3>
                <div className="flex-1 space-y-4">
                  <div
                    className={`p-4 border rounded-xl ${
                      t10Metrics.isNegative
                        ? 'bg-rose-950/20 border-rose-900/50'
                        : 'bg-emerald-950/20 border-emerald-900/50'
                    }`}
                  >
                    <p
                      className={`text-[11px] font-bold uppercase ${
                        t10Metrics.isNegative ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      Desempenho YoY ({selectedYear})
                    </p>
                    <p className="text-2xl font-bold text-white mt-1 font-mono tabular-nums">
                      {t10Metrics.yoyGrowth > 0 ? '+' : ''}
                      {t10Metrics.yoyGrowth.toFixed(1)}%
                    </p>
                    <p className="text-xs text-slate-400 mt-2 font-mono tabular-nums">
                      Anterior: {formatBRL(t10Metrics.prevVal)} <br />
                      Atual: {formatBRL(t10Metrics.currentVal)}
                    </p>
                  </div>

                  <div className="p-4 bg-[#111722] border border-slate-800 rounded-xl">
                    <p
                      className={`text-[11px] font-bold uppercase ${
                        t10Metrics.isNegative ? 'text-amber-400' : 'text-blue-400'
                      }`}
                    >
                      Ação Recomendada (Gatilho)
                    </p>
                    <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                      {t10Metrics.isNegative
                        ? 'Alerta de Ociosidade: Acione o Follow-up Técnico urgentemente. Use Spin Selling focando nos custos de inércia e agende reunião.'
                        : 'Saúde estendida. Momento ideal para Cross-sell e expansão de novos produtos para a planta do cliente.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            <div className="bg-[#111722] p-6 rounded-xl border border-slate-800/90">
              <h2 className="font-bold text-sm uppercase tracking-wider text-slate-200 mb-5 border-b border-slate-800 pb-3">
                Ranking Atual: Top 10 Clientes ({selectedYear})
              </h2>
              <ChartWrapper height={350}>
                <BarChart data={t10Metrics.t10Ranking} layout="vertical" margin={{ left: 80, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                  <XAxis type="number" stroke="#64748b" fontSize={10} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="shortName" stroke="#94a3b8" fontSize={10} interval={0} width={80} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0b0f17', border: '1px solid #334155', borderRadius: '10px', fontSize: '12px' }}
                    formatter={(v: number) => formatBRL(v)}
                  />
                  <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={20} />
                </BarChart>
              </ChartWrapper>
            </div>

            <div className="bg-[#111722] p-6 rounded-xl border border-slate-800/90 overflow-hidden flex flex-col">
              <h2 className="font-bold text-sm uppercase tracking-wider text-slate-200 mb-5 border-b border-slate-800 pb-3">
                Análise de Segmentação: Curva ABC (T10)
              </h2>
              <div className="flex-1 overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="bg-[#0b0f17] text-slate-400 text-[10px] uppercase font-bold tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Cliente</th>
                      <th className="px-4 py-3 text-right">Faturamento</th>
                      <th className="px-4 py-3 text-right">Acumulado</th>
                      <th className="px-4 py-3 text-center">Classe</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono tabular-nums">
                    {t10Metrics.curvaABC.map((c, idx) => (
                      <tr key={idx} className="hover:bg-slate-800/35">
                        <td className="px-4 py-3 font-sans font-semibold text-xs text-white">{c.name}</td>
                        <td className="px-4 py-3 text-right text-emerald-400 text-xs">
                          {formatBRL(c.value)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs">{c.perc.toFixed(1)}%</td>
                        <td className="px-4 py-3 text-center font-sans">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              c.classe === 'A'
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-900'
                                : c.classe === 'B'
                                ? 'bg-amber-950 text-amber-400 border border-amber-900'
                                : 'bg-slate-800 text-slate-400 border border-slate-700'
                            }`}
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
        </div>
      )}

      {/* TAB 4: ANÁLISE TRIMESTRAL */}
      {activeTab === 'ANÁLISE TRIMESTRAL' && (
        <QuarterlyForecastEngine
          metas={metas}
          quarterlyHistory={quarterlyHistory}
          selectedYear={Number(selectedYear) || 2026}
        />
      )}

      {/* TAB 5: GESTÃO TOP 20 */}
      {activeTab === 'GESTÃO TOP 20' && (
        <Top20Manager
          gestaoTop20={gestaoTop20}
          onRestoreBase={handleRestoreTop20}
          teamMeasures={teamMeasures}
          quarterlyForecast={quarterlyForecast}
          selectedYear={selectedYear}
        />
      )}

      {/* TAB 6: ANÁLISE YOY */}
      {activeTab === 'ANÁLISE YOY' && (
        <YoYComparison metas={metas} />
      )}

      {/* TAB 7: BANCO DE DADOS (PLANILHAS) */}
      {activeTab === 'BANCO DE DADOS (PLANILHAS)' && (
        <DatabaseManager
          vendedoresConfig={vendedoresConfig}
          setVendedoresConfig={setVendedoresConfig}
          metas={metas}
          setMetas={setMetas}
          vendedorData={vendedorData}
          setVendedorData={setVendedorData}
          custos={custos}
          setCustos={setCustos}
          quarterlyHistory={quarterlyHistory}
          setQuarterlyHistory={setQuarterlyHistory}
          gestaoTop20={gestaoTop20}
          setGestaoTop20={setGestaoTop20}
          handleSave={handleSave}
          onResetAll={handleResetAll}
          lastSavedAt={lastSavedAt}
        />
      )}
      </main>
    </div>
  );
};

export default App;
