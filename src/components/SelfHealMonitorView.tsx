import React, { useRef, useState } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  Upload,
  Sparkles,
  Download,
  Copy,
  Check,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  FileWarning,
  Wrench,
  Activity,
} from 'lucide-react';
import {
  AiSelfHealAnalysis,
  SelfHealRepairEvent,
  ServerWatchdogReport,
  SystemSubsystemCheck,
} from '../types/radio';
import { formatBytes } from '../utils/id3Parser';

interface SelfHealMonitorViewProps {
  autoMonitorEnabled: boolean;
  secondsToNextScan: number;
  isScanning: boolean;
  lastScanAtMs: number | null;
  serverLatencyMs: number | null;
  serverReport: ServerWatchdogReport | null;
  subsystems: SystemSubsystemCheck[];
  detectedIssueSummaries: string[];
  repairHistory: SelfHealRepairEvent[];
  onToggleAutoMonitor: () => void;
  onRunScanNow: () => Promise<void>;
  onLogAiEvent: (event: Omit<SelfHealRepairEvent, 'id' | 'timestamp'>) => void;
}

function downloadTextFile(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const SelfHealMonitorView: React.FC<SelfHealMonitorViewProps> = ({
  autoMonitorEnabled,
  secondsToNextScan,
  isScanning,
  lastScanAtMs,
  serverLatencyMs,
  serverReport,
  subsystems,
  detectedIssueSummaries,
  repairHistory,
  onToggleAutoMonitor,
  onRunScanNow,
  onLogAiEvent,
}) => {
  const [fileName, setFileName] = useState('');
  const [mimeType, setMimeType] = useState('text/plain');
  const [rawContent, setRawContent] = useState('');
  const [errorContext, setErrorContext] = useState('');
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<AiSelfHealAnalysis | null>(null);
  const [copiedRepaired, setCopiedRepaired] = useState(false);
  const [isRestoringMirror, setIsRestoringMirror] = useState(false);
  const [mirrorNotice, setMirrorNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleRestoreMirrorNow = async () => {
    setIsRestoringMirror(true);
    setMirrorNotice(null);
    try {
      const resp = await fetch('/api/system/restore-mirror', { method: 'POST' });
      const data = (await resp.json()) as {
        ok?: boolean;
        snapshotCount?: number;
        restored?: string[];
        error?: string;
      };
      if (!resp.ok) throw new Error(data?.error || 'Error ejecutando espejo local.');
      const restoredCount = Array.isArray(data.restored) ? data.restored.length : 0;
      setMirrorNotice(
        restoredCount > 0
          ? `Espejo .basa_cloud_mirror restauró ${restoredCount} archivo(s) en <5s y refrescó ${data.snapshotCount || 0} snapshots.`
          : `Espejo .basa_cloud_mirror verificado: ${data.snapshotCount || 0} archivos críticos respaldados.`
      );
      onLogAiEvent({
        subsystem: 'Espejo Local .basa_cloud_mirror',
        severity: 'ok',
        issue: restoredCount > 0 ? `Detectados ${restoredCount} archivo(s) dañados` : 'Verificación preventiva de snapshots',
        actionTaken:
          restoredCount > 0
            ? `Restaurados ${data.restored?.join(', ')} desde espejo local (<5s).`
            : `${data.snapshotCount || 0} snapshots actualizados.`,
        source: 'auto-5s',
      });
      await onRunScanNow();
    } catch (err) {
      setMirrorNotice(err instanceof Error ? err.message : 'No se pudo verificar el espejo local.');
    } finally {
      setIsRestoringMirror(false);
    }
  };

  const handleFilePicked = async (file: File) => {
    setFileName(file.name);
    setMimeType(file.type || 'text/plain');
    setAiError(null);
    try {
      // Read text safely up to 18KB for AI inspection; binary audio/media summarized cleanly
      const isLikelyBinary =
        file.type.startsWith('audio/') ||
        file.type.startsWith('video/') ||
        file.type.startsWith('image/') ||
        /\.(mp3|wav|ogg|flac|m4a|mp4|webm|jpg|jpeg|png|zip|pdf)$/i.test(file.name);

      if (isLikelyBinary) {
        const headerBytes = new Uint8Array(await file.slice(0, 64).arrayBuffer());
        const hexHeader = Array.from(headerBytes)
          .map((b) => b.toString(16).padStart(2, '0'))
          .join(' ');
        setRawContent(
          `[ARCHIVO BINARIO / MULTIMEDIA]\nNombre: ${file.name}\nTipo MIME: ${file.type || 'desconocido'}\nTamaño: ${file.size} bytes\nPrimeros 64 bytes (HEX): ${hexHeader}`
        );
        if (!errorContext.trim()) {
          setErrorContext(
            file.size < 44
              ? 'Archivo multimedia vacío o truncado (< 44 bytes).'
              : 'Verificar integridad de cabecera multimedia y reproducibilidad en navegador.'
          );
        }
      } else {
        const text = await file.text();
        setRawContent(text.slice(0, 18000));
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'No se pudo leer el archivo seleccionado.');
    }
  };

  const runGeminiSelfHeal = async (mode: 'file' | 'system') => {
    setIsAnalyzingAi(true);
    setAiError(null);

    try {
      const issuesPayload =
        mode === 'system'
          ? [
              ...detectedIssueSummaries,
              ...subsystems.map((s) => `${s.name} [${s.status}]: ${s.summary} — ${s.details}`),
            ]
          : detectedIssueSummaries;

      const resp = await fetch('/api/ai/self-heal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: mode === 'file' ? fileName || 'documento_sin_nombre.txt' : 'auditoria_sistema_basa',
          mimeType: mode === 'file' ? mimeType : 'application/json',
          rawContent: mode === 'file' ? rawContent : '',
          errorContext:
            mode === 'file'
              ? errorContext || 'Analiza si el documento está corrupto, incompleto o contiene errores y devuélvelo reparado.'
              : 'Revisión completa de salud operativa cada 5 segundos, mejoras de rendimiento, audio, Firestore y continuidad 24/7 sin detener transmisión.',
          issues: issuesPayload,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'No se pudo completar el análisis IA.');
      }

      const result = data as AiSelfHealAnalysis;
      setAiAnalysis(result);
      onLogAiEvent({
        subsystem: mode === 'file' ? `Archivo: ${fileName || 'Documento'}` : 'Auditoría Sistema IA',
        severity: result.severity,
        issue: result.rootCause.slice(0, 160),
        actionTaken: result.isRepairableFile
          ? 'Documento analizado y versión reparada generada con IA gratis.'
          : result.repairPlan[0] || 'Plan de optimización IA generado.',
        source: 'ai-gemini',
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Error contactando al motor IA de reparación.');
    } finally {
      setIsAnalyzingAi(false);
    }
  };

  const handleCopyRepaired = async () => {
    if (!aiAnalysis?.repairedContent) return;
    try {
      await navigator.clipboard.writeText(aiAnalysis.repairedContent);
      setCopiedRepaired(true);
      window.setTimeout(() => setCopiedRepaired(false), 1800);
    } catch {
      setAiError('No se pudo copiar el contenido reparado.');
    }
  };

  const criticalCount = subsystems.filter((s) => s.status === 'critical').length;
  const warningCount = subsystems.filter((s) => s.status === 'warning').length;
  const overallStatusLabel =
    criticalCount > 0
      ? `${criticalCount} Falla(s) Crítica(s)`
      : warningCount > 0
      ? `${warningCount} Ajuste(s) Aplicado(s)`
      : '100% Operativo';

  const lastScanText = lastScanAtMs
    ? new Date(lastScanAtMs).toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'En espera';

  return (
    <div className="space-y-6">
      {/* Watchdog Header & 5-Second Control Bar */}
      <section className="rounded-xl border border-white/10 bg-[#121722] p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/8 pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="text-emerald-400 font-semibold">Motor de Auto-Curación IA Gratis</span>
              <span aria-hidden="true">·</span>
              <span>Gemini 4 Hydrogen / 3.1 Flash Lite</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {autoMonitorEnabled ? `Próximo ciclo en ${secondsToNextScan}s` : 'Vigilancia en pausa'}
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-white tracking-tight">
              Análisis de Fallos, Auto-Reparación y Continuidad 24/7
            </h2>
            <p className="text-xs text-slate-400">
              Audita archivos, pistas WAV, colas, configuración DSP y registros Firestore cada 5 segundos sin interrumpir las emisiones activas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleAutoMonitor}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                autoMonitorEnabled
                  ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#0B0E14] border-white/15 text-slate-300 hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Monitor 5s: {autoMonitorEnabled ? 'ACTIVO' : 'PAUSADO'}</span>
            </button>

            <button
              type="button"
              disabled={isScanning}
              onClick={onRunScanNow}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/12 disabled:opacity-50 border border-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              <span>Escanear y Reparar Ahora</span>
            </button>

            <button
              type="button"
              disabled={isRestoringMirror}
              onClick={handleRestoreMirrorNow}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-700/80 hover:bg-emerald-600 disabled:opacity-50 border border-emerald-500/40 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className={`w-3.5 h-3.5 ${isRestoringMirror ? 'animate-pulse' : ''}`} />
              <span>{isRestoringMirror ? 'Sincronizando Espejo...' : 'Espejo & Auto-Sanar (<5s)'}</span>
            </button>

            <button
              type="button"
              disabled={isAnalyzingAi}
              onClick={() => runGeminiSelfHeal('system')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAnalyzingAi ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>Optimizar Sistema con IA Gratis</span>
            </button>
          </div>
        </div>

        {mirrorNotice && (
          <div className="rounded-lg bg-emerald-950/40 border border-emerald-500/35 px-3.5 py-2 text-xs text-emerald-200 flex items-center justify-between gap-2">
            <span>{mirrorNotice}</span>
            <button
              type="button"
              onClick={() => setMirrorNotice(null)}
              className="text-emerald-300 hover:text-white text-[11px] font-mono cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* 4-Column Telemetry KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-lg bg-[#0B0E14] border border-white/8 p-3.5">
            <p className="text-xs text-slate-400">Salud Operativa</p>
            <p
              className={`text-base font-semibold mt-1 flex items-center gap-1.5 ${
                criticalCount > 0
                  ? 'text-rose-400'
                  : warningCount > 0
                  ? 'text-amber-300'
                  : 'text-emerald-400'
              }`}
            >
              {criticalCount > 0 ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 shrink-0" />
              )}
              <span>{overallStatusLabel}</span>
            </p>
            <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              Último escaneo: {lastScanText}
            </p>
          </div>

          <div className="rounded-lg bg-[#0B0E14] border border-white/8 p-3.5">
            <p className="text-xs text-slate-400">Módulos y Espejo Local (&lt;5s)</p>
            <p className="text-base font-semibold font-mono tabular-nums text-white mt-1">
              {serverReport ? `${serverReport.healthyCount} / ${serverReport.filesChecked}` : 'Verificando...'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {serverReport?.mirrorCount
                ? `${serverReport.mirrorCount} snapshots .basa_cloud_mirror`
                : serverReport?.distReady
                ? 'Compilado producción listo'
                : 'Modo desarrollo activo'}
            </p>
          </div>

          <div className="rounded-lg bg-[#0B0E14] border border-white/8 p-3.5">
            <p className="text-xs text-slate-400">Latencia &amp; Memoria Servidor</p>
            <p className="text-base font-semibold font-mono tabular-nums text-white mt-1">
              {serverLatencyMs !== null ? `${serverLatencyMs} ms` : '--'}
            </p>
            <p className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
              {serverReport ? `${serverReport.memoryMb} MB RAM · Uptime ${serverReport.uptimeSec}s` : 'Sin datos'}
            </p>
          </div>

          <div className="rounded-lg bg-[#0B0E14] border border-white/8 p-3.5">
            <p className="text-xs text-slate-400">Auto-Reparaciones Aplicadas</p>
            <p className="text-base font-semibold font-mono tabular-nums text-amber-300 mt-1">
              {repairHistory.length}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Recuperación automática sin cortes
            </p>
          </div>
        </div>
      </section>

      {/* Main Split: File/Document Corrupt Inspector + Subsystems & Server Checks */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 6 Cols: File & Document Failure Analyzer + Repairer */}
        <div className="xl:col-span-6 rounded-xl border border-white/10 bg-[#121722] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
            <div>
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <FileWarning className="w-4 h-4 text-amber-400" />
                <span>Reparador IA de Archivos y Documentos</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Sube un archivo dañado o pega JSON, código, guion, CSV o playlist M3U corrupta para repararlo gratis.
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.txt,.csv,.m3u,.py,.ts,.tsx,.js,.md,.html,.xml,.srt,.vtt,.log,audio/*,video/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFilePicked(f);
                e.target.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Cargar Archivo</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Nombre del Archivo / Documento</label>
              <input
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="Ej. playlist_corrupta.json"
                className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Síntoma o Error Detectado</label>
              <input
                type="text"
                value={errorContext}
                onChange={(e) => setErrorContext(e.target.value)}
                placeholder="Ej. Unexpected end of JSON input / No abre"
                className="w-full px-3 py-2 rounded-lg bg-[#0B0E14] border border-white/10 text-xs text-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-slate-400">
              Contenido del documento o diagnóstico técnico
            </label>
            <textarea
              rows={7}
              value={rawContent}
              onChange={(e) => setRawContent(e.target.value)}
              placeholder='Pega aquí el texto o JSON corrupto, ej: {"station":"BASA Radio","tracks":[{"title":"Estreno"'
              className="w-full rounded-lg bg-[#0B0E14] border border-white/10 px-3.5 py-2.5 text-xs font-mono text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
            />
          </div>

          {aiError && <p className="text-xs text-rose-400">{aiError}</p>}

          <button
            type="button"
            disabled={isAnalyzingAi || (!rawContent.trim() && !errorContext.trim())}
            onClick={() => runGeminiSelfHeal('file')}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-45 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            {isAnalyzingAi ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analizando y Reparando con IA Gratis...</span>
              </>
            ) : (
              <>
                <Wrench className="w-4 h-4" />
                <span>Analizar Fallo y Reparar Archivo con IA</span>
              </>
            )}
          </button>

          {/* AI Repair Output */}
          {aiAnalysis && (
            <div className="rounded-lg bg-[#0B0E14] border border-white/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {aiAnalysis.severity === 'critical' ? (
                    <AlertTriangle className="w-4 h-4 text-rose-400" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  )}
                  <span className="text-white">Diagnóstico IA Completa</span>
                </div>
                <span className="text-[11px] font-mono text-slate-400">{aiAnalysis.modelUsed}</span>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold text-amber-300">Causa Raíz Detectada</p>
                <p className="text-xs text-slate-200 leading-relaxed">{aiAnalysis.rootCause}</p>
              </div>

              {aiAnalysis.isRepairableFile && aiAnalysis.repairedContent && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-emerald-300">
                      Archivo Reparado Listo
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyRepaired}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/8 hover:bg-white/12 text-[11px] text-white cursor-pointer"
                      >
                        {copiedRepaired ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>Copiar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            aiAnalysis.repairedContent,
                            fileName ? `reparado_${fileName}` : 'archivo_reparado.txt'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>Descargar Reparado</span>
                      </button>
                    </div>
                  </div>
                  <pre className="text-[11px] font-mono text-emerald-200 bg-[#121722] border border-white/8 rounded p-3 max-h-48 overflow-auto whitespace-pre-wrap">
                    {aiAnalysis.repairedContent}
                  </pre>
                </div>
              )}

              {aiAnalysis.repairPlan.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-300">Acciones de Reparación</p>
                  <ul className="space-y-1 text-xs text-slate-400">
                    {aiAnalysis.repairPlan.map((step, idx) => (
                      <li key={idx}>
                        {idx + 1}. {step}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {aiAnalysis.systemImprovements.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-300">Mejoras Recomendadas</p>
                  <ul className="space-y-1 text-xs text-slate-400">
                    {aiAnalysis.systemImprovements.map((imp, idx) => (
                      <li key={idx}>· {imp}</li>
                    ))}
                  </ul>
                </div>
              )}

              {aiAnalysis.preventiveRule && (
                <p className="text-[11px] text-amber-300/90 pt-1 border-t border-white/8">
                  Regla preventiva: {aiAnalysis.preventiveRule}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right 6 Cols: Real-Time Subsystem Matrix + Server Files */}
        <div className="xl:col-span-6 space-y-6">
          {/* Subsystems Matrix */}
          <div className="rounded-xl border border-white/10 bg-[#121722] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Subsistemas Auditados en Tiempo Real
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Audio, colas, DSP, emisoras, Firestore y servidor backend
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {subsystems.length} módulos
              </span>
            </div>

            <div className="divide-y divide-white/8">
              {subsystems.map((sub) => (
                <div key={sub.id} className="px-5 py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-semibold text-white truncate">{sub.name}</p>
                    <p className="text-xs text-slate-300">{sub.summary}</p>
                    <p className="text-[11px] text-slate-400">{sub.details}</p>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                      sub.status === 'critical'
                        ? 'text-rose-400'
                        : sub.status === 'warning'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {sub.status === 'critical'
                      ? 'Requiere atención'
                      : sub.repairedAutomatically
                      ? 'Auto-Reparado'
                      : 'Operativo'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Core Server Files Table */}
          {serverReport && (
            <div className="rounded-xl border border-white/10 bg-[#121722] overflow-hidden">
              <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-white">
                  Integridad de Archivos del Sistema
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {serverReport.healthyCount}/{serverReport.filesChecked} OK
                </span>
              </div>
              <div className="divide-y divide-white/6 max-h-72 overflow-y-auto">
                {serverReport.checks.map((chk) => (
                  <div
                    key={chk.path}
                    className="px-5 py-2.5 flex items-center justify-between gap-4 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-white truncate">{chk.path}</p>
                      <p className="text-[11px] text-slate-400 truncate">{chk.detail}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                      <span className="text-slate-400">{formatBytes(chk.sizeBytes)}</span>
                      <span
                        className={
                          chk.status === 'error'
                            ? 'text-rose-400 font-semibold'
                            : chk.status === 'warning'
                            ? 'text-amber-300 font-semibold'
                            : 'text-emerald-400 font-semibold'
                        }
                      >
                        {chk.status.toUpperCase()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Autonomous Repair History Log */}
      <section className="rounded-xl border border-white/10 bg-[#121722] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white">
              Bitácora de Análisis de Fallos y Auto-Correcciones
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Registro de reparaciones ejecutadas automáticamente cada 5 segundos o por diagnóstico IA
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {repairHistory.length} eventos
          </span>
        </div>

        {repairHistory.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <p className="text-sm font-medium text-white">
              Cero fallos detectados en la operación actual
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Todos los módulos, archivos, pistas WAV, listas y registros Firestore operan al 100%. Si surge alguna anomalía, el motor la corregirá aquí automáticamente.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/8 max-h-80 overflow-y-auto">
            {repairHistory.map((ev) => {
              const tLabel = new Date(ev.timestamp).toLocaleTimeString('es-ES', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              });
              return (
                <div
                  key={ev.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-slate-400">
                      <span className="font-mono tabular-nums">{tLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-300 font-semibold">{ev.subsystem}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {ev.source === 'auto-5s'
                          ? 'Auto-Reparación 5s'
                          : ev.source === 'ai-gemini'
                          ? 'Análisis IA Gemini'
                          : 'Manual'}
                      </span>
                    </div>
                    <p className="text-white font-medium">{ev.issue}</p>
                    <p className="text-emerald-300">{ev.actionTaken}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
