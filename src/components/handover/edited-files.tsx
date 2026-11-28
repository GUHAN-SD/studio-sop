"use client";
import * as React from "react";
import { Check, Copy, Download, ExternalLink, FileText, HardDrive, Image as ImageIcon, Link2, Play, X } from "lucide-react";
import { createReviewLinkApi, taskEditedApi, type TaskEditedFile } from "@/lib/uploads";
import { useStore } from "@/lib/store";
import type { Task } from "@/lib/types";
import { cn } from "@/lib/format";
import { toast } from "@/components/ui";

const ICON = { pdf: FileText, video: Play, image: ImageIcon } as const;

/** Admin: what the editor delivered for one task — play/open it right here, download it, or create the link to send to the client. */
export function EditedFiles({ task }: { task: Task }) {
  const s = useStore();
  const has = !!(task.pdfKey || task.videoKey || task.unitKeys?.some(Boolean));
  const [files, setFiles] = React.useState<TaskEditedFile[] | null>(null);
  const [err, setErr] = React.useState("");
  const [showPages, setShowPages] = React.useState(false);
  const [view, setView] = React.useState<TaskEditedFile | null>(null);
  const [link, setLink] = React.useState<string>(task.reviewToken && task.sentToClientAt ? `${typeof location !== "undefined" ? location.origin : ""}/review/${task.reviewToken}` : "");
  const [busy, setBusy] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const sig = `${task.id}|${task.pdfKey ?? ""}|${task.videoKey ?? ""}|${(task.videoKeys ?? []).length}|${(task.unitKeys ?? []).filter(Boolean).length}`;
  React.useEffect(() => {
    if (!has) { setFiles(null); return; }
    let on = true;
    taskEditedApi(task.id).then((r) => { if (on) { setFiles(r.files); setErr(""); } }).catch((e) => { if (on) setErr(e instanceof Error ? e.message : "Could not load the files"); });
    return () => { on = false; };
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  const isAlbum = task.kind === "album";
  if (!has) return (
    <div className="rounded-2xl border border-dashed border-line bg-card p-3 text-xs italic text-muted">
      {isAlbum ? "Editor has not uploaded the album PDF yet." : "Editor has not uploaded the edited files yet."}
    </div>
  );
  const main = (files ?? []).filter((f) => f.type !== "image");
  const pages = (files ?? []).filter((f) => f.type === "image");
  const make = async () => {
    setBusy(true);
    try { const r = await createReviewLinkApi(task.id); setLink(r.link); await s.syncFromBackend(); toast("Client link ready"); }
    catch (e) { toast(e instanceof Error ? e.message : "Could not create the link", "bad"); }
    finally { setBusy(false); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { toast("Copy failed — select the link and copy", "bad"); } };
  const btn = "inline-flex h-8 items-center gap-1 rounded-full px-3 text-[11px] font-bold";
  const row = (f: TaskEditedFile) => {
    const I = ICON[f.type];
    return (
      <div key={f.label} className="flex flex-wrap items-center gap-2 rounded-xl bg-field px-3 py-2">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand"><I size={15} /></span>
        <span className="min-w-0 flex-1 truncate text-xs font-bold text-ink">{f.label}</span>
        {f.viewUrl && <button type="button" onClick={() => setView(f)} className={cn(btn, "bg-gradient-to-r from-[rgb(var(--t-500))] to-[rgb(var(--brand))] text-white")}><Play size={11} /> Open</button>}
        {f.downloadUrl && <a href={f.downloadUrl} className={cn(btn, "border border-line bg-card text-ink hover:bg-brand-soft/40")}><Download size={11} /> Download</a>}
        {f.driveUrl && <a href={f.driveUrl} target="_blank" rel="noreferrer" className={cn(btn, "border border-line bg-card text-ink hover:bg-brand-soft/40")}><HardDrive size={11} /> Drive</a>}
      </div>
    );
  };
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-card p-3.5">
      <div className="text-xs font-bold text-ink">Editor delivery</div>
      {err && <p className="text-xs text-rose-600">{err}</p>}
      {!files && !err && <p className="text-xs text-muted">Loading…</p>}
      {main.map(row)}
      {pages.length > 0 && (
        <>
          <button type="button" onClick={() => setShowPages((v) => !v)} className="text-xs font-bold text-brand hover:underline">{showPages ? "Hide" : "Show"} {pages.length} photo(s)</button>
          {showPages && <div className="space-y-1.5">{pages.map(row)}</div>}
        </>
      )}
      <div className="space-y-1.5 border-t border-line pt-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={busy || task.status !== "ready" && !link} onClick={() => void make()} className={cn(btn, "h-9 bg-brand text-white disabled:opacity-50")}><Link2 size={12} /> {link ? "Refresh client link" : "Generate client link"}</button>
          {task.status !== "ready" && !link && <span className="text-[11px] text-muted">Available once the editor submits.</span>}
        </div>
        {link && (
          <div className="flex items-center gap-2 rounded-xl border border-line bg-field px-3 py-2">
            <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 bg-transparent text-xs text-ink outline-none" />
            <button type="button" onClick={() => void copy()} className={cn(btn, "border border-line bg-card text-ink")}>{copied ? <Check size={11} /> : <Copy size={11} />} {copied ? "Copied" : "Copy"}</button>
            <a href={link} target="_blank" rel="noreferrer" className={cn(btn, "border border-line bg-card text-ink")}><ExternalLink size={11} /> Preview</a>
          </div>
        )}
      </div>
      {view && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/80 p-4" onClick={() => setView(null)}>
          <div className="relative w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => setView(null)} className="absolute -top-10 right-0 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-black"><X size={16} /></button>
            <div className="mb-2 text-sm font-semibold text-white">{view.label}</div>
            {view.type === "video" ? <video src={view.viewUrl} controls autoPlay playsInline className="max-h-[80vh] w-full rounded-xl bg-black" />
              : view.type === "pdf" ? <iframe src={view.viewUrl} title={view.label} className="h-[80vh] w-full rounded-xl bg-white" />
              : <img src={view.viewUrl} alt={view.label} className="mx-auto max-h-[80vh] rounded-xl object-contain" />}
          </div>
        </div>
      )}
    </div>
  );
}
