import { motion } from 'motion/react';
import { Shield } from 'lucide-react';

export default function PrivacyPolicy() {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto py-12 px-6 space-y-12"
    >
      <div className="text-center space-y-4">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-accent-light rounded-full mb-4">
          <Shield className="text-accent w-8 h-8" />
        </div>
        <h2 className="text-5xl font-display font-bold text-ink">Politique de Confidentialité</h2>
        <p className="text-muted uppercase tracking-widest text-sm">Dernière mise à jour : 7 Mars 2026</p>
      </div>

      <div className="prose prose-stone max-w-none space-y-8 text-ink/80 leading-relaxed">
        <section className="space-y-4">
          <h3 className="text-2xl font-display font-bold text-ink italic">1. Collecte des données</h3>
          <p>
            Plume collecte uniquement les informations strictement nécessaires à la génération de vos lettres de motivation : 
            votre parcours professionnel, vos compétences et les détails du poste visé. Ces données sont fournies volontairement par vous via notre formulaire.
          </p>
        </section>

        <section className="space-y-4">
          <h3 className="text-2xl font-display font-bold text-ink italic">2. Utilisation des données</h3>
          <p>
            Vos données sont utilisées exclusivement pour :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Générer des lettres de motivation personnalisées via nos modèles d'IA.</li>
            <li>Gérer votre historique de génération local (stocké dans votre navigateur).</li>
            <li>Traiter vos paiements via notre partenaire sécurisé Stripe.</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h3 className="text-2xl font-display font-bold text-ink italic">3. Conservation et Sécurité</h3>
          <p>
            Nous ne stockons pas vos données personnelles sur nos serveurs de manière permanente. Les informations saisies dans le formulaire sont traitées en temps réel pour la génération et ne sont pas conservées au-delà de la session, sauf si vous choisissez de les enregistrer localement dans votre navigateur.
          </p>
        </section>

        <section className="space-y-4">
          <h3 className="text-2xl font-display font-bold text-ink italic">4. Partage avec des tiers</h3>
          <p>
            Nous partageons vos données uniquement avec les services tiers nécessaires au fonctionnement de l'application :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li><strong>Anthropic/Google :</strong> Pour le traitement de l'IA (les données sont anonymisées autant que possible).</li>
            <li><strong>Stripe :</strong> Pour la gestion sécurisée des transactions financières.</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h3 className="text-2xl font-display font-bold text-ink italic">5. Vos droits</h3>
          <p>
            Conformément au RGPD, vous disposez d'un droit d'accès, de rectification et de suppression de vos données. Comme nous stockons peu de données sur nos serveurs, la plupart de vos informations peuvent être gérées en vidant le cache de votre navigateur.
          </p>
        </section>
      </div>
    </motion.div>
  );
}
