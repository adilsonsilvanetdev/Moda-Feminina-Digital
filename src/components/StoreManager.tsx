import React, { useState, useRef } from 'react';
import { 
  Store, 
  Copy, 
  ExternalLink, 
  Check, 
  Plus, 
  Save, 
  Trash2, 
  Sparkles, 
  Phone, 
  MapPin, 
  Clock, 
  ShieldCheck, 
  KeyRound, 
  Globe, 
  Sliders, 
  AlertCircle,
  RotateCcw,
  Upload,
  Image as ImageIcon,
  X
} from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { StoreConfig } from '../types';
import { DEFAULT_STORE_ID, DEFAULT_STORE_PIN } from '../data/defaultStores';
import { compressLogoFile } from '../utils/productStorage';
import { getStoreWhatsAppDisplay } from '../utils/whatsappHelper';

interface StoreManagerProps {
  onShowToast?: (message: string) => void;
  onReturnToStore?: () => void;
}

export const StoreManager: React.FC<StoreManagerProps> = ({
  onShowToast,
  onReturnToStore,
}) => {
  const { 
    currentStore, 
    allStores, 
    isDefaultStore, 
    switchStore, 
    saveStoreConfig, 
    createStore, 
    resetStorePin,
    deleteStore, 
    getStoreShareUrl 
  } = useStore();

  const [copiedLink, setCopiedLink] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetPinId, setConfirmResetPinId] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState<'edit' | 'new' | null>(null);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const editLogoInputRef = useRef<HTMLInputElement>(null);
  const newLogoInputRef = useRef<HTMLInputElement>(null);

  // Form state for editing current store
  const [editForm, setEditForm] = useState<StoreConfig>({ ...currentStore });

  // Sync form when currentStore changes
  React.useEffect(() => {
    setEditForm({ ...currentStore });
  }, [currentStore]);

  // Form state for creating a new store (sempre com senha padrão única)
  const [newStoreForm, setNewStoreForm] = useState<Omit<StoreConfig, 'id' | 'isDefault'>>({
    slug: '',
    name: '',
    tagline: 'O Provador Mais Glamouroso é o Seu Próprio Closet',
    consultantName: '',
    whatsappNumber: '',
    whatsappDisplay: '',
    instagram: '',
    tiktok: '',
    pin: DEFAULT_STORE_PIN,
    mustChangePin: true,
    address: '',
    city: '',
    operatingHours: 'Segunda a Sábado, das 09h às 19h',
    trialHours: 48,
    maxMalaItems: 15,
    customDomain: '',
    subdomain: '',
    logoUrl: '',
  });

  const currentStoreUrl = getStoreShareUrl();

  const handleCopyShareLink = (slug?: string) => {
    const url = getStoreShareUrl(slug);
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    if (onShowToast) onShowToast('Link da loja copiado com sucesso!');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleSaveCurrentStore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm.name.trim() || !editForm.slug.trim()) {
      if (onShowToast) onShowToast('Atenção: Nome da loja e identificador (slug) são obrigatórios.');
      return;
    }
    const cleanPin = (editForm.pin || '').trim() || DEFAULT_STORE_PIN;
    saveStoreConfig({
      ...editForm,
      pin: cleanPin,
      mustChangePin: cleanPin === DEFAULT_STORE_PIN,
    });
    setIsEditing(false);
    if (onShowToast) onShowToast('Configurações da loja salvas com sucesso!');
  };

  const handleCreateStoreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreForm.name.trim()) {
      if (onShowToast) onShowToast('Atenção: Preencha o nome da nova loja.');
      return;
    }

    const created = createStore({
      ...newStoreForm,
      pin: DEFAULT_STORE_PIN,
      mustChangePin: true,
    });
    setIsCreatingNew(false);
    setNewStoreForm({
      slug: '',
      name: '',
      tagline: 'O Provador Mais Glamouroso é o Seu Próprio Closet',
      consultantName: '',
      whatsappNumber: '',
      whatsappDisplay: '',
      instagram: '',
      tiktok: '',
      pin: DEFAULT_STORE_PIN,
      mustChangePin: true,
      address: '',
      city: '',
      operatingHours: 'Segunda a Sábado, das 09h às 19h',
      trialHours: 48,
      maxMalaItems: 15,
      customDomain: '',
      subdomain: '',
      logoUrl: '',
    });
    switchStore(created.slug);
    if (onShowToast) onShowToast(`Loja "${created.name}" cadastrada com senha padrão (${DEFAULT_STORE_PIN})!`);
  };

  const handleLogoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'edit' | 'new'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setLogoUploadError('Selecione um arquivo de imagem válido (JPG, PNG, WEBP, SVG ou GIF).');
      return;
    }

    try {
      setIsUploadingLogo(target);
      setLogoUploadError(null);
      const processedLogo = await compressLogoFile(file, 600, 240);
      if (target === 'edit') {
        setEditForm((prev) => ({ ...prev, logoUrl: processedLogo }));
      } else {
        setNewStoreForm((prev) => ({ ...prev, logoUrl: processedLogo }));
      }
      if (onShowToast) onShowToast('Logomarca carregada! Clique em salvar para aplicar.');
    } catch (err) {
      console.error(err);
      setLogoUploadError('Não foi possível processar esta imagem. Tente outro arquivo JPG, PNG ou SVG.');
    } finally {
      setIsUploadingLogo(null);
      if (target === 'edit' && editLogoInputRef.current) {
        editLogoInputRef.current.value = '';
      }
      if (target === 'new' && newLogoInputRef.current) {
        newLogoInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      
      {/* Overview Banner */}
      <div className="bg-gradient-to-r from-[#181316] via-[#2A1F24] to-[#181316] text-white p-6 sm:p-7 rounded-2xl border border-[#F2BAC7]/30 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[11px] uppercase tracking-widest text-[#F5BAC7] font-semibold">
                Arquitetura Multi-Lojas Ativa
              </span>
            </div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-white">
              Gestão de Lojas & Links Personalizados
            </h2>
            <p className="text-xs sm:text-sm text-[#D9C4CC] max-w-2xl leading-relaxed">
              Você pode oferecer este provador para várias lojas. Cada loja possui seu próprio catálogo, 
              número de WhatsApp, nome da vendedora, endereço e link exclusivo para divulgar às clientes.
            </p>
          </div>

          <button
            onClick={() => setIsCreatingNew(true)}
            className="px-4 py-2.5 bg-gradient-to-r from-[#B84E67] to-[#8C3D5A] hover:brightness-110 text-white rounded-xl text-xs font-semibold shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Cadastrar Nova Loja</span>
          </button>
        </div>
      </div>

      {/* Guia Visual do Processo: Cliente vs Consultora */}
      <div className="bg-gradient-to-br from-amber-50/70 via-white to-[#FDF2F4]/50 border border-amber-200/80 rounded-2xl p-5 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck className="w-4 h-4 text-amber-700" />
          </div>
          <div className="space-y-3 flex-1">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#181316]">
                Como funciona o processo de acesso? (Cliente vs Painel)
              </h3>
              <p className="text-xs text-[#5A4D54] mt-0.5">
                O cliente <strong>NUNCA entra neste painel</strong>. O painel é exclusivo para você e a vendedora gerenciarem produtos e pedidos com senha (PIN).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="bg-white/90 p-3 rounded-xl border border-amber-100 shadow-2xs space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#B84E67] block">
                  1. Link Exclusivo da Loja
                </span>
                <p className="text-xs font-semibold text-[#181316]">Cliente clica no link</p>
                <p className="text-[11px] text-[#7A6B73] leading-relaxed">
                  A cliente abre o link da loja dela (ex: <code className="text-[#B84E67]">?loja=loja-2</code> ou domínio próprio). O site abre <strong>direto no catálogo público</strong> com a logomarca e WhatsApp daquela loja.
                </p>
              </div>

              <div className="bg-white/90 p-3 rounded-xl border border-amber-100 shadow-2xs space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                  2. Mala Prova & WhatsApp
                </span>
                <p className="text-xs font-semibold text-[#181316]">Pedido 100% direcionado</p>
                <p className="text-[11px] text-[#7A6B73] leading-relaxed">
                  A cliente escolhe as bolsas e roupas, monta a mala e clica em agendar. A mensagem vai <strong>diretamente para o WhatsApp da consultora daquela loja</strong>.
                </p>
              </div>

              <div className="bg-white/90 p-3 rounded-xl border border-amber-100 shadow-2xs space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 block">
                  3. Painel Administrativo
                </span>
                <p className="text-xs font-semibold text-[#181316]">Protegido por Senha</p>
                <p className="text-[11px] text-[#7A6B73] leading-relaxed">
                  Para entrar no painel, é obrigatório clicar no <strong>ícone de cadeado</strong> e digitar o PIN. Mesmo que você esteja com o painel aberto aqui, isso não afeta o que a cliente vê no celular dela.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Card Loja Ativa + Link Exclusivo */}
      <div className="bg-white rounded-2xl border border-[#F0D5DD] p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#F2DEE4]">
          <div className="flex items-center gap-3">
            {currentStore.logoUrl ? (
              <div className="w-12 h-12 rounded-xl bg-white border border-[#F0D5DD] flex items-center justify-center p-1 shadow-xs shrink-0 overflow-hidden">
                <img
                  src={currentStore.logoUrl}
                  alt={`Logo ${currentStore.name}`}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#181316] to-[#3A2D35] flex items-center justify-center text-white font-editorial text-xl font-bold border border-[#F2BAC7]/40 shadow-xs shrink-0">
                {currentStore.name.charAt(0)}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-editorial text-xl font-bold text-[#181316]">
                  {currentStore.name}
                </h3>
                {isDefaultStore ? (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FDF2F4] text-[#B84E67] border border-[#F2DEE4]">
                    Loja Principal (Padrão)
                  </span>
                ) : (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 border border-stone-200">
                    Loja Secundária
                  </span>
                )}
              </div>
              <p className="text-xs text-[#7A6B73] mt-0.5">
                Vendedora: <strong className="text-[#181316]">{currentStore.consultantName}</strong> · WhatsApp: <strong className="text-[#181316]">{getStoreWhatsAppDisplay(currentStore)}</strong> · Cidade: <strong className="text-[#181316]">{currentStore.city || 'Não informada'}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsEditing(!isEditing)}
              className="px-3.5 py-2 rounded-xl border border-[#F0D5DD] bg-white text-[#181316] text-xs font-semibold hover:bg-[#FAF6F7] transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Sliders className="w-3.5 h-3.5 text-[#B84E67]" />
              <span>{isEditing ? 'Cancelar Edição' : 'Editar Dados da Loja'}</span>
            </button>
          </div>
        </div>

        {/* Link direto desta loja para divulgar */}
        <div className="bg-[#FAF6F7] border border-[#F2DEE4] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#B84E67]" />
              <span className="text-xs font-bold text-[#181316] uppercase tracking-wider">
                Link Exclusivo para Clientes desta Loja
              </span>
            </div>
            <span className="text-[11px] text-[#7A6B73]">
              Identificador (slug): <code className="bg-white px-1.5 py-0.5 rounded border border-[#F0D5DD] text-[#B84E67] font-semibold">{currentStore.slug}</code>
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              readOnly
              value={currentStoreUrl}
              className="flex-1 bg-white border border-[#F0D5DD] rounded-lg px-3 py-2 text-xs text-[#181316] font-mono select-all focus:outline-none"
            />
            
            <button
              type="button"
              onClick={() => handleCopyShareLink()}
              className="px-4 py-2 bg-[#181316] text-[#FAF6F7] hover:bg-[#2A2025] rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#F5BAC7]" />
                  <span>Copiar Link</span>
                </>
              )}
            </button>

            {onReturnToStore && (
              <button
                type="button"
                onClick={onReturnToStore}
                className="px-3.5 py-2 bg-white border border-[#F0D5DD] text-[#5A4D54] hover:text-[#B84E67] hover:bg-[#FDF2F4] rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap"
                title="Visualizar a loja no catálogo"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#B84E67]" />
                <span>Ver Loja</span>
              </button>
            )}
          </div>

          <p className="text-[11px] text-[#7A6B73] leading-snug">
            💡 <strong>Dica de uso:</strong> Ao abrir este link, todas as mensagens de WhatsApp, pedidos de mala, comprovantes e contatos são direcionados automaticamente para a vendedora <strong>{currentStore.consultantName}</strong> ({getStoreWhatsAppDisplay(currentStore)}).
          </p>
        </div>

        {/* Formulário de Edição da Loja Atual */}
        {isEditing && (
          <form onSubmit={handleSaveCurrentStore} className="border-t border-[#F2DEE4] pt-5 space-y-4 animate-fadeIn">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#B84E67] flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-[#B84E67]" />
              Editar Dados da Loja Atual ({currentStore.name})
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Nome da Loja *</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none bg-white"
                  placeholder="Ex: Jô Bolsas Glamour"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Identificador de URL (Slug) *</label>
                <input
                  type="text"
                  required
                  value={editForm.slug}
                  disabled={isDefaultStore}
                  onChange={(e) => setEditForm({ ...editForm, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none bg-white font-mono disabled:opacity-60"
                  placeholder="Ex: jo-bolsas"
                />
                {isDefaultStore && (
                  <span className="text-[10px] text-[#7A6B73]">A loja padrão mantém slug fixo "jo-bolsas"</span>
                )}
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Nome da Vendedora / Consultora *</label>
                <input
                  type="text"
                  required
                  value={editForm.consultantName}
                  onChange={(e) => setEditForm({ ...editForm, consultantName: e.target.value })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none bg-white"
                  placeholder="Ex: Josy"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">WhatsApp da Loja (DDI + DDD + Número) *</label>
                <input
                  type="text"
                  required
                  value={editForm.whatsappNumber}
                  onChange={(e) => setEditForm({ ...editForm, whatsappNumber: e.target.value.replace(/\D/g, '') })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none bg-white font-mono"
                  placeholder="Ex: 5514997224065"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">WhatsApp Formatado (Exibição) *</label>
                <input
                  type="text"
                  required
                  value={editForm.whatsappDisplay}
                  onChange={(e) => setEditForm({ ...editForm, whatsappDisplay: e.target.value })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none bg-white"
                  placeholder="Ex: (14) 99722-4065"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Senha / PIN de Acesso desta Loja *</label>
                <input
                  type="text"
                  required
                  value={editForm.pin}
                  onChange={(e) => setEditForm({ ...editForm, pin: e.target.value })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none bg-white font-mono"
                  placeholder="Ex: josy2026"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Endereço da Loja Física</label>
                <input
                  type="text"
                  value={editForm.address || ''}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none bg-white"
                  placeholder="Ex: Rua: Dr José Ranieri N 5-28"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Cidade - UF</label>
                <input
                  type="text"
                  value={editForm.city || ''}
                  onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none bg-white"
                  placeholder="Ex: Bauru - SP"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Horário de Atendimento</label>
                <input
                  type="text"
                  value={editForm.operatingHours || ''}
                  onChange={(e) => setEditForm({ ...editForm, operatingHours: e.target.value })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none bg-white"
                  placeholder="Ex: Segunda a Sábado, das 09h às 19h"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Prazo de Prova da Mala (Horas)</label>
                <input
                  type="number"
                  min={12}
                  max={96}
                  value={editForm.trialHours || 48}
                  onChange={(e) => setEditForm({ ...editForm, trialHours: Number(e.target.value) || 48 })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none bg-white"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Limite Máximo de Peças na Mala</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={editForm.maxMalaItems || 15}
                  onChange={(e) => setEditForm({ ...editForm, maxMalaItems: Number(e.target.value) || 15 })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none bg-white"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Instagram (@usuario)</label>
                <input
                  type="text"
                  value={editForm.instagram || ''}
                  onChange={(e) => setEditForm({ ...editForm, instagram: e.target.value })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none bg-white"
                  placeholder="Ex: @jo_bolsas__glamour"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[#181316] font-bold mb-1 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#B84E67]" />
                  <span>Domínio Próprio do Cliente (Opcional)</span>
                </label>
                <input
                  type="text"
                  value={editForm.customDomain || ''}
                  onChange={(e) => setEditForm({ ...editForm, customDomain: e.target.value.toLowerCase().trim() })}
                  className="w-full p-2.5 border border-[#B84E67]/50 rounded-xl focus:border-[#B84E67] focus:outline-none bg-white font-mono"
                  placeholder="Ex: www.minhaboutique.com.br ou lojadavendedora.com.br"
                />
                <span className="text-[10px] text-[#7A6B73] mt-0.5 block">
                  Ao configurar, qualquer cliente que acessar esse domínio cairá direto nesta loja sem precisar de parâmetros na URL!
                </span>
              </div>

              {/* Campo para alterar Logomarca da Loja */}
              <div className="sm:col-span-2 md:col-span-3 bg-[#FAF6F7] border border-[#F0D5DD] rounded-xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[#181316] font-bold flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#B84E67]" />
                    <span>Logomarca da Loja (JPG, PNG, WEBP, SVG)</span>
                  </label>
                  {editForm.logoUrl && (
                    <button
                      type="button"
                      onClick={() => setEditForm({ ...editForm, logoUrl: '' })}
                      className="text-[11px] font-semibold text-red-600 hover:text-red-800 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Remover Logomarca</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="w-28 h-16 rounded-xl bg-white border border-[#F0D5DD] flex items-center justify-center p-1.5 shrink-0 overflow-hidden">
                    {editForm.logoUrl ? (
                      <img
                        src={editForm.logoUrl}
                        alt={`Prévia logo ${editForm.name}`}
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <span className="text-[10px] text-[#A6939B] text-center leading-tight">
                        Padrão do sistema
                      </span>
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={editLogoInputRef}
                        type="file"
                        accept="image/jpeg,image/jpg,image/png,image/webp,image/svg+xml,image/gif,image/*"
                        onChange={(e) => handleLogoUpload(e, 'edit')}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => editLogoInputRef.current?.click()}
                        disabled={isUploadingLogo === 'edit'}
                        className="px-3.5 py-2 bg-[#181316] text-white hover:bg-[#2A2025] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-2xs"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#F5BAC7]" />
                        <span>{isUploadingLogo === 'edit' ? 'Processando...' : 'Escolher Arquivo (JPG, PNG...)'}</span>
                      </button>

                      <input
                        type="text"
                        value={editForm.logoUrl?.startsWith('data:') ? '' : (editForm.logoUrl || '')}
                        onChange={(e) => setEditForm({ ...editForm, logoUrl: e.target.value.trim() })}
                        placeholder={editForm.logoUrl?.startsWith('data:') ? 'Imagem enviada do aparelho (ou cole outro link)' : 'Ou cole o link (URL) da logomarca'}
                        className="flex-1 min-w-[200px] p-2 border border-[#F0D5DD] rounded-lg focus:border-[#B84E67] focus:outline-none bg-white text-xs"
                      />
                    </div>
                    <p className="text-[10px] text-[#7A6B73]">
                      Formatos aceitos: JPG, JPEG, PNG (com fundo transparente), WEBP e SVG. Exibida no topo e rodapé da loja.
                    </p>
                  </div>
                </div>

                {logoUploadError && (
                  <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{logoUploadError}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 border border-stone-200 text-stone-600 rounded-xl text-xs font-medium hover:bg-stone-50 cursor-pointer"
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="px-5 py-2 bg-[#181316] text-[#FAF6F7] hover:bg-[#2A2025] rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-[#F5BAC7]" />
                <span>Salvar Alterações da Loja</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Alternador Rápido de Lojas Cadastradas */}
      <div className="bg-white rounded-2xl border border-[#F0D5DD] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-[#B84E67]" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#181316]">
              Lojas Cadastradas no Sistema ({allStores.length})
            </h3>
          </div>
          <span className="text-xs text-[#7A6B73]">
            Clique para alternar e gerenciar cada loja
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {allStores.map((st) => {
            const isCurrent = st.id === currentStore.id;
            const isMain = st.id === DEFAULT_STORE_ID;

            return (
              <div
                key={st.id}
                className={`p-4 rounded-xl border transition-all ${
                  isCurrent
                    ? 'border-[#B84E67] bg-[#FDF2F4]/40 ring-1 ring-[#B84E67]/50 shadow-xs'
                    : 'border-[#F0D5DD] bg-white hover:border-[#F2BAC7] hover:bg-[#FAF6F7]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    {st.logoUrl ? (
                      <div className="w-10 h-10 rounded-lg bg-white border border-[#F0D5DD] flex items-center justify-center p-1 shrink-0 overflow-hidden">
                        <img
                          src={st.logoUrl}
                          alt={`Logo ${st.name}`}
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-editorial font-bold shrink-0 ${
                        isCurrent ? 'bg-[#181316] text-[#F5BAC7]' : 'bg-stone-100 text-stone-700'
                      }`}>
                        {st.name.charAt(0)}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-editorial text-base font-bold text-[#181316]">
                          {st.name}
                        </span>
                        {isMain && (
                          <span className="text-[9px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 px-1.5 py-0.2 rounded border border-amber-200">
                            Padrão
                          </span>
                        )}
                        {isCurrent && (
                          <span className="text-[9px] font-bold uppercase tracking-wider bg-[#B84E67] text-white px-1.5 py-0.2 rounded">
                            Ativa Agora
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#7A6B73] mt-0.5">
                        Consultora: <strong className="text-[#181316]">{st.consultantName}</strong> · WhatsApp: {getStoreWhatsAppDisplay(st)}
                      </p>
                      {st.customDomain ? (
                        <p className="text-[11px] text-emerald-700 font-medium flex items-center gap-1 mt-0.5">
                          <Globe className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span>Domínio próprio: <strong className="font-mono underline">{st.customDomain}</strong></span>
                        </p>
                      ) : (
                        <p className="text-[11px] text-[#A6939B] font-mono mt-0.5">
                          Link padrão: ?loja={st.slug}
                        </p>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {st.mustChangePin || st.pin === DEFAULT_STORE_PIN ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full">
                            <KeyRound className="w-3 h-3 text-amber-600" />
                            <span>1º Acesso pendente · Padrão: <code className="font-mono font-bold">{DEFAULT_STORE_PIN}</code></span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <ShieldCheck className="w-3 h-3 text-emerald-600" />
                            <span>Senha pessoal definida pelo dono</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {!isMain && (
                    confirmDeleteId === st.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            deleteStore(st.id);
                            setConfirmDeleteId(null);
                            if (onShowToast) onShowToast(`Loja "${st.name}" removida.`);
                          }}
                          className="px-2 py-1 bg-red-600 text-white text-[10px] font-bold rounded-md hover:bg-red-700 cursor-pointer"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 bg-stone-100 text-stone-600 text-[10px] font-semibold rounded-md hover:bg-stone-200 cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(st.id)}
                        className="p-1.5 text-stone-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer"
                        title="Excluir esta loja"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )
                  )}
                </div>

                <div className="mt-3 pt-3 border-t border-[#F2DEE4]/70 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleCopyShareLink(st.slug)}
                      className="text-[11px] text-[#B84E67] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copiar Link</span>
                    </button>

                    {onReturnToStore && (
                      <button
                        type="button"
                        onClick={() => {
                          switchStore(st.slug);
                          onReturnToStore();
                        }}
                        className="text-[11px] text-[#5A4D54] hover:text-[#B84E67] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                        title="Abrir o catálogo desta loja na visão do cliente"
                      >
                        <ExternalLink className="w-3 h-3 text-[#B84E67]" />
                        <span>Ver como Cliente</span>
                      </button>
                    )}

                    {confirmResetPinId === st.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            resetStorePin(st.id);
                            setConfirmResetPinId(null);
                            if (onShowToast) {
                              onShowToast(`Senha de "${st.name}" resetada para "${DEFAULT_STORE_PIN}". O dono deverá criar nova senha ao entrar.`);
                            }
                          }}
                          className="px-2 py-0.5 bg-amber-600 text-white text-[10px] font-bold rounded hover:bg-amber-700 cursor-pointer"
                        >
                          Confirmar Reset ({DEFAULT_STORE_PIN})
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetPinId(null)}
                          className="px-2 py-0.5 bg-stone-100 text-stone-600 text-[10px] font-semibold rounded hover:bg-stone-200 cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmResetPinId(st.id)}
                        className="text-[11px] text-amber-800 hover:text-amber-950 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                        title={`Resetar a senha desta loja para o padrão (${DEFAULT_STORE_PIN})`}
                      >
                        <RotateCcw className="w-3 h-3 text-amber-600" />
                        <span>Resetar Senha</span>
                      </button>
                    )}
                  </div>

                  {!isCurrent ? (
                    <button
                      type="button"
                      onClick={() => {
                        switchStore(st.slug);
                        if (onShowToast) onShowToast(`Loja alternada para: ${st.name}`);
                      }}
                      className="px-3 py-1.5 bg-[#181316] text-[#FAF6F7] hover:bg-[#2A2025] rounded-lg text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                    >
                      Gerenciar Loja
                    </button>
                  ) : (
                    <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Loja Ativa
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal / Card para Cadastrar Nova Loja */}
      {isCreatingNew && (
        <div className="bg-white rounded-2xl border border-[#B84E67] p-5 sm:p-6 shadow-md space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-[#F2DEE4] pb-3">
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#B84E67]" />
              <h3 className="font-editorial text-lg font-bold text-[#181316]">
                Cadastrar Nova Loja / Parceira
              </h3>
            </div>
            <button
              onClick={() => setIsCreatingNew(false)}
              className="text-xs text-stone-500 hover:text-stone-800 cursor-pointer"
            >
              Fechar
            </button>
          </div>

          <form onSubmit={handleCreateStoreSubmit} className="space-y-4 text-xs">
            <p className="text-[#5A4D54] leading-relaxed">
              Preencha os dados da nova loja. Ao salvar, ela ganhará um link exclusivo com WhatsApp próprio, 
              nome da vendedora e configurações de mala.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Nome da Loja *</label>
                <input
                  type="text"
                  required
                  value={newStoreForm.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    const autoSlug = name.toLowerCase().trim().replace(/[^a-z0-9-]/g, '-');
                    setNewStoreForm({ ...newStoreForm, name, slug: newStoreForm.slug || autoSlug });
                  }}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none"
                  placeholder="Ex: Boutique Mulher Chic"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Identificador de URL (Slug) *</label>
                <input
                  type="text"
                  required
                  value={newStoreForm.slug}
                  onChange={(e) => setNewStoreForm({ ...newStoreForm, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none font-mono"
                  placeholder="Ex: boutique-mulher-chic"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Nome da Vendedora / Consultora *</label>
                <input
                  type="text"
                  required
                  value={newStoreForm.consultantName}
                  onChange={(e) => setNewStoreForm({ ...newStoreForm, consultantName: e.target.value })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none"
                  placeholder="Ex: Fernanda"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">WhatsApp da Loja (Somente Números) *</label>
                <input
                  type="text"
                  required
                  value={newStoreForm.whatsappNumber}
                  onChange={(e) => setNewStoreForm({ ...newStoreForm, whatsappNumber: e.target.value.replace(/\D/g, '') })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none font-mono"
                  placeholder="Ex: 5511999998888"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">WhatsApp Formatado (Exibição) *</label>
                <input
                  type="text"
                  required
                  value={newStoreForm.whatsappDisplay}
                  onChange={(e) => setNewStoreForm({ ...newStoreForm, whatsappDisplay: e.target.value })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none"
                  placeholder="Ex: (11) 99999-8888"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Senha Padrão Inicial (Primeiro Acesso) *</label>
                <input
                  type="text"
                  required
                  readOnly
                  value={newStoreForm.pin}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl bg-stone-50 text-stone-700 font-mono"
                />
                <span className="text-[10px] text-[#7A6B73] mt-0.5 block">
                  Padrão igual para todas as lojas. O dono criará sua nova senha ao entrar pela 1ª vez.
                </span>
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Cidade - UF</label>
                <input
                  type="text"
                  value={newStoreForm.city || ''}
                  onChange={(e) => setNewStoreForm({ ...newStoreForm, city: e.target.value })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none"
                  placeholder="Ex: Campinas - SP"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Endereço da Loja Física</label>
                <input
                  type="text"
                  value={newStoreForm.address || ''}
                  onChange={(e) => setNewStoreForm({ ...newStoreForm, address: e.target.value })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none"
                  placeholder="Ex: Rua das Flores, 120"
                />
              </div>

              <div>
                <label className="block text-[#5A4D54] font-medium mb-1">Horário de Atendimento</label>
                <input
                  type="text"
                  value={newStoreForm.operatingHours || ''}
                  onChange={(e) => setNewStoreForm({ ...newStoreForm, operatingHours: e.target.value })}
                  className="w-full p-2.5 border border-[#F0D5DD] rounded-xl focus:border-[#B84E67] focus:outline-none"
                  placeholder="Ex: Segunda a Sábado, das 09h às 19h"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[#181316] font-bold mb-1 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#B84E67]" />
                  <span>Domínio Próprio do Cliente (Opcional)</span>
                </label>
                <input
                  type="text"
                  value={newStoreForm.customDomain || ''}
                  onChange={(e) => setNewStoreForm({ ...newStoreForm, customDomain: e.target.value.toLowerCase().trim() })}
                  className="w-full p-2.5 border border-[#B84E67]/50 rounded-xl focus:border-[#B84E67] focus:outline-none bg-white font-mono"
                  placeholder="Ex: www.minhaboutique.com.br ou lojadacliente.com.br"
                />
                <span className="text-[10px] text-[#7A6B73] mt-0.5 block">
                  Se o cliente já tiver um domínio registrado (ex: Registro.br, GoDaddy, Hostinger), basta apontar o domínio dele para este servidor. O sistema reconhecerá automaticamente!
                </span>
              </div>

              {/* Campo para enviar Logomarca da Nova Loja */}
              <div className="sm:col-span-3 bg-[#FAF6F7] border border-[#F0D5DD] rounded-xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[#181316] font-bold flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#B84E67]" />
                    <span>Logomarca da Loja (Opcional · JPG, PNG, WEBP, SVG)</span>
                  </label>
                  {newStoreForm.logoUrl && (
                    <button
                      type="button"
                      onClick={() => setNewStoreForm({ ...newStoreForm, logoUrl: '' })}
                      className="text-[11px] font-semibold text-red-600 hover:text-red-800 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Remover</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="w-28 h-16 rounded-xl bg-white border border-[#F0D5DD] flex items-center justify-center p-1.5 shrink-0 overflow-hidden">
                    {newStoreForm.logoUrl ? (
                      <img
                        src={newStoreForm.logoUrl}
                        alt="Prévia logo nova loja"
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <span className="text-[10px] text-[#A6939B] text-center leading-tight">
                        Sem logo (usa inicial)
                      </span>
                    )}
                  </div>

                  <div className="flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={newLogoInputRef}
                        type="file"
                        accept="image/jpeg,image/jpg,image/png,image/webp,image/svg+xml,image/gif,image/*"
                        onChange={(e) => handleLogoUpload(e, 'new')}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => newLogoInputRef.current?.click()}
                        disabled={isUploadingLogo === 'new'}
                        className="px-3.5 py-2 bg-[#181316] text-white hover:bg-[#2A2025] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-2xs"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#F5BAC7]" />
                        <span>{isUploadingLogo === 'new' ? 'Processando...' : 'Escolher Arquivo (JPG, PNG...)'}</span>
                      </button>

                      <input
                        type="text"
                        value={newStoreForm.logoUrl?.startsWith('data:') ? '' : (newStoreForm.logoUrl || '')}
                        onChange={(e) => setNewStoreForm({ ...newStoreForm, logoUrl: e.target.value.trim() })}
                        placeholder={newStoreForm.logoUrl?.startsWith('data:') ? 'Imagem enviada do aparelho (ou cole outro link)' : 'Ou cole o link (URL) da logomarca'}
                        className="flex-1 min-w-[200px] p-2 border border-[#F0D5DD] rounded-lg focus:border-[#B84E67] focus:outline-none bg-white text-xs"
                      />
                    </div>
                    <p className="text-[10px] text-[#7A6B73]">
                      Formatos aceitos: JPG, JPEG, PNG, WEBP, SVG e GIF. Você também pode enviar ou trocar depois em Editar Dados da Loja.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F2DEE4]">
              <button
                type="button"
                onClick={() => setIsCreatingNew(false)}
                className="px-4 py-2 border border-stone-200 text-stone-600 rounded-xl text-xs font-medium hover:bg-stone-50 cursor-pointer"
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="px-5 py-2.5 bg-gradient-to-r from-[#B84E67] to-[#8C3D5A] hover:brightness-110 text-white rounded-xl text-xs font-semibold shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Salvar e Ativar Nova Loja</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Guia Explicativo: Suporte a Domínio Próprio & White-Label */}
      <div className="bg-gradient-to-br from-[#FAF6F7] to-[#FFF5F7] rounded-2xl border border-[#F2DEE4] p-5 sm:p-6 space-y-4 text-xs text-[#5A4D54] leading-relaxed shadow-xs">
        <div className="flex items-center justify-between">
          <h4 className="font-editorial text-base sm:text-lg font-bold text-[#181316] flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#B84E67]" />
            Como Funciona o Cliente com Domínio Próprio (Ex: www.minhaloja.com.br)?
          </h4>
          <span className="text-[10px] uppercase font-bold tracking-wider bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded-full">
            100% Suportado
          </span>
        </div>

        <p className="text-[#5A4D54]">
          <strong>Sim, está totalmente configurado!</strong> O sistema possui suporte nativo a domínios próprios independentes. 
          Quando o cliente acessa através do domínio dele, o sistema lê o <code>hostname</code> da requisição e carrega 
          a loja, WhatsApp, vendedora e logotipo correspondentes de forma transparente:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-1">
          <div className="bg-white p-4 rounded-xl border border-[#F0D5DD] space-y-2">
            <div className="flex items-center gap-2 text-[#181316] font-bold">
              <span className="w-5 h-5 rounded-full bg-[#181316] text-[#F5BAC7] flex items-center justify-center text-[10px]">1</span>
              <span>Cadastro no Painel</span>
            </div>
            <p className="text-[11px] text-[#7A6B73]">
              Basta preencher o campo <strong>Domínio Próprio</strong> da loja com o endereço dele (ex: <code>www.lojadasandra.com.br</code>).
            </p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-[#F0D5DD] space-y-2">
            <div className="flex items-center gap-2 text-[#181316] font-bold">
              <span className="w-5 h-5 rounded-full bg-[#181316] text-[#F5BAC7] flex items-center justify-center text-[10px]">2</span>
              <span>Apontamento DNS</span>
            </div>
            <p className="text-[11px] text-[#7A6B73]">
              No provedor do cliente (Registro.br, GoDaddy, Hostinger, Cloudflare):
              <br />• Entrada <strong>CNAME</strong> <code>www</code> apontando para a sua hospedagem.
              <br />• Entrada <strong>A</strong> <code>@</code> apontando para o IP do servidor.
            </p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-[#F0D5DD] space-y-2">
            <div className="flex items-center gap-2 text-[#181316] font-bold">
              <span className="w-5 h-5 rounded-full bg-[#181316] text-[#F5BAC7] flex items-center justify-center text-[10px]">3</span>
              <span>Reconhecimento Automático</span>
            </div>
            <p className="text-[11px] text-[#7A6B73]">
              Ao acessar <code>www.lojadasandra.com.br</code>, a cliente não vê links com <code>?loja=</code>. 
              A loja abre diretamente com o visual, acervo e WhatsApp daquela cliente!
            </p>
          </div>
        </div>
      </div>

    </div>
  );
};
