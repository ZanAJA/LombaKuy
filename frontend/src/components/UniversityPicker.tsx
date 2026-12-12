import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { ComboBox } from "./ui/combo-box";
import universities from "../data/universities.json";
import "./university-picker.css";

const aliases = ["UI", "UGM", "Tel U Telkom University", "UNDIP", "ITB", "BINUS", "UB", "IPB", "UNAIR", "UMSU", "UNPAD", "ITS", "UG", "UPI", "UNS", "UMA", "UTI", "UNAND", "UNILA", "UNHAS", "UNY", "UBL", "UM", "UNEJ", "UNPAM", "UM Surabaya UMSurabaya", "UII", "UMY", "UMJ", "USK UNSYIAH", "UNSOED", "UNP", "UNNES", "ULM", "STEKOM", "UIN SGD", "UNESA", "UNUD", "USU", "ISI Bali ISI Denpasar", "UPN V YK UPNVY", "UPNVJ", "UAD", "UMM", "UNIB", "UNJ", "UNRAM", "UIN Malang UINMA", "UMS", "UIN Jakarta UINJKT"];
const NOT_LISTED = "__not_listed__";
// Aliases follow the JSON order, so attach them before sorting the list A-Z.
const listed = universities
  .map((item, index) => ({ value: item.name, label: item.name, logo: item.logo, keywords: aliases[index] }))
  .sort((a, b) => a.label.localeCompare(b.label, "id", { sensitivity: "base" }));
const options = [{ value: NOT_LISTED, label: "Universitas saya tidak tercantum", pinned: true, icon: <span className="lk-combo-logo university-add" aria-hidden="true"><Plus size={18} /></span> }, ...listed];

export function UniversityPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
 const id = useId();
 const manual = useRef<HTMLInputElement>(null);
 const [custom, setCustom] = useState(!!value && !universities.some(u => u.name === value));
 const [focusManual, setFocusManual] = useState(false);
 useEffect(() => { if (custom && focusManual) { manual.current?.focus(); setFocusManual(false); } }, [custom, focusManual]);
 function pick(next: string) {
   if (next === NOT_LISTED) { setCustom(true); setFocusManual(true); onChange(""); }
   else onChange(next);
 }
 return <div className="workspace-field university-picker">
   <span>Universitas</span>
   {custom
     ? <div className="university-manual">
         <input ref={manual} id={id} aria-label="Nama universitas" maxLength={160} value={value} onChange={e => onChange(e.target.value)} placeholder="Tulis nama lengkap universitas" />
         <button type="button" aria-label="Pilih universitas dari daftar" title="Pilih dari daftar" onClick={() => { setCustom(false); onChange(""); }}><ChevronDown size={18} aria-hidden="true" /></button>
       </div>
     : <ComboBox label="Universitas" value={value} options={options} onChange={pick} />}
 </div>;
}
