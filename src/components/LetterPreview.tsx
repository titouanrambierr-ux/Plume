import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { Copy, Download, RefreshCw, Check, FileText, FileDown, ChevronDown, Printer, ChevronRight, Sparkles } from 'lucide-react';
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

    // Simple text cleaning for PDF (remove markdown symbols)
    const cleanText = content.replace(/[#*`]/g, '');
    
    doc.setFont('times', 'normal');
    doc.setFontSize(11);
    
    const splitText = doc.splitTextToSize(cleanText, 165);
    
    // Add a bit of margin
    doc.text(splitText, 25, 25);
    
    doc.save('lettre_de_motivation.pdf');
    setShowExportMenu(false);
  };

  const exportToDOCX = async () => {
    // Basic DOCX generation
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
            spacing: {
              after: 200,
            },
            alignment: AlignmentType.LEFT
          });
        }),
      }],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, "lettre_de_motivation.docx");
    setShowExportMenu(false);
  };

  const handleDownloadTxt = () => {
    const element = document.createElement("a");
    const file = new Blob([content], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = "lettre_de_motivation.txt";
    document.body.appendChild(element);
    element.click();
    setShowExportMenu(false);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto space-y-8"
    >
      <div className="flex items-center justify-between bg-surface p-6 rounded-lg border border-ink/5 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-accent-light rounded-lg flex items-center justify-center">
            <FileText className="w-6 h-6 text-accent" />
          </div>
          <div>
            <h3 className="font-display font-bold text-ink text-lg">Votre lettre est prête</h3>
            <p className="text-xs text-muted uppercase tracking-widest">Relisez-la attentivement</p>
          </div>
        </div>
        <div className="flex gap-3 relative">
          {!isPreview && (
            <>
              <div className="relative">
                <button
                  onClick={() => setShowRefine(!showRefine)}
                  disabled={isGenerating}
                  className={cn(
                    "p-2.5 rounded-lg transition-all flex items-center gap-2 border",
                    showRefine ? "bg-ink border-ink text-white" : "text-muted border-ink/5 hover:text-ink hover:bg-bg"
                  )}
                  title="Affiner la lettre"
                >
                  <Sparkles className={cn("w-5 h-5", isGenerating && "animate-pulse")} />
                  <span className="text-xs font-bold hidden md:inline uppercase tracking-widest">Affiner</span>
                </button>

                <AnimatePresence>
                  {showRefine && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: 10 }}
                      className="absolute right-0 mt-3 w-80 bg-surface border border-ink/10 rounded-lg shadow-2xl z-30 p-6 space-y-4"
                    >
                      <div className="space-y-1">
                        <h4 className="text-sm font-display font-bold text-ink">Perfectionnez votre lettre</h4>
                        <p className="text-[10px] text-muted uppercase tracking-widest">Demandez une modification spécifique</p>
                      </div>
                      <form onSubmit={handleRefine} className="space-y-3">
                        <textarea
                          autoFocus
                          value={refinement}
                          onChange={(e) => setRefinement(e.target.value)}
                          placeholder="Ex: Rends le ton plus créatif..."
                          className="w-full px-4 py-3 bg-bg border border-ink/5 rounded-lg text-sm focus:ring-1 focus:ring-accent outline-none min-h-[100px]"
                        />
                        <div className="flex justify-end gap-3">
                          <button
                            type="button"
                            onClick={() => setShowRefine(false)}
                            className="px-3 py-1.5 text-[10px] font-bold text-muted hover:text-ink uppercase tracking-widest"
                          >
                            Annuler
                          </button>
                          <button
                            type="submit"
                            disabled={!refinement.trim() || isGenerating}
                            className="px-5 py-2 bg-accent text-white rounded-lg text-[10px] font-bold hover:bg-[#b05532] disabled:opacity-50 uppercase tracking-widest"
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
                className="p-2.5 text-muted hover:text-ink hover:bg-bg border border-ink/5 rounded-lg transition-all"
                title="Régénérer"
              >
                <RefreshCw className={cn("w-5 h-5", isGenerating && "animate-spin")} />
              </button>
              <button
                onClick={handleCopy}
                className="flex items-center gap-2 px-5 py-2.5 bg-bg text-ink border border-ink/5 rounded-lg font-bold text-xs uppercase tracking-widest hover:bg-ink/5 transition-all"
              >
                {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                {copied ? "Copié !" : "Copier"}
              </button>

              <button
                onClick={handlePrint}
                className="p-2.5 text-muted hover:text-ink hover:bg-bg border border-ink/5 rounded-lg transition-all"
                title="Imprimer"
              >
                <Printer className="w-5 h-5" />
              </button>
              
              <div className="relative">
                <button
                  onClick={() => setShowExportMenu(!showExportMenu)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-ink text-white rounded-lg font-bold text-xs uppercase tracking-widest hover:bg-ink/90 transition-all shadow-lg shadow-ink/10"
                >
                  <FileDown className="w-4 h-4" />
                  Exporter
                  <ChevronDown className={cn("w-3 h-3 transition-transform", showExportMenu && "rotate-180")} />
                </button>

                <AnimatePresence>
                  {showExportMenu && (
                    <>
                      <div 
                        className="fixed inset-0 z-10" 
                        onClick={() => setShowExportMenu(false)} 
                      />
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="absolute right-0 mt-3 w-56 bg-surface border border-ink/10 rounded-lg shadow-2xl z-20 overflow-hidden"
                      >
                        <button
                          onClick={exportToPDF}
                          className="w-full px-6 py-4 text-left text-[10px] font-bold text-ink hover:bg-bg flex items-center gap-3 uppercase tracking-widest"
                        >
                          <div className="w-2 h-2 rounded-full bg-accent" />
                          Format PDF (.pdf)
                        </button>
                        <button
                          onClick={exportToDOCX}
                          className="w-full px-6 py-4 text-left text-[10px] font-bold text-ink hover:bg-bg flex items-center gap-3 uppercase tracking-widest"
                        >
                          <div className="w-2 h-2 rounded-full bg-blue-500" />
                          Format Word (.docx)
                        </button>
                        <button
                          onClick={handleDownloadTxt}
                          className="w-full px-6 py-4 text-left text-[10px] font-bold text-ink hover:bg-bg flex items-center gap-3 uppercase tracking-widest"
                        >
                          <div className="w-2 h-2 rounded-full bg-muted" />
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
            <div className="flex items-center gap-2 px-5 py-2.5 bg-accent text-white rounded-lg font-bold text-[10px] uppercase tracking-widest">
              <Sparkles className="w-4 h-4" />
              Aperçu limité
            </div>
          )}
        </div>
      </div>

      <div 
        ref={printRef}
        className="bg-surface p-16 md:p-24 rounded-lg border border-ink/5 shadow-2xl shadow-ink/5 min-h-[842px] w-full max-w-[800px] mx-auto relative overflow-hidden flex flex-col print:shadow-none print:border-none print:p-0"
      >
        {/* Paper texture effect */}
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/natural-paper.png')] print:hidden" />
        
        <div className={cn(
          "relative z-10 markdown-body font-display text-[18px] leading-[1.6] text-ink flex-1 print:text-black",
          isPreview && "select-none"
        )}>
          <ReactMarkdown>{content}</ReactMarkdown>
          
          {isPreview && (
            <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-surface via-surface/95 to-transparent flex flex-col items-center justify-end pb-20 gap-8">
              <div className="text-center space-y-4 px-8">
                <h4 className="text-3xl font-display font-bold text-ink">Débloquez votre lettre complète</h4>
                <p className="text-muted text-sm max-w-sm mx-auto leading-relaxed">
                  Votre lettre personnalisée est prête. Choisissez un pack pour accéder au contenu complet et l'exporter en PDF ou Word.
                </p>
              </div>
              <button 
                onClick={() => window.location.href = '#pricing'}
                className="px-10 py-5 bg-accent text-white rounded-lg font-bold shadow-xl shadow-accent/20 hover:scale-105 transition-all flex items-center gap-3 uppercase tracking-widest text-xs"
              >
                Voir les tarifs
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Footer decoration */}
        <div className="mt-16 pt-8 border-t border-ink/5 flex justify-between items-center opacity-40 print:hidden">
          <div className="text-[9px] uppercase tracking-[0.3em] font-sans font-bold text-ink">Document généré par Plume</div>
          <div className="w-12 h-px bg-accent" />
        </div>
      </div>

      <div className="flex justify-center pb-12">
        <p className="text-muted text-xs italic uppercase tracking-widest text-center max-w-md">
          Une lettre de motivation est plus efficace quand elle est relue et légèrement ajustée par vos soins.
        </p>
      </div>
    </motion.div>
  );
}
