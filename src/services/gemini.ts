import { GoogleGenAI, Type } from "@google/genai";
import { UserProfile, ApplicationDetails, CoverLetterRequest, BatchCoverLetterRequest } from "../types";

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

export async function extractJobFromImage(imageBase64: string): Promise<Partial<ApplicationDetails>> {
  const model = "gemini-3-flash-preview";
  
  const prompt = `Tu es un expert en recrutement. Analyse cette capture d'écran d'offre d'emploi et extrais les informations suivantes.
  Si une information est manquante, laisse le champ vide ("").
  
  Champs à extraire:
  - targetPosition: Le titre du poste
  - companyName: Le nom de l'entreprise
  - jobDescription: Un résumé des missions et prérequis
  - sector: Le secteur d'activité parmi: informatique, sante, finance, education, commerce, artisanat, marketing, autre.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: "image/png",
              data: imageBase64,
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
          targetPosition: { type: Type.STRING },
          companyName: { type: Type.STRING },
          jobDescription: { type: Type.STRING },
          sector: { type: Type.STRING },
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
1. INDÉTECTABILITÉ TOTALE : Évite absolument tout ce qui ressemble à une IA ou à un texte trop "académique" et pompeux. Pas de mots compliqués comme "pivot", "mutation", "agilité intellectuelle". Utilise des phrases courtes (sujet-verbe-complément). Le ton doit être celui d'un étudiant sérieux mais qui parle normalement. Pas de listes à puces.
2. STRUCTURE DE LA LETTRE :
   - ACCROCHE : Pourquoi ce Master précisément ? (1-2 phrases simples).
   - PARCOURS : Ce que tu as fait (Licence, stage à Alger). Explique simplement ce que ça t'a apporté.
   - MOTIVATION : Pourquoi toi ? Pourquoi Lyon 3 ?
   - CONCLUSION : Demande un entretien simplement.
3. INTERDICTION FORMELLE : Aucun mot en gras, aucun souligné, aucune mise en forme complexe. Juste du texte brut.
4. STYLE : Simple, clair, efficace. Pas de fioritures.
3. STYLE & ADAPTATION : Utilise un ton ${details.tone || 'Professionnel et déterminé'}. Adapte le vocabulaire au secteur d'activité de l'entreprise (ex: plus créatif pour la tech, plus rigoureux pour la finance).
4. FIN : Un appel à l'action élégant pour un entretien, suivi d'une formule de politesse moderne et sobre.`;

  const userPrompt = `Rédige une lettre de motivation d'exception, digne d'un candidat de haut niveau.

DONNÉES DU CANDIDAT (CV) :
${JSON.stringify(profile, null, 2)}

DÉTAILS DU POSTE ET DE L'ENTREPRISE :
${JSON.stringify(details, null, 2)}

INSTRUCTIONS DE RÉDACTION ET DE MISE EN FORME :
- Langue : Français de France (niveau expert, style littéraire mais efficace).
- Format : Texte simple. Ne génère PAS d'en-tête (Nom, Adresse, etc.) car l'application s'en occupe. Commence directement par "Objet : Candidature..." puis "Madame, Monsieur,".
- Mise en forme : Texte brut. Pas de gras, pas d'italique.
- Contenu : Phrases courtes. Vocabulaire simple. Pas de mots "savants".
- Longueur : Environ 250-300 mots.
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

export async function generateBatchCoverLetters(request: BatchCoverLetterRequest): Promise<{ id: string; text: string }[]> {
  const { profile, applications } = request;
  
  const promises = applications.map(async (app) => {
    const result = await generateCoverLetter({ profile, details: app });
    return { id: app.id || Math.random().toString(), text: result.text };
  });

  return Promise.all(promises);
}
