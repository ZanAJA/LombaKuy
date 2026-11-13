import { useEffect, useState } from "react";
import type { Competition } from "../types";
import { competitions as demoCompetitions } from "../data/demo";
import { WorkspaceRequestError, workspaceRequest } from "./workspace";

const archivedCompetitions: Competition[] = demoCompetitions
 .filter(item => item.status?.startsWith("Arsip") && item.posterImage && item.officialLink)
 .map(item => ({ ...item, registrationState: "closed" }));

export function refreshCatalog() { window.dispatchEvent(new Event("catalog-updated")); }
export function useCatalog(refreshKey = "") {
 const [competitions,setCompetitions]=useState<Competition[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [archived,setArchived]=useState(false);
 const [revision,setRevision]=useState(0);
 useEffect(()=>{const refresh=()=>setRevision(v=>v+1);window.addEventListener("catalog-updated",refresh);window.addEventListener("focus",refresh);return()=>{window.removeEventListener("catalog-updated",refresh);window.removeEventListener("focus",refresh);};},[]);
 useEffect(()=>{
  let active=true;
  setLoading(true); setError("");
  workspaceRequest<Competition[]>("/competitions")
   .then(items=>{if(active){setCompetitions(items);setArchived(false);}})
   .catch(failure=>{
    if(!active)return;
    if(failure instanceof WorkspaceRequestError && failure.status===404 && archivedCompetitions.length){
      setCompetitions(archivedCompetitions); setArchived(true);
    }else{
      setError(failure instanceof Error ? failure.message : "Katalog belum tersedia.");
    }
   })
   .finally(()=>{if(active)setLoading(false);});
  return()=>{active=false};
 },[revision,refreshKey]);
 return {competitions,loading,error,archived,retry:()=>setRevision(v=>v+1)};
}
