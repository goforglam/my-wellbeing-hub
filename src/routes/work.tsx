import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AppShell, PageHeader } from "@/components/app-shell";
import { NumberField } from "@/components/scale-slider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useStore } from "@/lib/store";
import { todayISO, formatDay } from "@/lib/demo-data";
import { WORK_CATEGORIES, WORK_CATEGORY_LABELS } from "@/lib/types";
import type { WorkCategory, WorkLog } from "@/lib/types";

export const Route = createFileRoute("/work")({ component: WorkPage });

const catOf = (w: WorkLog): WorkCategory => w.category ?? "product-management";

function WorkPage() {
  const { data, saveWorkLog } = useStore();
  const date = todayISO();
  const [category, setCategory] = useState<WorkCategory>("product-management");
  const existing = useMemo(
    () => data.workLogs.find((w) => w.date === date && catOf(w) === category),
    [data.workLogs, date, category],
  );

  return (
    <AppShell>
      <PageHeader title="Work" subtitle="Capture the shape of your working day, not just the hours." />
      <div className="mb-5 flex flex-wrap gap-2">
        {WORK_CATEGORIES.map((c) => (
          <Button
            key={c}
            variant={category === c ? "default" : "outline"}
            className="rounded-xl"
            onClick={() => setCategory(c)}
          >
            {WORK_CATEGORY_LABELS[c]}
          </Button>
        ))}
      </div>
      {category === "product-management" ? (
        <ProductManagementForm date={date} existing={existing} onSave={saveWorkLog} />
      ) : (
        <SimpleCommitmentForm date={date} category={category} existing={existing} onSave={saveWorkLog} />
      )}
      <CommitmentSummary workLogs={data.workLogs} />
    </AppShell>
  );
}

function ProductManagementForm({ date, existing, onSave }: { date: string; existing: WorkLog | undefined; onSave: (d: string, patch: Partial<WorkLog>, c?: WorkCategory) => void }) {
  const [form, setForm] = useState({
    working_hours: existing?.working_hours ?? 7.5, meeting_hours: existing?.meeting_hours ?? 2,
    deep_work_hours: existing?.deep_work_hours ?? 2, admin_hours: existing?.admin_hours ?? 1,
    urgent_unplanned_hours: existing?.urgent_unplanned_hours ?? 0.5,
    tasks_completed: existing?.tasks_completed ?? 4, tasks_carried_over: existing?.tasks_carried_over ?? 1,
    notes: existing?.notes ?? "",
  });
  const set = (k: keyof typeof form, v: any) => setForm((f) => ({ ...f, [k]: v }));
  const save = () => { onSave(date, form, "product-management"); toast.success("Work log saved"); };

  return (
    <>
      <div className="mb-5 flex justify-end"><Button onClick={save} size="lg" className="rounded-xl">Save work log</Button></div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="surface"><CardHeader><CardTitle>Today at work</CardTitle><CardDescription>Estimates are enough.</CardDescription></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
          <NumberField id="working" label="Working hours" value={form.working_hours} onChange={(v)=>set("working_hours",v)} suffix="h" />
          <NumberField id="meetings" label="Meeting hours" value={form.meeting_hours} onChange={(v)=>set("meeting_hours",v)} suffix="h" />
          <NumberField id="deep" label="Deep work" value={form.deep_work_hours} onChange={(v)=>set("deep_work_hours",v)} suffix="h" />
          <NumberField id="admin" label="Admin" value={form.admin_hours} onChange={(v)=>set("admin_hours",v)} suffix="h" />
          <NumberField id="urgent" label="Urgent / unplanned" value={form.urgent_unplanned_hours} onChange={(v)=>set("urgent_unplanned_hours",v)} suffix="h" />
          <NumberField id="done" label="Tasks completed" value={form.tasks_completed} onChange={(v)=>set("tasks_completed",v)} />
          <NumberField id="carry" label="Tasks carried over" value={form.tasks_carried_over} onChange={(v)=>set("tasks_carried_over",v)} />
        </CardContent></Card>
        <Card className="surface"><CardHeader><CardTitle>Context</CardTitle><CardDescription>What is useful to remember about the day?</CardDescription></CardHeader><CardContent className="space-y-2"><Label htmlFor="work-notes">Notes</Label><Textarea id="work-notes" rows={7} value={form.notes} onChange={(e)=>set("notes",e.target.value)} className="rounded-xl" placeholder="A key meeting, interruption, win, or something that carried over…" /></CardContent></Card>
      </div>
    </>
  );
}

