"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import {
  LayoutDashboard,
  FileText,
  Settings,
  LogOut,
  Ticket,
  X,
  Menu as MenuIcon,
  Building2,
  BookOpen,
  Image as ImageIcon,
  ShoppingBag,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useUser } from "@/providers/UserProvider";
import { signOut } from "../auth/actions";
import { usePermission } from "@/lib/security/permission-context";

interface NavLink {
  href: string;
  label: string;
  icon: React.ElementType<{ size?: number }>;
  external?: boolean;
  /** Código de opción del módulo de seguridad avanzado. Sin valor = siempre visible. */
  optionCode?: string;
}

interface AdminSidebarProps {
  companyName: string;
  /** Estado inicial del menú de escritorio, leído de la cookie en el servidor. */
  initialCollapsed?: boolean;
}

/** Nombre de la cookie que recuerda si el menú de escritorio está reducido. */
const SIDEBAR_COOKIE = "admin_sidebar_collapsed";

/** Renderiza un enlace del sidebar solo si el usuario tiene canView sobre la opción. */
function SidebarNavLink({
  link,
  pathname,
  mobile = false,
  collapsed = false,
}: {
  link: NavLink;
  pathname: string;
  mobile?: boolean;
  /** Solo escritorio: muestra únicamente el ícono (el texto queda para lectores de pantalla). */
  collapsed?: boolean;
}) {
  const { canView, isSuperAdmin, hasSnapshot } = usePermission(link.optionCode ?? "_none_");

  // Sin optionCode → siempre visible.
  // Sin snapshot (usuario solo legacy) → siempre visible; el guard de la página protege.
  // Con optionCode + snapshot → ocultar si no tiene canView ni es SuperAdmin.
  if (link.optionCode && hasSnapshot && !isSuperAdmin && !canView) return null;

  const isActive = pathname === link.href;

  if (mobile) {
    return (
      <Link
        href={link.href}
        target={link.external ? "_blank" : undefined}
        className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-colors outline-none focus-visible:ring-4 focus-visible:ring-larioja-azul/40 ${
          isActive
            ? "bg-larioja-azul text-white dark:bg-slate-800 dark:text-white shadow-md shadow-larioja-azul/10"
            : "text-gray-700 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-900"
        }`}
      >
        <link.icon size={20} />
        <span className="font-medium text-base">{link.label}</span>
      </Link>
    );
  }

  return (
    <Link
      href={link.href}
      target={link.external ? "_blank" : undefined}
      title={collapsed ? link.label : undefined}
      className={`flex items-center gap-4 py-3 rounded-xl transition-all duration-200 text-lg font-bold outline-none focus-visible:ring-2 focus-visible:ring-larioja-azul ${
        collapsed ? "justify-center" : "px-4"
      } ${
        isActive
          ? "bg-larioja-azul text-white dark:bg-slate-800 dark:text-white shadow-lg shadow-larioja-azul/20"
          : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-900"
      }`}
    >
      <link.icon size={22} />
      <span className={collapsed ? "sr-only" : "whitespace-nowrap"}>{link.label}</span>
    </Link>
  );
}

/**
 * Client component for the Admin Sidebar with mobile support.
 */
export function AdminSidebar({ companyName, initialCollapsed = false }: AdminSidebarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const { userProfile } = useUser();
  const pathname = usePathname();

  // Close sidebar on route change
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setIsOpen(false);
  }

  // Block scroll when mobile sidebar is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  /** Alterna el menú de escritorio y guarda la preferencia en una cookie (1 año). */
  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; SameSite=Lax`;
  };

  const toggleLabel = collapsed ? "Mostrar menú" : "Ocultar menú";
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  const navLinks: NavLink[] = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, optionCode: "DASH_HOME" },
    { href: "/admin/cms", label: "Gestión CMS", icon: FileText, optionCode: "CMS_CONTENT" },
    {
      href: "/admin/productos",
      label: "Gestión Productos",
      icon: ShoppingBag,
      optionCode: "SHOP_PRODUCTS",
    },
    { href: "/admin/bingo", label: "Gestión Bingo", icon: Ticket, optionCode: "BINGO_EVENTS" },
    // Configuración agrupa múltiples sub-opciones; los guards de cada sub-página controlan el acceso fino.
    { href: "/admin/settings", label: "Configuración", icon: Settings },
    { href: "/bingo", label: "Galería", icon: ImageIcon, external: true },
  ];

  const initials = userProfile?.full_name
    ? userProfile.full_name
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "??";

  return (
    <>
      {/* Mobile Header Toggle */}
      <button
        onClick={() => setIsOpen(true)}
        className="md:hidden fixed top-4 left-4 z-40 p-2 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 text-gray-500 shadow-sm"
      >
        <MenuIcon size={24} />
      </button>

      {/* Desktop Sidebar (Permanent) */}
      <aside
        className={`hidden md:flex flex-col shrink-0 overflow-hidden bg-white dark:bg-black border-r border-gray-200 dark:border-gray-800 transition-[width] duration-200 motion-reduce:transition-none ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div
          className={`flex items-center py-6 ${
            collapsed ? "flex-col gap-3 px-4" : "justify-between gap-2 px-4"
          }`}
        >
          {!collapsed && (
            <Link
              href="/admin"
              className="flex items-center gap-2 min-w-0 focus-visible:ring-2 focus-visible:ring-larioja-azul rounded-lg outline-none"
            >
              <span className="text-2xl font-black leading-tight text-larioja-azul dark:text-white uppercase tracking-tight">
                La Rioja Admin
              </span>
            </Link>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            title={toggleLabel}
            className="shrink-0 p-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-900 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-larioja-azul"
          >
            <ToggleIcon size={22} />
          </button>
        </div>

        <nav className="flex-1 px-4 space-y-3">
          {navLinks.map((link) => (
            <SidebarNavLink key={link.href} link={link} pathname={pathname} collapsed={collapsed} />
          ))}

          <div className="pt-8 border-t border-gray-100 dark:border-gray-800 mt-6">
            <form action={signOut}>
              <button
                type="submit"
                title={collapsed ? "Cerrar Sesión" : undefined}
                className={`flex items-center gap-4 py-3 w-full text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-xl transition-all duration-200 text-lg font-bold outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
                  collapsed ? "justify-center" : "px-4"
                }`}
              >
                <LogOut size={24} />
                <span className={collapsed ? "sr-only" : "whitespace-nowrap"}>Cerrar Sesión</span>
              </button>
            </form>
          </div>
        </nav>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {isOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 backdrop-blur-sm z-[100]"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Mobile Sidebar Content */}
      <aside
        className={`md:hidden fixed inset-y-0 left-0 w-72 bg-white dark:bg-black z-[110] flex flex-col transition-transform duration-300 transform ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Versión compacta: en un iPhone 13 vertical (390×~660 px útiles)
            perfil, empresa, todas las opciones y "Cerrar Sesión" caben sin
            scroll. Cada opción conserva un área táctil de 44 px. */}
        <div className="px-5 py-3 flex items-center justify-between border-b border-gray-100 dark:border-gray-800">
          <span className="text-lg font-bold text-larioja-azul dark:text-white">Menú Admin</span>
          <button
            onClick={() => setIsOpen(false)}
            aria-label="Cerrar menú"
            className="p-2 -mr-2 text-gray-500 hover:text-gray-900 dark:hover:text-white"
          >
            <X size={22} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
          {/* Perfil y empresa actual en un solo bloque */}
          <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-slate-900/30 space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 shrink-0 rounded-full overflow-hidden border-2 border-larioja-azul dark:border-slate-800 flex items-center justify-center bg-larioja-azul text-white text-sm font-bold">
                {userProfile?.avatar_url ? (
                  <Image
                    src={userProfile.avatar_url}
                    alt={userProfile.full_name || "Profile"}
                    width={40}
                    height={40}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-sm text-gray-900 dark:text-white truncate">
                  {userProfile?.full_name || "Usuario"}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {userProfile?.email}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="h-10 w-10 shrink-0 flex items-center justify-center bg-larioja-azul dark:bg-slate-800 rounded-lg text-white">
                <Building2 size={18} />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] uppercase font-bold text-gray-400">
                  Empresa Actual
                </span>
                <span className="font-bold text-sm text-larioja-azul dark:text-white truncate">
                  {companyName}
                </span>
              </div>
            </div>
          </div>

          <nav className="px-3 py-3 space-y-1">
            {navLinks.map((link) => (
              <SidebarNavLink key={link.href} link={link} pathname={pathname} mobile />
            ))}

            <div className="pt-2 mt-2 border-t border-gray-100 dark:border-gray-800">
              <form action={signOut}>
                <button
                  type="submit"
                  className="flex items-center gap-3 px-4 py-2.5 w-full text-red-600 font-bold hover:bg-red-50 dark:hover:bg-red-950/20 rounded-xl transition-colors outline-none focus-visible:ring-4 focus-visible:ring-red-500/40"
                >
                  <LogOut size={20} />
                  <span className="text-base">Cerrar Sesión</span>
                </button>
              </form>
            </div>
          </nav>
        </div>
      </aside>
    </>
  );
}
