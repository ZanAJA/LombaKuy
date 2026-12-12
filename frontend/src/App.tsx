import { flushSync } from "react-dom";
import FadeSlideTransition, { type FadeSlideTransitionHandle } from "./components/ui/fade-slide-transition";
import { Admin } from "./pages/Admin";
import { useSmoothScroll } from "./lib/useSmoothScroll";
import { useCallback, useEffect, useRef, useState } from "react";
import { AuthModal } from "./components/AuthModal";
import { MobileBottomNav } from "./components/MobileBottomNav";
import { PosterExtractionModal } from "./components/PosterExtractionModal";
import { TopNav } from "./components/TopNav";
import { Footer7 } from "./components/ui/footer-7";

import { useCatalog } from "./lib/catalog";
import { workspaceRequest } from "./lib/workspace";
import { Dashboard, useDashboardTab } from "./pages/Dashboard";
import { AccountLayout } from "./components/AccountLayout";
import { Detail } from "./pages/Detail";
import { Explore } from "./pages/Explore";
import { HomeEditorial } from "./pages/HomeEditorial";
import { Teams } from "./pages/Teams";
import { Drafts } from "./pages/Drafts";
import { Calendar } from "./pages/Calendar";
import { navigate, readRoute } from "./lib/navigation";
import type { UserProfile, View } from "./types";

const pageTitles: Record<Exclude<View, "home" | "detail">, string> = {
  explore: "Jelajahi Lomba",
  teams: "Cari Tim",
  dashboard: "Dashboard",
  drafts: "Draf Lomba Saya",
  admin: "Admin",
  calendar: "Kalender Saya",
};

const isAccountView = (view: View) => view === "dashboard" || view === "drafts" || view === "calendar";

