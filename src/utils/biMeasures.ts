/**
 * SK-G INDUSTRIAL INTELLIGENCE - CAMADA SEMÂNTICA & MOTOR DE MEDIDAS (BI MEASURES)
 * Equivalente a um modelo relacional / DAX do Power BI.
 * Centraliza parsing monetário pt-BR, cálculos dinâmicos, auditoria de integridade e exportações.
 */

import { OFFICIAL_YOY_DATA } from '../data';
import {
  CustoLogisticaRow,
  GestaoTop20Data,
  MetaMensalRow,
  QuarterlyData,
  VendedorConfigItem,
  VendedorLancamentoRow,
} from '../../types';

export const parseMoney = (val: unknown): number => {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  if (typeof val !== 'string') return 0;

  let cleaned = val.trim();
  if (!cleaned) return 0;

  // Remove símbolo de moeda e espaços
  cleaned = cleaned.replace(/[R$\s\u00A0]/g, '');
  if (!cleaned) return 0;

  // Se possuir vírgula, assume formato pt-BR (ex: 1.234,56 ou -1234,56)
  if (cleaned.includes(',')) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    // Formato pt-BR de milhar sem decimais (ex: 1.500 ou 1.200.000)
    cleaned = cleaned.replace(/\./g, '');
  }

  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const formatBRL = (value: number | undefined | null): string => {
  const val = parseMoney(value);
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
};

export const formatPercent = (value: number | undefined | null, decimals = 1): string => {
  const val = Number.isFinite(Number(value)) ? Number(value) : 0;
  return `${val.toFixed(decimals)}%`;
};

export const formatCompactBRL = (value: number | undefined | null): string => {
  const val = parseMoney(value);
  if (Math.abs(val) >= 1_000_000) {
    return `R$ ${(val / 1_000_000).toFixed(2).replace('.', ',')}M`;
  }
  if (Math.abs(val) >= 1_000) {
    return `R$ ${(val / 1_000).toFixed(1).replace('.', ',')}k`;
  }
  return formatBRL(val);
};

// ---------------------------------------------------------------------------
// 1. FATURAMENTO, CUSTOS E RENTABILIDADE (ABA FATURAMENTO E CUSTOS)
// ---------------------------------------------------------------------------
export interface RentabilidadeMesRow {
  mes: string;
  faturamento: number;
  custoGeral: number;
  lucro: number;
  margem: number;
}

export interface FaturamentoECustosSummary {
  selectedYear: string;
  faturamentoTotalAno: number;
  metaTotalAno: number;
  atingimentoAno: number;
  metaAnualCamozzi: number;
  custoTotalCamozzi: number;
  custoTotalOutrosFornecedores: number;
  custoTotalMateriaPrimaReal: number;
  custoTotalLogistica: number;
  custoTotalGeral: number;
  percCamozziGlobal: number;
  saldoCamozzi: number;
  faturamentoVsCustoData: RentabilidadeMesRow[];
  avgMargin: number;
  totalLucro: number;
  bestMonth: { mes: string; margem: number };
  highestCostMonth: { mes: string; custoGeral: number };
}

