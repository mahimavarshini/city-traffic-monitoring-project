import React, { useEffect, useState } from 'react';
import { Clock, Download, FileText, MessageSquare, Send, Users } from 'lucide-react';
import { api } from '../api/client';
import { Card, StatusBadge, formatTimeAgo } from './ui';

const REPORT_TYPES = [
  'Daily Traffic & Safety Summary',
  'Congestion Trend Report',
  'Accident Summary Report',
];

const SAMPLE_QUESTIONS = [
  'Which zone has the heaviest traffic right now?',
  'Are there any active accidents?',
  'Which traffic signals need timing changes?',
];

export function ForecastReportsView({ authorities, reports, onRefresh, notify }) {
  const [predictions, setPredictions] = useState([]);
  const [loadingPreds, setLoadingPreds] = useState(true);
  const [applyingId, setApplyingId] = useState(null);

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState(null);
  const [asking, setAsking] = useState(false);

  const [reportType, setReportType] = useState(REPORT_TYPES[0]);
  const [generatedBy, setGeneratedBy] = useState('Inspector Karunakar Eede');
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
    loadPredictions();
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

  const handleAsk = async (promptText) => {
    const q = (promptText ?? question).trim();
    if (!q) return;
    if (!promptText) setQuestion('');
    setAsking(true);
    try {
      const res = await api.askCopilot(q);
      setAnswer({ question: q, text: res.answer, actions: res.recommended_actions || [] });
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setAsking(false);
    }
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

  return (
    <div className="space-y-6">
      {/* 1. AI Next-Hour Traffic Forecast & Signal Timing */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Clock className="h-5 w-5 text-slate-700" />
              AI Next-Hour Traffic Forecast & Signal Timing
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Predicts traffic congestion for the next 1–2 hours and suggests traffic light timings to reduce waiting time.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#B2B5E0]/25 text-xs font-semibold uppercase text-slate-700">
                <th className="py-2.5 px-3">City Zone</th>
                <th className="py-2.5 px-3">Now</th>
                <th className="py-2.5 px-3">In 1 Hour (AI)</th>
                <th className="py-2.5 px-3">In 2 Hours (AI)</th>
                <th className="py-2.5 px-3">Accident Risk</th>
                <th className="py-2.5 px-3">Signal Timing</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loadingPreds ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    Calculating traffic forecast...
                  </td>
                </tr>
              ) : (
                predictions.map((p) => {
                  const needsChange = p.recommended_signal_cycle_sec !== p.current_signal_cycle_sec;
                  return (
                    <tr key={p.zone_id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-medium text-slate-900">{p.zone_name}</td>
                      <td className="py-2.5 px-3 text-slate-700">{p.current_score}/100</td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-900 mr-2">{p.predicted_1h_score}/100</span>
                        <StatusBadge level={p.predicted_level} />
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{p.predicted_2h_score}/100</td>
                      <td className="py-2.5 px-3 text-slate-700">{p.accident_risk_pct}%</td>
                      <td className="py-2.5 px-3 text-slate-700">
                        {p.current_signal_cycle_sec}s → <strong>{p.recommended_signal_cycle_sec}s</strong>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={() => handleApplyTiming(p.zone_id)}
                          disabled={!needsChange || applyingId === p.zone_id}
                          className={`whitespace-nowrap rounded px-3 py-1 text-xs font-semibold ${
                            needsChange
                              ? 'bg-[#C5ADC5] text-slate-900 hover:bg-[#b79bb7] cursor-pointer'
                              : 'bg-slate-100 text-slate-400 cursor-default'
                          }`}
                        >
                          {applyingId === p.zone_id ? 'Updating...' : needsChange ? 'Apply Timing' : 'Optimal'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* 2. Simple AI Traffic Assistant */}
      <Card className="p-5">
        <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-slate-700" />
          Ask Traffic Assistant (AI)
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Ask a quick question about current road conditions, delays, or accidents.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {SAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => handleAsk(q)}
              className="rounded-full border border-[#B2B5E0] bg-[#B2B5E0]/20 px-3 py-1 text-xs font-medium text-slate-800 hover:bg-[#B2B5E0]/35 cursor-pointer"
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
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Type your traffic question..."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#B2B5E0] focus:outline-none"
          />
          <button
            type="submit"
            disabled={asking}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#C5ADC5] px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-[#b79bb7] disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            {asking ? 'Checking...' : 'Ask'}
          </button>
        </form>

        {answer && (
          <div className="mt-3 rounded-lg border border-[#B2B5E0] bg-[#B2B5E0]/15 p-4 text-sm text-slate-800">
            <p className="text-xs font-semibold text-slate-700 mb-1">Question: {answer.question}</p>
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

      {/* 3. Traffic Authority Reports & Contacts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <FileText className="h-5 w-5 text-slate-700" />
            Traffic Authority Reports
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Generate summary reports for authorities and download as CSV.
          </p>

          <form onSubmit={handleGenerateReport} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Report Type</label>
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
                >
                  {REPORT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Prepared By</label>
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
              className="rounded-lg bg-[#C5ADC5] px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-[#b79bb7] disabled:opacity-50 cursor-pointer"
            >
              {generating ? 'Saving...' : 'Generate Report'}
            </button>
          </form>

          <div className="mt-4 space-y-3">
            {reports.map((r) => (
              <div key={r.report_id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">#{r.report_id} · {r.type}</p>
                    <p className="text-xs text-slate-500">
                      Prepared by <strong className="text-slate-700">{r.generated_by}</strong> · {formatTimeAgo(r.generated_on)}
                    </p>
                  </div>
                  <button
                    onClick={() => downloadCsv(r)}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download CSV
                  </button>
                </div>
                <p className="mt-2 text-xs text-slate-700 leading-relaxed">{r.content}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5">
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2 mb-3">
            <Users className="h-5 w-5 text-slate-700" />
            Traffic Authority Contacts
          </h2>
          <div className="space-y-2.5">
            {authorities.map((a) => (
              <div key={a.authority_id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{a.name}</p>
                  <span className="rounded-full bg-[#C5ADC5]/35 px-2.5 py-0.5 text-[11px] font-medium text-slate-800">
                    {a.role}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{a.contact_info}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Zone: <strong className="text-slate-700">{a.zone_name || 'Citywide'}</strong>
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
