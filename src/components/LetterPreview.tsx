import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { Copy, Download, RefreshCw, Check, FileText, FileDown, ChevronDown, Printer, ChevronRight, Sparkles, X, ArrowLeft } from 'lucide-react';
import { useState, useRef } from 'react';
import { cn } from '../lib/utils';
import { jsPDF } from 'jspdf';
import { Document, Packer, Paragraph, TextRun, AlignmentType } from 'docx';
import { saveAs } from 'file-saver';

import html2canvas from 'html2canvas';

interface LetterPreviewProps {
  content: string;
  isPreview?: boolean;
  onRegenerate: (refinement?: string) => void;
  isGenerating: boolean;
  onShowPricing?: () => void;
  profile?: any;
  onBack?: () => void;
  canRefine?: boolean;
}

export default function LetterPreview({ 
  content, 
  isPreview, 
  onRegenerate, 
  isGenerating, 
  onShowPricing, 
  profile,
  onBack,
  canRefine = true
}: LetterPreviewProps) {
  const [copied, setCopied] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [refinement, setRefinement] = useState('');
  const [showRefine, setShowRefine] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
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

  const exportToPDF = async () => {
    if (!printRef.current) return;
    
    setIsExporting(true);
    setShowExportMenu(false);

    try {
      const element = printRef.current;
      
      // Ensure we capture from the top
      const scrollY = window.scrollY;
      window.scrollTo(0, 0);

      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        scrollX: 0,
        scrollY: 0,
        windowWidth: document.documentElement.offsetWidth,
        windowHeight: document.documentElement.offsetHeight
      });
      
      // Restore scroll
      window.scrollTo(0, scrollY);
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const imgProps = pdf.getImageProperties(imgData);
      const imgWidth = pdfWidth;
      const imgHeight = (imgProps.height * imgWidth) / imgProps.width;
      
      let heightLeft = imgHeight;
      let position = 0;

      // Add first page
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pdfHeight;

      // Add subsequent pages if content is longer than one A4 page
      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pdfHeight;
      }

      pdf.save('lettre_de_motivation.pdf');
    } catch (error) {
      console.error('PDF Export error:', error);
      alert('Erreur lors de l\'export PDF. Essayez d\'utiliser la fonction Imprimer.');
    } finally {
      setIsExporting(false);
    }
  };

  const exportToDOCX = async () => {
    setIsExporting(true);
    setShowExportMenu(false);

    try {
      const children: Paragraph[] = [];

      // Add Header
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: profile?.fullName || 'Votre Nom', bold: true, size: 24, font: "Arial" }),
          ],
          spacing: { after: 100 }
        }),
        new Paragraph({
          children: [new TextRun({ text: profile?.email || 'votre@email.com', size: 20, font: "Arial" })],
          spacing: { after: 50 }
        }),
        new Paragraph({
          children: [new TextRun({ text: profile?.phone || '06 00 00 00 00', size: 20, font: "Arial" })],
          spacing: { after: 50 }
        }),
        new Paragraph({
          children: [new TextRun({ text: profile?.address || 'Votre Ville', size: 20, font: "Arial" })],
          spacing: { after: 400 }
        })
      );

      // Add Date
      children.push(
        new Paragraph({
          children: [
            new TextRun({ 
              text: `Fait le ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`,
              size: 22,
              font: "Arial",
              italics: true
            }),
          ],
          alignment: AlignmentType.RIGHT,
          spacing: { after: 600 }
        })
      );

      // Add Body
      const lines = content.split('\n').filter(line => line.trim() !== '');
      lines.forEach(line => {
        const isHeader = line.startsWith('#');
        const cleanLine = line.replace(/[#*`_]/g, '');
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: cleanLine,
                size: isHeader ? 24 : 22,
                bold: isHeader,
                font: "Arial"
              }),
            ],
            spacing: { after: 200 },
            alignment: AlignmentType.LEFT
          })
        );
      });

      const doc = new Document({
        sections: [{
          properties: {},
          children: children,
        }],
      });

      const blob = await Packer.toBlob(doc);
      saveAs(blob, "lettre_de_motivation.docx");
    } catch (error) {
      console.error('DOCX Export error:', error);
      alert('Erreur lors de l\'export Word.');
    } finally {
      setIsExporting(false);
    }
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
            {onBack && (
              <button 
                onClick={onBack}
                className="p-3 text-muted hover:text-ink hover:bg-bg border border-ink/10 rounded-none transition-all mr-2"
                title="Retour"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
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
                {canRefine && (
                  <div className="relative">
                    <button
                      onClick={() => setShowRefine(!showRefine)}
                      disabled={isGenerating}
                      className={cn(
                        "px-8 py-4 rounded-none transition-all flex items-center gap-3 border text-[10px] font-bold uppercase tracking-[0.3em] shadow-lg",
                        showRefine ? "bg-ink border-ink text-white" : "bg-white text-ink border-ink/10 hover:bg-bg"
                      )}
                    >
                      <Sparkles className={cn("w-3 h-3", isGenerating && "animate-pulse")} />
                      Perfectionner la lettre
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
                )}

                {canRefine && (
                  <button
                    onClick={() => onRegenerate()}
                    disabled={isGenerating}
                    className="p-3 text-muted hover:text-ink hover:bg-bg border border-ink/10 rounded-none transition-all"
                    title="Régénérer"
                  >
                    <RefreshCw className={cn("w-4 h-4", isGenerating && "animate-spin")} />
                  </button>
                )}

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
                  disabled={isExporting}
                  className="flex items-center gap-3 px-8 py-3 bg-ink text-white rounded-none font-bold text-[10px] uppercase tracking-[0.3em] hover:bg-ink/90 transition-all shadow-xl disabled:opacity-50"
                >
                  {isExporting ? <RefreshCw className="w-3 h-3 animate-spin" /> : <FileDown className="w-3 h-3" />}
                  {isExporting ? "Exportation..." : "Exporter"}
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
        className="bg-white p-16 md:p-32 border border-[#F3F3F3] shadow-[0_80px_100px_-30px_rgba(0,0,0,0.12)] min-h-[1150px] w-full max-w-[900px] mx-auto relative overflow-hidden flex flex-col rounded-none print:shadow-none print:border-none print:p-0"
      >
        {/* Paper texture */}
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/natural-paper.png')] print:hidden" />
        
        <div className={cn(
          "relative z-10 flex-1 flex flex-col",
          isPreview && "select-none"
        )}>
          {/* Letter Header */}
          <div className="mb-16 flex flex-col gap-12">
            <div className="flex justify-between items-start">
              <div className="space-y-1 text-left">
                <p className="font-bold text-[#111111]">{profile?.fullName || 'Votre Nom'}</p>
                <p className="text-[#666666] text-sm">{profile?.email || 'votre@email.com'}</p>
                <p className="text-[#666666] text-sm">{profile?.phone || '06 00 00 00 00'}</p>
                <p className="text-[#666666] text-sm">{profile?.address || 'Votre Ville'}</p>
              </div>
              <div className="text-right">
                <p className="text-[#666666] opacity-60 text-xs uppercase tracking-widest mb-1">Fait le</p>
                <p className="font-serif italic text-xl text-[#111111]">
                  {new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              </div>
            </div>
          </div>

          {/* Letter Body */}
          <div className={cn(
            "flex-1 markdown-body print:text-black font-sans", // Using font-sans for "simple but beautiful"
            isPreview && "max-h-[650px] overflow-hidden"
          )}>
            <ReactMarkdown>{content}</ReactMarkdown>
            
            {isPreview && (
              <div className="absolute inset-x-0 bottom-0 h-full bg-gradient-to-t from-white via-white/80 to-transparent backdrop-blur-[4px] flex flex-col items-center justify-end pb-24 gap-12 z-20">
                <div className="text-center space-y-6 px-12 max-w-xl">
                  <div className="inline-flex items-center gap-3 px-4 py-1.5 bg-ink text-white rounded-none text-[9px] font-bold uppercase tracking-[0.3em]">
                    <Sparkles className="w-3 h-3" />
                    Potentiel Détecté
                  </div>
                  <h4 className="text-5xl font-serif italic text-ink leading-tight">Votre futur CDI commence ici.</h4>
                  <p className="text-muted text-[11px] uppercase tracking-[0.3em] font-bold leading-relaxed">
                    C'est peut-être les 10€ les plus rentables de votre carrière. Le prix d'un café pour obtenir le job qui va changer votre vie.
                  </p>
                </div>
                <button 
                  onClick={() => {
                    if (onShowPricing) {
                      onShowPricing();
                    } else {
                      window.location.href = '#pricing';
                    }
                  }}
                  className="px-16 py-6 bg-ink text-white rounded-none font-bold shadow-2xl hover:scale-105 active:scale-95 transition-all flex items-center gap-6 uppercase tracking-[0.4em] text-[11px] group"
                >
                  Débloquer la version complète
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            )}
          </div>

          {/* Letter Footer */}
          <div className="mt-20 pt-12 border-t border-[#F3F3F3] flex justify-between items-end opacity-60 print:hidden">
            <div className="space-y-1">
              <p className="text-[8px] uppercase tracking-[0.5em] font-bold text-[#666666]">Document Authentique</p>
              <p className="text-[8px] uppercase tracking-[0.5em] font-bold text-[#111111]">Plume</p>
            </div>
            <div className="w-20 h-[1px] bg-[#D1D1D1]" />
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
