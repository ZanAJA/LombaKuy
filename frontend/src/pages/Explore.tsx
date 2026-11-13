import { ComboBox } from "../components/ui/combo-box";
import { AppSearchField } from "../components/ui/heroui-search-field";
import { SlidersHorizontal } from "lucide-react";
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
  const { competitions, loading: catalogLoading, error: catalogError, archived, retry: retryCatalog } = useCatalog();
  const [filtersOpen, setFiltersOpen] = useState(false);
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
        <button type="button" className="catalog-upload" onClick={onOpenUpload}>Unggah poster</button>
      </header>
      <section className="explore-tools" aria-label="Cari dan saring lomba">
        <div className="explore-toolbar">
          <AppSearchField className="explore-search" label="Cari lomba" placeholder="Cari lomba" value={search} onChange={setSearch} />
          <button type="button" className="catalog-filter-button" aria-expanded={filtersOpen} aria-controls="catalog-filters" onClick={() => setFiltersOpen(open => !open)}><SlidersHorizontal size={16} aria-hidden="true"/>Filter{filterCount > 0 ? ` (${filterCount})` : ""}</button>
        </div>
        <div id="catalog-filters" className="catalog-filter-panel" hidden={!filtersOpen}>
          <div><label>Bidang</label><ComboBox label="Bidang lomba" value={selectedCategory} onChange={setSelectedCategory} options={categories.map(category => ({ value: category, label: categoryLabels[category] }))}/></div>
          <div><label>Status</label><ComboBox label="Status pendaftaran" value={registration} onChange={setRegistration} options={[
            {value:"all",label:"Semua status"},{value:"open",label:"Dibuka"},{value:"upcoming",label:"Segera"},{value:"closed",label:"Ditutup"},{value:"unknown",label:"Belum pasti"}
          ]}/></div>
          <div><label>Tampilan</label><ComboBox<SortMode> label="Tampilan hasil" value={sortMode} onChange={setSortMode} options={[
            { value: "all", label: "Semua lomba" }, { value: "featured", label: "Pilihan" },
            { value: "deadline", label: "Deadline terdekat" }, { value: "saved", label: "Tersimpan" },
          ]}/></div>
          {hasFilters && <button type="button" className="catalog-reset" onClick={resetFilters}>Reset filter</button>}
        </div>      </section>

      <section className="explore-results" aria-label="Hasil pencarian lomba" aria-busy={catalogLoading}>
        {!catalogLoading && !catalogError && archived && <p className="catalog-archive-note">Arsip kompetisi 2025 · Pendaftaran telah ditutup. Periksa sumber resmi sebelum mendaftar.</p>}
        {catalogLoading ? <div className="catalog-feedback" role="status"><p>Memuat lomba…</p></div>
          : catalogError ? <div className="catalog-feedback" role="alert"><h2>Katalog belum tersedia.</h2><p>Silakan coba lagi sebentar lagi.</p><button type="button" onClick={retryCatalog}>Coba lagi</button></div>
          : filteredCompetitions.length ? <>
            <p className="sr-only" role="status">{filteredCompetitions.length} lomba ditemukan</p>
            <SharedElementGallery competitions={filteredCompetitions} saved={savedCompetitions} onSave={onToggleSave} onOpen={selectCompetition}/>
          </> : <div className="catalog-feedback" role="status"><h2>{hasFilters ? "Belum ada yang cocok." : "Belum ada lomba."}</h2><p>{hasFilters ? "Coba kata kunci atau filter lain." : "Lomba yang tersedia akan muncul di sini."}</p></div>}
      </section>
    </main>
  );
}
