import React, { useState } from 'react';
import { Lock, Eye, EyeOff, ShieldCheck, X, KeyRound, AlertCircle, Store, Shield, CheckCircle2 } from 'lucide-react';
import { useStore } from '../contexts/StoreContext';
import { DEFAULT_STORE_PIN } from '../data/defaultStores';

interface SellerAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (role: 'store_owner' | 'super_admin') => void;
  currentPin: string;
  masterAdminPin: string;
}

export const SellerAuthModal: React.FC<SellerAuthModalProps> = ({
  isOpen,
  onClose,
  onAuthenticated,
  currentPin,
  masterAdminPin,
}) => {
  const { currentStore, saveStoreConfig } = useStore();
  const [accessMode, setAccessMode] = useState<'store_owner' | 'super_admin'>('store_owner');
  const [step, setStep] = useState<'login' | 'force_change_pin'>('login');
  const [pinInput, setPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmNewPinInput, setConfirmNewPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const validStorePin = (currentStore.pin || currentPin || DEFAULT_STORE_PIN).trim();
  const validMasterPin = (masterAdminPin || 'adm2026').trim();

  const resetAll = () => {
    setAccessMode('store_owner');
    setStep('login');
    setPinInput('');
    setNewPinInput('');
    setConfirmNewPinInput('');
    setErrorMessage(null);
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const handleModeSwitch = (mode: 'store_owner' | 'super_admin') => {
    setAccessMode(mode);
    setStep('login');
    setPinInput('');
    setNewPinInput('');
    setConfirmNewPinInput('');
    setErrorMessage(null);
  };

  const handleSubmitLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const entered = pinInput.trim();

    if (accessMode === 'super_admin') {
      if (entered === validMasterPin) {
        resetAll();
        onAuthenticated('super_admin');
      } else {
        setErrorMessage('Senha do ADM das Aplicações incorreta.');
      }
      return;
    }

    if (entered === validStorePin) {
      const requiresPasswordSetup =
        currentStore.mustChangePin === true || validStorePin === DEFAULT_STORE_PIN;

      if (requiresPasswordSetup) {
        setErrorMessage(null);
        setPinInput('');
        setStep('force_change_pin');
        return;
      }

      resetAll();
      onAuthenticated('store_owner');
    } else {
      setErrorMessage(`PIN incorreto para a loja ${currentStore.name}.`);
    }
  };

  const handleSubmitNewPin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNew = newPinInput.trim();
    const cleanConfirm = confirmNewPinInput.trim();

    if (cleanNew.length < 4) {
      setErrorMessage('A nova senha deve ter pelo menos 4 caracteres.');
      return;
    }

    if (cleanNew === DEFAULT_STORE_PIN) {
      setErrorMessage(`Por segurança, escolha uma senha diferente da senha padrão (${DEFAULT_STORE_PIN}).`);
      return;
    }

    if (cleanNew !== cleanConfirm) {
      setErrorMessage('As senhas digitadas não coincidem. Verifique e tente novamente.');
      return;
    }

    saveStoreConfig({
      ...currentStore,
      pin: cleanNew,
      mustChangePin: false,
    });

    resetAll();
    onAuthenticated('store_owner');
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden border border-[#F2DEE4] animate-fadeIn">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-[#F2DEE4] bg-[#FAF6F7] flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
              step === 'force_change_pin'
                ? 'bg-emerald-700 text-white'
                : accessMode === 'super_admin'
                ? 'bg-indigo-950 text-indigo-200'
                : 'bg-[#181316] text-[#F5BAC7]'
            }`}>
              {step === 'force_change_pin' ? (
                <KeyRound className="w-4 h-4" />
              ) : accessMode === 'super_admin' ? (
                <Shield className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#B84E67] block">
                {step === 'force_change_pin'
                  ? 'Primeiro Acesso / Redefinição'
                  : accessMode === 'super_admin'
                  ? 'Administração Geral'
                  : 'Acesso Exclusivo da Loja'}
              </span>
              <h3 className="font-editorial text-lg font-medium text-[#181316] truncate">
                {step === 'force_change_pin'
                  ? `Nova Senha · ${currentStore.name}`
                  : accessMode === 'super_admin'
                  ? 'ADM das Aplicações'
                  : currentStore.name}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-full cursor-pointer shrink-0"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'force_change_pin' ? (
          /* Etapa obrigatória: Criar nova senha no primeiro acesso ou após reset pelo ADM */
          <form onSubmit={handleSubmitNewPin} className="p-6 space-y-4">
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
              <strong>Primeiro acesso ou senha resetada:</strong> crie agora sua nova senha exclusiva para a loja <strong>{currentStore.name}</strong>. Ela ficará salva no banco de dados da sua loja.
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#181316]">
                  Nova Senha da Loja (mín. 4 caracteres)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showNewPin ? 'text' : 'password'}
                    autoFocus
                    required
                    minLength={4}
                    placeholder="Crie sua nova senha pessoal"
                    value={newPinInput}
                    onChange={(e) => {
                      setNewPinInput(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className="w-full text-sm pl-9 pr-10 py-2.5 border border-[#F0D5DD] rounded-xl focus:outline-none focus:border-[#B84E67] focus:ring-1 focus:ring-[#B84E67]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPin(!showNewPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-1 cursor-pointer"
                    aria-label={showNewPin ? 'Ocultar senha' : 'Ver senha'}
                  >
                    {showNewPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-[#181316]">
                  Confirmar Nova Senha
                </label>
                <div className="relative">
                  <CheckCircle2 className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showNewPin ? 'text' : 'password'}
                    required
                    minLength={4}
                    placeholder="Repita a nova senha"
                    value={confirmNewPinInput}
                    onChange={(e) => {
                      setConfirmNewPinInput(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className="w-full text-sm pl-9 pr-4 py-2.5 border border-[#F0D5DD] rounded-xl focus:outline-none focus:border-[#B84E67] focus:ring-1 focus:ring-[#B84E67]"
                  />
                </div>
              </div>

              {errorMessage && (
                <div className="flex items-start gap-1.5 text-xs text-red-600 pt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 py-2.5 border border-stone-200 text-stone-600 rounded-xl text-xs font-medium hover:bg-stone-50 cursor-pointer"
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="flex-1 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Salvar & Entrar</span>
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Mode Selector: Dono da Loja vs ADM das Aplicações */}
            <div className="px-6 pt-4">
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#FAF6F7] rounded-xl border border-[#F0D5DD]">
                <button
                  type="button"
                  onClick={() => handleModeSwitch('store_owner')}
                  className={`py-2 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    accessMode === 'store_owner'
                      ? 'bg-[#181316] text-white shadow-xs'
                      : 'text-[#5A4D54] hover:text-[#181316]'
                  }`}
                >
                  <Store className="w-3.5 h-3.5 text-[#F5BAC7]" />
                  <span>Dono da Loja</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleModeSwitch('super_admin')}
                  className={`py-2 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    accessMode === 'super_admin'
                      ? 'bg-indigo-950 text-white shadow-xs'
                      : 'text-[#5A4D54] hover:text-[#181316]'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5 text-indigo-300" />
                  <span>ADM Aplicações</span>
                </button>
              </div>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSubmitLogin} className="p-6 pt-4 space-y-4">
              <p className="text-xs text-[#5A4D54] leading-relaxed">
                {accessMode === 'super_admin' ? (
                  <>
                    Área restrita do <strong>ADM das Aplicações</strong> para gerenciar o painel <strong>Multi-Lojas</strong>, resetar senhas, configurar domínios e banco de dados.
                  </>
                ) : (
                  <>
                    Acesso privado de <strong>{currentStore.consultantName || 'proprietário'}</strong> para gerenciar exclusivamente a loja <strong>{currentStore.name}</strong>.
                    {currentStore.mustChangePin && (
                      <span className="block mt-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-medium">
                        Primeiro acesso: digite a senha padrão fornecida para cadastrar sua senha pessoal.
                      </span>
                    )}
                  </>
                )}
              </p>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#181316]">
                  {accessMode === 'super_admin'
                    ? 'Senha Master do ADM'
                    : `Senha / PIN da Loja (${currentStore.name})`}
                </label>

                <div className="relative">
                  <KeyRound className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPin ? 'text' : 'password'}
                    autoFocus
                    required
                    placeholder={
                      accessMode === 'super_admin'
                        ? 'Digite a senha master do ADM'
                        : 'Digite a senha da sua loja'
                    }
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className="w-full text-sm pl-9 pr-10 py-2.5 border border-[#F0D5DD] rounded-xl focus:outline-none focus:border-[#B84E67] focus:ring-1 focus:ring-[#B84E67]"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-1 cursor-pointer"
                    aria-label={showPin ? 'Ocultar senha' : 'Ver senha'}
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {errorMessage && (
                  <div className="flex items-center gap-1.5 text-xs text-red-600 pt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleClose}
                  className="flex-1 py-2.5 border border-stone-200 text-stone-600 rounded-xl text-xs font-medium hover:bg-stone-50 cursor-pointer"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className={`flex-1 py-2.5 text-white rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer ${
                    accessMode === 'super_admin'
                      ? 'bg-indigo-950 hover:bg-indigo-900'
                      : 'bg-[#181316] hover:bg-[#2A2025]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#F5BAC7]" />
                  <span>{accessMode === 'super_admin' ? 'Entrar como ADM' : 'Acessar Loja'}</span>
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
