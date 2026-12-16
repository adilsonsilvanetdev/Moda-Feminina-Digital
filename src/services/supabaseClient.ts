import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_STORAGE_CREDENTIALS_KEY = 'jb_supabase_credentials';

export const DEFAULT_SUPABASE_URL = 'https://hxihnjkhtecebpimtatq.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh4aWhuamtodGVjZWJwaW10YXRxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE4MzgxMjAsImV4cCI6MjEwNzQxNDEyMH0.SmLmssqUwj8KxFLzcvrayBSUzU9vZfO5h4GBRaUpJCg';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  source: 'env' | 'storage' | 'none';
}

let cachedClient: SupabaseClient | null = null;
let currentClientKey = '';

/**
 * Obtém a configuração atual do Supabase a partir de variáveis de ambiente
 * ou de credenciais inseridas pela Josy diretamente no painel administrativo.
 */
export function getSupabaseConfig(): SupabaseConfig {
  // 1. Verificar credenciais salvas no armazenamento local da vendedora
  try {
    const raw = localStorage.getItem(SUPABASE_STORAGE_CREDENTIALS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.url && parsed.anonKey) {
        const cleanUrl = String(parsed.url).trim().replace(/\/+$/, '');
        const cleanKey = String(parsed.anonKey).trim();
        if (cleanUrl.startsWith('https://') && cleanKey.length > 20) {
          return {
            url: cleanUrl,
            anonKey: cleanKey,
            source: 'storage',
          };
        }
      }
    }
  } catch {
    // ignore
  }

  // 2. Retorna a conexão definitiva oficial do projeto Supabase
  return {
    url: DEFAULT_SUPABASE_URL,
    anonKey: DEFAULT_SUPABASE_ANON_KEY,
    source: 'env',
  };
}

/**
 * Verifica se o Supabase está devidamente configurado e pronto para uso.
 */
export function isSupabaseConfigured(): boolean {
  const cfg = getSupabaseConfig();
  return Boolean(cfg.url && cfg.anonKey && cfg.source !== 'none');
}

/**
 * Retorna uma instância singleton do cliente Supabase ou null se não configurado.
 */
export function getSupabaseClient(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config.url || !config.anonKey) {
    cachedClient = null;
    currentClientKey = '';
    return null;
  }

  const clientKey = `${config.url}::${config.anonKey}`;
  if (cachedClient && currentClientKey === clientKey) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(config.url, config.anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    currentClientKey = clientKey;
    return cachedClient;
  } catch (err) {
    console.error('Erro ao inicializar cliente Supabase:', err);
    cachedClient = null;
    currentClientKey = '';
    return null;
  }
}

/**
 * Salva credenciais do Supabase no armazenamento do painel
 */
export function saveSupabaseConfig(url: string, anonKey: string): boolean {
  try {
    const cleanUrl = url.trim().replace(/\/+$/, '');
    const cleanKey = anonKey.trim();

    if (!cleanUrl.startsWith('https://')) {
      throw new Error('A URL do Supabase precisa começar com https://');
    }
    if (cleanKey.length < 20) {
      throw new Error('A Anon Key fornecida parece inválida ou muito curta.');
    }

    localStorage.setItem(
      SUPABASE_STORAGE_CREDENTIALS_KEY,
      JSON.stringify({ url: cleanUrl, anonKey: cleanKey, savedAt: new Date().toISOString() })
    );

    // Reseta cliente em cache para forçar nova conexão
    cachedClient = null;
    currentClientKey = '';
    window.dispatchEvent(new CustomEvent('jb_supabase_config_updated'));
    return true;
  } catch (err) {
    console.error('Erro ao salvar credenciais do Supabase:', err);
    throw err;
  }
}

/**
 * Remove credenciais salvas do Supabase retornando ao modo local
 */
export function clearSupabaseConfig(): void {
  try {
    localStorage.removeItem(SUPABASE_STORAGE_CREDENTIALS_KEY);
    cachedClient = null;
    currentClientKey = '';
    window.dispatchEvent(new CustomEvent('jb_supabase_config_updated'));
  } catch {
    // ignore
  }
}

/**
 * Testa a conexão com o Supabase e verifica se a tabela 'products' e o isolamento por 'store_id' estão ativos
 */
export async function testSupabaseConnection(storeId?: string): Promise<{
  success: boolean;
  message: string;
  count?: number;
  tablesFound?: boolean;
  hasStoreIsolation?: boolean;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      message: 'Supabase não configurado. Forneça a URL do Projeto e a Anon Key.',
    };
  }

  const cleanStoreId = (storeId || 'jo-bolsas').trim();

  try {
    // Primeiro verifica a tabela com isolamento por store_id
    const { data, error, count } = await client
      .from('products')
      .select('id', { count: 'exact', head: false })
      .eq('store_id', cleanStoreId)
      .limit(5);

    if (error) {
      if (error.code === '42P01') {
        return {
          success: false,
          tablesFound: false,
          message: 'Conectado com sucesso ao Supabase, mas a tabela "products" ainda não foi criada. Copie o script SQL abaixo, abra o "SQL Editor" no Supabase e clique em "Run".',
        };
      }
      if (error.code === '42703' || error.message?.toLowerCase().includes('store_id')) {
        // Tabela existe, mas ainda falta executar a atualização da coluna store_id
        const legacy = await client
          .from('products')
          .select('id', { count: 'exact', head: false })
          .limit(5);
        const totalLegacy = legacy.count !== null && legacy.count !== undefined ? legacy.count : (legacy.data?.length || 0);
        return {
          success: false,
          tablesFound: true,
          hasStoreIsolation: false,
          count: totalLegacy,
          message: 'Conexão ativa, mas falta adicionar a coluna "store_id" no Supabase para separar o estoque das lojas. Copie o Script SQL abaixo e execute no SQL Editor.',
        };
      }
      if (error.code === '42501' || error.message?.toLowerCase().includes('permission denied')) {
        return {
          success: false,
          tablesFound: false,
          message: 'Permissão negada (42501): O PostgreSQL no Supabase requer que você execute o Script SQL com as permissões de acesso (GRANT & RLS). Copie o Script SQL abaixo, cole no "SQL Editor" do Supabase e clique em "Run".',
        };
      }
      return {
        success: false,
        message: `Falha na consulta ao Supabase: ${error.message} (Código: ${error.code})`,
      };
    }

    const totalCount = count !== null && count !== undefined ? count : (data?.length || 0);

    return {
      success: true,
      tablesFound: true,
      hasStoreIsolation: true,
      count: totalCount,
      message: `Conexão bem-sucedida! Estoque isolado ativo para esta loja (${totalCount} peça(s) cadastrada(s)).`,
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Erro ao conectar com o Supabase: ${err.message || 'Verifique sua conexão ou URL.'}`,
    };
  }
}