function SimpleCommitmentForm({ date, category, existing, onSave }: { date: string; category: WorkCategory; existing: WorkLog | undefined; onSave: (d: string, patch: Partial<WorkLog>, c?: WorkCategory) => void }) {
  const [hours, setHours] = useState(existing?.working_hours ?? (category === "bodyart" ? 1 : 2));
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const save = () => { onSave(date, { working_hours: hours, notes }, category); toast.success(`${WORK_CATEGORY_LABELS[category]} logged`); };

  return (
    <>
      <div className="mb-5 flex justify-end"><Button onClick={save} size="lg" className="rounded-xl">Save {WORK_CATEGORY_LABELS[category]}</Button></div>
      <Card className="surface">
        <CardHeader><CardTitle>{WORK_CATEGORY_LABELS[category]} today</CardTitle><CardDescription>Just the time and anything worth remembering.</CardDescription></CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <NumberField id={`hours-${category}`} label="Time spent" value={hours} onChange={setHours} suffix="h" />
          <div className="space-y-2"><Label htmlFor={`notes-${category}`}>Notes</Label><Textarea id={`notes-${category}`} rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} className="rounded-xl" placeholder="Anything useful to remember…" /></div>
        </CardContent>
      </Card>
    </>
  );
}

function CommitmentSummary({ workLogs }: { workLogs: WorkLog[] }) {
  const weekStart = useMemo(() => {
    const d = new Date(`${todayISO()}T00:00:00`);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);
  const monthStart = todayISO().slice(0, 8) + "01";
  const sum = (logs: WorkLog[], c: WorkCategory) =>
    Math.round(logs.filter((w) => catOf(w) === c).reduce((a, w) => a + (c === "product-management" ? w.meeting_hours + w.deep_work_hours + w.admin_hours + w.urgent_unplanned_hours : w.working_hours), 0) * 10) / 10;
  const weekLogs = workLogs.filter((w) => w.date >= weekStart);
  const monthLogs = workLogs.filter((w) => w.date >= monthStart);

  const byDate = new Map<string, WorkLog[]>();
  for (const w of workLogs) {
    const arr = byDate.get(w.date) ?? [];
    arr.push(w);
    byDate.set(w.date, arr);
  }
  const recentDays = [...byDate.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 7);

  return (
    <div className="mt-5 space-y-5">
      <Card className="surface"><CardHeader><CardTitle>Commitments at a glance</CardTitle><CardDescription>Hours by category — each kept separate.</CardDescription></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 pr-4 font-medium">Category</th><th className="py-1 pr-4 font-medium">This week</th><th className="py-1 font-medium">This month</th></tr></thead>
            <tbody>
              {WORK_CATEGORIES.map((c) => (
                <tr key={c} className="border-t border-border/50">
                  <td className="py-2 pr-4">{WORK_CATEGORY_LABELS[c]}</td>
                  <td className="py-2 pr-4 text-muted-foreground">{sum(weekLogs, c)}h</td>
                  <td className="py-2 text-muted-foreground">{sum(monthLogs, c)}h</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
      <Card className="surface"><CardHeader><CardTitle>Recent work days</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {recentDays.length === 0 && <p className="text-sm text-muted-foreground">Nothing logged yet — today is a good day to start.</p>}
          {recentDays.map(([d, logs]) => (
            <div key={d} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/50 px-4 py-3 text-sm">
              <span>{formatDay(d)}</span>
              <span className="text-muted-foreground">
                {logs.map((w) => {
                  const c = catOf(w);
                  const h = c === "product-management" ? w.meeting_hours + w.deep_work_hours + w.admin_hours + w.urgent_unplanned_hours : w.working_hours;
                  return `${WORK_CATEGORY_LABELS[c]} ${Math.round(h * 10) / 10}h`;
                }).join(" · ")}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
