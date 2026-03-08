import { GoogleGenAI, Type } from "@google/genai";
import { UserProfile, ApplicationDetails, CoverLetterRequest } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function analyzeCV(pdfBase64: string): Promise<Partial<UserProfile>> {
  const model = "gemini-3-flash-preview";
  
  const prompt = `Tu es un expert en recrutement. Analyse ce CV et extrais les informations suivantes de manière très précise. 
  IMPORTANT: 
  - Pour les champs 'education', 'experience', 'skills', 'technicalSkills', 'projects', et 'personality', fournis une synthèse textuelle fluide et professionnelle en français.
  - Ne te contente pas de copier-coller, reformule pour que ce soit prêt à être utilisé dans une lettre de motivation.
  - Si une information est manquante, laisse le champ vide ("").
  - Pour 'experience', résume les postes, entreprises et réalisations majeures en un paragraphe cohérent.
  
  Champs à extraire:
  - fullName: Nom complet
  - email: Adresse email
  - phone: Numéro de téléphone
  - address: Adresse postale
  - education: Résumé des diplômes et établissements
  - experience: Résumé structuré des expériences professionnelles
  - skills: Soft skills (ex: leadership, communication)
  - technicalSkills: Hard skills (ex: Python, React, Comptabilité)
  - projects: Projets ou accomplissements notables
  - personality: Traits de caractère déduits du parcours
  `;

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: "application/pdf",
              data: pdfBase64,
            },
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          fullName: { type: Type.STRING },
          email: { type: Type.STRING },
          phone: { type: Type.STRING },
          address: { type: Type.STRING },
          education: { type: Type.STRING },
          experience: { type: Type.STRING },
          skills: { type: Type.STRING },
          technicalSkills: { type: Type.STRING },
          projects: { type: Type.STRING },
          personality: { type: Type.STRING },
        },
      },
    },
  });

  try {
    const text = response.text;
    if (!text) return {};
    return JSON.parse(text);
  } catch (error) {
    console.error("Error parsing Gemini response:", error);
    return {};
  }
}

export async function generateCoverLetter(request: CoverLetterRequest): Promise<{ text: string; isPreview: boolean }> {
  const model = "gemini-3-flash-preview";
  const { profile, details, refinement } = request;

  const systemInstruction = `Tu es le plus grand expert français en rédaction de lettres de motivation, reconnu pour ton style à la fois élégant, moderne et extrêmement convaincant. 
Ton objectif est de rédiger une lettre si parfaite qu'elle semble avoir été écrite par le candidat lui-même après des jours de réflexion.

RÈGLES D'OR DE L'EXCELLENCE ABSOLUE :
1. INDÉTECTABILITÉ TOTALE : Évite absolument tout ce qui ressemble à une IA. Pas de listes à puces, pas de phrases trop longues ou trop complexes, pas de termes génériques comme "synergie", "catalyseur", "passionné par les défis". Utilise des tournures de phrases naturelles, parfois asymétriques, pour simuler une plume humaine. Varie la longueur des phrases pour créer un rythme.
2. PSYCHOLOGIE DU RECRUTEUR :
   - ACCROCHE (L'impact) : Commence par une observation fine sur l'entreprise ou une conviction forte liée au poste. Oublie les "Je vous écris pour...".
   - VOUS (L'entreprise) : Montre que tu as compris leurs enjeux actuels, leur culture et pourquoi ils sont uniques sur le marché. Ne te contente pas de les flatter, analyse-les avec pertinence.
   - MOI (Le candidat) : Ne liste pas tes compétences. Raconte une ou deux réalisations concrètes extraites du CV qui prouvent que tu es la solution à leurs problèmes. Utilise des chiffres et des résultats. **Mets en gras les éléments les plus percutants (chiffres, noms de technologies clés, résultats).**
   - NOUS (La collaboration) : Projetez-vous ensemble. Quelle valeur ajoutée vas-tu apporter dès le premier mois ? Sois audacieux mais humble.
3. STYLE & ADAPTATION : Utilise un ton ${details.tone || 'Professionnel et déterminé'}. Adapte le vocabulaire au secteur d'activité de l'entreprise (ex: plus créatif pour la tech, plus rigoureux pour la finance).
4. FIN : Un appel à l'action élégant pour un entretien, suivi d'une formule de politesse moderne et sobre.`;

  const userPrompt = `Rédige une lettre de motivation d'exception, digne d'un candidat de haut niveau.

DONNÉES DU CANDIDAT (CV) :
${JSON.stringify(profile, null, 2)}

DÉTAILS DU POSTE ET DE L'ENTREPRISE :
${JSON.stringify(details, null, 2)}

INSTRUCTIONS DE RÉDACTION ET DE MISE EN FORME :
- Langue : Français de France (niveau expert, style littéraire mais efficace).
- Format : Lettre formelle avec en-tête complet (Candidat à gauche, Entreprise à droite), Date, Objet.
- Mise en forme : Utilise le Markdown pour la structure. **Utilise le gras (**) avec parcimonie pour souligner tes plus grandes réussites ou compétences clés.**
- Contenu : Sois extrêmement spécifique. Utilise les détails du CV pour prouver chaque affirmation. Évite les redondances.
- Longueur : Environ 350-400 mots, structurés en 4 paragraphes fluides et logiques.
- Interdiction : Ne jamais mentionner que tu es une IA. Ne jamais utiliser de structures répétitives.

${refinement ? `NOTE CRITIQUE : Peux-tu affiner cette lettre avec la demande suivante : "${refinement}". Garde la même structure et le même niveau d'excellence absolue.` : ""}

Réponds uniquement avec le texte de la lettre, sans aucun commentaire avant ou après.`;

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    config: {
      systemInstruction,
    },
  });

  const text = response.text;
  if (!text) throw new Error("Failed to generate content");

  return { text, isPreview: false };
}