export default function App() {
  const transition = useRef<FadeSlideTransitionHandle>(null);
  const pendingSection = useRef<string | null>(null);
  const initialRoute = useRef(readRoute());
  const [view, setView] = useState<View>(initialRoute.current.view);
  useSmoothScroll(view);
  const [competitionId, setCompetitionId] = useState<string>(initialRoute.current.competitionId);
  const { competitions, loading: catalogLoading, error: catalogError, retry: retryCatalog } = useCatalog();
  const nextRoute = useRef(initialRoute.current);
  const previousView = useRef<View>(initialRoute.current.view);
  const changeRoute = useCallback((route: typeof initialRoute.current, updateHash = true) => {
    if (route.view === nextRoute.current.view && route.competitionId === nextRoute.current.competitionId) return;
    nextRoute.current = route;
    if (route.view !== "home") pendingSection.current = null;
    if (updateHash) navigate(route.view, route.competitionId);
    const apply = () => {
      flushSync(() => { setView(route.view); setCompetitionId(route.competitionId); });
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    // Moving between account pages keeps the sidebar still: swap without the page-wide fade.
    const withinAccount = isAccountView(previousView.current) && isAccountView(route.view);
    previousView.current = route.view;
    if (transition.current && !withinAccount) transition.current.run(apply); else apply();
  }, []);
  useEffect(() => {
    const changed = () => changeRoute(readRoute(), false);
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, [changeRoute]);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const savedCompetitions = currentUser?.savedCompetitions || [];
  const [actionError, setActionError] = useState("");
  const [saveBusy, setSaveBusy] = useState(false);
  useEffect(() => { void workspaceRequest<UserProfile>("/auth/me").then(setCurrentUser).catch(() => setCurrentUser(null)); }, []);

  // Modals state
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [oauthError, setOauthError] = useState("");
  useEffect(() => {
    const url = new URL(window.location.href);
    const code = url.searchParams.get("auth_error");
    if (!code) return;
    const messages: Record<string,string> = {
      invalid_state: "Sesi masuk telah berakhir. Silakan coba lagi.", cancelled: "Masuk dibatalkan. Pilih cara masuk untuk mencoba lagi.",
      email_exists: "Email ini sudah memiliki akun. Masuk dengan kata sandi atau penyedia yang digunakan sebelumnya.",
      verified_email_required: "Penyedia harus memiliki email utama yang sudah terverifikasi.",
    };
    setOauthError(messages[code] || "Masuk dengan penyedia gagal. Silakan coba lagi."); setAuthModalOpen(true);
    url.searchParams.delete("auth_error"); window.history.replaceState(null,"",url);
  }, []);
  const [posterModalOpen, setPosterModalOpen] = useState(false);
  const [createdDraftId, setCreatedDraftId] = useState("");
  const pendingUpload = useRef(false);
  const openUpload = () => {
    if (!currentUser) { pendingUpload.current = true; setAuthModalOpen(true); return; }
    setPosterModalOpen(true);
  };
  useEffect(() => {
    const expired = () => { setCurrentUser(null); changeRoute({ view: "home", competitionId: nextRoute.current.competitionId }); setAuthModalOpen(true); };
    window.addEventListener("workspace-session-expired", expired);
    return () => window.removeEventListener("workspace-session-expired", expired);
  }, [changeRoute]);

  // ChainGPT architectural blueprint grid overlay toggle
  const blueprintGridActive = false;

  const go = (to: View) => {
    if ((to === "dashboard" || to === "drafts" || to === "calendar") && !currentUser) { setAuthModalOpen(true); return; }
    // Asisten AI needs a chosen competition; without one, send people to pick one first.
    if (to === "detail" && !competitions.some(item => item.id === nextRoute.current.competitionId)) to = "explore";
    changeRoute({ view: to, competitionId: nextRoute.current.competitionId });
  };

  const dashboardTab = useDashboardTab();
  const accountView = isAccountView(view);
  const logout = () => { void workspaceRequest("/auth/logout", "POST").then(() => { setCurrentUser(null); go("home"); }).catch(failure => setActionError(failure.message)); };
  const showSection = (id: string) => {
    if (view === "home" && nextRoute.current.view === "home") {
      document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      return;
    }
    pendingSection.current = id;
    go("home");
  };
  const showHowItWorks = () => showSection("how-it-works");
  const finishNavigation = () => {
    const section = pendingSection.current;
    pendingSection.current = null;
    if (section) document.getElementById(section)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  const selectCompetition = (id: string) => {
    changeRoute({ view: "detail", competitionId: id });
  };

  const toggleSaveCompetition = async (id: string) => {
    if (!currentUser) { setAuthModalOpen(true); return; }
    if (saveBusy) return;
    setSaveBusy(true); setActionError("");
    try { setCurrentUser(await workspaceRequest<UserProfile>(`/bookmarks/${encodeURIComponent(id)}`, "POST", { saved: !savedCompetitions.includes(id) })); }
    catch (failure) { setActionError(failure instanceof Error ? failure.message : "Lomba belum bisa disimpan. Coba lagi."); }
    finally { setSaveBusy(false); }
  };

  const currentCompetition =
    competitions.find((c) => c.id === competitionId);

  useEffect(() => {
    if (view === "home") {
      document.title = "Kompekan";
    } else if (view === "detail") {
      const name = currentCompetition?.title.trim() || (catalogLoading ? "Memuat Lomba" : "Lomba Tidak Ditemukan");
      document.title = `${name} | Kompekan`;
    } else {
      document.title = `${pageTitles[view]} | Kompekan`;
    }
  }, [view, currentCompetition?.title, catalogLoading]);

  const appContent = (
    <div className={`min-h-screen flex flex-col bg-[var(--color-bg)] text-[var(--color-primary)] selection:bg-[var(--color-ice)]/30 relative `}>
      <a className="skip-link" href="#page-content" onClick={event => { event.preventDefault(); document.getElementById("page-content")?.focus(); }}>Lewati ke konten utama</a>
      {/* ChainGPT Labs Architectural Blueprint Grid Overlay */}
      {blueprintGridActive && view !== "home" && (
        <div className="blueprint-grid-overlay hidden xl:grid" aria-hidden="true">
          <div className="blueprint-grid-line" />
          <div className="blueprint-grid-line" />
          <div className="blueprint-grid-line" />
          <div className="blueprint-grid-line" />
          <div className="blueprint-grid-line" />
          <div className="blueprint-grid-line" />
        </div>
      )}

      {/* ChainGPT Labs Vertical Right Side Dock */}
      

      <TopNav
        onShowHowItWorks={showHowItWorks}
        active={view}
        go={go}
        currentUser={currentUser}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenUpload={openUpload}
        onLogout={logout}
        savedCount={savedCompetitions.length}
      />

      {actionError && <p role="alert" className="workspace-error">{actionError}</p>}

      <div key={accountView ? "account" : `${view}-${competitionId ?? ""}`} id="page-content" tabIndex={-1} className={`page-content route-content flex-1 ${view === "home" ? "" : "pb-16 md:pb-0"}`}>
        {(view === "dashboard" || view === "drafts" || view === "calendar") && !currentUser && <main className="workspace-page"><h1>Masuk dulu, yuk</h1><p>Halaman ini berisi profil, lomba tersimpan, dan draf pribadi Anda.</p><button className="workspace-button" onClick={() => setAuthModalOpen(true)}>Masuk</button></main>}
        {view === "admin" && <Admin user={currentUser} onSignIn={() => setAuthModalOpen(true)} />}
        {view === "home" && (
          <HomeEditorial
            go={go}
            selectCompetition={selectCompetition}
            onOpenUpload={openUpload}
            gridActive={blueprintGridActive}
            savedCompetitions={savedCompetitions}
            onToggleSave={toggleSaveCompetition}
            onFindTeam={id => changeRoute({ view: "teams", competitionId: id })}
          />
        )}

        {view === "explore" && (
          <Explore
            onOpenUpload={openUpload}
            selectCompetition={selectCompetition}
            savedCompetitions={savedCompetitions}
            onToggleSave={toggleSaveCompetition}
            onFindTeam={id => changeRoute({ view: "teams", competitionId: id })}
          />
        )}

        {view === "detail" && !currentCompetition && <main className="workspace-page"><h1>{catalogLoading ? "Memuat lomba..." : competitionId ? "Lomba tidak ditemukan" : "Pilih lomba dulu"}</h1><p>{catalogError || "Pilih lomba dari halaman Jelajahi untuk melihat detail dan bertanya ke asisten."}</p><div className="workspace-actions"><button className="workspace-button" onClick={() => go("explore")}>Ke Jelajahi</button>{catalogError && <button className="workspace-button secondary" onClick={retryCatalog}>Coba lagi</button>}</div></main>}
        {view === "detail" && currentCompetition && (
          <Detail
            competition={currentCompetition}
            go={go}
            isSaved={savedCompetitions.includes(currentCompetition.id)}
            onToggleSave={toggleSaveCompetition}
            user={currentUser}
            onSignIn={() => setAuthModalOpen(true)}
          />
        )}


        {view === "teams" && <Teams competitionId={competitionId} user={currentUser} onSignIn={() => setAuthModalOpen(true)} />}

        {/* One account layout for Profil, Draf lomba and Kalender, so its sidebar stays put between them. */}
        {accountView && currentUser && <AccountLayout user={currentUser} active={view === "dashboard" ? dashboardTab : view as "drafts" | "calendar"} onLogout={logout}>
          {view === "drafts" && <Drafts key={currentUser.id + createdDraftId} initialDraftId={createdDraftId}/>}
          {view === "calendar" && <Calendar key={currentUser.id} go={go} selectCompetition={selectCompetition} />}
          {view === "dashboard" && (
          <Dashboard
            tab={dashboardTab}
            user={currentUser}
            go={go}
            selectCompetition={selectCompetition}
            savedCompetitions={savedCompetitions}
            onToggleSave={toggleSaveCompetition}
            onProfileChange={setCurrentUser}
          />
          )}
        </AccountLayout>}
      </div>

      <Footer7 signedIn={Boolean(currentUser)} onShowSection={showSection} onOpenUpload={openUpload} onOpenAuth={() => setAuthModalOpen(true)}/>

      {/* Mobile Bottom Navigation Bar */}
      {view !== "home" && <MobileBottomNav
        active={view}
        go={go}
        savedCount={savedCompetitions.length}
      />}

      {/* Modals */}
      <AuthModal
        isOpen={authModalOpen}
        initialError={oauthError}
        onClose={() => { setAuthModalOpen(false); setOauthError(""); }}
        onLoginSuccess={(user) => { setCurrentUser(user); if (pendingUpload.current) { pendingUpload.current = false; setPosterModalOpen(true); } else changeRoute({ view: view === "drafts" || view === "calendar" || view === "detail" ? view : "dashboard", competitionId }); }}
      />

      <PosterExtractionModal
        isOpen={posterModalOpen}
        onClose={() => setPosterModalOpen(false)}
        onViewCreated={id => { setCreatedDraftId(id); changeRoute({ view: "drafts", competitionId }); }}
      />
    </div>
  );

  return <FadeSlideTransition ref={transition} onComplete={finishNavigation}>{appContent}</FadeSlideTransition>;
}