export const calculateFaturamentoECustosSummary = (
  metas: MetaMensalRow[],
  custos: CustoLogisticaRow[],
  selectedYear: string = '2026'
): FaturamentoECustosSummary => {
  const safeMetas = metas || [];
  const safeCustos = custos || [];
  const yearKey = `r${selectedYear}`;

  const faturamentoTotalAno = safeMetas.reduce(
    (acc, m) => acc + parseMoney(m[yearKey] !== undefined ? m[yearKey] : m.r2026),
    0
  );
  const metaTotalAno = safeMetas.reduce((acc, m) => acc + parseMoney(m.meta), 0);
  const atingimentoAno = metaTotalAno > 0 ? (faturamentoTotalAno / metaTotalAno) * 100 : 0;

  const metaAnualCamozzi = safeCustos.reduce((acc, c) => acc + parseMoney(c.metaCamozzi), 0);
  const custoTotalCamozzi = safeCustos.reduce((acc, c) => acc + parseMoney(c.Camozzi), 0);
  const custoTotalOutrosFornecedores = safeCustos.reduce(
    (acc, c) => acc + parseMoney(c['Outros Fornecedores']),
    0
  );
  const custoTotalLogistica = safeCustos.reduce(
    (acc, c) =>
      acc + parseMoney(c.zmExpress) + parseMoney(c.tercExpress) + parseMoney(c.correios),
    0
  );
  const custoTotalMateriaPrimaReal = custoTotalCamozzi + custoTotalOutrosFornecedores;
  const custoTotalGeral = custoTotalMateriaPrimaReal + custoTotalLogistica;
  const percCamozziGlobal = metaAnualCamozzi > 0 ? (custoTotalCamozzi / metaAnualCamozzi) * 100 : 0;
  const saldoCamozzi = custoTotalCamozzi - metaAnualCamozzi;

  const faturamentoVsCustoData: RentabilidadeMesRow[] = safeMetas.map((item, idx) => {
    const monthName = String(item.month || (item as any).mes || `M${idx + 1}`);
    const faturamento = parseMoney(item[yearKey] !== undefined ? item[yearKey] : item.r2026);
    const c = safeCustos[idx] || ({} as CustoLogisticaRow);
    const custoGeral =
      parseMoney(c.Camozzi) +
      parseMoney(c['Outros Fornecedores']) +
      parseMoney(c.zmExpress) +
      parseMoney(c.tercExpress) +
      parseMoney(c.correios);
    const lucro = faturamento - custoGeral;
    const margem = faturamento > 0 ? (lucro / faturamento) * 100 : 0;

    return {
      mes: monthName,
      faturamento,
      custoGeral,
      lucro,
      margem: parseFloat(margem.toFixed(1)),
    };
  });

  let sumMargin = 0;
  let sumFaturamento = 0;
  let sumCustoGeral = 0;
  let best = { mes: '-', margem: -Infinity };
  let highestCost = { mes: '-', custoGeral: 0 };
  let validMonthsCount = 0;

  faturamentoVsCustoData.forEach((d) => {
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

  return {
    selectedYear,
    faturamentoTotalAno,
    metaTotalAno,
    atingimentoAno,
    metaAnualCamozzi,
    custoTotalCamozzi,
    custoTotalOutrosFornecedores,
    custoTotalMateriaPrimaReal,
    custoTotalLogistica,
    custoTotalGeral,
    percCamozziGlobal,
    saldoCamozzi,
    faturamentoVsCustoData,
    avgMargin: validMonthsCount > 0 ? sumMargin / validMonthsCount : 0,
    totalLucro: sumFaturamento - sumCustoGeral,
    bestMonth: best.mes !== '-' ? best : { mes: 'Sem dados', margem: 0 },
    highestCostMonth: highestCost.mes !== '-' ? highestCost : { mes: 'Sem dados', custoGeral: 0 },
  };
};

// ---------------------------------------------------------------------------
// 2. PERFORMANCE REAL DO SYLLAS (CONSOLIDAÇÃO SYLLAS + SK-G) & EQUIPE
// ---------------------------------------------------------------------------
export interface SyllasConsolidatedMetrics {
  realizadoSyllas: number;
  realizadoSKG: number;
  realizadoConsolidado: number;
  metaSyllas: number;
  metaSKG: number;
  metaConsolidada: number;
  atingimentoReal: number;
  atingimentoDireto: number;
  gapConsolidado: number; // meta - realizado (negativo significa superação)
  saldoConsolidado: number; // realizado - meta
  status: 'SUPERAÇÃO' | 'EM LINHA' | 'ATENÇÃO' | 'DÉFICIT';
  statusColor: string;
  shareSyllas: number;
  shareSKG: number;
  ticketMedioMensal: number;
  mesesComLancamento: number;
  monthlyBreakdown: Array<{
    month: string;
    syllas: number;
    skg: number;
    total: number;
    metaMensal: number;
    atingimentoMensal: number;
  }>;
}

export const calculateSyllasConsolidated = (
  vendedorData: VendedorLancamentoRow[],
  vendedoresConfig: VendedorConfigItem[],
  metas: MetaMensalRow[]
): SyllasConsolidatedMetrics => {
  const safeConfig = vendedoresConfig || [];
  const safeMetas = metas || [];
  const safeVendedorData = vendedorData || [];

  const syllasConfig = safeConfig.find((v) => v.id === 'Syllas') || { meta: 1389500 };
  const skgConfig = safeConfig.find((v) => v.id === 'SKG') || { meta: 0 };

  const metaSyllas = parseMoney(syllasConfig.meta);
  const metaSKG = parseMoney(skgConfig.meta);
  const metaConsolidada = metaSyllas + metaSKG;

  const totalMetaEmpresa =
    safeConfig.reduce((acc, v) => acc + parseMoney(v.meta), 0) || 1;
  const shareConsolidado = metaConsolidada / totalMetaEmpresa;

  let realizadoSyllas = 0;
  let realizadoSKG = 0;
  let mesesComLancamento = 0;

  const monthlyBreakdown = safeVendedorData.map((row, idx) => {
    const syllasVal = parseMoney(row.Syllas);
    const skgVal = parseMoney(row.SKG);
    const totalRow = syllasVal + skgVal;

    realizadoSyllas += syllasVal;
    realizadoSKG += skgVal;
    if (totalRow > 0) {
      mesesComLancamento += 1;
    }

    const metaMesTotal = parseMoney(safeMetas[idx]?.meta);
    const metaMensalConsolidada = metaMesTotal * shareConsolidado;
    const atingimentoMensal =
      metaMensalConsolidada > 0 ? (totalRow / metaMensalConsolidada) * 100 : 0;

    return {
      month: row.month || safeMetas[idx]?.month || `Mês ${idx + 1}`,
      syllas: syllasVal,
      skg: skgVal,
      total: totalRow,
      metaMensal: metaMensalConsolidada,
      atingimentoMensal,
    };
  });

  const realizadoConsolidado = realizadoSyllas + realizadoSKG;
  const atingimentoReal =
    metaConsolidada > 0 ? (realizadoConsolidado / metaConsolidada) * 100 : 0;
  const atingimentoDireto = metaSyllas > 0 ? (realizadoSyllas / metaSyllas) * 100 : 0;
  const gapConsolidado = metaConsolidada - realizadoConsolidado;
  const saldoConsolidado = realizadoConsolidado - metaConsolidada;

  const shareSyllas =
    realizadoConsolidado > 0 ? (realizadoSyllas / realizadoConsolidado) * 100 : 0;
  const shareSKG =
    realizadoConsolidado > 0 ? (realizadoSKG / realizadoConsolidado) * 100 : 0;
  const ticketMedioMensal =
    mesesComLancamento > 0 ? realizadoConsolidado / mesesComLancamento : 0;

  let status: 'SUPERAÇÃO' | 'EM LINHA' | 'ATENÇÃO' | 'DÉFICIT' = 'DÉFICIT';
  let statusColor = '#ef4444';

  if (atingimentoReal >= 100) {
    status = 'SUPERAÇÃO';
    statusColor = '#10b981';
  } else if (atingimentoReal >= 85) {
    status = 'EM LINHA';
    statusColor = '#3b82f6';
  } else if (atingimentoReal >= 60) {
    status = 'ATENÇÃO';
    statusColor = '#f59e0b';
  }

  return {
    realizadoSyllas,
    realizadoSKG,
    realizadoConsolidado,
    metaSyllas,
    metaSKG,
    metaConsolidada,
    atingimentoReal,
    atingimentoDireto,
    gapConsolidado,
    saldoConsolidado,
    status,
    statusColor,
    shareSyllas,
    shareSKG,
    ticketMedioMensal,
    mesesComLancamento,
    monthlyBreakdown,
  };
};

export interface SellerCardMeasure {
  id: string;
  label: string;
  color: string;
  isSKG: boolean;
  isSyllas: boolean;
  realizadoTotal: number;
  metaAnual: number;
  atingimento: number;
  gap: number;
  shareEmpresa: number;
  statusLabel: string;
  monthlyChartData: Array<{
    month: string;
    real: number;
    target: number;
  }>;
}

export interface TeamSalesMeasures {
  syllasConsolidated: SyllasConsolidatedMetrics;
  sellers: SellerCardMeasure[];
  teamTotals: {
    totalRealizado: number;
    totalMetaAnual: number;
    atingimentoGeral: number;
    gapGeral: number;
  };
}

export const calculateTeamSalesMeasures = (
  vendedorData: VendedorLancamentoRow[],
  vendedoresConfig: VendedorConfigItem[],
  metas: MetaMensalRow[]
): TeamSalesMeasures => {
  const safeConfig = vendedoresConfig || [];
  const safeData = vendedorData || [];
  const safeMetas = metas || [];

  const syllasConsolidated = calculateSyllasConsolidated(safeData, safeConfig, safeMetas);
  const totalMetaConfig = safeConfig.reduce((acc, s) => acc + parseMoney(s.meta), 0);
  const totalRealizadoGeral = safeData.reduce(
    (acc, row) =>
      acc +
      safeConfig.reduce((rowSum, seller) => rowSum + parseMoney(row[seller.id]), 0),
    0
  );
  const totalMetaEmpresa = safeMetas.reduce((acc, m) => acc + parseMoney(m.meta), 0);

  const sellers: SellerCardMeasure[] = safeConfig.map((s) => {
    const isSKG = s.id === 'SKG';
    const isSyllas = s.id === 'Syllas';
    const metaAnual = parseMoney(s.meta);
    const realizadoTotal = safeData.reduce((acc, m) => acc + parseMoney(m[s.id]), 0);
    const atingimento = metaAnual > 0 ? (realizadoTotal / metaAnual) * 100 : 0;
    const shareEmpresa = totalRealizadoGeral > 0 ? (realizadoTotal / totalRealizadoGeral) * 100 : 0;

    const shareMeta = totalMetaConfig > 0 ? metaAnual / totalMetaConfig : 0;
    const monthlyChartData = safeData.map((m, idx) => ({
      month: m.month || safeMetas[idx]?.month || `M${idx + 1}`,
      real: parseMoney(m[s.id]),
      target: isSKG && metaAnual === 0 ? 0 : parseMoney(safeMetas[idx]?.meta) * shareMeta,
    }));

    let statusLabel = 'Atenção';
    if (isSKG && metaAnual === 0) {
      statusLabel = 'Funil Loja';
    } else if (atingimento >= 100) {
      statusLabel = 'Superado';
    } else if (atingimento >= 70) {
      statusLabel = 'Em Linha';
    } else {
      statusLabel = 'Déficit';
    }

    return {
      id: s.id,
      label: s.label,
      color: s.color || '#3b82f6',
      isSKG,
      isSyllas,
      realizadoTotal,
      metaAnual,
      atingimento,
      gap: metaAnual - realizadoTotal,
      shareEmpresa,
      statusLabel,
      monthlyChartData,
    };
  });

  const atingimentoGeral =
    totalMetaEmpresa > 0 ? (totalRealizadoGeral / totalMetaEmpresa) * 100 : 0;

  return {
    syllasConsolidated,
    sellers,
    teamTotals: {
      totalRealizado: totalRealizadoGeral,
      totalMetaAnual: totalMetaEmpresa,
      atingimentoGeral,
      gapGeral: totalMetaEmpresa - totalRealizadoGeral,
    },
  };
};

// ---------------------------------------------------------------------------
// 3. GESTÃO TOP 20 COMPLETA (TODOS OS 20+ CLIENTES, SEM CORTE EM 10)
// ---------------------------------------------------------------------------
export type Top20SortOption = 'ranking' | '2026' | '2025' | '2024' | 'acumulado' | 'nome';

export interface Top20EnrichedClient {
  id: number;
  nome: string;
  cidade: string;
  cluster: string;
  relevancia: string;
  history: { [year: string]: number };
  val2022: number;
  val2023: number;
  val2024: number;
  val2025: number;
  acumuladoHistorico: number;
  picoHistorico: number;
  yoy25vs24: number;
  projection2026: number;
  projection2027: number;
  projection2028: number;
  shareTotal2025: number;
  shareTotal2026: number;
  rank2026: number;
  rank2025: number;
  relevanciaBadgeColor: string;
  x?: number;
  y?: number;
}

export interface Top20TotalsBlock {
  total2022: number;
  total2023: number;
  total2024: number;
  total2025: number;
  totalProj2026: number;
  totalProj2027: number;
  totalProj2028: number;
  picoHistoricoTotal: number;
  acumuladoHistoricoTotal: number;
}

export interface Top20Summary extends Top20TotalsBlock {
  clients: Top20EnrichedClient[];
  filteredTotals: Top20TotalsBlock;
  availableClusters: string[];
  metaAnual2026: number;
  gapMeta2026: number;
  custoOportunidadeMensal: number;
  custoOperacionalFixo: number;
  contasEmAlerta: number;
  contasEmExpansao: number;
  totalBaseCount: number;
}

const computeTop20TotalsBlock = (list: Top20EnrichedClient[]): Top20TotalsBlock => ({
  total2022: list.reduce((acc, c) => acc + c.val2022, 0),
  total2023: list.reduce((acc, c) => acc + c.val2023, 0),
  total2024: list.reduce((acc, c) => acc + c.val2024, 0),
  total2025: list.reduce((acc, c) => acc + c.val2025, 0),
  totalProj2026: list.reduce((acc, c) => acc + c.projection2026, 0),
  totalProj2027: list.reduce((acc, c) => acc + c.projection2027, 0),
  totalProj2028: list.reduce((acc, c) => acc + c.projection2028, 0),
  picoHistoricoTotal: list.reduce((acc, c) => acc + c.picoHistorico, 0),
  acumuladoHistoricoTotal: list.reduce((acc, c) => acc + c.acumuladoHistorico, 0),
});

export const calculateTop20Analytics = (
  gestaoTop20: GestaoTop20Data | any,
  sortBy: Top20SortOption = 'ranking',
  filterCluster: string = 'TODOS',
  searchTerm: string = ''
): Top20Summary => {
  const rawClients: any[] = gestaoTop20?.clientes || [];

  const sum2025 =
    rawClients.reduce(
      (acc, c) => acc + parseMoney(c.history?.['2025'] ?? c.history?.[2025]),
      0
    ) || 1;
  const sumProj2026 =
    rawClients.reduce((acc, c) => acc + parseMoney(c.projection2026), 0) || 1;

  const enriched: Top20EnrichedClient[] = rawClients.map((c: any) => {
    const val2022 = parseMoney(c.history?.['2022'] ?? c.history?.[2022]);
    const val2023 = parseMoney(c.history?.['2023'] ?? c.history?.[2023]);
    const val2024 = parseMoney(c.history?.['2024'] ?? c.history?.[2024]);
    const val2025 = parseMoney(c.history?.['2025'] ?? c.history?.[2025]);
    const acumuladoHistorico = val2022 + val2023 + val2024 + val2025;
    const picoHistorico = Math.max(val2022, val2023, val2024, val2025);
    const yoy25vs24 =
      val2024 > 0 ? ((val2025 - val2024) / val2024) * 100 : val2025 > 0 ? 100 : 0;

    const projection2026 = parseMoney(c.projection2026);
    const projection2027 = parseMoney(c.projection2027);
    const projection2028 = parseMoney(c.projection2028);

    const shareTotal2025 = (val2025 / sum2025) * 100;
    const shareTotal2026 = (projection2026 / sumProj2026) * 100;

    const relevancia = c.relevancia || 'ESTABILIDADE';
    let relevanciaBadgeColor = 'bg-gray-800 text-gray-300 border-gray-700';
    if (relevancia.includes('EXPANSÃO')) {
      relevanciaBadgeColor = 'bg-emerald-950/60 text-emerald-400 border-emerald-800';
    } else if (relevancia.includes('RECUPERAÇÃO')) {
      relevanciaBadgeColor = 'bg-blue-950/60 text-blue-400 border-blue-800';
    } else if (
      relevancia.includes('RECUO') ||
      relevancia.includes('OCIOSIDADE') ||
      relevancia.includes('ALERTA')
    ) {
      relevanciaBadgeColor = 'bg-red-950/60 text-red-400 border-red-800';
    } else if (relevancia.includes('ESTABILIDADE')) {
      relevanciaBadgeColor = 'bg-amber-950/60 text-amber-400 border-amber-800';
    }

    return {
      id: Number(c.id) || 0,
      nome: c.nome || 'Cliente Sem Nome',
      cidade: c.cidade || '',
      cluster: c.cluster || 'Geral',
      relevancia,
      relevanciaBadgeColor,
      history: c.history || {},
      val2022,
      val2023,
      val2024,
      val2025,
      acumuladoHistorico,
      picoHistorico,
      yoy25vs24,
      projection2026,
      projection2027,
      projection2028,
      shareTotal2025,
      shareTotal2026,
      rank2026: 0,
      rank2025: 0,
      x: c.x,
      y: c.y,
    };
  });

  const byProj2026 = [...enriched].sort((a, b) => b.projection2026 - a.projection2026);
  byProj2026.forEach((c, idx) => {
    c.rank2026 = idx + 1;
  });

  const byVal2025 = [...enriched].sort((a, b) => b.val2025 - a.val2025);
  byVal2025.forEach((c, idx) => {
    c.rank2025 = idx + 1;
  });

  const availableClusters = [
    'TODOS',
    ...Array.from(new Set(enriched.map((c) => c.cluster).filter(Boolean))),
  ];

  let filtered = [...enriched];
  if (filterCluster && filterCluster !== 'TODOS') {
    filtered = filtered.filter((c) => c.cluster === filterCluster);
  }
  if (searchTerm.trim()) {
    const term = searchTerm.toLowerCase().trim();
    filtered = filtered.filter(
      (c) =>
        c.nome.toLowerCase().includes(term) ||
        c.cidade.toLowerCase().includes(term) ||
        String(c.id).includes(term)
    );
  }

  filtered.sort((a, b) => {
    switch (sortBy) {
      case 'ranking':
      case '2026':
        return b.projection2026 - a.projection2026;
      case '2025':
        return b.val2025 - a.val2025;
      case '2024':
        return b.val2024 - a.val2024;
      case 'acumulado':
        return b.acumuladoHistorico - a.acumuladoHistorico;
      case 'nome':
        return a.nome.localeCompare(b.nome);
      default:
        return b.projection2026 - a.projection2026;
    }
  });

  const globalTotals = computeTop20TotalsBlock(enriched);
  const filteredTotals = computeTop20TotalsBlock(filtered);

  const metaAnual2026 = parseMoney(gestaoTop20?.indicadores?.meta_anual_2026) || 2180000;
  const gapMeta2026 = Math.max(0, metaAnual2026 - globalTotals.totalProj2026);
  const custoOportunidadeMensal =
    parseMoney(gestaoTop20?.indicadores?.custo_oportunidade_mensal) || 471681;
  const custoOperacionalFixo =
    parseMoney(gestaoTop20?.indicadores?.custo_operacional_fixo_2026) || 150383;

  const contasEmAlerta = enriched.filter(
    (c) => c.relevancia.includes('ALERTA') || c.relevancia.includes('RECUO')
  ).length;
  const contasEmExpansao = enriched.filter(
    (c) => c.relevancia.includes('EXPANSÃO') || c.relevancia.includes('RECUPERAÇÃO')
  ).length;

  return {
    clients: filtered,
    ...globalTotals,
    filteredTotals,
    availableClusters,
    metaAnual2026,
    gapMeta2026,
    custoOportunidadeMensal,
    custoOperacionalFixo,
    contasEmAlerta,
    contasEmExpansao,
    totalBaseCount: enriched.length,
  };
};

// ---------------------------------------------------------------------------
// 3B. DASHBOARD T10 (TOP 10 EVOLUTIVO & CURVA ABC)
// ---------------------------------------------------------------------------
export interface T10DashboardMetrics {
  t10Clients: any[];
  evolutionDataT10: Array<{ year: string; total: number }>;
  currentVal: number;
  prevVal: number;
  yoyGrowth: number;
  isNegative: boolean;
  t10Ranking: Array<{ name: string; shortName: string; value: number; prevValue: number }>;
  curvaABC: Array<{ name: string; shortName: string; value: number; prevValue: number; classe: string; perc: number }>;
}

export const calculateT10Dashboard = (
  gestaoTop20: GestaoTop20Data | any,
  selectedClientT10: string,
  selectedYear: string
): T10DashboardMetrics => {
  const t10Clients = (gestaoTop20?.clientes || []).slice(0, 10);
  const years = [2022, 2023, 2024, 2025, 2026, 2027, 2028];

  const getValForYear = (c: any, yr: number) => {
    if (yr <= 2025) return parseMoney(c?.history?.[yr] ?? c?.history?.[String(yr)]);
    return parseMoney(c?.[`projection${yr}`]);
  };

  const evolutionDataT10 = years.map((year) => {
    let value = 0;
    if (selectedClientT10 === 'Consolidado T10') {
      value = t10Clients.reduce((acc: number, c: any) => acc + getValForYear(c, year), 0);
    } else {
      const c = t10Clients.find((cli: any) => cli.nome === selectedClientT10);
      if (c) {
        value = getValForYear(c, year);
      }
    }
    return { year: String(year), total: value };
  });

  const yrNum = Number(selectedYear) || 2026;
  const currentVal = evolutionDataT10.find((y) => y.year === String(yrNum))?.total || 0;
  const prevVal = evolutionDataT10.find((y) => y.year === String(yrNum - 1))?.total || 0;
  const yoyGrowth = prevVal > 0 ? ((currentVal / prevVal) - 1) * 100 : 0;
  const isNegative = yoyGrowth < 0;

  const t10Ranking = [...t10Clients]
    .map((c: any) => ({
      name: c.nome,
      shortName: String(c.nome || '').split(' ').slice(0, 2).join(' '),
      value: getValForYear(c, yrNum),
      prevValue: getValForYear(c, yrNum - 1),
    }))
    .sort((a, b) => b.value - a.value);

  const totalT10 = t10Ranking.reduce((acc, c) => acc + c.value, 0) || 1;
  let acum = 0;
  const curvaABC = t10Ranking.map((c) => {
    acum += c.value;
    const perc = (acum / totalT10) * 100;
    let classe = 'C';
    if (perc <= 70) classe = 'A';
    else if (perc <= 90) classe = 'B';
    return { ...c, classe, perc };
  });

  return {
    t10Clients,
    evolutionDataT10,
    currentVal,
    prevVal,
    yoyGrowth,
    isNegative,
    t10Ranking,
    curvaABC,
  };
};

// ---------------------------------------------------------------------------
// 4. ANÁLISE TRIMESTRAL E PREVISÃO DE FECHAMENTO (2026) 100% DINÂMICA
// ---------------------------------------------------------------------------
export interface QuarterDetail {
  trimestre: '1º' | '2º' | '3º' | '4º';
  nome: string;
  meses: string[];
  mesesLancados: number;
  isCompleto: boolean;
  realizado: number;
  meta: number;
  projetado: number; // padrão (sazonal)
  projetadoSazonal: number;
  projetadoRunRate: number;
  atingimentoReal: number;
  atingimentoProjetado: number;
  atingimentoProjetadoSazonal: number;
  atingimentoProjetadoRunRate: number;
  desvioReal: number; // realizado - meta
  desvio: number; // projetado - meta (sazonal)
  desvioSazonal: number;
  desvioRunRate: number;
  status: 'META ATINGIDA' | 'ATENÇÃO' | 'DÉFICIT / RISCO';
  statusColor: string;
  statusRunRate: 'META ATINGIDA' | 'ATENÇÃO' | 'DÉFICIT / RISCO';
  statusColorRunRate: string;
  historicoShare: number;
}

export interface QuarterlyForecastResult {
  currentYear: number;
  metaAnual: number;
  totalRealizadoAno: number;
  mesesLancadosTotal: number;
  mediaMensalRealizada: number;
  mesesRestantes: number;
  previsaoFechamentoDinamica: number;
  previsaoFechamentoRunRate: number;
  previsaoFechamentoSazonal: number;
  gapPrevisaoMeta: number;
  saldoPrevisaoMeta: number;
  gapRunRateMeta: number;
  saldoRunRateMeta: number;
  statusGeral: 'META ATINGIDA' | 'ATENÇÃO' | 'DÉFICIT (RISCO)';
  statusColor: string;
  statusGeralRunRate: 'META ATINGIDA' | 'ATENÇÃO' | 'DÉFICIT (RISCO)';
  statusColorRunRate: string;
  quarters: QuarterDetail[];
  diagnosticoTexto: string;
  diagnosticoTextoRunRate: string;
  sharesTrimestrais: Record<'1º' | '2º' | '3º' | '4º', number>;
  avgTrimestralHistorica: Record<'1º' | '2º' | '3º' | '4º', number>;
}

const getQuarterStatus = (atingimento: number): { status: 'META ATINGIDA' | 'ATENÇÃO' | 'DÉFICIT / RISCO'; color: string } => {
  if (atingimento >= 100) return { status: 'META ATINGIDA', color: '#10b981' };
  if (atingimento >= 85) return { status: 'ATENÇÃO', color: '#f59e0b' };
  return { status: 'DÉFICIT / RISCO', color: '#ef4444' };
};

const getAnnualStatus = (
  previsao: number,
  metaAnual: number
): { status: 'META ATINGIDA' | 'ATENÇÃO' | 'DÉFICIT (RISCO)'; color: string } => {
  if (previsao >= metaAnual && metaAnual > 0) return { status: 'META ATINGIDA', color: '#10b981' };
  if (previsao >= metaAnual * 0.88 && metaAnual > 0) return { status: 'ATENÇÃO', color: '#f59e0b' };
  return { status: 'DÉFICIT (RISCO)', color: '#ef4444' };
};

export const calculateQuarterlyForecast = (
  metas: MetaMensalRow[],
  quarterlyHistory: QuarterlyData[],
  selectedYear: number = 2026
): QuarterlyForecastResult => {
  const safeMetas = metas || [];
  const metaAnual =
    safeMetas.reduce((acc, m) => acc + parseMoney(m.meta), 0) || 2180000;

  // 1. Sazonalidade histórica consolidada (2022–2025)
  const histYears = [2022, 2023, 2024, 2025];
  let sumHistTotal = 0;
  const sumHistQ: Record<'1º' | '2º' | '3º' | '4º', number> = {
    '1º': 0,
    '2º': 0,
    '3º': 0,
    '4º': 0,
  };

  (quarterlyHistory || []).forEach((d) => {
    if (histYears.includes(Number(d.ano))) {
      const f = parseMoney(d.faturamento);
      sumHistTotal += f;
      if (sumHistQ[d.trimestre] !== undefined) {
        sumHistQ[d.trimestre] += f;
      }
    }
  });

  const sharesTrimestrais: Record<'1º' | '2º' | '3º' | '4º', number> = {
    '1º': sumHistTotal > 0 ? sumHistQ['1º'] / sumHistTotal : 0.25,
    '2º': sumHistTotal > 0 ? sumHistQ['2º'] / sumHistTotal : 0.25,
    '3º': sumHistTotal > 0 ? sumHistQ['3º'] / sumHistTotal : 0.25,
    '4º': sumHistTotal > 0 ? sumHistQ['4º'] / sumHistTotal : 0.25,
  };

  const avgTrimestralHistorica: Record<'1º' | '2º' | '3º' | '4º', number> = {
    '1º': sumHistQ['1º'] / histYears.length,
    '2º': sumHistQ['2º'] / histYears.length,
    '3º': sumHistQ['3º'] / histYears.length,
    '4º': sumHistQ['4º'] / histYears.length,
  };

  // 2. Meses reais lançados para o ano selecionado
  let totalRealizadoAno = 0;
  let mesesLancadosTotal = 0;
  const monthValues: number[] = [];
  const monthTargets: number[] = [];

  safeMetas.forEach((m, idx) => {
    const rawVal = m[`r${selectedYear}`] !== undefined ? m[`r${selectedYear}`] : m.r2026;
    const val = parseMoney(rawVal);
    const tgt = parseMoney(m.meta);
    monthValues[idx] = val;
    monthTargets[idx] = tgt;
    if (val > 0) {
      totalRealizadoAno += val;
      mesesLancadosTotal += 1;
    }
  });

  const mediaMensalRealizada =
    mesesLancadosTotal > 0 ? totalRealizadoAno / mesesLancadosTotal : 0;
  const mesesRestantes = Math.max(0, 12 - mesesLancadosTotal);

  const quarterDefinitions: Array<{
    trimestre: '1º' | '2º' | '3º' | '4º';
    nome: string;
    indices: number[];
  }> = [
    { trimestre: '1º', nome: '1º Trimestre (Jan-Mar)', indices: [0, 1, 2] },
    { trimestre: '2º', nome: '2º Trimestre (Abr-Jun)', indices: [3, 4, 5] },
    { trimestre: '3º', nome: '3º Trimestre (Jul-Set)', indices: [6, 7, 8] },
    { trimestre: '4º', nome: '4º Trimestre (Out-Dez)', indices: [9, 10, 11] },
  ];

  // 3. Calcular fração sazonal histórica já realizada no ano
  let sumFilledHistoricalShare = 0;
  const preliminaryQuarters = quarterDefinitions.map((qd) => {
    const meses = qd.indices.map((i) => safeMetas[i]?.month || `M${i + 1}`);
    let realizadoQ = 0;
    let metaQ = 0;
    let mesesLancadosQ = 0;

    qd.indices.forEach((i) => {
      const v = monthValues[i] || 0;
      const t = monthTargets[i] || 0;
      realizadoQ += v;
      metaQ += t;
      if (v > 0) mesesLancadosQ += 1;
    });

    const shareQ = sharesTrimestrais[qd.trimestre] || 0.25;
    if (mesesLancadosQ > 0) {
      sumFilledHistoricalShare += shareQ * (mesesLancadosQ / 3);
    }

    return {
      ...qd,
      meses,
      realizadoQ,
      metaQ,
      mesesLancadosQ,
      mesesFaltantesQ: 3 - mesesLancadosQ,
      isCompleto: mesesLancadosQ === 3,
      shareQ,
    };
  });

  // 4. Modelos de Previsão Anual
  // Modelo Run-Rate Linear: Realizado + (Média Mensal * Meses Restantes)
  const previsaoFechamentoRunRate =
    totalRealizadoAno + mesesRestantes * mediaMensalRealizada;

  // Modelo Sazonal Ponderado: Realizado / Fração Sazonal Histórica Cumprida
  const previsaoFechamentoSazonal =
    sumFilledHistoricalShare > 0
      ? totalRealizadoAno / sumFilledHistoricalShare
      : previsaoFechamentoRunRate;

  // 5. Detalhamento por Trimestre para ambos os modelos
  const quarters: QuarterDetail[] = preliminaryQuarters.map((pq) => {
    const projetadoRunRate = pq.isCompleto
      ? pq.realizadoQ
      : pq.realizadoQ + pq.mesesFaltantesQ * mediaMensalRealizada;

    const projetadoSazonal = pq.isCompleto
      ? pq.realizadoQ
      : pq.realizadoQ + (previsaoFechamentoSazonal * pq.shareQ * pq.mesesFaltantesQ) / 3;

    const atingimentoReal = pq.metaQ > 0 ? (pq.realizadoQ / pq.metaQ) * 100 : 0;
    const atingimentoProjetadoSazonal =
      pq.metaQ > 0 ? (projetadoSazonal / pq.metaQ) * 100 : 0;
    const atingimentoProjetadoRunRate =
      pq.metaQ > 0 ? (projetadoRunRate / pq.metaQ) * 100 : 0;

    const desvioReal = pq.realizadoQ - pq.metaQ;
    const desvioSazonal = projetadoSazonal - pq.metaQ;
    const desvioRunRate = projetadoRunRate - pq.metaQ;

    const stSaz = getQuarterStatus(atingimentoProjetadoSazonal);
    const stRun = getQuarterStatus(atingimentoProjetadoRunRate);

    return {
      trimestre: pq.trimestre,
      nome: pq.nome,
      meses: pq.meses,
      mesesLancados: pq.mesesLancadosQ,
      isCompleto: pq.isCompleto,
      realizado: pq.realizadoQ,
      meta: pq.metaQ,
      projetado: projetadoSazonal,
      projetadoSazonal,
      projetadoRunRate,
      atingimentoReal,
      atingimentoProjetado: atingimentoProjetadoSazonal,
      atingimentoProjetadoSazonal,
      atingimentoProjetadoRunRate,
      desvioReal,
      desvio: desvioSazonal,
      desvioSazonal,
      desvioRunRate,
      status: stSaz.status,
      statusColor: stSaz.color,
      statusRunRate: stRun.status,
      statusColorRunRate: stRun.color,
      historicoShare: pq.shareQ,
    };
  });

  const previsaoFechamentoDinamica = previsaoFechamentoSazonal;
  const gapPrevisaoMeta = Math.max(0, metaAnual - previsaoFechamentoDinamica);
  const saldoPrevisaoMeta = previsaoFechamentoDinamica - metaAnual;
  const gapRunRateMeta = Math.max(0, metaAnual - previsaoFechamentoRunRate);
  const saldoRunRateMeta = previsaoFechamentoRunRate - metaAnual;

  const annualSaz = getAnnualStatus(previsaoFechamentoDinamica, metaAnual);
  const annualRun = getAnnualStatus(previsaoFechamentoRunRate, metaAnual);

  const buildDiagnostico = (previsao: number, gap: number, saldo: number, metodoLabel: string) => {
    if (mesesLancadosTotal === 0) {
      return `Nenhum faturamento lançado ainda para ${selectedYear}. A meta anual permanece em ${formatBRL(metaAnual)}. Lance os valores na aba Banco de Dados para ativar a previsão dinâmica (${metodoLabel}).`;
    }
    const pctAtingido = ((totalRealizadoAno / metaAnual) * 100).toFixed(1);
    const mediaFormatada = formatBRL(mediaMensalRealizada);
    const previsaoFormatada = formatBRL(previsao);
    const gapFormatado = formatBRL(gap);
    const necessarioMensal =
      mesesRestantes > 0
        ? formatBRL(Math.max(0, metaAnual - totalRealizadoAno) / mesesRestantes)
        : formatBRL(0);

    if (previsao >= metaAnual) {
      return `Diagnóstico Positivo (${metodoLabel}): Com ${mesesLancadosTotal}/12 meses lançados (${formatBRL(totalRealizadoAno)} realizados, média de ${mediaFormatada}/mês), o acumulado atinge ${pctAtingido}% da meta anual. A projeção de fechamento alcança ${previsaoFormatada}, superando a meta de ${formatBRL(metaAnual)} em +${formatBRL(saldo)}.`;
    }
    return `Alerta de Performance (${metodoLabel}): Com ${mesesLancadosTotal}/12 meses lançados (${formatBRL(totalRealizadoAno)} realizados, média de ${mediaFormatada}/mês), o acumulado representa ${pctAtingido}% da meta anual. A projeção aponta fechamento em ${previsaoFormatada}, gerando GAP de -${gapFormatado} frente à meta (${formatBRL(metaAnual)}). ${
      mesesRestantes > 0
        ? `Para fechar o ano na meta, será necessário faturar ${necessarioMensal}/mês nos ${mesesRestantes} meses restantes.`
        : 'Ano encerrado abaixo da meta contratual.'
    }`;
  };

  return {
    currentYear: selectedYear,
    metaAnual,
    totalRealizadoAno,
    mesesLancadosTotal,
    mediaMensalRealizada,
    mesesRestantes,
    previsaoFechamentoDinamica,
    previsaoFechamentoRunRate,
    previsaoFechamentoSazonal,
    gapPrevisaoMeta,
    saldoPrevisaoMeta,
    gapRunRateMeta,
    saldoRunRateMeta,
    statusGeral: annualSaz.status,
    statusColor: annualSaz.color,
    statusGeralRunRate: annualRun.status,
    statusColorRunRate: annualRun.color,
    quarters,
    diagnosticoTexto: buildDiagnostico(
      previsaoFechamentoDinamica,
      gapPrevisaoMeta,
      saldoPrevisaoMeta,
      'Sazonalidade Ponderada'
    ),
    diagnosticoTextoRunRate: buildDiagnostico(
      previsaoFechamentoRunRate,
      gapRunRateMeta,
      saldoRunRateMeta,
      'Run-Rate Linear'
    ),
    sharesTrimestrais,
    avgTrimestralHistorica,
  };
};

// ---------------------------------------------------------------------------
// 5. COMPARATIVO YOY 2024–2028 (ABA ANÁLISE YOY)
// ---------------------------------------------------------------------------
export interface YoYChartRow {
  month: string;
  [year: string]: string | number | null;
}

export const calculateYoYComparison = (
  metas: MetaMensalRow[],
  selectedYears: string[]
): { chartData: YoYChartRow[]; totalsByYear: Record<string, number>; yoyTotal26vs25: number | null } => {
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const safeMetas = metas || [];

  const chartData: YoYChartRow[] = months.map((month, idx) => {
    const row: YoYChartRow = { month };
    if (selectedYears.includes('2024')) row['2024'] = OFFICIAL_YOY_DATA[2024][idx];
    if (selectedYears.includes('2025')) row['2025'] = OFFICIAL_YOY_DATA[2025][idx];

    ['2026', '2027', '2028'].forEach((yr) => {
      if (selectedYears.includes(yr)) {
        const val = parseMoney(safeMetas[idx]?.[`r${yr}`]);
        row[yr] = val > 0 ? val : null;
      }
    });

    return row;
  });

  const totalsByYear: Record<string, number> = {};
  selectedYears.forEach((yr) => {
    totalsByYear[yr] = chartData.reduce((acc, row) => acc + parseMoney(row[yr]), 0);
  });

  const total2025 = totalsByYear['2025'] || 0;
  const total2026 = totalsByYear['2026'] || 0;
  const yoyTotal26vs25 =
    selectedYears.includes('2025') && selectedYears.includes('2026') && total2025 > 0 && total2026 > 0
      ? ((total2026 - total2025) / total2025) * 100
      : null;

  return { chartData, totalsByYear, yoyTotal26vs25 };
};

// ---------------------------------------------------------------------------
// 6. AUDITORIA E INTEGRIDADE DE DADOS (POWER BI AUDIT TRAIL)
// ---------------------------------------------------------------------------
export interface DataIntegrityReport {
  score: number;
  status: 'EXCELENTE' | 'REGULAR' | 'ATENÇÃO';
  statusColor: string;
  totalChecks: number;
  passedChecks: number;
  issues: string[];
  lastUpdate: string;
  divergenciasVendedoresMetas: number;
  totalFaturamentoVendedores2026: number;
  totalFaturamentoMetas2026: number;
}

export const checkDataIntegrity = (
  metas: MetaMensalRow[],
  vendedorData: VendedorLancamentoRow[],
  custos: CustoLogisticaRow[],
  gestaoTop20: GestaoTop20Data | any
): DataIntegrityReport => {
  const issues: string[] = [];
  let passed = 0;
  const total = 6;

  let sumVendedores = 0;
  let sumMetas = 0;
  let divergencias = 0;

  (vendedorData || []).forEach((row, idx) => {
    const vTotal =
      parseMoney(row.Syllas) +
      parseMoney(row.V1) +
      parseMoney(row.V2) +
      parseMoney(row.SKG);
    const mTotal = parseMoney(metas[idx]?.r2026);
    sumVendedores += vTotal;
    sumMetas += mTotal;
    if (Math.abs(vTotal - mTotal) > 0.05) {
      divergencias += 1;
    }
  });

  if (divergencias === 0) {
    passed += 1;
  } else {
    issues.push(
      `Existem ${divergencias} meses com divergência entre a soma dos Vendedores (${formatBRL(sumVendedores)}) e a Planilha de Metas (${formatBRL(sumMetas)}).`
    );
  }

  const metaTotal = (metas || []).reduce((acc, m) => acc + parseMoney(m.meta), 0);
  if (Math.abs(metaTotal - 2180000) < 1) {
    passed += 1;
  } else {
    issues.push(
      `A meta anual consolidada está configurada em ${formatBRL(metaTotal)}, diferindo do alvo contratual de R$ 2.180.000,00.`
    );
  }

  const top20Count = gestaoTop20?.clientes?.length || 0;
  if (top20Count >= 20) {
    passed += 1;
  } else {
    issues.push(
      `A base Top 20 possui apenas ${top20Count} clientes cadastrados (esperado 20 ou mais).`
    );
  }

  const hasCustos = (custos || []).some(
    (c) => parseMoney(c.Camozzi) > 0 || parseMoney(c.metaCamozzi) > 0
  );
  if (hasCustos) {
    passed += 1;
  } else {
    issues.push('Nenhum custo ou meta Camozzi encontrado na Planilha de Custos e Logística.');
  }

  const missingDataClients = (gestaoTop20?.clientes || []).filter(
    (c: any) => !c.id || !c.nome
  );
  if (missingDataClients.length === 0) {
    passed += 1;
  } else {
    issues.push(
      `Existem ${missingDataClients.length} registros no Top 20 com ID ou Razão Social em branco.`
    );
  }

  const lastSaved =
    typeof window !== 'undefined' ? window.localStorage.getItem('skg-last-update') : null;
  if (lastSaved) {
    passed += 1;
  } else {
    issues.push('Nenhum salvamento recente registrado em cache local.');
  }

  const score = Math.round((passed / total) * 100);
  let status: 'EXCELENTE' | 'REGULAR' | 'ATENÇÃO' = 'EXCELENTE';
  let statusColor = '#10b981';

  if (score < 70) {
    status = 'ATENÇÃO';
    statusColor = '#ef4444';
  } else if (score < 90) {
    status = 'REGULAR';
    statusColor = '#f59e0b';
  }

  const lastUpdateFormatted = lastSaved
    ? new Date(lastSaved).toLocaleString('pt-BR')
    : 'Padrão Inicial';

  return {
    score,
    status,
    statusColor,
    totalChecks: total,
    passedChecks: passed,
    issues,
    lastUpdate: lastUpdateFormatted,
    divergenciasVendedoresMetas: divergencias,
    totalFaturamentoVendedores2026: sumVendedores,
    totalFaturamentoMetas2026: sumMetas,
  };
};

// ---------------------------------------------------------------------------
// 7. PERSISTÊNCIA UNIFICADA & EXPORTAÇÃO (JSON & CSV BRASIL)
// ---------------------------------------------------------------------------
export interface SkgDatabaseSnapshot {
  version: string;
  app: string;
  timestamp: string;
  vendedoresConfig: VendedorConfigItem[];
  metas: MetaMensalRow[];
  vendedorData: VendedorLancamentoRow[];
  custos: CustoLogisticaRow[];
  quarterlyHistory: QuarterlyData[];
  gestaoTop20: GestaoTop20Data;
}

export const SNAPSHOT_STORAGE_KEY = 'skg_bi_snapshot_v10';

export const persistAllToStorage = (dbState: {
  vendedoresConfig: VendedorConfigItem[];
  metas: MetaMensalRow[];
  vendedorData: VendedorLancamentoRow[];
  custos: CustoLogisticaRow[];
  quarterlyHistory: QuarterlyData[];
  gestaoTop20: GestaoTop20Data;
}): string => {
  const nowIso = new Date().toISOString();
  if (typeof window === 'undefined') return nowIso;

  const snapshot: SkgDatabaseSnapshot = {
    version: '2026.5.0',
    app: 'SK-G INDUSTRIAL INTELLIGENCE',
    timestamp: nowIso,
    ...dbState,
  };

  try {
    window.localStorage.setItem('skg-metas', JSON.stringify(dbState.metas));
    window.localStorage.setItem('skg-vendedores-config', JSON.stringify(dbState.vendedoresConfig));
    window.localStorage.setItem('skg-vendedores', JSON.stringify(dbState.vendedorData));
    window.localStorage.setItem('skg-quarterly', JSON.stringify(dbState.quarterlyHistory));
    window.localStorage.setItem('skg-custos', JSON.stringify(dbState.custos));
    window.localStorage.setItem('skg-gestao-top20', JSON.stringify(dbState.gestaoTop20));
    window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
    window.localStorage.setItem('skg-last-update', nowIso);
  } catch (err) {
    console.error('Erro ao persistir dados no localStorage:', err);
  }

  return nowIso;
};

export const exportCompleteDatabaseToJSON = (dbState: {
  vendedoresConfig: VendedorConfigItem[];
  metas: MetaMensalRow[];
  vendedorData: VendedorLancamentoRow[];
  custos: CustoLogisticaRow[];
  quarterlyHistory: QuarterlyData[];
  gestaoTop20: GestaoTop20Data;
}) => {
  const exportPayload: SkgDatabaseSnapshot = {
    version: '2026.5.0',
    app: 'SK-G INDUSTRIAL INTELLIGENCE',
    timestamp: new Date().toISOString(),
    ...dbState,
  };

  const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', url);
  downloadAnchor.setAttribute(
    'download',
    `SKG_INTELLIGENCE_BACKUP_${new Date().toISOString().slice(0, 10)}.json`
  );
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
  URL.revokeObjectURL(url);
};

export const exportTableToCSV = (tableName: string, rows: any[]) => {
  if (!rows || rows.length === 0) return;

  const headers = Object.keys(rows[0]);
  const csvRows = [headers.join(';')];

  rows.forEach((row) => {
    const values = headers.map((header) => {
      let val = row[header];
      if (val === undefined || val === null) val = '';
      if (typeof val === 'number') {
        return String(val).replace('.', ',');
      }
      return `"${String(val).replace(/"/g, '""')}"`;
    });
    csvRows.push(values.join(';'));
  });

  const blob = new Blob(['\uFEFF' + csvRows.join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', url);
  downloadAnchor.setAttribute(
    'download',
    `${tableName}_${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
  URL.revokeObjectURL(url);
};
