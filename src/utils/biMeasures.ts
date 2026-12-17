/**
 * SK-G INDUSTRIAL INTELLIGENCE - CAMADA SEMÂNTICA & MOTOR DE MEDIDAS (BI MEASURES)
 * Equivalente a um modelo relacional / DAX do Power BI.
 * Centraliza cálculos dinâmicos, métricas consolidadas, auditoria de integridade e exportações.
 */

export const formatBRL = (value: number | undefined | null): string => {
  const val = Number(value) || 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
};

export const formatPercent = (value: number | undefined | null, decimals = 1): string => {
  const val = Number(value) || 0;
  return `${val.toFixed(decimals)}%`;
};

export const formatCompactBRL = (value: number | undefined | null): string => {
  const val = Number(value) || 0;
  if (Math.abs(val) >= 1_000_000) {
    return `R$ ${(val / 1_000_000).toFixed(2).replace('.', ',')}M`;
  }
  if (Math.abs(val) >= 1_000) {
    return `R$ ${(val / 1_000).toFixed(1).replace('.', ',')}k`;
  }
  return formatBRL(val);
};

// ---------------------------------------------------------------------------
// 1. PERFORMANCE REAL DO SYLLAS (CONSOLIDAÇÃO SYLLAS + SK-G)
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
  shareSyllas: number; // % da fatia do Syllas no consolidado
  shareSKG: number; // % da fatia do SK-G no consolidado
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
  vendedorData: any[],
  vendedoresConfig: any[],
  metas: any[]
): SyllasConsolidatedMetrics => {
  const syllasConfig = vendedoresConfig.find((v: any) => v.id === 'Syllas') || { meta: 1389500 };
  const skgConfig = vendedoresConfig.find((v: any) => v.id === 'SKG') || { meta: 0 };

  const metaSyllas = Number(syllasConfig.meta) || 0;
  const metaSKG = Number(skgConfig.meta) || 0;
  const metaConsolidada = metaSyllas + metaSKG;

  let realizadoSyllas = 0;
  let realizadoSKG = 0;
  let mesesComLancamento = 0;

  const monthlyBreakdown = (vendedorData || []).map((row: any, idx: number) => {
    const syllasVal = Number(row.Syllas) || 0;
    const skgVal = Number(row.SKG) || 0;
    const totalRow = syllasVal + skgVal;

    realizadoSyllas += syllasVal;
    realizadoSKG += skgVal;
    if (totalRow > 0) {
      mesesComLancamento += 1;
    }

    // Meta mensal proporcional baseada na meta total da empresa
    const metaMesTotal = Number(metas[idx]?.meta) || 0;
    const totalMetaEmpresa = vendedoresConfig.reduce((acc: number, v: any) => acc + (Number(v.meta) || 0), 0) || 1;
    const shareConsolidado = metaConsolidada / totalMetaEmpresa;
    const metaMensalConsolidada = metaMesTotal * shareConsolidado;
    const atingimentoMensal = metaMensalConsolidada > 0 ? (totalRow / metaMensalConsolidada) * 100 : 0;

    return {
      month: row.month || metas[idx]?.month || `Mês ${idx + 1}`,
      syllas: syllasVal,
      skg: skgVal,
      total: totalRow,
      metaMensal: metaMensalConsolidada,
      atingimentoMensal,
    };
  });

  const realizadoConsolidado = realizadoSyllas + realizadoSKG;
  const atingimentoReal = metaConsolidada > 0 ? (realizadoConsolidado / metaConsolidada) * 100 : 0;
  const atingimentoDireto = metaSyllas > 0 ? (realizadoSyllas / metaSyllas) * 100 : 0;
  const gapConsolidado = metaConsolidada - realizadoConsolidado;
  const saldoConsolidado = realizadoConsolidado - metaConsolidada;

  const shareSyllas = realizadoConsolidado > 0 ? (realizadoSyllas / realizadoConsolidado) * 100 : 0;
  const shareSKG = realizadoConsolidado > 0 ? (realizadoSKG / realizadoConsolidado) * 100 : 0;
  const ticketMedioMensal = mesesComLancamento > 0 ? realizadoConsolidado / mesesComLancamento : 0;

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

// ---------------------------------------------------------------------------
// 2. GESTÃO TOP 20 COMPLETA (EXPANSÃO E ORDENAÇÃO DINÂMICA)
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

export interface Top20Summary {
  clients: Top20EnrichedClient[];
  total2022: number;
  total2023: number;
  total2024: number;
  total2025: number;
  totalProj2026: number;
  totalProj2027: number;
  totalProj2028: number;
  metaAnual2026: number;
  gapMeta2026: number;
  custoOportunidadeMensal: number;
  custoOperacionalFixo: number;
  contasEmAlerta: number;
  contasEmExpansao: number;
}

export const calculateTop20Analytics = (
  gestaoTop20: any,
  sortBy: Top20SortOption = 'ranking',
  filterCluster: string = 'TODOS'
): Top20Summary => {
  const rawClients: any[] = gestaoTop20?.clientes || [];

  // Totais preliminares para share
  const sum2025 = rawClients.reduce((acc, c) => acc + (Number(c.history?.['2025']) || Number(c.history?.[2025]) || 0), 0) || 1;
  const sumProj2026 = rawClients.reduce((acc, c) => acc + (Number(c.projection2026) || 0), 0) || 1;

  // Enriquecer cada cliente com medidas computadas
  const enriched: Top20EnrichedClient[] = rawClients.map((c: any) => {
    const val2022 = Number(c.history?.['2022']) || Number(c.history?.[2022]) || 0;
    const val2023 = Number(c.history?.['2023']) || Number(c.history?.[2023]) || 0;
    const val2024 = Number(c.history?.['2024']) || Number(c.history?.[2024]) || 0;
    const val2025 = Number(c.history?.['2025']) || Number(c.history?.[2025]) || 0;
    const acumuladoHistorico = val2022 + val2023 + val2024 + val2025;
    const yoy25vs24 = val2024 > 0 ? ((val2025 - val2024) / val2024) * 100 : val2025 > 0 ? 100 : 0;

    const projection2026 = Number(c.projection2026) || 0;
    const projection2027 = Number(c.projection2027) || 0;
    const projection2028 = Number(c.projection2028) || 0;

    const shareTotal2025 = (val2025 / sum2025) * 100;
    const shareTotal2026 = (projection2026 / sumProj2026) * 100;

    const relevancia = c.relevancia || 'ESTABILIDADE';
    let relevanciaBadgeColor = 'bg-gray-800 text-gray-300 border-gray-700';
    if (relevancia.includes('EXPANSÃO')) {
      relevanciaBadgeColor = 'bg-emerald-950/60 text-emerald-400 border-emerald-800';
    } else if (relevancia.includes('RECUPERAÇÃO')) {
      relevanciaBadgeColor = 'bg-blue-950/60 text-blue-400 border-blue-800';
    } else if (relevancia.includes('RECUO') || relevancia.includes('OCIOSIDADE') || relevancia.includes('ALERTA')) {
      relevanciaBadgeColor = 'bg-red-950/60 text-red-400 border-red-800';
    } else if (relevancia.includes('ESTABILIDADE')) {
      relevanciaBadgeColor = 'bg-amber-950/60 text-amber-400 border-amber-800';
    }

    return {
      id: c.id,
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

  // Atribuir Rankings
  const byProj2026 = [...enriched].sort((a, b) => b.projection2026 - a.projection2026);
  byProj2026.forEach((c, idx) => {
    c.rank2026 = idx + 1;
  });

  const byVal2025 = [...enriched].sort((a, b) => b.val2025 - a.val2025);
  byVal2025.forEach((c, idx) => {
    c.rank2025 = idx + 1;
  });

  // Filtragem por Cluster
  let filtered = enriched;
  if (filterCluster && filterCluster !== 'TODOS') {
    filtered = enriched.filter((c) => c.cluster === filterCluster);
  }

  // Ordenação selecionada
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

  const total2022 = enriched.reduce((acc, c) => acc + c.val2022, 0);
  const total2023 = enriched.reduce((acc, c) => acc + c.val2023, 0);
  const total2024 = enriched.reduce((acc, c) => acc + c.val2024, 0);
  const total2025 = enriched.reduce((acc, c) => acc + c.val2025, 0);
  const totalProj2026 = enriched.reduce((acc, c) => acc + c.projection2026, 0);
  const totalProj2027 = enriched.reduce((acc, c) => acc + c.projection2027, 0);
  const totalProj2028 = enriched.reduce((acc, c) => acc + c.projection2028, 0);

  const metaAnual2026 = Number(gestaoTop20?.indicadores?.meta_anual_2026) || 2180000;
  const gapMeta2026 = Math.max(0, metaAnual2026 - totalProj2026);
  const custoOportunidadeMensal = Number(gestaoTop20?.indicadores?.custo_oportunidade_mensal) || 471681;
  const custoOperacionalFixo = Number(gestaoTop20?.indicadores?.custo_operacional_fixo_2026) || 150383;

  const contasEmAlerta = enriched.filter((c) => c.relevancia.includes('ALERTA') || c.relevancia.includes('RECUO')).length;
  const contasEmExpansao = enriched.filter((c) => c.relevancia.includes('EXPANSÃO') || c.relevancia.includes('RECUPERAÇÃO')).length;

  return {
    clients: filtered,
    total2022,
    total2023,
    total2024,
    total2025,
    totalProj2026,
    totalProj2027,
    totalProj2028,
    metaAnual2026,
    gapMeta2026,
    custoOportunidadeMensal,
    custoOperacionalFixo,
    contasEmAlerta,
    contasEmExpansao,
  };
};

// ---------------------------------------------------------------------------
// 3. ANÁLISE TRIMESTRAL E PREVISÃO DE FECHAMENTO (2026) DINÂMICA
// ---------------------------------------------------------------------------
export interface QuarterDetail {
  trimestre: '1º' | '2º' | '3º' | '4º';
  nome: string;
  meses: string[];
  mesesLancados: number; // quantos meses têm r2026 > 0
  isCompleto: boolean; // se os 3 meses foram preenchidos
  realizado: number;
  meta: number;
  projetado: number;
  atingimentoReal: number; // realizado / meta
  atingimentoProjetado: number; // projetado / meta
  desvio: number; // projetado - meta
  status: 'META ATINGIDA' | 'ATENÇÃO' | 'DÉFICIT / RISCO';
  statusColor: string;
  historicoShare: number;
}

export interface QuarterlyForecastResult {
  currentYear: number;
  metaAnual: number;
  totalRealizadoAno: number;
  mesesLancadosTotal: number;
  previsaoFechamentoDinamica: number;
  previsaoFechamentoRunRate: number;
  previsaoFechamentoSazonal: number;
  gapPrevisaoMeta: number;
  saldoPrevisaoMeta: number;
  statusGeral: 'META ATINGIDA' | 'ATENÇÃO' | 'DÉFICIT (RISCO)';
  statusColor: string;
  quarters: QuarterDetail[];
  diagnosticoTexto: string;
  sharesTrimestrais: Record<'1º' | '2º' | '3º' | '4º', number>;
  avgTrimestralHistorica: Record<'1º' | '2º' | '3º' | '4º', number>;
}

export const calculateQuarterlyForecast = (
  metas: any[],
  quarterlyHistory: any[],
  selectedYear: number = 2026
): QuarterlyForecastResult => {
  const metaAnual = (metas || []).reduce((acc: number, m: any) => acc + (Number(m.meta) || 0), 0) || 2180000;

  // 1. Calcular sazonalidade histórica consolidada (2022-2025)
  const histYears = [2022, 2023, 2024, 2025];
  let sumHistTotal = 0;
  const sumHistQ: Record<'1º' | '2º' | '3º' | '4º', number> = { '1º': 0, '2º': 0, '3º': 0, '4º': 0 };

  (quarterlyHistory || []).forEach((d: any) => {
    if (histYears.includes(Number(d.ano))) {
      sumHistTotal += Number(d.faturamento) || 0;
      if (sumHistQ[d.trimestre as '1º' | '2º' | '3º' | '4º'] !== undefined) {
        sumHistQ[d.trimestre as '1º' | '2º' | '3º' | '4º'] += Number(d.faturamento) || 0;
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

  // 2. Extrair meses lançados em 2026
  let totalRealizadoAno = 0;
  let mesesLancadosTotal = 0;

  const monthValues: number[] = [];
  const monthTargets: number[] = [];

  (metas || []).forEach((m: any, idx: number) => {
    const val = Number(m[`r${selectedYear}`] !== undefined ? m[`r${selectedYear}`] : m.r2026) || 0;
    const tgt = Number(m.meta) || 0;
    monthValues[idx] = val;
    monthTargets[idx] = tgt;
    if (val > 0) {
      totalRealizadoAno += val;
      mesesLancadosTotal += 1;
    }
  });

  // Média mensal dos meses com faturamento
  const mediaMensalRealizada = mesesLancadosTotal > 0 ? totalRealizadoAno / mesesLancadosTotal : 0;
  const mesesRestantes = Math.max(0, 12 - mesesLancadosTotal);

  // 3. Projeção Trimestral detalhada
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

  let sumFilledHistoricalShare = 0;

  const quarters: QuarterDetail[] = quarterDefinitions.map((qd) => {
    const meses = qd.indices.map((i) => metas[i]?.month || `M${i + 1}`);
    let realizadoQ = 0;
    let metaQ = 0;
    let mesesLancadosQ = 0;

    qd.indices.forEach((i) => {
      const v = monthValues[i] || 0;
      const t = monthTargets[i] || 0;
      realizadoQ += v;
      metaQ += t;
      if (v > 0) {
        mesesLancadosQ += 1;
      }
    });

    const isCompleto = mesesLancadosQ === 3;
    const mesesFaltantesQ = 3 - mesesLancadosQ;

    // Se todos os 3 meses lançados, projetado = realizado.
    // Se parcial, projeta os meses restantes usando o run-rate médio do ano.
    let projetadoQ = realizadoQ;
    if (!isCompleto) {
      projetadoQ = realizadoQ + mesesFaltantesQ * mediaMensalRealizada;
    }

    const shareQ = sharesTrimestrais[qd.trimestre] || 0.25;
    if (mesesLancadosQ > 0) {
      sumFilledHistoricalShare += shareQ * (mesesLancadosQ / 3);
    }

    const atingimentoReal = metaQ > 0 ? (realizadoQ / metaQ) * 100 : 0;
    const atingimentoProjetado = metaQ > 0 ? (projetadoQ / metaQ) * 100 : 0;
    const desvio = projetadoQ - metaQ;

    let status: 'META ATINGIDA' | 'ATENÇÃO' | 'DÉFICIT / RISCO' = 'DÉFICIT / RISCO';
    let statusColor = '#ef4444';

    if (atingimentoProjetado >= 100) {
      status = 'META ATINGIDA';
      statusColor = '#10b981';
    } else if (atingimentoProjetado >= 85) {
      status = 'ATENÇÃO';
      statusColor = '#f59e0b';
    }

    return {
      trimestre: qd.trimestre,
      nome: qd.nome,
      meses,
      mesesLancados: mesesLancadosQ,
      isCompleto,
      realizado: realizadoQ,
      meta: metaQ,
      projetado: projetadoQ,
      atingimentoReal,
      atingimentoProjetado,
      desvio,
      status,
      statusColor,
      historicoShare: shareQ,
    };
  });

  // Modelos de Projeção Dinâmica
  // Modelo 1: Run-Rate Linear (Realizado + Média * Restantes)
  const previsaoFechamentoRunRate = totalRealizadoAno + mesesRestantes * mediaMensalRealizada;

  // Modelo 2: Ponderado por Sazonalidade Histórica
  let previsaoFechamentoSazonal = 0;
  if (sumFilledHistoricalShare > 0) {
    previsaoFechamentoSazonal = totalRealizadoAno / sumFilledHistoricalShare;
  } else {
    previsaoFechamentoSazonal = previsaoFechamentoRunRate;
  }

  // Previsão Oficial Dinâmica: Soma dos trimestres projetados
  const previsaoFechamentoDinamica = quarters.reduce((acc, q) => acc + q.projetado, 0) || previsaoFechamentoSazonal;

  const gapPrevisaoMeta = Math.max(0, metaAnual - previsaoFechamentoDinamica);
  const saldoPrevisaoMeta = previsaoFechamentoDinamica - metaAnual;

  let statusGeral: 'META ATINGIDA' | 'ATENÇÃO' | 'DÉFICIT (RISCO)' = 'DÉFICIT (RISCO)';
  let statusColor = '#ef4444';
  if (previsaoFechamentoDinamica >= metaAnual) {
    statusGeral = 'META ATINGIDA';
    statusColor = '#10b981';
  } else if (previsaoFechamentoDinamica >= metaAnual * 0.88) {
    statusGeral = 'ATENÇÃO';
    statusColor = '#f59e0b';
  }

  // 4. Diagnóstico em linguagem natural analítica
  let diagnosticoTexto = '';
  if (mesesLancadosTotal === 0) {
    diagnosticoTexto = `Nenhum faturamento lançado ainda para ${selectedYear}. A meta anual permanece em ${formatBRL(metaAnual)}. Lance os dados na Planilha de Vendedores ou Metas Mensais para gerar o prognóstico.`;
  } else {
    const pctAtingido = ((totalRealizadoAno / metaAnual) * 100).toFixed(1);
    const mediaFormatada = formatBRL(mediaMensalRealizada);
    const previsaoFormatada = formatBRL(previsaoFechamentoDinamica);
    const gapFormatado = formatBRL(gapPrevisaoMeta);

    if (previsaoFechamentoDinamica >= metaAnual) {
      diagnosticoTexto = `Diagnóstico Positivo: Com ${mesesLancadosTotal} meses lançados (${formatBRL(totalRealizadoAno)} realizados, média de ${mediaFormatada}/mês), o faturamento acumulado representa ${pctAtingido}% da meta anual. A projeção dinâmica projeta o fechamento em ${previsaoFormatada}, superando a meta anual de ${formatBRL(metaAnual)} com excedente projetado de ${formatBRL(saldoPrevisaoMeta)}.`;
    } else {
      diagnosticoTexto = `Alerta de Performance: Com ${mesesLancadosTotal} meses lançados (${formatBRL(totalRealizadoAno)} realizados, run-rate de ${mediaFormatada}/mês), o atingimento atual é de ${pctAtingido}% da meta anual. A projeção dinâmica aponta fechamento em ${previsaoFormatada}, resultando em um GAP de ${gapFormatado} abaixo da meta anual (${formatBRL(metaAnual)}). É necessário elevar o run-rate mensal dos ${mesesRestantes} meses restantes para ${formatBRL((metaAnual - totalRealizadoAno) / (mesesRestantes || 1))}/mês para recuperar a meta.`;
    }
  }

  return {
    currentYear: selectedYear,
    metaAnual,
    totalRealizadoAno,
    mesesLancadosTotal,
    previsaoFechamentoDinamica,
    previsaoFechamentoRunRate,
    previsaoFechamentoSazonal,
    gapPrevisaoMeta,
    saldoPrevisaoMeta,
    statusGeral,
    statusColor,
    quarters,
    diagnosticoTexto,
    sharesTrimestrais,
    avgTrimestralHistorica,
  };
};

// ---------------------------------------------------------------------------
// 4. AUDITORIA E INTEGRIDADE DE DADOS (POWER BI AUDIT TRAIL)
// ---------------------------------------------------------------------------
export interface DataIntegrityReport {
  score: number; // 0 - 100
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
  metas: any[],
  vendedorData: any[],
  custos: any[],
  gestaoTop20: any
): DataIntegrityReport => {
  const issues: string[] = [];
  let passed = 0;
  let total = 6;

  // 1. Verificar sincronização entre Vendedores e Metas Mensais
  let sumVendedores = 0;
  let sumMetas = 0;
  let divergencias = 0;

  (vendedorData || []).forEach((row: any, idx: number) => {
    const vTotal = (Number(row.Syllas) || 0) + (Number(row.V1) || 0) + (Number(row.V2) || 0) + (Number(row.SKG) || 0);
    const mTotal = Number(metas[idx]?.r2026) || 0;
    sumVendedores += vTotal;
    sumMetas += mTotal;
    if (Math.abs(vTotal - mTotal) > 0.05) {
      divergencias += 1;
    }
  });

  if (divergencias === 0) {
    passed += 1;
  } else {
    issues.push(`Existem ${divergencias} meses com divergência entre a soma dos Vendedores (${formatBRL(sumVendedores)}) e a Planilha de Metas (${formatBRL(sumMetas)}).`);
  }

  // 2. Verificar meta anual total (R$ 2.180.000)
  const metaTotal = (metas || []).reduce((acc: number, m: any) => acc + (Number(m.meta) || 0), 0);
  if (Math.abs(metaTotal - 2180000) < 1) {
    passed += 1;
  } else {
    issues.push(`A meta anual consolidada está configurada em ${formatBRL(metaTotal)}, diferindo do alvo contratual de R$ 2.180.000,00.`);
  }

  // 3. Verificar base Top 20 (todos os 20+ clientes presentes)
  const top20Count = gestaoTop20?.clientes?.length || 0;
  if (top20Count >= 20) {
    passed += 1;
  } else {
    issues.push(`A base Top 20 possui apenas ${top20Count} clientes cadastrados (esperado 20 ou mais).`);
  }

  // 4. Verificar custos Camozzi vs faturamento
  const hasCustos = (custos || []).some((c: any) => Number(c.Camozzi) > 0 || Number(c.metaCamozzi) > 0);
  if (hasCustos) {
    passed += 1;
  } else {
    issues.push('Nenhum custo ou meta Camozzi encontrado na Planilha de Custos e Logística.');
  }

  // 5. Verificar consistência dos IDs e Nomes no Top 20
  const missingDataClients = (gestaoTop20?.clientes || []).filter((c: any) => !c.id || !c.nome);
  if (missingDataClients.length === 0) {
    passed += 1;
  } else {
    issues.push(`Existem ${missingDataClients.length} registros no Top 20 com ID ou Razão Social em branco.`);
  }

  // 6. Verificar persistência ativa
  const lastSaved = localStorage.getItem('skg-last-update');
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
// 5. UTILITÁRIOS DE EXPORTAÇÃO E INTEGRAÇÃO (JSON & CSV BRASIL)
// ---------------------------------------------------------------------------
export const exportCompleteDatabaseToJSON = (dbState: {
  vendedoresConfig: any[];
  metas: any[];
  vendedorData: any[];
  custos: any[];
  quarterlyHistory: any[];
  gestaoTop20: any;
}) => {
  const exportPayload = {
    version: '2026.4.0',
    app: 'SK-G INDUSTRIAL INTELLIGENCE',
    timestamp: new Date().toISOString(),
    ...dbState,
  };

  const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportPayload, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', dataStr);
  downloadAnchor.setAttribute('download', `SKG_INTELLIGENCE_BACKUP_${new Date().toISOString().slice(0, 10)}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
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

  const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + encodeURIComponent(csvRows.join('\r\n'));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute('href', csvContent);
  downloadAnchor.setAttribute('download', `${tableName}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
};
