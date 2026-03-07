import express from "express";
import Anthropic from '@anthropic-ai/sdk';
import Stripe from "stripe";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || ""
});

let stripe: Stripe | null = null;
function getStripe() {
  if (!stripe && process.env.STRIPE_SECRET_KEY) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripe;
}

const usageStore: Record<string, { used: number; limit: number; expiresAt?: number | null }> = {};

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '10mb' }));

app.get("/api/usage", (req, res) => {
  const ip = req.ip || "anonymous";
  const usage = usageStore[ip] || { used: 0, limit: 1 };
  res.json({ count: usage.used, limit: usage.limit });
});

app.post("/api/create-checkout-session", async (req, res) => {
  const stripeClient = getStripe();
  if (!stripeClient) return res.status(500).json({ error: "Stripe not configured" });

  const { priceId, limit } = req.body;
  try {
    const monthlyPriceId = process.env.VITE_STRIPE_PRICE_MONTH || 'price_1T7dbeGyyK4nIHPgf8HSXE5X';
    const weeklyPriceId = process.env.VITE_STRIPE_PRICE_WEEK || 'price_1T7dc5GyyK4nIHPgt30Hgcrr';
    
    const isSubscription = priceId === monthlyPriceId;
    const session = await stripeClient.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [{ price: priceId, quantity: 1 }],
      mode: isSubscription ? "subscription" : "payment",
      success_url: `${process.env.APP_URL}?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.APP_URL}?payment=cancel`,
      metadata: { 
        limit: limit.toString(),
        planId: priceId === weeklyPriceId ? 'week' : 'month'
      },
    });
    res.json({ url: session.url });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/verify-payment", async (req, res) => {
  const stripeClient = getStripe();
  if (!stripeClient) return res.status(500).json({ error: "Stripe not configured" });
  const { sessionId } = req.body;
  try {
    const session = await stripeClient.checkout.sessions.retrieve(sessionId);
    if (session.payment_status === 'paid') {
      const ip = req.ip || "anonymous";
      const planId = session.metadata?.planId;
      
      let expirationDate = null;
      if (planId === 'week') {
        expirationDate = Date.now() + 7 * 24 * 60 * 60 * 1000;
      } else if (planId === 'month') {
        expirationDate = Date.now() + 31 * 24 * 60 * 60 * 1000;
      }

      const currentUsage = usageStore[ip] || { used: 0, limit: 1 };
      usageStore[ip] = { used: currentUsage.used, limit: 9999, expiresAt: expirationDate };
      res.json({ success: true, limit: usageStore[ip].limit, planId });
    } else {
      res.status(400).json({ error: "Payment not completed" });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/analyze-cv", async (req, res) => {
  try {
    const { pdfBase64 } = req.body;
    if (!pdfBase64) return res.status(400).json({ error: "Missing PDF data" });

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 2048,
      system: "Tu es un assistant spécialisé dans l'analyse de CV. Tu réponds exclusivement en JSON.",
      messages: [
        { 
          role: 'user', 
          content: [
            {
              type: 'text',
              text: "Analyse ce CV et extrais les informations en JSON : fullName, email, phone, address, education, experience, skills, technicalSkills, projects, personality."
            },
            {
              type: 'document',
              source: {
                type: 'base64',
                media_type: 'application/pdf',
                data: pdfBase64
              }
            }
          ] as any
        }
      ]
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';
    res.json(JSON.parse(text || "{}"));
  } catch (error: any) {
    console.error("CV Analysis Error:", error);
    if (error.status === 529) {
      return res.status(529).json({ error: "Service temporairement surchargé, réessaie dans quelques secondes." });
    }
    res.status(500).json({ error: "Erreur lors de l'analyse du CV", details: error.message });
  }
});

app.post("/api/generate-letter", async (req, res) => {
  try {
    const { profile, details, planExpiryDate } = req.body;
    const ip = req.ip || "anonymous";
    
    const isPaid = planExpiryDate && new Date(planExpiryDate) > new Date();
    const usage = usageStore[ip] || { used: 0, limit: 1 };

    if (!isPaid && usage.used >= 1) {
      return res.status(403).json({ 
        error: "Limit reached", 
        message: "Vous avez déjà utilisé votre lettre offerte. Veuillez choisir un pack pour continuer." 
      });
    }

    const prompt = `Tu es un expert en recrutement français avec 15 ans d'expérience RH. 
Tu rédiges des lettres de motivation qui décrochent des entretiens.

CV du candidat : ${JSON.stringify(profile)}
Offre d'emploi : ${JSON.stringify(details)}
Ton souhaité : ${details.tone || 'Professionnel'}

Rédige une lettre de motivation en français qui :
- Commence par une accroche percutante et originale (jamais "Je me permets de vous contacter")
- Met en valeur 3 compétences clés du CV qui matchent l'offre
- Montre une vraie connaissance de l'entreprise
- Se termine par un call-to-action fort
- Fait exactement 3 paragraphes, 300-350 mots
- Sonne humain, pas généré par IA

Réponds uniquement avec la lettre, sans commentaires.`;

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }]
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';
    usageStore[ip] = { ...usage, used: usage.used + 1 };
    res.json({ text, isPreview: false });
  } catch (error: any) {
    console.error("Letter Generation Error:", error);
    if (error.status === 529) {
      return res.status(529).json({ error: "Service temporairement surchargé, réessaie dans quelques secondes." });
    }
    res.status(500).json({ error: "Erreur lors de la génération, réessaie.", details: error.message });
  }
});

export default app;
