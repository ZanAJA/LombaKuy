// Profile menu in the site header, adapted from shadcn-studio "dashboard-dropdown-02" (Base UI Menu).
// Kompekan tokens instead of shadcn theme variables; initials instead of a stock photo.
import type { ReactElement, ReactNode } from "react";
import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar";
import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Bookmark, CalendarDays, FileText, LogOut, Moon, Settings, Sun, Upload, User, Users } from "lucide-react";
import { cn } from "../../lib/utils";
import { setTheme, useDarkTheme } from "../../lib/theme";
import "./profile-dropdown.css";

// Base UI also accepts a className function; these wrappers take a plain string.
type C<P> = Omit<P, "className"> & { className?: string };

// ---- Avatar ----
export function Avatar({ className, size = "default", ...props }: C<AvatarPrimitive.Root.Props> & { size?: "default" | "sm" | "lg" }) {
  return <AvatarPrimitive.Root data-slot="avatar" data-size={size} className={cn("pd-avatar", className)} {...props}/>;
}
export function AvatarImage({ className, ...props }: C<AvatarPrimitive.Image.Props>) {
  return <AvatarPrimitive.Image data-slot="avatar-image" className={cn("pd-avatar-image", className)} {...props}/>;
}
export function AvatarFallback({ className, ...props }: C<AvatarPrimitive.Fallback.Props>) {
  return <AvatarPrimitive.Fallback data-slot="avatar-fallback" className={cn("pd-avatar-fallback", className)} {...props}/>;
}

// ---- Dropdown menu ----
function DropdownMenuContent({ align = "end", sideOffset = 8, className, ...props }: C<MenuPrimitive.Popup.Props> & Pick<MenuPrimitive.Positioner.Props, "align" | "sideOffset">) {
  return <MenuPrimitive.Portal>
    <MenuPrimitive.Positioner className="pd-positioner" align={align} side="bottom" sideOffset={sideOffset}>
      <MenuPrimitive.Popup data-slot="dropdown-menu-content" className={cn("pd-popup", className)} {...props}/>
    </MenuPrimitive.Positioner>
  </MenuPrimitive.Portal>;
}
function DropdownMenuItem({ className, variant = "default", ...props }: C<MenuPrimitive.Item.Props> & { variant?: "default" | "destructive" }) {
  return <MenuPrimitive.Item data-slot="dropdown-menu-item" data-variant={variant} className={cn("pd-item", className)} {...props}/>;
}
const Separator = () => <MenuPrimitive.Separator className="pd-separator"/>;

// ---- Theme choice (Terang / Gelap) ----
function ThemeChoice() {
  const dark = useDarkTheme();
  const options = [{ value: "light", label: "Terang", Icon: Sun }, { value: "dark", label: "Gelap", Icon: Moon }];
  return <MenuPrimitive.Group>
    <Separator/>
    <MenuPrimitive.GroupLabel className="pd-label">Tampilan</MenuPrimitive.GroupLabel>
    <MenuPrimitive.RadioGroup className="pd-theme" value={dark ? "dark" : "light"} onValueChange={value => setTheme(value === "dark")}>
      {options.map(({ value, label, Icon }) => <MenuPrimitive.RadioItem key={value} value={value} closeOnClick={false} className="pd-theme-option">
        <Icon aria-hidden="true"/><span>{label}</span>
      </MenuPrimitive.RadioItem>)}
    </MenuPrimitive.RadioGroup>
  </MenuPrimitive.Group>;
}

// ---- Profile dropdown ----
export type ProfileMenuItem = { label: string; icon: ReactNode; onSelect: () => void };
type Props = {
  trigger: ReactElement;
  name: string;
  email?: string;
  initials: string;
  groups: ProfileMenuItem[][];
  onLogout: () => void;
  align?: "start" | "center" | "end";
};

export function ProfileDropdown({ trigger, name, email, initials, groups, onLogout, align = "end" }: Props) {
  return <MenuPrimitive.Root>
    <MenuPrimitive.Trigger render={trigger}/>
    <DropdownMenuContent align={align}>
      <div className="pd-header">
        <div className="pd-header-avatar">
          <Avatar size="lg"><AvatarFallback>{initials}</AvatarFallback></Avatar>
          <span className="pd-status" aria-hidden="true"/>
        </div>
        <div className="pd-header-text"><span className="pd-name">{name}</span>{email && <span className="pd-email">{email}</span>}</div>
      </div>
      {groups.map((group, index) => <MenuPrimitive.Group key={index}>
        <Separator/>
        {group.map(item => <DropdownMenuItem key={item.label} onClick={item.onSelect}>{item.icon}<span>{item.label}</span></DropdownMenuItem>)}
      </MenuPrimitive.Group>)}
      <ThemeChoice/>
      <Separator/>
      <DropdownMenuItem variant="destructive" onClick={onLogout}><LogOut aria-hidden="true"/><span>Keluar</span></DropdownMenuItem>
    </DropdownMenuContent>
  </MenuPrimitive.Root>;
}

// Kompekan's account menu: only routes that exist.
export function accountMenuGroups(go: (hash: string) => void, onOpenUpload: () => void, isAdmin?: boolean): ProfileMenuItem[][] {
  const icon = (Icon: typeof User) => <Icon aria-hidden="true"/>;
  return [
    [
      { label: "Profil", icon: icon(User), onSelect: () => go("#/dashboard") },
      { label: "Pengaturan", icon: icon(Settings), onSelect: () => go("#/dashboard?tab=pengaturan") },
    ],
    [
      { label: "Tim saya", icon: icon(Users), onSelect: () => go("#/dashboard?tab=tim") },
      { label: "Lomba disimpan", icon: icon(Bookmark), onSelect: () => go("#/dashboard?tab=tersimpan") },
      { label: "Unggah poster", icon: icon(Upload), onSelect: onOpenUpload },
      { label: "Draf lomba", icon: icon(FileText), onSelect: () => go("#/drafts") },
      { label: "Kalender", icon: icon(CalendarDays), onSelect: () => go("#/calendar") },
      ...(isAdmin ? [{ label: "Admin", icon: icon(Settings), onSelect: () => go("#/admin") }] : []),
    ],
  ];
}

export default ProfileDropdown;
