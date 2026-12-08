import { FilterSection } from "../components/ui/filter-section";
import { AppSearchField } from "../components/ui/heroui-search-field";
import { Check, Upload } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { workspaceRequest } from "../lib/workspace";
import { SharedElementGallery } from "../components/ui/shared-element-gallery";
import { useCatalog } from "../lib/catalog";
import type { Category, SearchResponse } from "../types";
import "../explore.css";

interface ExploreProps {
 onOpenUpload: () => void;
  selectCompetition: (id: string) => void;
  savedCompetitions: string[];
  onToggleSave: (id: string) => void;
  onFindTeam?: (id: string) => void;
}

const categories: Category[] = ["All", "Technology", "Business", "Design", "Science", "Social", "Essay", "Other"];
const categoryLabels: Record<Category, string> = {
  All: "Semua bidang", Technology: "Teknologi", Business: "Bisnis", Design: "Desain",
  Science: "Sains", Social: "Sosial", Essay: "Esai", Other: "Lainnya",
};

const deadlineMonths: Record<string, number> = {
  January: 0, February: 1, March: 2, April: 3, May: 4, June: 5,
  July: 6, August: 7, September: 8, October: 9, November: 10, December: 11,
};

function deadlineTime(value: string) {
  const match = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(value);
  if (!match || deadlineMonths[match[2]] === undefined) return Infinity;
  return Date.UTC(Number(match[3]), deadlineMonths[match[2]], Number(match[1]));
}

type SortMode = "all" | "featured" | "deadline" | "saved";

const categoryOptions = categories.filter((category): category is Exclude<Category, "All"> => category !== "All");
const statusOptions = [
  { value: "open", label: "Sedang berlangsung" },
  { value: "upcoming", label: "Akan datang" },
  { value: "closed", label: "Selesai" },
  { value: "unknown", label: "Belum pasti" },
];
const sortOptions: { value: SortMode; label: string }[] = [
  { value: "all", label: "Semua lomba" }, { value: "featured", label: "Pilihan" },
  { value: "deadline", label: "Deadline terdekat" }, { value: "saved", label: "Tersimpan" },
];
const CATEGORY_PREVIEW = 5;
const toggleValue = <T,>(list: T[], value: T) => list.includes(value) ? list.filter(item => item !== value) : [...list, value];

function FilterOption({ type, checked, label, count, onChange }: {
  type: "checkbox" | "radio"; checked: boolean; label: string; count?: number; onChange: () => void;
}) {
  return <label className="catalog-option" data-empty={count === 0 || undefined}>
    <input type={type} checked={checked} onChange={onChange}/>
    <span className={`catalog-mark catalog-mark-${type}`} aria-hidden="true">{type === "checkbox" ? <Check size={14} strokeWidth={3}/> : <span/>}</span>
    <span>{label}{count !== undefined && <span className="catalog-count"> ({count})</span>}</span>
  </label>;
}



