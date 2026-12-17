export interface MetaMensalRow {
  month: string;
  meta: number;
  r2026: number;
  r2027: number;
  r2028: number;
  [key: string]: string | number;
}

export interface VendedorConfigItem {
  id: string;
  label: string;
  meta: number;
  color: string;
}

export interface VendedorLancamentoRow {
  month: string;
  Syllas: number;
  V1: number;
  V2: number;
  SKG: number;
  [key: string]: string | number;
}

export interface CustoLogisticaRow {
  mes: string;
  faturamento: number;
  metaCamozzi: number;
  Camozzi: number;
  'Outros Fornecedores': number;
  zmExpress: number;
  tercExpress: number;
  correios: number;
  [key: string]: string | number;
}

export type ClusterType = 'Jundiaí' | 'RMC' | 'Interior Norte' | 'Sorocaba / ABC';

export interface GestaoTop20Client {
  id: number;
  nome: string;
  cidade: string;
  cluster: ClusterType | string;
  history: { [year: string]: number };
  projection2026: number;
  projection2027: number;
  projection2028: number;
  relevancia: string;
  x?: number;
  y?: number;
}

export interface GestaoTop20Indicadores {
  meta_anual_2026: number;
  custo_oportunidade_mensal: number;
  custo_operacional_fixo_2026: number;
}

export interface GestaoTop20Data {
  indicadores: GestaoTop20Indicadores;
  clientes: GestaoTop20Client[];
}

export interface QuarterlyData {
  ano: number;
  trimestre: '1º' | '2º' | '3º' | '4º';
  faturamento: number;
}

export interface Client {
  id: string;
  name: string;
  salesperson: 'V01' | 'V02' | 'V03';
  billing: number;
  yearlyBilling: { [year: number]: number };
  cost: number;
  salesCycleDays: number;
  rfv: string;
  churnRisk: string;
}

export interface MonthlyGoal {
  month: string;
  syllas: number;
  v1: number;
  v2: number;
  skg: number;
  total: number;
  obs?: string;
}

export interface SellerActual {
  syllas: number;
  v1: number;
  v2: number;
  skg: number;
  [key: string]: number;
}

export interface MonthlyOperational {
  zm: number;
  terceiro: number;
  correios: number;
  mercadoria: number;
  [key: string]: number;
}

export type YearlyActualData = Record<string, Record<string, SellerActual>>;
export type YearlyOperationalData = Record<string, Record<string, MonthlyOperational>>;

export interface ChartDataPoint {
  month: string;
  meta: number;
  realizado: number;
  percentage: number;
}

export interface SellerSummary {
  name: string;
  metaTotal: number;
  realizadoTotal: number;
  atingimento: number;
}

export interface ClientYearData {
  year: number;
  value: number;
  isProjection?: boolean;
}

export interface TopClient {
  id: string;
  name: string;
  history: Record<string | number, number>;
}
