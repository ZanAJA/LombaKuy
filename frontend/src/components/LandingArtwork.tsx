import { useId } from "react";
import { Emblem } from "./Brand";

export function KeycapSculpture() {
  return <div className="res-keycaps" role="img" aria-label="Sembilan tombol tiga dimensi bertuliskan lomba, dan, tim"><div>{["lomba", "lomba", "lomba", "dan", "dan", "dan", "tim", "tim", "tim"].map((label, index) => <span className={`res-key res-key-${index % 3}`} key={`${label}-${index}`}>{label}</span>)}</div></div>;
}

export function NetworkSculpture() {
  return <div className="res-circuit" aria-hidden="true"><svg viewBox="0 0 1000 420" fill="none"><path className="res-circuit-shadow" d="M25 330H480V210H635V80H850M635 210H780V340H930M480 210V120H350M635 80V35H940" /><path className="res-circuit-tube" d="M25 330H480V210H635V80H850M635 210H780V340H930M480 210V120H350M635 80V35H940" />{[[25,330],[480,330],[480,210],[635,210],[635,80],[850,80],[780,340],[930,340],[350,120],[940,35]].map(([horizontal, vertical]) => <g key={`${horizontal}-${vertical}`}><circle cx={horizontal} cy={vertical} r="18" className="res-circuit-joint" /><circle cx={horizontal} cy={vertical} r="8" className="res-circuit-core" /></g>)}</svg><div className="res-circuit-token res-circuit-token-one"><Emblem /></div><div className="res-circuit-token res-circuit-token-two"><Emblem /></div></div>;
}

export function FeatureSculpture({ index }: { index: number }) {
  const gradientId = useId();
  return <svg viewBox="0 0 200 180" className="res-sculpture-base" aria-hidden="true"><defs><linearGradient id={gradientId} x1="20" x2="180" y1="30" y2="160" gradientUnits="userSpaceOnUse"><stop stopColor="var(--color-bg)" /><stop offset=".5" stopColor="var(--color-silver)" /><stop offset="1" stopColor="var(--color-ice)" /></linearGradient></defs><path d="M45 118L100 88L157 119L100 152L45 118Z" fill={`url(#${gradientId})`} stroke="var(--color-storm)" /><path d="M45 118V133L100 166L157 133V119L100 152L45 118Z" fill="var(--color-silver)" stroke="var(--color-storm)" /><path d="M100 152V166" stroke="var(--color-storm)" /><ellipse cx="100" cy="122" rx={index % 2 ? 32 : 25} ry="12" fill="var(--color-indigo)" opacity=".16" /></svg>;
}
