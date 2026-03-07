import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { Copy, Download, RefreshCw, Check, FileText, FileDown, ChevronDown, Printer, ChevronRight, Sparkles, X } from 'lucide-react';
import { useState, useRef } from 'react';
import { cn } from '../lib/utils';
import { jsPDF } from 'jspdf';
import { Document, Packer, Paragraph, TextRun, AlignmentType } from 'docx';
import { saveAs } from 'file-saver';

interface LetterPreviewProps {
  content: string;
  isPreview?: boolean;
  onRegenerate: (refinement?: string) => void;
  isGenerating: boolean;
}

export default function LetterPreview({ content, isPreview, onRegenerate, isGenerating }: LetterPreviewProps) {
  const [copied, setCopied] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [refinement, setRefinement] = useState('');
  const [showRefine, setShowRefine] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const handleRefine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refinement.trim()) return;
    onRegenerate(refinement);
    setRefinement('');
    setShowRefine(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const exportToPDF = () => {
    const doc = new jsPDF({
      unit: 'mm',
      format: 'a4',
    });

    const cleanText = content.replace(/[#*`]/g, '');
    doc.setFont('times', 'normal');
    doc.setFontSize(11);
    const splitText = doc.splitTextToSize(cleanText, 165);
    doc.text(splitText, 25, 25);
    doc.save('lettre_de_motivation.pdf');
    setShowExportMenu(false);
  };

  const exportToDOCX = async () => {
    const lines = content.split('\n').filter(line => line.trim() !== '');
    const doc = new Document({
      sections: [{
        properties: {},
        children: lines.map(line => {
          const isHeader = line.startsWith('#');
          const cleanLine = line.replace(/[#*`]/g, '');
          return new Paragraph({
            children: [
              new TextRun({
                text: cleanLine,
                size: isHeader ? 28 : 22,
                bold: isHeader,
                font: "Calibri"
              }),
            ],
            spacing: { after: 200 },
            alignment: AlignmentType.LEFT
          });
        }),
      }],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, "lettre_de_motivation.docx");
    setShowExportMenu(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-5xl mx-auto space-y-12 pb-20"
    >
      {/* Action Bar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-white p-6 border border-ink/5 shadow-xl rounded-none">
        <div className="flex items-center gap-6">
          <div className="w-12 h-12 bg-bg flex items-center justify-center border border-ink/5">
            <FileText className="w-5 h-5 text-ink" />
          </div>
          <div>
            <h3 className="font-serif italic text-xl text-ink">Votre Héritage</h3>
            <p className="text-[9px] uppercase tracking-[0.3em] text-muted font-bold">Prêt pour l'excellence</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {!isPreview && (
            <>
              <div className="relative">
                <button
                  onClick={() => setShowRefine(!showRefine)}
                  disabled={isGenerating}
                  className={cn(
                    "px-6 py-3 rounded-none transition-all flex items-center gap-3 border text-[10px] font-bold uppercase tracking-[0.2em]",
                    showRefine ? "bg-ink border-ink text-white" : "text-muted border-ink/10 hover:text-ink hover:bg-bg"
                  )}
                >
                  <Sparkles className={cn("w-3 h-3", isGenerating && "animate-pulse")} />
                  Affiner
                </button>

                <AnimatePresence>
                  {showRefine && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.98, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.98, y: 10 }}
                      className="absolute right-0 mt-4 w-96 bg-white border border-ink/10 shadow-2xl z-50 p-8 space-y-6 rounded-none"
                    >
                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <h4 className="font-serif italic text-xl text-ink">Perfectionner</h4>
                          <p className="text-[9px] text-muted uppercase tracking-[0.2em] font-bold">Ajustez chaque nuance</p>
                        </div>
                        <button onClick={() => setShowRefine(false)} className="text-muted hover:text-ink">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <form onSubmit={handleRefine} className="space-y-6">
                        <textarea
                          autoFocus
                          value={refinement}
                          onChange={(e) => setRefinement(e.target.value)}
                          placeholder="Ex: Rends le ton plus audacieux..."
                          className="w-full px-0 py-4 bg-transparent border-b border-ink/10 rounded-none text-lg font-serif italic focus:border-ink outline-none min-h-[120px] resize-none"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={!refinement.trim() || isGenerating}
                            className="px-10 py-4 bg-ink text-white rounded-none text-[10px] font-bold uppercase tracking-[0.3em] hover:bg-ink/90 disabled:opacity-50 transition-all"
                          >
                            Appliquer
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <button
                onClick={() => onRegenerate()}
                disabled={isGenerating}
                className="p-3 text-muted hover:text-ink hover:bg-bg border border-ink/10 rounded-none transition-all"
                title="Régénérer"
              >
                <RefreshCw className={cn("w-4 h-4", isGenerating && "animate-spin")} />
              </button>

              <button
                onClick={handleCopy}
                className="flex items-center gap-3 px-6 py-3 bg-bg text-ink border border-ink/10 rounded-none font-bold text-[10px] uppercase tracking-[0.2em] hover:bg-ink/5 transition-all"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copié" : "Copier"}
              </button>

              <button
                onClick={() => window.print()}
                className="p-3 text-muted hover:text-ink hover:bg-bg border border-ink/10 rounded-none transition-all"
                title="Imprimer"
              >
                <Printer className="w-4 h-4" />
              </button>
              
              <div className="relative">
                <button
                  onClick={() => setShowExportMenu(!showExportMenu)}
                  className="flex items-center gap-3 px-8 py-3 bg-ink text-white rounded-none font-bold text-[10px] uppercase tracking-[0.3em] hover:bg-ink/90 transition-all shadow-xl"
                >
                  <FileDown className="w-3 h-3" />
                  Exporter
                  <ChevronDown className={cn("w-3 h-3 transition-transform", showExportMenu && "rotate-180")} />
                </button>

                <AnimatePresence>
                  {showExportMenu && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowExportMenu(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.98 }}
                        className="absolute right-0 mt-4 w-64 bg-white border border-ink/10 shadow-2xl z-50 overflow-hidden rounded-none"
                      >
                        <button
                          onClick={exportToPDF}
                          className="w-full px-8 py-5 text-left text-[10px] font-bold text-ink hover:bg-bg flex items-center gap-4 uppercase tracking-[0.2em] border-b border-ink/5"
                        >
                          <div className="w-1.5 h-1.5 rounded-full bg-ink" />
                          Format PDF (.pdf)
                        </button>
                        <button
                          onClick={exportToDOCX}
                          className="w-full px-8 py-5 text-left text-[10px] font-bold text-ink hover:bg-bg flex items-center gap-4 uppercase tracking-[0.2em] border-b border-ink/5"
                        >
                          <div className="w-1.5 h-1.5 rounded-full bg-ink/40" />
                          Format Word (.docx)
                        </button>
                        <button
                          onClick={() => {
                            const element = document.createElement("a");
                            const file = new Blob([content], {type: 'text/plain'});
                            element.href = URL.createObjectURL(file);
                            element.download = "lettre_de_motivation.txt";
                            document.body.appendChild(element);
                            element.click();
                            setShowExportMenu(false);
                          }}
                          className="w-full px-8 py-5 text-left text-[10px] font-bold text-ink hover:bg-bg flex items-center gap-4 uppercase tracking-[0.2em]"
                        >
                          <div className="w-1.5 h-1.5 rounded-full bg-muted" />
                          Texte brut (.txt)
                        </button>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>
            </>
          )}
          {isPreview && (
            <div className="flex items-center gap-3 px-8 py-3 bg-ink text-white rounded-none font-bold text-[10px] uppercase tracking-[0.3em] shadow-xl">
              <Sparkles className="w-3 h-3" />
              Aperçu limité
            </div>
          )}
        </div>
      </div>

      {/* Letter Preview */}
      <div 
        ref={printRef}
        className="bg-white p-16 md:p-24 border border-ink/5 shadow-2xl min-h-[1100px] w-full max-w-[850px] mx-auto relative overflow-hidden flex flex-col rounded-none print:shadow-none print:border-none print:p-0"
      >
        {/* Paper texture */}
        <div className="absolute inset-0 opacity-[0.02] pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/natural-paper.png')] print:hidden" />
        
        <div className={cn(
          "relative z-10 flex-1 flex flex-col",
          isPreview && "select-none"
        )}>
          {/* Letter Header */}
          <div className="mb-20 pb-12 border-b border-ink/5 flex justify-between items-start">
            <div className="space-y-4">
              <h2 className="text-3xl font-serif italic text-ink">Plume</h2>
              <div className="text-[9px] uppercase tracking-[0.3em] text-muted font-bold space-y-1">
                <p>Kor Group Edition</p>
                <p>Excellence Certifiée</p>
              </div>
            </div>
            <div className="text-right space-y-1">
              <p className="text-[10px] uppercase tracking-[0.4em] text-ink font-bold">Date</p>
              <p className="font-serif italic text-lg text-muted">
                {new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
          </div>

          {/* Letter Body */}
          <div className="flex-1 markdown-body font-serif text-[19px] leading-[1.7] text-ink/90 print:text-black">
            <ReactMarkdown>{content}</ReactMarkdown>
            
            {isPreview && (
              <div className="absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-white via-white/95 to-transparent flex flex-col items-center justify-end pb-24 gap-10">
                <div className="text-center space-y-6 px-12">
                  <h4 className="text-4xl font-serif italic text-ink">Découvrez votre potentiel</h4>
                  <p className="text-muted text-[11px] uppercase tracking-[0.3em] font-bold max-w-sm mx-auto leading-relaxed">
                    Votre héritage est prêt. Accédez à la version complète et exportez votre réussite.
                  </p>
                </div>
                <button 
                  onClick={() => window.location.href = '#pricing'}
                  className="px-12 py-5 bg-ink text-white rounded-none font-bold shadow-2xl hover:scale-105 transition-all flex items-center gap-4 uppercase tracking-[0.4em] text-[10px]"
                >
                  Voir les tarifs
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          {/* Letter Footer */}
          <div className="mt-20 pt-12 border-t border-ink/5 flex justify-between items-end opacity-60 print:hidden">
            <div className="space-y-1">
              <p className="text-[8px] uppercase tracking-[0.5em] font-bold text-muted">Document Authentique</p>
              <p className="text-[8px] uppercase tracking-[0.5em] font-bold text-ink">Plume — Kor Group</p>
            </div>
            <div className="w-20 h-[1px] bg-ink/20" />
          </div>
        </div>
      </div>

      <div className="flex justify-center">
        <p className="text-muted text-[9px] font-bold uppercase tracking-[0.4em] text-center max-w-md italic opacity-50">
          L'art de la conviction réside dans les détails. Relisez chaque mot avec soin.
        </p>
      </div>
    </motion.div>
  );
}
