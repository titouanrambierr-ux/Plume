import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, FileText, PenTool, History, ArrowLeft, CreditCard, CheckCircle2, X, Check } from 'lucide-react';
import StepWizard from './components/StepWizard';
import LetterPreview from './components/LetterPreview';
import PrivacyPolicy from './components/PrivacyPolicy';
import TermsOfService from './components/TermsOfService';
import ContactChat from './components/ContactChat';
import { UserProfile, ApplicationDetails, CoverLetterRequest } from './types';
import { generateCoverLetter, createCheckoutSession, getUsage, verifyPayment } from './services/claude';
import { cn } from './lib/utils';

export default function App() {
  const [view, setView] = useState<'landing' | 'wizard' | 'preview' | 'pricing' | 'privacy' | 'terms' | 'contact'>('landing');
  const [isGenerating, setIsGenerating] = useState(false);
  const [letter, setLetter] = useState<{ text: string; isPreview: boolean } | null>(null);
  const [lastRequest, setLastRequest] = useState<CoverLetterRequest | null>(null);
  const [usage, setUsage] = useState<{ count: number; limit: number; expiresAt?: number } | null>(null);
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [history, setHistory] = useState<{ id: string; date: string; position: string; company: string; content: string }[]>([]);

  useEffect(() => {
    // Load history from localStorage
    const savedHistory = localStorage.getItem('plume_history');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }

    const fetchUsage = async () => {
      try {
        const data = await getUsage();
        setUsage(data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchUsage();

    // Check for payment status in URL
    const urlParams = new URLSearchParams(window.location.search);
    const sessionId = urlParams.get('session_id');
    const paymentStatus = urlParams.get('payment');

    if (paymentStatus === 'success' && sessionId) {
      const verify = async () => {
        try {
          const result = await verifyPayment(sessionId);
          if (result.success) {
            // Set plan expiry in localStorage as requested
            const days = result.planId === 'week' ? 7 : 30;
            const expiryDate = new Date();
            expiryDate.setDate(expiryDate.getDate() + days);
            localStorage.setItem('plume_plan_expiry', expiryDate.toISOString());
            
            alert(`Paiement réussi ! Votre accès illimité est activé jusqu'au ${expiryDate.toLocaleDateString('fr-FR')}.`);
            
            // Refresh usage
            const data = await getUsage();
            setUsage(data);
            // Clean URL
            window.history.replaceState({}, '', window.location.pathname);
          }
        } catch (err) {
          console.error("Verification error:", err);
        }
      };
      verify();
    } else if (paymentStatus === 'success') {
      alert("Paiement réussi !");
    }
  }, []);

  const handleStart = () => {
    const expiry = localStorage.getItem('plume_plan_expiry');
    const isPaid = expiry && new Date(expiry) > new Date();
    
    if (!isPaid && usage && usage.count >= 1) {
      setShowPricingModal(true);
    } else {
      setView('wizard');
    }
  };

  const handleComplete = async (profile: UserProfile, details: ApplicationDetails) => {
    setIsGenerating(true);
    setView('preview');
    
    const planExpiryDate = localStorage.getItem('plume_plan_expiry');
    const request: CoverLetterRequest & { planExpiryDate?: string | null } = { 
      profile, 
      details,
      planExpiryDate 
    };
    setLastRequest(request);
    
    try {
      const result = await generateCoverLetter(request);
      setLetter(result);
      
      // Save to history
      if (result) {
        const newEntry = {
          id: Date.now().toString(),
          date: new Date().toLocaleDateString('fr-FR'),
          position: details.targetPosition || 'Candidature',
          company: details.companyName || 'Spontanée',
          content: result.text
        };
        const updatedHistory = [newEntry, ...history].slice(0, 5); // Keep last 5
        setHistory(updatedHistory);
        localStorage.setItem('plume_history', JSON.stringify(updatedHistory));
      }

      // Refresh usage after generation
      const newUsage = await getUsage();
      setUsage(newUsage);
    } catch (error: any) {
      console.error(error);
      if (error.message.includes("Limit reached")) {
        setShowPricingModal(true);
        setView('landing');
      } else {
        setLetter({ text: error.message || "Erreur lors de la génération, réessaie.", isPreview: false });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpgrade = async (priceId: string, limit: number) => {
    try {
      const { url } = await createCheckoutSession(priceId, limit);
      window.location.href = url;
    } catch (err) {
      alert("Erreur lors de la redirection vers Stripe.");
    }
  };

  const PLANS = [
    {
      id: 'gratuit',
      name: 'Découverte',
      price: '0€',
      limit: 1,
      description: 'Découvrez la puissance de Plume',
      features: ['1 lettre offerte', 'Analyse de profil', 'Export texte brut'],
      cta: 'Essayer gratuitement'
    },
    {
      id: 'semaine',
      name: 'Semaine',
      price: '9,90€',
      limit: 9999,
      priceId: import.meta.env.VITE_STRIPE_PRICE_WEEK || 'price_1T7dc5GyyK4nIHPgt30Hgcrr',
      description: 'Idéal pour une recherche active',
      features: ['Lettres illimitées (7j)', 'Analyse CV incluse', 'Export PDF + Word', 'Support prioritaire'],
      cta: 'Choisir ce pack'
    },
    {
      id: 'mensuel',
      name: 'Mensuel',
      price: '14,90€',
      limit: 9999,
      priceId: import.meta.env.VITE_STRIPE_PRICE_MONTH || 'price_1T7dbeGyyK4nIHPgf8HSXE5X',
      description: 'Le choix des carrières ambitieuses',
      features: ['Lettres illimitées (30j)', 'Analyse CV incluse', 'Export PDF + Word', 'Badge POPULAIRE', 'Support prioritaire'],
      popular: true,
      cta: 'Accès Illimité'
    }
  ];

  const handleRegenerate = async (refinement?: string) => {
    if (!lastRequest) return;
    setIsGenerating(true);
    try {
      const result = await generateCoverLetter({ ...lastRequest, refinement });
      setLetter(result);
    } catch (error: any) {
      console.error(error);
      alert(error.message || "Erreur lors de la régénération.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="px-8 py-16 flex items-center justify-between max-w-[1800px] mx-auto w-full z-10">
        <div 
          className="flex items-center gap-6 cursor-pointer group"
          onClick={() => { setView('landing'); window.scrollTo(0, 0); }}
        >
          <div className="relative">
            <Logo className="w-14 h-14 text-ink relative transform group-hover:rotate-12 transition-all duration-1000" />
          </div>
          <div className="flex flex-col">
            <h1 className="text-4xl font-serif font-medium tracking-tight text-ink leading-none">Plume</h1>
            <span className="text-[9px] uppercase tracking-[0.5em] text-muted font-bold mt-2">Kor Group Edition</span>
          </div>
        </div>
        
        <nav className="flex items-center gap-16">
          <div className="hidden md:flex items-center gap-12">
            <button 
              onClick={() => { setView('landing'); window.scrollTo(0, 0); }}
              className={cn(
                "text-[10px] font-bold uppercase tracking-[0.3em] transition-all duration-500 hover:text-ink",
                view === 'landing' ? "text-ink" : "text-muted"
              )}
            >
              Héritage
            </button>
            <button 
              onClick={() => { setView('pricing'); window.scrollTo(0, 0); }}
              className={cn(
                "text-[10px] font-bold uppercase tracking-[0.3em] transition-all duration-500 hover:text-ink",
                view === 'pricing' ? "text-ink" : "text-muted"
              )}
            >
              Collections
            </button>
            <button 
              onClick={() => { setView('contact'); window.scrollTo(0, 0); }}
              className={cn(
                "text-[10px] font-bold uppercase tracking-[0.3em] transition-all duration-500 hover:text-ink",
                view === 'contact' ? "text-ink" : "text-muted"
              )}
            >
              Conciergerie
            </button>
          </div>
          
          <button 
            onClick={handleStart}
            className="px-10 py-4 bg-ink text-white text-[10px] font-bold uppercase tracking-[0.4em] hover:bg-ink/90 transition-all shadow-2xl active:scale-95"
          >
            Commencer
          </button>
        </nav>
      </header>

      <main className="flex-1 px-6">
        <AnimatePresence mode="wait">
          {view === 'landing' && (
            <motion.div
              key="landing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grain-bg"
            >
              {/* Hero Section */}
              <section className="max-w-[1800px] mx-auto py-24 md:py-40 flex flex-col md:flex-row items-center gap-24">
                <div className="w-full md:w-[55%] space-y-12 stagger-fade-in relative">
                  <div className="absolute -left-12 top-0 vertical-text text-[10px] uppercase tracking-[0.5em] text-muted hidden xl:block">
                    Est. 2026 — Paris / Kor Group
                  </div>
                  <div className="space-y-8">
                    <div className="inline-flex items-center gap-3 text-muted text-[10px] font-semibold uppercase tracking-[0.3em]">
                      <span className="w-8 h-[1px] bg-muted/30"></span>
                      L'excellence rédactionnelle
                    </div>
                    <h2 className="text-7xl md:text-[110px] font-serif font-light text-ink leading-[0.9] tracking-tight">
                      L'art de la<br />
                      <span className="italic">conviction.</span>
                    </h2>
                    <p className="text-xl md:text-2xl text-muted max-w-xl leading-relaxed font-serif italic font-light">
                      Plume ne rédige pas de simples lettres. Nous sculptons votre héritage professionnel pour captiver les esprits les plus exigeants.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-8 pt-8">
                    <button
                      onClick={handleStart}
                      className="w-full sm:w-auto px-12 py-6 bg-ink text-white rounded-none font-medium text-xs uppercase tracking-[0.3em] hover:bg-ink/90 hover:-translate-y-1 transition-all duration-500 shadow-2xl flex items-center justify-center gap-4 group"
                    >
                      Commencer l'expérience
                      <ArrowLeft className="w-4 h-4 rotate-180 group-hover:translate-x-1 transition-transform" />
                    </button>
                    <button 
                      onClick={() => setView('pricing')}
                      className="w-full sm:w-auto px-12 py-6 bg-transparent text-ink border border-ink/20 rounded-none font-medium text-xs uppercase tracking-[0.3em] hover:bg-ink/5 transition-all duration-500"
                    >
                      La Collection
                    </button>
                  </div>
                </div>

                <div className="w-full md:w-[45%] relative animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
                  <div className="aspect-[3/4] bg-accent-light overflow-hidden shadow-2xl relative group oval-mask">
                    <img 
                      src="https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&q=80&w=1200" 
                      alt="Writing desk" 
                      className="w-full h-full object-cover grayscale opacity-90 group-hover:scale-105 transition-transform duration-[2000ms]"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-ink/5 mix-blend-multiply" />
                  </div>
                  <div className="absolute -bottom-12 -left-12 p-10 bg-white shadow-2xl max-w-xs hidden lg:block">
                    <p className="font-serif italic text-ink text-xl leading-relaxed">"La simplicité est la sophistication suprême."</p>
                    <p className="text-[10px] uppercase tracking-widest text-muted mt-4">— Kor Group Philosophy</p>
                  </div>
                </div>
              </section>

              {/* Social Proof Band */}
              <section className="w-screen relative left-1/2 right-1/2 -ml-[50vw] -mr-[50vw] border-y border-ink/5 py-12 overflow-hidden bg-white">
                <div className="flex items-center justify-center gap-16 md:gap-32 text-ink/40 font-sans text-[10px] font-semibold uppercase tracking-[0.4em] whitespace-nowrap">
                  <span>+2 400 Héritages créés</span>
                  <span className="w-1 h-1 bg-ink/20 rounded-full"></span>
                  <span>94% de réussite</span>
                  <span className="w-1 h-1 bg-ink/20 rounded-full"></span>
                  <span>Excellence certifiée</span>
                </div>
              </section>

              {/* Features Section */}
              <section className="py-40 max-w-[1800px] mx-auto">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-0 border border-ink/5">
                  <div className="p-16 flex flex-col items-start space-y-8 group border-r border-ink/5">
                    <span className="text-[10px] font-bold text-muted uppercase tracking-[0.4em]">01 / Précision</span>
                    <h3 className="text-4xl font-serif italic font-light text-ink">Haute Couture</h3>
                    <p className="text-muted leading-relaxed font-serif text-lg italic font-light">
                      Chaque mot est sélectionné avec une intention pure, créant une harmonie parfaite entre votre passé et votre futur.
                    </p>
                  </div>
                  <div className="p-16 flex flex-col items-start space-y-8 group border-r border-ink/5">
                    <span className="text-[10px] font-bold text-muted uppercase tracking-[0.4em]">02 / Impact</span>
                    <h3 className="text-4xl font-serif italic font-light text-ink">Chirurgical</h3>
                    <p className="text-muted leading-relaxed font-serif text-lg italic font-light">
                      Nous identifions les leviers psychologiques qui déclenchent l'intérêt immédiat des décideurs.
                    </p>
                  </div>
                  <div className="p-16 flex flex-col items-start space-y-8 group">
                    <span className="text-[10px] font-bold text-muted uppercase tracking-[0.4em]">03 / Temps</span>
                    <h3 className="text-4xl font-serif italic font-light text-ink">Instantané</h3>
                    <p className="text-muted leading-relaxed font-serif text-lg italic font-light">
                      L'excellence n'attend pas. Obtenez un résultat de classe mondiale en quelques secondes seulement.
                    </p>
                  </div>
                </div>
              </section>

              {/* Pricing Section */}
              <section className="max-w-6xl mx-auto py-40 space-y-24">
                <div className="text-center space-y-6">
                  <h2 className="text-6xl font-serif font-light text-ink">Investissez dans votre <span className="italic">prestige.</span></h2>
                  <p className="text-muted text-[11px] uppercase tracking-[0.4em] max-w-2xl mx-auto">Accès exclusif, sans compromis.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-0 border border-ink/5">
                  {PLANS.map((plan) => (
                    <div 
                      key={plan.id}
                      className={cn(
                        "p-16 flex flex-col space-y-12 relative transition-all duration-700 border-r border-ink/5 last:border-r-0",
                        plan.popular 
                          ? "bg-ink text-white" 
                          : "bg-white hover:bg-bg"
                      )}
                    >
                      <div className="space-y-4">
                        <h3 className="text-3xl font-serif italic font-light">
                          {plan.name}
                        </h3>
                        <p className={cn("text-[10px] uppercase tracking-[0.3em]", plan.popular ? "text-white/50" : "text-muted")}>
                          {plan.description}
                        </p>
                      </div>
                      <div className="text-6xl font-serif font-light">
                        {plan.price}
                      </div>
                      {plan.popular && (
                        <div className="absolute top-8 right-8 text-[9px] font-bold uppercase tracking-[0.3em] opacity-40">
                          Signature
                        </div>
                      )}
                      <ul className="space-y-6 flex-1">
                        {plan.features.map((feature, i) => (
                          <li key={i} className="flex items-center gap-4 text-[11px] uppercase tracking-widest font-medium">
                            <div className={cn("w-1.5 h-1.5 rounded-full", plan.popular ? "bg-white/20" : "bg-ink/10")} />
                            {feature}
                          </li>
                        ))}
                      </ul>
                      <button 
                        onClick={() => plan.id === 'gratuit' ? handleStart() : handleUpgrade(plan.priceId!, plan.limit)}
                        className={cn(
                          "w-full py-6 rounded-none font-medium text-[10px] uppercase tracking-[0.3em] transition-all duration-500",
                          plan.popular 
                            ? "bg-white text-ink hover:bg-white/90" 
                            : "bg-ink text-white hover:bg-ink/90"
                        )}
                      >
                        {plan.cta}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </motion.div>
          )}

          {view === 'pricing' && (
            <motion.div
              key="pricing"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-6xl mx-auto py-24 space-y-16"
            >
              <div className="text-center space-y-4">
                <h2 className="text-5xl font-display font-bold text-ink">Tarifs simples et transparents</h2>
                <p className="text-muted text-lg uppercase tracking-widest text-sm">Choisissez le pack qui correspond à vos besoins</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                {PLANS.map((plan) => (
                  <div 
                    key={plan.id}
                    className={cn(
                      "p-10 rounded-lg border flex flex-col space-y-10 relative overflow-hidden transition-all",
                      plan.popular 
                        ? "bg-ink border-ink text-white shadow-2xl scale-105 z-10" 
                        : "bg-surface border-ink/5 shadow-sm hover:border-accent/40"
                    )}
                  >
                    {plan.popular && (
                      <div className="absolute top-6 right-6 bg-accent text-white px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest">
                        Populaire
                      </div>
                    )}
                    <div className="space-y-3">
                      <h3 className={cn("text-2xl font-display font-bold", plan.popular ? "text-white" : "text-ink")}>
                        {plan.name}
                      </h3>
                      <p className={cn("text-xs uppercase tracking-widest", plan.popular ? "text-white/60" : "text-muted")}>
                        {plan.description}
                      </p>
                    </div>
                    <div className={cn("text-5xl font-bold", plan.popular ? "text-white" : "text-ink")}>
                      {plan.price}
                    </div>
                    
                    <ul className="space-y-5 flex-1">
                      {plan.features.map((feature, i) => (
                        <li key={i} className={cn("flex items-center gap-4 text-sm", plan.popular ? "text-white/80" : "text-ink/80")}>
                          <div className={cn(
                            "w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0",
                            plan.popular ? "bg-white/10 text-white" : "bg-bg text-ink"
                          )}>
                            <Check className="w-3 h-3" />
                          </div>
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <button 
                      onClick={() => handleUpgrade(plan.priceId!, plan.limit)}
                      className={cn(
                        "w-full py-5 rounded-lg font-bold transition-all uppercase tracking-widest text-xs",
                        plan.popular ? "bg-accent text-white hover:bg-[#b05532]" : "bg-ink text-white hover:bg-ink/90"
                      )}
                    >
                      Choisir ce pack
                    </button>
                  </div>
                ))}
              </div>
              
              <div className="text-center pt-12 border-t border-ink/5">
                <p className="text-ink font-bold uppercase tracking-widest text-xs">Aucun abonnement — accès immédiat après paiement</p>
                <p className="text-muted text-[10px] uppercase tracking-widest mt-2">Paiement sécurisé par Stripe.</p>
              </div>
            </motion.div>
          )}

          {view === 'wizard' && (
            <motion.div
              key="wizard"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="py-12"
            >
              <StepWizard onComplete={handleComplete} isGenerating={isGenerating} />
            </motion.div>
          )}

          {view === 'preview' && (
            <motion.div
              key="preview"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="py-20"
            >
              {isGenerating ? (
                <div className="max-w-2xl mx-auto text-center space-y-10 py-32">
                  <div className="relative inline-block">
                    <div className="w-32 h-32 border border-ink/5 border-t-accent rounded-full animate-spin" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 bg-surface rounded-full flex items-center justify-center shadow-lg">
                      <PenTool className="text-accent w-8 h-8" />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <h3 className="text-4xl font-display font-bold text-ink">Plume rédige votre futur...</h3>
                    <p className="text-muted uppercase tracking-[0.3em] text-xs animate-pulse">Analyse de votre profil & Adaptation sur mesure</p>
                  </div>
                </div>
              ) : (
                letter && <LetterPreview content={letter.text} isPreview={letter.isPreview} onRegenerate={handleRegenerate} isGenerating={isGenerating} />
              )}
            </motion.div>
          )}

          {view === 'privacy' && <PrivacyPolicy key="privacy" />}
          {view === 'terms' && <TermsOfService key="terms" />}
          {view === 'contact' && <ContactChat key="contact" />}
        </AnimatePresence>
      </main>

      {/* Pricing Modal */}
      <AnimatePresence>
        {showPricingModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPricingModal(false)}
              className="absolute inset-0 bg-ink/60 backdrop-blur-sm" 
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-surface w-full max-w-4xl rounded-xl p-8 md:p-12 shadow-2xl space-y-12 overflow-y-auto max-h-[90vh]"
            >
              <button 
                onClick={() => setShowPricingModal(false)}
                className="absolute top-6 right-6 p-2 text-muted hover:text-ink transition-all"
              >
                <X className="w-6 h-6" />
              </button>

              <div className="text-center space-y-4">
                <h3 className="text-4xl font-display font-bold text-ink">Refonte de votre carrière</h3>
                <p className="text-muted max-w-lg mx-auto">Choisissez le plan qui vous correspond pour décrocher votre prochain entretien avec une lettre de motivation percutante.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {PLANS.map((plan) => (
                  <div 
                    key={plan.id} 
                    className={cn(
                      "relative p-8 rounded-lg border transition-all flex flex-col h-full",
                      plan.popular 
                        ? "bg-ink text-white border-ink shadow-2xl scale-105 z-10" 
                        : "bg-surface text-ink border-ink/5 hover:border-accent/40"
                    )}
                  >
                    {plan.popular && (
                      <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-accent text-white text-[10px] font-bold px-4 py-1 rounded-full uppercase tracking-widest">
                        POPULAIRE
                      </div>
                    )}
                    
                    <div className="mb-10">
                      <h4 className="text-xl font-display font-bold mb-2">{plan.name}</h4>
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-bold">{plan.price}</span>
                      </div>
                      <p className={cn("text-xs mt-4 uppercase tracking-widest", plan.popular ? "text-white/60" : "text-muted")}>
                        {plan.description}
                      </p>
                    </div>

                    <ul className="space-y-4 mb-10 flex-grow">
                      {plan.features.map((feature, i) => (
                        <li key={i} className="flex items-center gap-3 text-sm">
                          <div className={cn(
                            "w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0",
                            plan.popular ? "bg-white/10 text-white" : "bg-bg text-ink"
                          )}>
                            <Check className="w-3 h-3" />
                          </div>
                          <span className={plan.popular ? "text-white/80" : "text-ink/80"}>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    <button 
                      onClick={() => {
                        if (plan.id === 'gratuit') {
                          setView('wizard');
                          setShowPricingModal(false);
                        } else {
                          handleUpgrade(plan.priceId!, plan.limit);
                        }
                      }}
                      className={cn(
                        "w-full py-4 rounded-lg font-bold transition-all uppercase tracking-widest text-xs",
                        plan.popular 
                          ? "bg-accent text-white hover:bg-[#b05532]" 
                          : "bg-ink text-white hover:bg-ink/90"
                      )}
                    >
                      {plan.cta}
                    </button>
                  </div>
                ))}
              </div>
              
              <div className="text-center space-y-2 pt-4 border-t border-ink/5">
                <p className="text-xs font-bold text-ink uppercase tracking-widest">Aucun abonnement — accès immédiat après paiement</p>
                <p className="text-[10px] text-muted uppercase tracking-widest">Paiement sécurisé par Stripe.</p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="px-8 py-32 bg-ink text-white/30 mt-40">
        <div className="max-w-[1800px] mx-auto grid grid-cols-1 md:grid-cols-2 items-start gap-24">
          <div className="space-y-12">
            <div className="flex items-center gap-4">
              <Logo className="w-12 h-12 text-white/80" />
              <h1 className="text-2xl font-serif font-medium tracking-tight text-white">Plume</h1>
            </div>
            <p className="text-xs max-w-xs leading-relaxed uppercase tracking-widest font-light">Le service de rédaction d'élite pour les candidats qui visent l'excellence absolue.</p>
            <div className="space-y-4 pt-8 border-t border-white/5">
              <p className="text-[9px] uppercase tracking-[0.3em]">© 2026 Plume — Kor Group Edition</p>
              <div className="flex items-center gap-3">
                <span className="text-[9px] uppercase tracking-[0.3em] opacity-30">Artisanat numérique par</span>
                <span className="text-[9px] uppercase tracking-[0.3em] font-bold text-white/50">Kor Group</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-16 gap-y-8 justify-start md:justify-end">
            <button 
              onClick={() => { setView('privacy'); window.scrollTo(0, 0); }}
              className="hover:text-white text-[10px] transition-all duration-300 uppercase tracking-[0.3em]"
            >
              Confidentialité
            </button>
            <button 
              onClick={() => { setView('terms'); window.scrollTo(0, 0); }}
              className="hover:text-white text-[10px] transition-all duration-300 uppercase tracking-[0.3em]"
            >
              Conditions
            </button>
            <button 
              onClick={() => { setView('contact'); window.scrollTo(0, 0); }}
              className="hover:text-white text-[10px] transition-all duration-300 uppercase tracking-[0.3em]"
            >
              Conciergerie
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Logo({ className }: { className?: string }) {
  return (
    <svg 
      viewBox="0 0 100 100" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path 
        d="M30 70C30 70 35 45 50 30C65 15 80 20 80 20C80 20 75 35 60 50C45 65 30 70 30 70Z" 
        stroke="currentColor" 
        strokeWidth="2" 
        strokeLinecap="round" 
        strokeLinejoin="round"
      />
      <path 
        d="M30 70L20 80" 
        stroke="currentColor" 
        strokeWidth="2" 
        strokeLinecap="round"
      />
      <path 
        d="M45 45L40 50" 
        stroke="currentColor" 
        strokeWidth="1" 
        strokeLinecap="round"
      />
      <path 
        d="M55 35L50 40" 
        stroke="currentColor" 
        strokeWidth="1" 
        strokeLinecap="round"
      />
      <circle cx="30" cy="70" r="2" fill="currentColor" />
    </svg>
  );
}

function Target({ className }: { className?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="24" 
      height="24" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
}
