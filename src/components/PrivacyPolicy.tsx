import { motion } from 'motion/react';
import { Shield } from 'lucide-react';

export default function PrivacyPolicy() {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto py-24 px-8 space-y-24"
    >
      <div className="text-center space-y-6">
        <div className="inline-flex items-center justify-center w-20 h-20 bg-accent-light rounded-none mb-4">
          <Shield className="text-ink w-10 h-10" />
        </div>
        <h2 className="text-6xl font-serif font-light text-ink italic">Confidentialité</h2>
        <p className="text-muted uppercase tracking-[0.4em] text-[10px] font-semibold">Kor Group / Plume Edition — Dernière mise à jour : Mars 2026</p>
      </div>

      <div className="space-y-16 text-ink/80 leading-relaxed font-serif">
        <section className="space-y-6">
          <h3 className="text-3xl font-serif italic font-light text-ink">1. Collecte des données</h3>
          <p className="text-xl font-light italic">
            Plume collecte uniquement les informations strictement nécessaires à la génération de vos lettres de motivation : 
            votre parcours professionnel, vos compétences et les détails du poste visé. Ces données sont fournies volontairement par vous via notre formulaire.
          </p>
        </section>

        <section className="space-y-6">
          <h3 className="text-3xl font-serif italic font-light text-ink">2. Utilisation des données</h3>
          <p className="text-xl font-light italic">
            Vos données sont utilisées exclusivement pour :
          </p>
          <ul className="space-y-4 text-lg font-light italic border-l border-ink/10 pl-8">
            <li>Générer des lettres de motivation personnalisées via nos modèles d'IA.</li>
            <li>Gérer votre historique de génération local (stocké dans votre navigateur).</li>
            <li>Traiter vos paiements via notre partenaire sécurisé Stripe.</li>
          </ul>
        </section>

        <section className="space-y-6">
          <h3 className="text-3xl font-serif italic font-light text-ink">3. Conservation et Sécurité</h3>
          <p className="text-xl font-light italic">
            Nous ne stockons pas vos données personnelles sur nos serveurs de manière permanente. Les informations saisies dans le formulaire sont traitées en temps réel pour la génération et ne sont pas conservées au-delà de la session, sauf si vous choisissez de les enregistrer localement dans votre navigateur.
          </p>
        </section>

        <section className="space-y-6">
          <h3 className="text-3xl font-serif italic font-light text-ink">4. Partage avec des tiers</h3>
          <p className="text-xl font-light italic">
            Nous partageons vos données uniquement avec les services tiers nécessaires au fonctionnement de l'application :
          </p>
          <ul className="space-y-4 text-lg font-light italic border-l border-ink/10 pl-8">
            <li><strong>Anthropic/Google :</strong> Pour le traitement de l'IA (les données sont anonymisées autant que possible).</li>
            <li><strong>Stripe :</strong> Pour la gestion sécurisée des transactions financières.</li>
          </ul>
        </section>

        <section className="space-y-6">
          <h3 className="text-3xl font-serif italic font-light text-ink">5. Vos droits</h3>
          <p className="text-xl font-light italic">
            Conformément au RGPD, vous disposez d'un droit d'accès, de rectification et de suppression de vos données. Comme nous stockons peu de données sur nos serveurs, la plupart de vos informations peuvent être gérées en vidant le cache de votre navigateur.
          </p>
        </section>
      </div>
    </motion.div>
  );
}
