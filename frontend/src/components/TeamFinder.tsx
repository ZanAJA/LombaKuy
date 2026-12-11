// "Cari tim": search and filter teams that are recruiting, with the same search field and filter
// panel as Jelajahi. Teams come from GET /competitions/:id/teams, which needs a signed-in user, so
// signed-out visitors see the tools and a sign-in prompt instead of results.
import { Check, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { FilterSection } from "./ui/filter-section";
import { AppSearchField } from "./ui/heroui-search-field";
import { useCatalog } from "../lib/catalog";
import { workspaceRequest } from "../lib/workspace";
import type { Category, Competition, RecruitingTeam, UserProfile } from "../types";
import "../explore.css";
import "./team-finder.css";

type Mode = "online" | "offline" | "hybrid" | "unknown";
type FoundTeam = RecruitingTeam & { competition: Competition };

const categoryLabels: Record<Exclude<Category, "All">, string> = {
  Technology: "Teknologi", Business: "Bisnis", Design: "Desain", Science: "Sains",
  Social: "Sosial", Essay: "Esai", Other: "Lainnya",
};
const modeLabels: Record<Mode, string> = { online: "Daring", offline: "Luring", hybrid: "Hybrid", unknown: "Belum pasti" };
const blockedText: Record<string, string> = {
  "Team is full": "Tim sudah penuh.",
  "You are in this team": "Kamu sudah di tim ini.",
  "You already belong to a team for this competition": "Kamu sudah punya tim untuk lomba ini.",
  "This competition requires the same university": "Lomba ini mewajibkan satu kampus.",
  "University is required": "Isi kampusmu di profil dulu.",
  "University rules are unconfirmed; invitations are blocked": "Aturan kampus lomba ini belum dipastikan.",
};

// The catalog keeps the format as free text ("Pengumpulan daring", "Final luring di Bandung").
function modeOf(format: string): Mode {
  const text = format.toLowerCase();
  const online = /daring|online/.test(text);
  const offline = /luring|offline|tatap muka/.test(text);
  if (/hybrid|hibrida/.test(text) || (online && offline)) return "hybrid";
  if (offline) return "offline";
  if (online) return "online";
  return "unknown";
}
const canFormTeam = (competition: Competition) => competition.universityPolicy !== "unknown" && competition.registrationState !== "closed";
const toggle = <T,>(list: T[], value: T) => list.includes(value) ? list.filter(item => item !== value) : [...list, value];
const universitiesOf = (team: RecruitingTeam) => [...new Set(team.members.map(member => member.university).filter(Boolean))];

function Option({ checked, label, count, onChange }: { checked: boolean; label: string; count?: number; onChange: () => void }) {
  return <label className="catalog-option" data-empty={count === 0 || undefined}>
    <input type="checkbox" checked={checked} onChange={onChange}/>
    <span className="catalog-mark catalog-mark-checkbox" aria-hidden="true"><Check size={14} strokeWidth={3}/></span>
    <span>{label}{count !== undefined && <span className="catalog-count"> ({count})</span>}</span>
  </label>;
}

export function TeamFinder({ user, onSignIn }: { user: UserProfile | null; onSignIn: () => void }) {
  const { competitions, loading: catalogLoading, error: catalogError } = useCatalog();
  const [teams, setTeams] = useState<FoundTeam[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [modes, setModes] = useState<Mode[]>([]);
  const [universities, setUniversities] = useState<string[]>([]);
  const [openSlots, setOpenSlots] = useState(false);
  const [busyTeam, setBusyTeam] = useState("");
  const [notice, setNotice] = useState("");
  // On phones the filter groups start closed so the results are not pushed far down.
  const [wide] = useState(() => typeof window === "undefined" || !window.matchMedia("(max-width: 760px)").matches);

  const eligible = useMemo(() => competitions.filter(canFormTeam), [competitions]);
  const eligibleKey = eligible.map(item => item.id).join();

  // One request per competition that can form teams; a few at a time.
  useEffect(() => {
    if (!user) { setTeams([]); return; }
    let active = true;
    setLoading(true); setFailed(false);
    const queue = [...eligible];
    const found: FoundTeam[] = [];
    let errors = 0;
    const worker = async () => {
      for (let competition = queue.shift(); competition; competition = queue.shift()) {
        try {
          const list = await workspaceRequest<RecruitingTeam[]>(`/competitions/${encodeURIComponent(competition.id)}/teams`);
          for (const team of list) found.push({ ...team, competition });
        } catch { errors += 1; }
      }
    };
    void Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker)).then(() => {
      if (!active) return;
      found.sort((a, b) => (b.fit?.score ?? 0) - (a.fit?.score ?? 0));
      setTeams(found); setFailed(errors > 0 && found.length === 0); setLoading(false);
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, eligibleKey, revision]);

  const { results, categoryCounts, modeCounts, universityCounts } = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id-ID");
    const matches = (team: FoundTeam, skip?: "category" | "mode" | "university") => {
      if (skip !== "category" && categories.length && !categories.includes(team.competition.category)) return false;
      if (skip !== "mode" && modes.length && !modes.includes(modeOf(team.competition.format))) return false;
      if (skip !== "university" && universities.length && !universitiesOf(team).some(name => universities.includes(name))) return false;
      if (openSlots && team.members.length >= team.capacity) return false;
      if (!query) return true;
      return [team.name, team.pitch, team.competition.title, team.competition.organizer, ...(team.neededSkills || []), ...universitiesOf(team)]
        .some(value => value?.toLocaleLowerCase("id-ID").includes(query));
    };
    const categoryCounts = new Map<string, number>();
    const modeCounts = new Map<string, number>();
    const universityCounts = new Map<string, number>();
    for (const team of teams) {
      if (matches(team, "category")) categoryCounts.set(team.competition.category, (categoryCounts.get(team.competition.category) ?? 0) + 1);
      if (matches(team, "mode")) { const mode = modeOf(team.competition.format); modeCounts.set(mode, (modeCounts.get(mode) ?? 0) + 1); }
      if (matches(team, "university")) for (const name of universitiesOf(team)) universityCounts.set(name, (universityCounts.get(name) ?? 0) + 1);
    }
    return { results: teams.filter(team => matches(team)), categoryCounts, modeCounts, universityCounts };
  }, [teams, search, categories, modes, universities, openSlots]);

  const universityOptions = useMemo(() => [...new Set(teams.flatMap(universitiesOf))].sort((a, b) => a.localeCompare(b, "id-ID")), [teams]);
  const hasFilters = Boolean(search.trim()) || categories.length + modes.length + universities.length > 0 || openSlots;
  const reset = () => { setSearch(""); setCategories([]); setModes([]); setUniversities([]); setOpenSlots(false); };
  const counted = !!user && !loading;

  async function requestJoin(team: FoundTeam) {
    setBusyTeam(team.id); setNotice("");
    try {
      await workspaceRequest(`/teams/${team.id}/requests`, "POST", { message: "" });
      setNotice(`Permintaan terkirim ke ${team.name}. Ketua akan mendapat notifikasi.`);
      window.dispatchEvent(new Event("kompekan-notifications-refresh"));
      setRevision(value => value + 1);
    } catch (failure) { setNotice(failure instanceof Error ? failure.message : "Permintaan belum terkirim."); }
    finally { setBusyTeam(""); }
  }

  return <section className="team-finder" aria-labelledby="team-finder-title">
    <h2 id="team-finder-title" className="sr-only">Cari tim yang membuka lowongan</h2>
    <div className="explore-tools">
      <div className="explore-toolbar">
        <AppSearchField className="explore-search" label="Cari tim" placeholder="Cari tim, lomba, atau skill yang dicari, mis. UI design" value={search} onChange={setSearch}/>
        {hasFilters && <button type="button" className="catalog-text-button team-finder-reset" onClick={reset}>Reset filter</button>}
      </div>
    </div>
    {!user ? <div className="catalog-feedback team-finder-signin">
        <Users size={28} aria-hidden="true"/>
        <h3>Masuk untuk melihat tim yang membuka lowongan</h3>
        <p>Setelah masuk, kamu bisa mencari dan menyaring tim, minta bergabung, membuat grup sendiri, dan melihat undangan.</p>
        <button type="button" className="workspace-button" onClick={onSignIn}>Masuk</button>
      </div> : <div className="catalog-layout">
      <aside className="catalog-filter-panel" aria-label="Filter tim">
        <div className="catalog-filter-head"><h2>Filter tim</h2></div>
        <FilterSection title="Ketersediaan" defaultOpen={wide}>
          <fieldset className="catalog-option-list"><legend className="sr-only">Ketersediaan</legend>
            <Option label="Masih butuh anggota" checked={openSlots} onChange={() => setOpenSlots(value => !value)}/>
          </fieldset>
        </FilterSection>
        <FilterSection title="Bidang lomba" defaultOpen={wide}>
          <fieldset className="catalog-option-list"><legend className="sr-only">Bidang lomba</legend>
            {(Object.keys(categoryLabels) as (keyof typeof categoryLabels)[]).map(category => <Option key={category} label={categoryLabels[category]}
              count={counted ? categoryCounts.get(category) ?? 0 : undefined} checked={categories.includes(category)} onChange={() => setCategories(list => toggle(list, category))}/>)}
          </fieldset>
        </FilterSection>
        <FilterSection title="Mode lomba" defaultOpen={wide}>
          <fieldset className="catalog-option-list"><legend className="sr-only">Mode lomba</legend>
            {(Object.keys(modeLabels) as Mode[]).map(mode => <Option key={mode} label={modeLabels[mode]}
              count={counted ? modeCounts.get(mode) ?? 0 : undefined} checked={modes.includes(mode)} onChange={() => setModes(list => toggle(list, mode))}/>)}
          </fieldset>
        </FilterSection>
        <FilterSection title="Kampus anggota">
          <fieldset className="catalog-option-list"><legend className="sr-only">Kampus anggota</legend>
            {universityOptions.length ? universityOptions.map(name => <Option key={name} label={name} count={universityCounts.get(name) ?? 0}
              checked={universities.includes(name)} onChange={() => setUniversities(list => toggle(list, name))}/>)
              : <p className="team-finder-hint">{user ? "Kampus muncul setelah ada tim yang membuka lowongan." : "Masuk untuk melihat kampus anggota tim."}</p>}
          </fieldset>
        </FilterSection>
      </aside>

      <div className="explore-results" aria-busy={loading || catalogLoading}>
        {notice && <p className="team-finder-notice" role="status">{notice}</p>}
        {catalogLoading || loading ? <div className="catalog-feedback" role="status"><p>Memuat tim…</p></div>
          : catalogError || failed ? <div className="catalog-feedback" role="alert"><h3>Daftar tim belum bisa dimuat.</h3><p>Coba lagi sebentar lagi.</p><button type="button" onClick={() => setRevision(value => value + 1)}>Coba lagi</button></div>
          : results.length ? <>
            <p className="sr-only" role="status">{results.length} tim ditemukan</p>
            <ul className="team-finder-list">{results.map(team => {
              const full = team.members.length >= team.capacity;
              const kampus = universitiesOf(team);
              return <li key={team.id} className="team-card">
                {team.competition.posterImage ? <img className="team-card-poster" src={team.competition.posterImage} alt="" loading="lazy"/> : <span className="team-card-poster" aria-hidden="true"/>}
                <div className="team-card-body">
                  <p className="team-card-competition">{team.competition.title}</p>
                  <h3>{team.name}</h3>
                  <p className="team-card-meta">{team.members.length}/{team.capacity} anggota · {kampus.length ? kampus.join(", ") : "Kampus belum diisi"} · {modeLabels[modeOf(team.competition.format)]}</p>
                  {team.pitch && <p className="team-card-pitch">{team.pitch}</p>}
                  {(team.neededSkills || []).length > 0 && <ul className="tag-list" aria-label="Skill yang dicari">{(team.neededSkills || []).map(skill => <li key={skill} className={team.fit?.matchedSkills.includes(skill) ? "matched" : ""}>{skill}</li>)}</ul>}
                </div>
                <div className="team-card-action">
                  {typeof team.fit?.score === "number" && <span className="match-score">Cocok {team.fit.score}</span>}
                  {team.requestStatus === "pending" ? <p className="team-card-note">Menunggu jawaban ketua</p>
                    : team.blockedReason ? <p className="team-card-note">{blockedText[team.blockedReason] || team.blockedReason}</p>
                    : <button type="button" className="workspace-button" disabled={full || busyTeam === team.id || !user.university} onClick={() => void requestJoin(team)}>{full ? "Tim penuh" : busyTeam === team.id ? "Mengirim…" : "Minta bergabung"}</button>}
                  {!user.university && !team.blockedReason && team.requestStatus !== "pending" && <p className="team-card-note">Isi kampusmu di profil dulu.</p>}
                </div>
              </li>;
            })}</ul>
          </>
          : <div className="catalog-feedback" role="status">
            <h3>{hasFilters ? "Belum ada tim yang cocok." : "Belum ada tim yang membuka lowongan."}</h3>
            <p>{hasFilters ? "Coba kata kunci atau filter lain." : eligible.length === 0 ? "Tim baru bisa dibentuk untuk lomba yang aturan kampusnya sudah dipastikan. Saat ini belum ada lomba seperti itu." : "Buat grupmu sendiri di bawah dan buka lowongan supaya orang lain bisa bergabung."}</p>
            {hasFilters && <button type="button" onClick={reset}>Reset filter</button>}
          </div>}
      </div>
    </div>}
  </section>;
}
