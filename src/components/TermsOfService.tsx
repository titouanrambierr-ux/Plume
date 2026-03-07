import { motion } from 'motion/react';
import { FileText } from 'lucide-react';

export default function TermsOfService() {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto py-12 px-6 space-y-12"
    >
      <div className="text-center space-y-4">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-accent-light rounded-full mb-4">
          <FileText className="text-accent w-8 h-8" />
        </div>
        <h2 className="text-5xl font-display font-bold text-ink">Conditions Générales d'Utilisation</h2>
        <p className="text-muted uppercase tracking-widest text-sm">Dernière mise à jour : 7 Mars 2026</p>
      </div>

      <div className="prose prose-stone max-w-none space-y-8 text-ink/80 leading-relaxed">
        <section className="space-y-4">
          <h3 className="text-2xl font-display font-bold text-ink italic">1. Objet du service</h3>
          <p>
            Plume est un outil d'assistance à la rédaction de lettres de motivation utilisant l'intelligence artificielle. 
            Le service est fourni "en l'état" et ne garantit pas l'obtention d'un entretien ou d'un emploi.
          </p>
        </section>

        <section className="space-y-4">
          <h3 className="text-2xl font-display font-bold text-ink italic">2. Utilisation du service</h3>
          <p>
            L'utilisateur s'engage à fournir des informations véridiques et à ne pas utiliser le service à des fins illégales ou frauduleuses. 
            Toute utilisation abusive du service (ex: spamming, tentatives de piratage) entraînera la suspension immédiate de l'accès.
          </p>
        </section>

        <section className="space-y-4">
          <h3 className="text-2xl font-display font-bold text-ink italic">3. Propriété intellectuelle</h3>
          <p>
            Les lettres générées par Plume sont la propriété de l'utilisateur. 
            Cependant, les modèles, algorithmes et l'interface de Plume restent la propriété exclusive de Plume et de Kor Group.
          </p>
        </section>

        <section className="space-y-4">
          <h3 className="text-2xl font-display font-bold text-ink italic">4. Paiements et Remboursements</h3>
          <p>
            Les paiements sont effectués via Stripe. En raison de la nature numérique et immédiate du service, aucun remboursement n'est possible une fois la génération de la lettre effectuée.
          </p>
        </section>

        <section className="space-y-4">
          <h3 className="text-2xl font-display font-bold text-ink italic">5. Responsabilité</h3>
          <p>
            Plume ne pourra être tenu responsable des erreurs de contenu dans les lettres générées. 
            Il appartient à l'utilisateur de relire et de valider chaque document avant envoi.
          </p>
        </section>

        <section className="space-y-4">
          <h3 className="text-2xl font-display font-bold text-ink italic">6. Modification des conditions</h3>
          <p>
            Plume se réserve le droit de modifier ces conditions à tout moment. Les utilisateurs seront informés des changements majeurs via l'interface de l'application.
          </p>
        </section>
      </div>
    </motion.div>
  );
}
