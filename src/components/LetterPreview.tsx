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
  onRegenerate: () => void;
  isGenerating: boolean;
}

export default function LetterPreview({ content, isPreview, onRegenerate, isGenerating }: LetterPreviewProps) {
  const [copied, setCopied] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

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
      className="max-w-4xl mx-auto space-y-6"
    >
      <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-stone-200 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-stone-100 rounded-xl flex items-center justify-center">
            <FileText className="w-5 h-5 text-stone-600" />
          </div>
          <div>
            <h3 className="font-bold text-stone-900">Votre lettre est prête</h3>
            <p className="text-xs text-stone-500">Relisez-la attentivement avant de l'envoyer.</p>
          </div>
        </div>
        <div className="flex gap-2 relative">
          {!isPreview && (
            <>
              <button
                onClick={onRegenerate}
                disabled={isGenerating}
                className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-all"
                title="Régénérer"
              >
                <RefreshCw className={cn("w-5 h-5", isGenerating && "animate-spin")} />
              </button>
              <button
                onClick={handleCopy}
                className="flex items-center gap-2 px-4 py-2 bg-stone-100 text-stone-900 rounded-lg font-medium hover:bg-stone-200 transition-all"
              >
                {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                {copied ? "Copié !" : "Copier"}
              </button>

              <button
                onClick={handlePrint}
                className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-all"
                title="Imprimer"
              >
                <Printer className="w-5 h-5" />
              </button>
              
              <div className="relative">
                <button
                  onClick={() => setShowExportMenu(!showExportMenu)}
                  className="flex items-center gap-2 px-4 py-2 bg-stone-900 text-white rounded-lg font-medium hover:bg-stone-800 transition-all shadow-lg shadow-stone-900/20"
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
                        className="absolute right-0 mt-2 w-48 bg-white border border-stone-200 rounded-xl shadow-xl z-20 overflow-hidden"
                      >
                        <button
                          onClick={exportToPDF}
                          className="w-full px-4 py-3 text-left text-sm font-medium text-stone-700 hover:bg-stone-50 flex items-center gap-2"
                        >
                          <div className="w-2 h-2 rounded-full bg-red-500" />
                          Format PDF (.pdf)
                        </button>
                        <button
                          onClick={exportToDOCX}
                          className="w-full px-4 py-3 text-left text-sm font-medium text-stone-700 hover:bg-stone-50 flex items-center gap-2"
                        >
                          <div className="w-2 h-2 rounded-full bg-blue-500" />
                          Format Word (.docx)
                        </button>
                        <button
                          onClick={handleDownloadTxt}
                          className="w-full px-4 py-3 text-left text-sm font-medium text-stone-700 hover:bg-stone-50 flex items-center gap-2"
                        >
                          <div className="w-2 h-2 rounded-full bg-stone-400" />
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
            <div className="flex items-center gap-2 px-4 py-2 bg-stone-900 text-white rounded-lg font-bold text-sm">
              <Sparkles className="w-4 h-4" />
              Aperçu limité
            </div>
          )}
        </div>
      </div>

      <div 
        ref={printRef}
        className="bg-white p-16 md:p-24 rounded-sm border border-stone-200 shadow-2xl shadow-stone-200/50 min-h-[842px] w-full max-w-[800px] mx-auto relative overflow-hidden flex flex-col print:shadow-none print:border-none print:p-0"
      >
        {/* Paper texture effect */}
        <div className="absolute inset-0 opacity-[0.02] pointer-events-none bg-[url('https://www.transparenttextures.com/patterns/natural-paper.png')] print:hidden" />
        
        {/* Subtle margin lines for a professional feel */}
        <div className="absolute left-12 top-0 bottom-0 w-px bg-stone-50 print:hidden" />
        
        <div className={cn(
          "relative z-10 markdown-body font-serif text-[17px] leading-[1.6] text-stone-800 flex-1 print:text-black",
          isPreview && "select-none"
        )}>
          <ReactMarkdown>{content}</ReactMarkdown>
          
          {isPreview && (
            <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-white via-white/95 to-transparent flex flex-col items-center justify-end pb-20 gap-6">
              <div className="text-center space-y-2 px-8">
                <h4 className="text-2xl font-display font-bold text-stone-900">Débloquez votre lettre complète</h4>
                <p className="text-stone-500 text-sm max-w-sm mx-auto">
                  Votre lettre personnalisée est prête. Choisissez un pack pour accéder au contenu complet et l'exporter en PDF ou Word.
                </p>
              </div>
              <button 
                onClick={() => window.location.href = '#pricing'}
                className="px-8 py-4 bg-stone-900 text-white rounded-xl font-bold shadow-xl shadow-stone-900/20 hover:scale-105 transition-all flex items-center gap-2"
              >
                Voir les tarifs
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Footer decoration */}
        <div className="mt-12 pt-8 border-t border-stone-50 flex justify-between items-center opacity-40 print:hidden">
          <div className="text-[10px] uppercase tracking-[0.2em] font-sans">Document généré par Plume AI</div>
          <div className="w-8 h-px bg-stone-300" />
        </div>
      </div>

      <div className="flex justify-center pb-12">
        <p className="text-stone-400 text-sm italic">
          Astuce : Une lettre de motivation est plus efficace quand elle est relue et légèrement ajustée par vos soins.
        </p>
      </div>
    </motion.div>
  );
}
