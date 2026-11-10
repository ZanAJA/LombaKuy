import { Label } from "@heroui/react";
import { SearchField } from "./heroui-search-field";

export default function SearchFieldDemo() {
  return (
    <SearchField name="search">
      <Label>Search</Label>
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input className="w-[280px] max-w-full" placeholder="Search..." />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}
