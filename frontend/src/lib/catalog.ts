import { useEffect, useState } from "react";
import type { Competition } from "../types";
import { workspaceRequest } from "./workspace";
export function refreshCatalog() { window.dispatchEvent(new Event("catalog-updated")); }
export function useCatalog(refreshKey = "") {
 const [competitions,setCompetitions]=useState<Competition[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [revision,setRevision]=useState(0);
 useEffect(()=>{const refresh=()=>setRevision(v=>v+1);window.addEventListener("catalog-updated",refresh);window.addEventListener("focus",refresh);return()=>{window.removeEventListener("catalog-updated",refresh);window.removeEventListener("focus",refresh);};},[]);
 useEffect(()=>{let active=true;setLoading(true);setError("");workspaceRequest<Competition[]>("/competitions").then(items=>{if(active)setCompetitions(items);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false};},[revision,refreshKey]);
 return {competitions,loading,error,retry:()=>setRevision(v=>v+1)};
}
