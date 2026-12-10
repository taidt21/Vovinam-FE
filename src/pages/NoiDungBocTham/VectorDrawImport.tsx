import { useState } from "react";
import { apiGet, apiUpload } from "../../lib/api/api";

interface Preview {
  token: string;
  athleteCount?: number;
  errors: string[];
  warnings: string[];
  notes: string[][];
  schedule: string[][];
  groups: { key: number; name: string; school: string }[];
  units: { code: string; name: string }[];
  events: { code: string; name: string; groupKey: number; gender: string }[];
  turns: { code: string; position: number; unitCode: string; eventCode: string; members: { position: number; name: string }[] }[];
  removed: string[];
  previous: Record<string,string>;
  status: Record<string,string>;
}

export default function VectorDrawImport() {
  const [tournament, setTournament] = useState<{id:string;ten:string}>();
  const [file,setFile] = useState<File>();
  const [preview,setPreview] = useState<Preview>();
  const [busy,setBusy] = useState(false);
  const [accepted,setAccepted] = useState(false);
  const [error,setError] = useState("");
  async function open() {
    setBusy(true);
    try { setTournament(await apiGet<{id:string;ten:string}>("/tournament")); setError(""); }
    catch { setError("Không tải được giải đang mở."); }
    finally { setBusy(false); }
  }
  async function submit(commit: boolean) {
    if (!tournament || !file || (commit && (!preview || !accepted || preview.errors.length))) return;
    setBusy(true); setError("");
    const body = new FormData();
    body.append("file", file); body.append("tournamentId",tournament.id);
    try {
      if (commit && preview) {
        body.append("previewToken",preview.token);
        const result = await apiUpload<{message:string}>("/import/vector-draw/commit",body);
        window.alert(result.message); window.location.reload();
      } else {
        setPreview(await apiUpload<Preview>("/import/vector-draw/preview",body)); setAccepted(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thực hiện được yêu cầu.");
      setAccepted(false); setPreview(undefined);
    } finally { setBusy(false); }
  }
  if (!tournament) return <div><button type="button" disabled={busy} onClick={open}>Import kết quả đã bốc thăm</button>{error && <p role="alert">{error}</p>}</div>;
  return <section aria-label="Import kết quả đã bốc thăm">
    <h2>Import kết quả đã bốc thăm</h2>
    <p>Giải đang mở: <strong>{tournament.ten || "Giải hiện tại"}</strong></p>
    <input aria-label="File VECTOR_DRAW_V1" disabled={busy} type="file" accept=".xlsx" onChange={e=>{
      setFile(e.target.files?.[0]); setPreview(undefined); setAccepted(false); setError("");
    }}/>
    <button type="button" disabled={busy || !file} onClick={()=>submit(false)}>Xem trước</button>
    <button type="button" disabled={busy} onClick={()=>{setTournament(undefined);setFile(undefined);setPreview(undefined);setAccepted(false);setError("");}}>Đóng</button>
    {error && <p role="alert">{error}</p>}
    {preview && <>
      <p>{typeof preview.athleteCount === "number" && <><strong>{preview.athleteCount} VĐV</strong> · </>}{preview.groups.length} nhóm · {preview.units.length} đơn vị · {preview.events.length} nội dung · {preview.turns.length} lượt · {preview.turns.reduce((s,t)=>s+t.members.length,0)} đăng ký thành viên</p>
      <details><summary>Nhóm tuổi và đơn vị</summary>
        <ul>{preview.groups.map(g=><li key={g.key}>{g.key} · {g.name} · {g.school}</li>)}</ul>
        <ul>{preview.units.map(u=><li key={u.code}>{u.code} · {u.name}</li>)}</ul>
      </details>
      {preview.errors.map((v,i)=><p role="alert" key={i}>Lỗi: {v}</p>)}
      {preview.warnings.map((v,i)=><p key={i}>Cảnh báo: {v}</p>)}
      {preview.removed.map(v=><p key={v}>Lượt sẽ bỏ khỏi nội dung sau khi xác nhận: {v}</p>)}
      {preview.events.map(e=><details key={e.code}><summary>{e.code} · Nhóm {preview.groups.find(g=>g.key===e.groupKey)?.name} · {e.name} · {e.gender}</summary>
        <table><thead><tr><th>STT bốc thăm</th><th>Mã lượt</th><th>Đơn vị</th><th>Thành viên theo STT</th><th>Thay đổi</th></tr></thead><tbody>
        {preview.turns.filter(t=>t.eventCode===e.code).map(t=><tr key={t.code}><td>{t.position}</td><td>{t.code}</td>
          <td>{preview.units.find(u=>u.code===t.unitCode)?.name}</td><td>{t.members.map(m=>m.position+". "+m.name).join(" · ")}</td><td>{preview.status[t.code]}{preview.previous[t.code] && <div>Trước khi nhập: {preview.previous[t.code]}</div>}</td></tr>)}</tbody></table></details>)}
      {([["Lịch tham khảo",preview.schedule],["Ghi chú đối chiếu",preview.notes]] as const).map(([label, rows])=>Array.isArray(rows) && rows.length>0 &&
        <details key={String(label)}><summary>{String(label)}</summary><table><tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></details>)}
      {!preview.errors.length && <p><label><input disabled={busy} type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/> Tôi đã đối chiếu thứ tự, đội hình và các cảnh báo của giải này.</label></p>}
      <button type="button" disabled={busy || !!preview.errors.length || !accepted} onClick={()=>submit(true)}>Xác nhận và lưu</button>
    </>}
  </section>;
}