export function Explore({ onOpenUpload, selectCompetition, savedCompetitions, onToggleSave, onFindTeam }: ExploreProps) {
  const { competitions, loading: catalogLoading, error: catalogError, retry: retryCatalog } = useCatalog();
  const [registrations, setRegistrations] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<Category[]>([]);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("all");
  const [smart, setSmart] = useState<SearchResponse | null>(null);
  const trimmedSearch = search.trim();

  // Smart search runs on the server (intent, synonyms and, when configured, meaning). Until it
  // answers, or if it fails, the instant text filter below keeps results on screen.
  useEffect(() => {
    if (trimmedSearch.length < 2) { setSmart(null); return; }
    let active = true;
    const timer = window.setTimeout(() => {
      workspaceRequest<SearchResponse>(`/search?q=${encodeURIComponent(trimmedSearch)}`)
        .then(result => { if (active) setSmart(result); })
        .catch(() => { if (active) setSmart(null); });
    }, 350);
    return () => { active = false; window.clearTimeout(timer); };
  }, [trimmedSearch]);
  const smartActive = !!smart && smart.query === trimmedSearch;
  const smartRank = useMemo(() => new Map((smartActive ? smart!.results : []).map((hit, index) => [hit.competition.id, index])), [smart, smartActive]);

  const { filteredCompetitions, categoryCounts, statusCounts } = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id-ID");
    const matches = (competition: (typeof competitions)[number], skip?: "category" | "status") => {
      if (skip !== "status" && registrations.length && !registrations.includes(competition.registrationState || "unknown")) return false;
      if (skip !== "category" && selectedCategories.length && !selectedCategories.includes(competition.category)) return false;
      if (sortMode === "featured" && !competition.featured) return false;
      if (sortMode === "saved" && !savedCompetitions.includes(competition.id)) return false;
      if (!query) return true;
      if (smartActive) return smartRank.has(competition.id);
      return [competition.title, competition.organizer, competition.category, competition.tag, ...(competition.themes ?? [])]
        .some((value) => value.toLocaleLowerCase("id-ID").includes(query));
    };
    // Each count assumes the other filters stay as they are, so a number shows what ticking it would add.
    const categoryCounts = new Map<string, number>();
    const statusCounts = new Map<string, number>();
    for (const competition of competitions) {
      if (matches(competition, "category")) categoryCounts.set(competition.category, (categoryCounts.get(competition.category) ?? 0) + 1);
      const state = competition.registrationState || "unknown";
      if (matches(competition, "status")) statusCounts.set(state, (statusCounts.get(state) ?? 0) + 1);
    }
    const filteredCompetitions = competitions.filter((competition) => matches(competition)).sort((a, b) => sortMode === "deadline"
      ? deadlineTime(a.deadlineLong) - deadlineTime(b.deadlineLong)
      : smartActive ? (smartRank.get(a.id) ?? 0) - (smartRank.get(b.id) ?? 0) : 0);
    return { filteredCompetitions, categoryCounts, statusCounts };
  }, [competitions, registrations, search, selectedCategories, sortMode, savedCompetitions, smartActive, smartRank]);

  const filterKey = JSON.stringify([search, registrations, selectedCategories, sortMode, smartActive]);
  const [pagination, setPagination] = useState({ key: "", page: 0 });
  const pageCount = Math.max(1, Math.ceil(filteredCompetitions.length / 9));
  const page = pagination.key === filterKey ? Math.min(pagination.page, pageCount - 1) : 0;
  const visibleCompetitions = filteredCompetitions.slice(page * 9, page * 9 + 9);

  const filterCount = selectedCategories.length + registrations.length + Number(sortMode !== "all");
  const hiddenSelected = selectedCategories.some(category => categoryOptions.indexOf(category as Exclude<Category, "All">) >= CATEGORY_PREVIEW);
  const visibleCategories = showAllCategories || hiddenSelected ? categoryOptions : categoryOptions.slice(0, CATEGORY_PREVIEW);
  const hasFilters = Boolean(search.trim()) || filterCount > 0;
  return (
    <main className="explore-page explore-simple">
      <header className="catalog-heading">
        <div><h1 id="explore-title">Jelajahi lomba</h1></div>
      </header>
      <section className="explore-tools" aria-label="Cari dan saring lomba">
        <div className="explore-toolbar">
          <AppSearchField className="explore-search" label="Cari lomba" placeholder="Cari lomba, mis. lomba UI/UX online gratis" value={search} onChange={setSearch} />
          <button type="button" className="catalog-upload" onClick={onOpenUpload}><Upload size={16} aria-hidden="true"/>Unggah poster</button>
        </div>
        {smartActive && (smart!.understood.length > 0 || smart!.mode === "semantic") && <div className="smart-search-summary" aria-live="polite">
          <span className="smart-search-label">{smart!.mode === "semantic" ? "Pencarian pintar (memahami makna):" : "Pencarian pintar memahami:"}</span>
          {smart!.understood.map(label => <span key={label} className="smart-search-chip">{label}</span>)}
        </div>}
        {smartActive && smart!.results.length > 0 && <details className="smart-search-why">
          <summary>Kenapa hasil ini muncul?</summary>
          <ol>{smart!.results.slice(0, 5).map(hit => <li key={hit.competition.id}><button type="button" className="catalog-text-button" onClick={() => selectCompetition(hit.competition.id)}>{hit.competition.title}</button> <span className="smart-search-score">{hit.score}</span><span className="smart-search-reasons">{hit.reasons.join(" · ") || "Cocok dengan kata kunci"}</span></li>)}</ol>
        </details>}
      </section>
      <div className="catalog-layout">
        <aside id="catalog-filters" className="catalog-filter-panel" aria-label="Filter lomba">
          <div className="catalog-filter-head">
            <h2>Filter lomba</h2>
          </div>
          <FilterSection title="Bidang" defaultOpen>
            <fieldset className="catalog-option-list">
              <legend className="sr-only">Bidang lomba</legend>
              {visibleCategories.map(category => <FilterOption key={category} type="checkbox" label={categoryLabels[category]}
                count={categoryCounts.get(category) ?? 0} checked={selectedCategories.includes(category)}
                onChange={() => setSelectedCategories(list => toggleValue(list, category))}/>)}
            </fieldset>
            {!hiddenSelected && <button type="button" className="catalog-text-button" aria-expanded={showAllCategories} onClick={() => setShowAllCategories(value => !value)}>
              {showAllCategories ? "Tampilkan lebih sedikit" : `Tampilkan semua (${categoryOptions.length})`}
            </button>}
          </FilterSection>
          <FilterSection title="Status" defaultOpen>
            <fieldset className="catalog-option-list">
              <legend className="sr-only">Status pendaftaran</legend>
              {statusOptions.map(option => <FilterOption key={option.value} type="checkbox" label={option.label}
                count={statusCounts.get(option.value) ?? 0} checked={registrations.includes(option.value)}
                onChange={() => setRegistrations(list => toggleValue(list, option.value))}/>)}
            </fieldset>
          </FilterSection>
          <FilterSection title="Tampilan" defaultOpen>
            <fieldset className="catalog-option-list">
              <legend className="sr-only">Tampilan hasil</legend>
              {sortOptions.map(option => <FilterOption key={option.value} type="radio" label={option.label}
                checked={sortMode === option.value} onChange={() => setSortMode(option.value)}/>)}
            </fieldset>
          </FilterSection>
        </aside>

      <section className="explore-results" aria-label="Hasil pencarian lomba" aria-busy={catalogLoading}>
        {catalogLoading ? <div className="catalog-feedback" role="status"><p>Memuat lomba…</p></div>
          : catalogError ? <div className="catalog-feedback" role="alert"><h2>Katalog belum tersedia.</h2><p>Silakan coba lagi sebentar lagi.</p><button type="button" onClick={retryCatalog}>Coba lagi</button></div>
          : filteredCompetitions.length ? <>
            <p className="sr-only" role="status">{filteredCompetitions.length} lomba ditemukan</p>
            {/* Re-keyed on every filter or page change so the result tiles replay their entrance. */}
            <div key={`${filterKey}-${page}`} className="catalog-results-enter">
              <SharedElementGallery competitions={visibleCompetitions} saved={savedCompetitions} onSave={onToggleSave} onOpen={selectCompetition} onFindTeam={onFindTeam}/>
            </div>
            {pageCount > 1 && <nav className="catalog-pagination" aria-label="Halaman lomba">
              <button type="button" disabled={page === 0} onClick={() => setPagination({ key: filterKey, page: page - 1 })}>Sebelumnya</button>
              <span role="status">Halaman {page + 1} dari {pageCount}</span>
              <button type="button" disabled={page === pageCount - 1} onClick={() => setPagination({ key: filterKey, page: page + 1 })}>Berikutnya</button>
            </nav>}
          </> : <div className="catalog-feedback" role="status"><h2>{hasFilters ? "Belum ada yang cocok." : "Belum ada lomba."}</h2><p>{hasFilters ? "Coba kata kunci atau filter lain." : "Lomba yang tersedia akan muncul di sini."}</p></div>}
      </section>
      </div>
    </main>
  );
}
