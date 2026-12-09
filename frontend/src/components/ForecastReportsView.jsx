import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Download,
  FileText,
  MessageSquare,
  Mic,
  MicOff,
  Printer,
  Send,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { api } from '../api/client';
import { LANGUAGES, getText, translateZoneName } from '../i18n/translations';
import { Card, StatusBadge, formatTimeAgo } from './ui';

const REPORT_TYPES = [
  'Daily Traffic & Safety Summary',
  'Congestion Trend Report',
  'Accident Summary Report',
];

function escapeHtml(text = '') {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function ForecastReportsView({
  mode = 'reports',
  authorities = [],
  reports = [],
  zones = [],
  accidents = [],
  authUser = null,
  isAdmin = false,
  language = 'en',
  onRefresh,
  notify,
}) {
  const t = getText(language);
  const ts = t.signals;
  const tc = t.copilot;
  const tr = t.reports;

  const [predictions, setPredictions] = useState([]);
  const [loadingPreds, setLoadingPreds] = useState(true);
  const [applyingId, setApplyingId] = useState(null);

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(null);
  const [asking, setAsking] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const recognitionRef = useRef(null);
  const questionInputRef = useRef(null);

  const [reportType, setReportType] = useState(REPORT_TYPES[0]);
  const [generatedBy, setGeneratedBy] = useState(authUser?.name || 'Inspector Karunakar Eede');
  const [generating, setGenerating] = useState(false);

  const loadPredictions = async () => {
    setLoadingPreds(true);
    try {
      const data = await api.getAIPredictions();
      setPredictions(data);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoadingPreds(false);
    }
  };

  useEffect(() => {
    if (mode === 'signals' || mode === 'all') {
      loadPredictions();
    }
  }, [mode]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop errors
      }
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleApplyTiming = async (zoneId) => {
    setApplyingId(zoneId);
    try {
      const res = await api.optimizeSignal(zoneId);
      notify(`Updated ${res.zone_name} signal cycle to ${res.applied_signal_cycle_sec}s.`);
      await Promise.all([loadPredictions(), onRefresh()]);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setApplyingId(null);
    }
  };

  const handleAsk = async (promptText, langOverride = language) => {
    const q = (promptText ?? question).trim();
    if (!q) return;
    if (!promptText) setQuestion('');
    setAsking(true);
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
    try {
      const res = await api.askCopilot(q, langOverride);
      setAnswer({
        question: q,
        text: res.answer,
        actions: res.recommended_actions || [],
        lang: langOverride,
      });
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setAsking(false);
    }
  };

  const handleVoiceMic = () => {
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRecognition) {
      notify(tc.voiceUnsupported, 'error');
      return;
    }

    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    const langObj = LANGUAGES.find((l) => l.id === language) || LANGUAGES[0];
    const rec = new SpeechRecognition();
    rec.lang = langObj.speechLocale;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let submitted = false;

    rec.onstart = () => setListening(true);
    rec.onresult = (event) => {
      const results = Array.from(event.results || []);
      const transcript = results
        .map((r) => r[0]?.transcript || '')
        .join(' ')
        .trim();
      const isFinal = results.some((r) => r.isFinal);
      if (transcript) {
        setQuestion(transcript);
        if (isFinal && !submitted) {
          submitted = true;
          try {
            rec.stop();
          } catch {
            // ignore
          }
          handleAsk(transcript, language);
        }
      }
    };
    rec.onerror = (event) => {
      setListening(false);
      recognitionRef.current = null;
      const errMap = {
        'not-allowed': 'Microphone permission denied. Please allow mic access in your browser.',
        'no-speech': 'Did not hear anything. Please click Speak and talk into your mic.',
        'audio-capture': 'No working microphone found on this device.',
        network:
          'Voice mic requires standard Google Chrome or Microsoft Edge (built-in preview browsers block speech service). Please type your question or open in Chrome/Edge.',
      };
      if (event.error !== 'aborted') {
        notify(errMap[event.error] || `Voice input error: ${event.error}`, 'error');
        questionInputRef.current?.focus();
      }
    };
    rec.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleSpeakAnswer = () => {
    if (!answer?.text || typeof window === 'undefined' || !window.speechSynthesis) {
      notify('Speech playback is unavailable in this browser.', 'error');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const langObj = LANGUAGES.find((l) => l.id === (answer.lang || language)) || LANGUAGES[0];
    const utterance = new SpeechSynthesisUtterance(answer.text);
    utterance.lang = langObj.speechLocale;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const handleGenerateReport = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      await api.generateReport({ report_type: reportType, generated_by: generatedBy });
      notify('Traffic report generated and saved.');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const downloadCsv = (r) => {
    const headers = ['report_id', 'type', 'generated_on', 'generated_by', 'content'];
    const row = [
      r.report_id,
      `"${(r.type || '').replace(/"/g, '""')}"`,
      `"${r.generated_on}"`,
      `"${(r.generated_by || '').replace(/"/g, '""')}"`,
      `"${(r.content || '').replace(/"/g, '""')}"`,
    ];
    const blob = new Blob([`${headers.join(',')}\n${row.join(',')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `traffic-report-${r.report_id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintOfficialReport = (targetReport = null) => {
    const printWin = window.open('', '_blank', 'width=900,height=720');
    if (!printWin) {
      notify('Pop-up blocked. Please allow pop-ups to print or save as PDF.', 'error');
      return;
    }

    const officerName = authUser?.name || targetReport?.generated_by || 'Authority Officer';
    const officerRole = authUser?.role === 'Admin' ? 'Traffic Authority Admin' : 'Commuter · Read Only';
    const nowStr = new Date().toLocaleString();

    const zoneRows = zones
      .map(
        (z) => `
        <tr>
          <td>${escapeHtml(z.zone_name)}</td>
          <td>${z.active_vehicles}</td>
          <td>${z.avg_speed_kmh} km/h</td>
          <td>${z.congestion_score}/100 (${escapeHtml(z.congestion_level)})</td>
          <td>${z.signal_cycle_sec}s</td>
        </tr>`
      )
      .join('');

    const accidentRows = accidents
      .slice(0, 8)
      .map(
        (a) => `
        <tr>
          <td>${escapeHtml(a.location)}</td>
          <td>${escapeHtml(a.severity)}</td>
          <td>${escapeHtml(a.status)}</td>
          <td>${escapeHtml(a.reported_by || 'System')}</td>
        </tr>`
      )
      .join('');

    const summaryHtml = targetReport
      ? `<div class="box"><strong>Report #${targetReport.report_id} — ${escapeHtml(
          targetReport.type
        )}</strong><p>${escapeHtml(targetReport.content)}</p></div>`
      : '';

    printWin.document.write(`<!doctype html>
<html>
<head>
  <title>Vijayawada Traffic Police — Official Traffic Report</title>
  <style>
    body { font-family: Arial, sans-serif; color: #1e293b; padding: 28px; line-height: 1.5; }
    .header { border-bottom: 3px solid #182138; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; }
    h1 { margin: 0; font-size: 20px; color: #182138; }
    .meta { font-size: 12px; color: #475569; margin-top: 4px; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; color: #1e3a8a; margin: 20px 0 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; }
    th { background: #e8f1fd; color: #182138; }
    .box { background: #f1f6fd; border: 1px solid #c7ddf9; border-radius: 8px; padding: 12px; margin-bottom: 16px; font-size: 13px; }
    @media print { button { display: none; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>VIJAYAWADA CITY TRAFFIC MONITORING COMMAND</h1>
      <div class="meta">Official Traffic & Safety Operations Report · Smart City Portal</div>
    </div>
    <div class="meta" style="text-align:right">
      <div><strong>Logged Officer:</strong> ${escapeHtml(officerName)} (${escapeHtml(officerRole)})</div>
      <div><strong>Generated:</strong> ${escapeHtml(nowStr)}</div>
    </div>
  </div>
  ${summaryHtml}
  <h2>Live Zone Congestion Summary</h2>
  <table>
    <thead>
      <tr><th>Zone</th><th>Active Vehicles</th><th>Avg Speed</th><th>Congestion</th><th>Signal Cycle</th></tr>
    </thead>
    <tbody>${zoneRows}</tbody>
  </table>
  <h2>Recent Accident & Road Incident Log</h2>
  <table>
    <thead>
      <tr><th>Location</th><th>Severity</th><th>Status</th><th>Reported By</th></tr>
    </thead>
    <tbody>${accidentRows || '<tr><td colspan="4">No accidents logged.</td></tr>'}</tbody>
  </table>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`);
    printWin.document.close();
  };

  return (
    <div className="space-y-6">
      {/* 1. SIGNALS & FORECAST TAB */}
      {(mode === 'signals' || mode === 'all') && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Clock className="h-5 w-5 text-slate-700" />
                {ts.title}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{ts.subtitle}</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#dce8fa] bg-[#f1f6fd] text-xs font-semibold uppercase text-slate-700">
                  <th className="py-2.5 px-3">{ts.cityZone}</th>
                  <th className="py-2.5 px-3">{ts.now}</th>
                  <th className="py-2.5 px-3">{ts.in1h}</th>
                  <th className="py-2.5 px-3">{ts.in2h}</th>
                  <th className="py-2.5 px-3">{ts.risk}</th>
                  <th className="py-2.5 px-3">{ts.timing}</th>
                  {isAdmin && <th className="py-2.5 px-3 text-right">{ts.action}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loadingPreds ? (
                  <tr>
                    <td colSpan={isAdmin ? 7 : 6} className="py-6 text-center text-slate-500">
                      {ts.loading}
                    </td>
                  </tr>
                ) : (
                  predictions.map((p) => {
                    const needsChange = p.recommended_signal_cycle_sec !== p.current_signal_cycle_sec;
                    return (
                      <tr key={p.zone_id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {translateZoneName(p.zone_name, language)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{p.current_score}%</td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-slate-900 mr-2">{p.predicted_1h_score}%</span>
                          <StatusBadge level={p.predicted_level} lang={language} />
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{p.predicted_2h_score}%</td>
                        <td className="py-2.5 px-3 text-slate-700">{p.accident_risk_pct}%</td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {p.current_signal_cycle_sec}s → <strong>{p.recommended_signal_cycle_sec}s</strong>
                        </td>
                        {isAdmin && (
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => handleApplyTiming(p.zone_id)}
                              disabled={!needsChange || applyingId === p.zone_id}
                              className={`whitespace-nowrap rounded px-3 py-1 text-xs font-semibold ${
                                needsChange
                                  ? 'bg-[#182138] hover:bg-[#232f4f] text-white cursor-pointer'
                                  : 'bg-slate-100 text-slate-400 cursor-default'
                              }`}
                            >
                              {applyingId === p.zone_id
                                ? ts.updating
                                : needsChange
                                  ? ts.applyTiming
                                  : ts.optimal}
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* 2. AI ASSISTANT TAB (Multilingual + Voice Mic & Speaker) */}
      {(mode === 'copilot' || mode === 'all') && (
        <Card className="p-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-slate-700" />
              {tc.title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{tc.subtitle}</p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {tc.samples.map((q) => (
              <button
                key={q}
                onClick={() => handleAsk(q)}
                className="rounded-full border border-[#c7ddf9] bg-[#e8f1fd] px-3 py-1.5 text-xs font-medium text-[#182138] hover:bg-[#dbeafe] cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="mt-3 flex flex-col sm:flex-row gap-2"
          >
            <input
              ref={questionInputRef}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={tc.placeholder}
              className="flex-1 rounded-lg border border-slate-200 bg-[#f1f6fd] px-3 py-2 text-sm text-slate-800 focus:border-[#2563eb] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={handleVoiceMic}
              title={tc.speak}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                listening
                  ? 'bg-rose-500 text-white animate-pulse'
                  : 'border border-[#c7ddf9] bg-[#f1f6fd] text-slate-800 hover:bg-[#e8f1fd]'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4 text-[#2563eb]" />}
              {listening ? tc.listening : tc.speak}
            </button>
            <button
              type="submit"
              disabled={asking}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#182138] hover:bg-[#232f4f] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              {asking ? tc.checking : tc.ask}
            </button>
          </form>

          {answer && (
            <div
              className={`mt-4 rounded-xl border p-4 text-sm text-slate-800 ${
                answer.text?.startsWith('😜') || answer.text?.startsWith('🤣')
                  ? 'border-amber-300 bg-amber-50/90'
                  : 'border-[#c7ddf9] bg-[#f1f6fd]'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-1.5">
                <p className="text-xs font-semibold text-slate-700">
                  {tc.questionLabel} {answer.question}
                </p>
                <button
                  type="button"
                  onClick={handleSpeakAnswer}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer shrink-0 ${
                    speaking
                      ? 'bg-[#182138] text-white'
                      : 'bg-white border border-[#c7ddf9] text-[#182138] hover:bg-[#e8f1fd]'
                  }`}
                >
                  {speaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  {speaking ? tc.stopSpeaking : tc.listenAnswer}
                </button>
              </div>
              <p className="leading-relaxed">{answer.text}</p>
              {answer.actions.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-xs text-slate-700 space-y-1">
                  {answer.actions.map((act, idx) => (
                    <li key={idx}>{act}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Card>
      )}

      {/* 3. REPORTS TAB */}
      {(mode === 'reports' || mode === 'all') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <FileText className="h-5 w-5 text-slate-700" />
                  {tr.title}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isAdmin ? tr.adminSub : tr.userSub}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handlePrintOfficialReport(reports[0] || null)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#8d749f] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                {tr.printPdf}
              </button>
            </div>

            {isAdmin && (
              <form onSubmit={handleGenerateReport} className="mt-4 space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{tr.reportType}</label>
                    <select
                      value={reportType}
                      onChange={(e) => setReportType(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                    >
                      {REPORT_TYPES.map((rt) => (
                        <option key={rt} value={rt}>{rt}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">{tr.preparedBy}</label>
                    <input
                      required
                      value={generatedBy}
                      onChange={(e) => setGeneratedBy(e.target.value)}
                      placeholder="Officer Name"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={generating}
                  className="rounded-lg bg-[#182138] hover:bg-[#232f4f] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
                >
                  {generating ? tr.saving : tr.generateBtn}
                </button>
              </form>
            )}

            <div className="mt-4 space-y-3">
              {reports.map((r) => (
                <div key={r.report_id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">#{r.report_id} · {r.type}</p>
                      <p className="text-xs text-slate-500">
                        <strong className="text-slate-700">{r.generated_by}</strong> · {formatTimeAgo(r.generated_on)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handlePrintOfficialReport(r)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        PDF
                      </button>
                      <button
                        onClick={() => downloadCsv(r)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        CSV
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-slate-700 leading-relaxed">{r.content}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 lg:col-span-5">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2 mb-3">
              <Users className="h-5 w-5 text-slate-700" />
              {tr.contactsTitle}
            </h2>
            <div className="space-y-2.5">
              {authorities.map((a) => (
                <div key={a.authority_id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{a.name}</p>
                    <span className="rounded-full bg-[#e8f1fd] border border-[#c7ddf9] px-2.5 py-0.5 text-[11px] font-medium text-[#182138]">
                      {a.role}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{a.contact_info}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {tr.zoneLabel}: <strong className="text-slate-700">{translateZoneName(a.zone_name, language) || 'Citywide'}</strong>
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
