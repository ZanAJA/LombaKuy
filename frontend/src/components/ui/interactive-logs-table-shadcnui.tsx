import { AppSearchField } from "./heroui-search-field";
import { Filter } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import "../../admin.css";
export interface AdminLog { id: string; timestamp: string; level: "info" | "warning" | "error"; service: string; message: string; duration: string; status: string; tags: string[] }
type Filters = { level: string[]; service: string[]; status: string[] };
const emptyFilters = (): Filters => ({ level: [], service: [], status: [] });
export function InteractiveLogsTable({ logs, loading, onRefresh }: { logs: AdminLog[]; loading: boolean; onRefresh: () => void }) {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const filtered = useMemo(() => logs.filter(log => {
    const query = search.trim().toLocaleLowerCase();
    return (!query || [log.message, log.service, ...log.tags].some(value => value.toLocaleLowerCase().includes(query))) &&
      (Object.keys(filters) as (keyof Filters)[]).every(key => !filters[key].length || filters[key].includes(log[key]));
  }), [logs, filters, search]);
  const active = Object.values(filters).reduce((count, values) => count + values.length, 0);
  function toggle(key: keyof Filters, value: string) { setFilters(current => ({ ...current, [key]: current[key].includes(value) ? current[key].filter(item => item !== value) : [...current[key], value] })); }
  return <div className="admin-log-panel">
    <div className="admin-log-toolbar"><AppSearchField label="Cari log" placeholder="Cari pesan atau layanan" value={search} onChange={setSearch} /><button type="button" aria-expanded={showFilters} aria-controls="log-filters" onClick={() => setShowFilters(value => !value)}><Filter size={16} />Filter{active > 0 && <span className="admin-badge">{active}</span>}</button><button type="button" disabled={loading} onClick={onRefresh}>{loading ? "Memuat…" : "Muat ulang"}</button></div>
    <div className="admin-log-content">
      {showFilters && <aside id="log-filters" className="admin-filters"><div className="admin-filter-heading"><strong>Filter log</strong><button type="button" onClick={() => setFilters(emptyFilters())}>Reset</button></div>{([['level','Level'],['service','Layanan'],['status','Status']] as const).map(([key,label]) => <fieldset key={key}><legend>{label}</legend>{Array.from(new Set(logs.map(log => log[key]))).sort().map(value => <label key={value}><input type="checkbox" checked={filters[key].includes(value)} onChange={() => toggle(key,value)} />{value}</label>)}</fieldset>)}</aside>}
      <div className="admin-log-results"><p className="admin-log-count" role="status">{filtered.length} dari {logs.length} log</p><div className="admin-table-scroll" tabIndex={0} aria-label="Tabel log permintaan"><table><thead><tr><th><span className="sr-only">Detail</span></th><th>Level</th><th>Waktu</th><th>Layanan</th><th>Pesan</th><th>Status</th><th>Durasi</th></tr></thead><tbody>{filtered.map(log => <Fragment key={log.id}><tr><td><button className="admin-expand" type="button" aria-label={`Detail ${log.message}`} aria-expanded={expanded === log.id} aria-controls={`log-${log.id}`} onClick={() => setExpanded(value => value === log.id ? null : log.id)}>Detail</button></td><td><span className={`admin-badge admin-level-${log.level}`}>{log.level}</span></td><td><time dateTime={log.timestamp} title={new Date(log.timestamp).toLocaleString('id-ID')}>{new Date(log.timestamp).toLocaleTimeString('id-ID')}</time></td><td>{log.service}</td><td className="admin-log-message">{log.message}</td><td>{log.status}</td><td>{log.duration}</td></tr>{expanded === log.id && <tr id={`log-${log.id}`} className="admin-log-detail"><td colSpan={7}><p>{log.message}</p><dl><div><dt>Durasi</dt><dd>{log.duration}</dd></div><div><dt>Timestamp</dt><dd>{new Date(log.timestamp).toLocaleString('id-ID')} · {log.timestamp}</dd></div></dl><div className="admin-tags">{log.tags.map(tag => <span key={tag} className="admin-badge">{tag}</span>)}</div></td></tr>}</Fragment>)}</tbody></table></div>{!filtered.length && <div className="admin-empty">{loading ? 'Memuat log…' : logs.length ? 'Tidak ada log yang cocok. Ubah pencarian atau filter.' : 'Belum ada log permintaan.'}</div>}</div>
    </div>
  </div>;
}
