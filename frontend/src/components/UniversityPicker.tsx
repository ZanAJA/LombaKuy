import { useId, useState } from "react";
import { ComboBox } from "./ui/combo-box";
import universities from "../data/universities.json";
import "./university-picker.css";

const aliases = ["UI", "UGM", "Tel U Telkom University", "UNDIP", "ITB", "BINUS", "UB", "IPB", "UNAIR", "UMSU", "UNPAD", "ITS", "UG", "UPI", "UNS", "UMA", "UTI", "UNAND", "UNILA", "UNHAS", "UNY", "UBL", "UM", "UNEJ", "UNPAM", "UM Surabaya UMSurabaya", "UII", "UMY", "UMJ", "USK UNSYIAH", "UNSOED", "UNP", "UNNES", "ULM", "STEKOM", "UIN SGD", "UNESA", "UNUD", "USU", "ISI Bali ISI Denpasar", "UPN V YK UPNVY", "UPNVJ", "UAD", "UMM", "UNIB", "UNJ", "UNRAM", "UIN Malang UINMA", "UMS", "UIN Jakarta UINJKT"];
const options = universities.map((item,index) => ({ value: item.name, label: item.name, logo: item.logo, keywords: aliases[index] }));

export function UniversityPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
 const id = useId();
 const [custom,setCustom] = useState(!!value && !universities.some(u=>u.name===value));
 return <div className="workspace-field university-picker">
   <span>Universitas</span>
   {custom ? <input id={id} aria-label="Nama universitas" maxLength={160} value={value} onChange={e=>onChange(e.target.value)} placeholder="Nama lengkap universitas" /> : <ComboBox label="Universitas" value={value} options={options} onChange={onChange} />}
   <div className="university-picker-actions"><button type="button" onClick={()=>setCustom(!custom)}>{custom ? "Pilih dari daftar" : "Universitas saya tidak tercantum"}</button>{value && <button type="button" onClick={()=>onChange("")}>Hapus pilihan</button>}</div>
 </div>;
}
