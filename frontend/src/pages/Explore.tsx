import { FilterSection } from "../components/ui/filter-section";
import { ComboBox } from "../components/ui/combo-box";
import { AppSearchField } from "../components/ui/heroui-search-field";
import { Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { SharedElementGallery } from "../components/ui/shared-element-gallery";
import { useCatalog } from "../lib/catalog";
import type { Category } from "../types";
import "../explore.css";

interface ExploreProps {
 onOpenUpload: () => void;
  selectCompetition: (id: string) => void;
  savedCompetitions: string[];
  onToggleSave: (id: string) => void;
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



export function Explore({ onOpenUpload, selectCompetition, savedCompetitions, onToggleSave }: ExploreProps) {
  const { competitions, loading: catalogLoading, error: catalogError, retry: retryCatalog } = useCatalog();
  const [registration, setRegistration] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<Category>("All");
  const [sortMode, setSortMode] = useState<SortMode>("all");

  const filteredCompetitions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id-ID");
    return competitions.filter((competition) => {
      if (!competition.posterImage) return false;
      if (registration !== "all" && (competition.registrationState || "unknown") !== registration) return false;
      if (selectedCategory !== "All" && competition.category !== selectedCategory) return false;
      if (sortMode === "featured" && !competition.featured) return false;
      if (sortMode === "saved" && !savedCompetitions.includes(competition.id)) return false;
      if (!query) return true;
      return [competition.title, competition.organizer, competition.category, competition.tag, ...(competition.themes ?? [])]
        .some((value) => value.toLocaleLowerCase("id-ID").includes(query));
    }).sort((a, b) => sortMode === "deadline"
      ? deadlineTime(a.deadlineLong) - deadlineTime(b.deadlineLong)
      : 0);
  }, [competitions, registration, search, selectedCategory, sortMode, savedCompetitions]);

  const filterKey = JSON.stringify([search, registration, selectedCategory, sortMode]);
  const [pagination, setPagination] = useState({ key: "", page: 0 });
  const pageCount = Math.max(1, Math.ceil(filteredCompetitions.length / 9));
  const page = pagination.key === filterKey ? Math.min(pagination.page, pageCount - 1) : 0;
  const visibleCompetitions = filteredCompetitions.slice(page * 9, page * 9 + 9);

  const resetFilters = () => {
    setSearch("");
    setSelectedCategory("All");
    setSortMode("all"); setRegistration("all");
  };

  const filterCount = Number(selectedCategory !== "All") + Number(sortMode !== "all") + Number(registration !== "all");
  const hasFilters = Boolean(search.trim()) || filterCount > 0;
  return (
    <main className="explore-page explore-simple">
      <header className="catalog-heading">
        <div><h1 id="explore-title">Jelajahi lomba</h1></div>
      </header>
      <section className="explore-tools" aria-label="Cari dan saring lomba">
        <div className="explore-toolbar">
          <AppSearchField className="explore-search" label="Cari lomba" placeholder="Cari lomba" value={search} onChange={setSearch} />
          <button type="button" className="catalog-upload" onClick={onOpenUpload}><Upload size={16} aria-hidden="true"/>Unggah poster</button>
        </div>
      </section>
      <div className="catalog-layout">
        <aside id="catalog-filters" className="catalog-filter-panel" aria-label="Filter lomba">
          <FilterSection title="Bidang"><ComboBox label="Bidang lomba" value={selectedCategory} onChange={setSelectedCategory} options={categories.map(category => ({ value: category, label: categoryLabels[category] }))}/></FilterSection>
          <FilterSection title="Status" defaultOpen>
            <fieldset className="catalog-status-options">
              <legend className="sr-only">Status pendaftaran</legend>
              {[
                { value: "all", label: "Semua status" },
                { value: "open", label: "Sedang berlangsung" },
                { value: "upcoming", label: "Akan datang" },
                { value: "closed", label: "Selesai" },
                { value: "unknown", label: "Belum pasti" },
              ].map(option => <label key={option.value}>
                <input type="radio" name="registration-status" value={option.value} checked={registration === option.value} onChange={() => setRegistration(option.value)}/>
                {option.label}
              </label>)}
            </fieldset>
          </FilterSection>
          <FilterSection title="Tampilan"><ComboBox<SortMode> label="Tampilan hasil" value={sortMode} onChange={setSortMode} options={[
            { value: "all", label: "Semua lomba" }, { value: "featured", label: "Pilihan" },
            { value: "deadline", label: "Deadline terdekat" }, { value: "saved", label: "Tersimpan" },
          ]}/></FilterSection>
          {hasFilters && <button type="button" className="catalog-reset" onClick={resetFilters}>Reset filter</button>}
        </aside>

      <section className="explore-results" aria-label="Hasil pencarian lomba" aria-busy={catalogLoading}>
        {catalogLoading ? <div className="catalog-feedback" role="status"><p>Memuat lomba…</p></div>
          : catalogError ? <div className="catalog-feedback" role="alert"><h2>Katalog belum tersedia.</h2><p>Silakan coba lagi sebentar lagi.</p><button type="button" onClick={retryCatalog}>Coba lagi</button></div>
          : filteredCompetitions.length ? <>
            <p className="sr-only" role="status">{filteredCompetitions.length} lomba ditemukan</p>
            <SharedElementGallery competitions={visibleCompetitions} saved={savedCompetitions} onSave={onToggleSave} onOpen={selectCompetition}/>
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
