"use client";

import "@heroui/styles/css";
import { SearchField } from "@heroui/react";
import "./search-field.css";

export { SearchField };
export default SearchField;

interface AppSearchFieldProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

export function AppSearchField({ label, placeholder, value, onChange, className = "" }: AppSearchFieldProps) {
  return (
    <SearchField name="search" aria-label={label} value={value} onChange={onChange} className={`lk-search ${className}`}>
      <SearchField.Group className="lk-search-group">
        <SearchField.SearchIcon />
        <SearchField.Input placeholder={placeholder} />
        <SearchField.ClearButton aria-label="Hapus pencarian" />
      </SearchField.Group>
    </SearchField>
  );
}
