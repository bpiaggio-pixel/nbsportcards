'use client';

import React from "react";
import { createPortal } from "react-dom";
import { Link } from "@/navigation";
import {
  Heart,
  ShoppingCart,
  FileText,
  Receipt,
  Menu,
  X,
  LayoutGrid,
  HelpCircle,
  UserCircle2,
  ClipboardList,
  LogOut,
  BookOpen,
  Search,
} from "lucide-react";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

type SessionUser = { id: string; email: string } | null;

export default function Header() {
  const [search, setSearch] = React.useState("");

  const [user, setUser] = React.useState<SessionUser>(null);
  const [wishlist, setWishlist] = React.useState<Record<string, boolean>>({});
  const [cartCount, setCartCount] = React.useState(0);

  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();

  const t = useTranslations("Header");
  const locale = useLocale(); // "en" | "es"
  const pathLocale = pathname?.split("/")?.[1] ?? "";

  const activeLocale = ((locale || pathLocale) === "es" ? "es" : "en") as "es" | "en";

  // ✅ Solo mostramos el buscador en Home (/{locale})
  // Nota: en este proyecto el home real es /es o /en (sin más segmentos)
const isHome = React.useMemo(() => {
  if (!pathname) return false;

  const shopPaths = [
    `/${activeLocale}`,
    `/${activeLocale}/`,
    `/${activeLocale}/basketball`,
    `/${activeLocale}/soccer`,
    `/${activeLocale}/nfl`,
    `/${activeLocale}/pokemon`,
    `/${activeLocale}/other`,
  ];

  return shopPaths.includes(pathname);
}, [pathname, activeLocale]);
  const [langOpen, setLangOpen] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [portalRoot, setPortalRoot] = React.useState<HTMLElement | null>(null);

  React.useEffect(() => {
    // Create (or reuse) a dedicated portal root to avoid stacking-context + SSR issues
    const id = "app-portal-root";
    let el = document.getElementById(id) as HTMLElement | null;
    if (!el) {
      el = document.createElement("div");
      el.id = id;
      document.body.appendChild(el);
    }
    setPortalRoot(el);
  }, []);

  React.useEffect(() => {
    if (!mobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

  // Cambiar idioma manteniendo la ruta actual (/en/lo-que-sea => /es/lo-que-sea)
  function switchLocale(nextLocale: "en" | "es") {
    const segments = (pathname ?? "/").split("/");

    const rest = "/" + segments.slice(2).join("/"); // todo lo que viene después del locale
    const newPath = `/${nextLocale}${rest === "/" ? "" : rest}`;

    setLangOpen(false);
    router.push(newPath);
  }

  // inicializa el input desde la URL (por si recargás la página)
  React.useEffect(() => {
    setSearch(params?.get("q") ?? "");

    // solo al montar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ✅ normaliza ids (por si DB trae "11" y UI usa "Card-011")
  const normId = React.useCallback((v: any) => {
    const s = String(v ?? "").trim();
    const m = s.match(/\d+/);
    return m ? String(parseInt(m[0], 10)) : s;
  }, []);

  React.useEffect(() => {
    function syncUser() {
      try {
        const raw = localStorage.getItem("user");
        setUser(raw ? JSON.parse(raw) : null);
      } catch {
        setUser(null);
      }
    }
    syncUser();
    window.addEventListener("storage", syncUser);
    window.addEventListener("focus", syncUser);
    return () => {
      window.removeEventListener("storage", syncUser);
      window.removeEventListener("focus", syncUser);
    };
  }, []);

  function logout() {
    try {
      localStorage.removeItem("user");
    } catch {}
    setUser(null);

    try {
      const raw = localStorage.getItem("wishlist");
      setWishlist(raw ? JSON.parse(raw) : {});
    } catch {
      setWishlist({});
    }
  }

  // ✅ helper: recargar favoritos desde DB (user logueado) o localStorage (guest)
  const refreshWishlist = React.useCallback(async () => {
    // user logueado => DB
    if (user?.id) {
      try {
        const res = await fetch(`/api/favorites?userId=${encodeURIComponent(user.id)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        const ids: string[] = Array.isArray(data.cardIds) ? data.cardIds : [];
        const normalized = ids.map(normId);
        setWishlist(Object.fromEntries(normalized.map((id) => [id, true])));
      } catch {}
      return;
    }

    // guest => localStorage
    try {
      const raw = localStorage.getItem("wishlist");
      setWishlist(raw ? JSON.parse(raw) : {});
    } catch {
      setWishlist({});
    }
  }, [user?.id, normId]);

  React.useEffect(() => {
    refreshWishlist();
  }, [refreshWishlist]);

  React.useEffect(() => {
    const onWishChanged = () => {
      refreshWishlist();
    };

    window.addEventListener("wishlist:changed", onWishChanged as EventListener);
    window.addEventListener("focus", onWishChanged as EventListener);

    return () => {
      window.removeEventListener("wishlist:changed", onWishChanged as EventListener);
      window.removeEventListener("focus", onWishChanged as EventListener);
    };
  }, [refreshWishlist]);

  // ✅ helper: recargar cartCount (DB si hay user, localStorage si guest)
  const refreshCartCount = React.useCallback(async () => {
    // user logueado => DB
    if (user?.id) {
      try {
        const res = await fetch(`/api/cart?userId=${encodeURIComponent(user.id)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        const items = Array.isArray(data.items) ? data.items : [];

        // suma qty de todos los items
        const totalQty = items.reduce((sum: number, it: any) => {
          return sum + Number(it.qty ?? 0);
        }, 0);

        setCartCount(totalQty);
      } catch {}
      return;
    }

    // guest => localStorage
    try {
      const raw = localStorage.getItem("cartCount");
      setCartCount(raw ? Number(raw) : 0);
    } catch {}
  }, [user?.id]);

  // ✅ cart count: carga inicial + escucha evento global
  React.useEffect(() => {
    refreshCartCount();

    const onCartChanged = () => {
      refreshCartCount();
    };

    window.addEventListener("cart:changed", onCartChanged as EventListener);
    window.addEventListener("storage", onCartChanged as EventListener);
    window.addEventListener("focus", onCartChanged as EventListener);

    return () => {
      window.removeEventListener("cart:changed", onCartChanged as EventListener);
      window.removeEventListener("storage", onCartChanged as EventListener);
      window.removeEventListener("focus", onCartChanged as EventListener);
    };
  }, [refreshCartCount]);

  const favCount = Object.values(wishlist).filter(Boolean).length;

  const glow = "from-sky-400/35 via-cyan-300/25 to-blue-500/35";

const headerBg =
  "bg-white/95 backdrop-blur-xl";

const surface =
  "bg-white/90 backdrop-blur-md";

const surfaceSoft = "bg-[#f5f8fc]";

const border =
  "border border-[#dbe5f0]";

const textMain = "text-[#0b1730]";
const textSoft = "text-[#3d5572]";
const textMuted = "text-[#7b8ea7]";

const hoverSurface =
  "hover:bg-[#eef6ff]";

const ring =
  "focus:ring-2 focus:ring-blue-500/20";

const primaryBtn =
  "bg-gradient-to-r from-[#3b82f6] to-[#2563eb] text-white hover:from-[#60a5fa] hover:to-[#3b82f6]";

const dropdownBg =
  "bg-white/98 backdrop-blur-xl";

  return (
    <header className={`sticky top-0 z-[9999] ${headerBg} border-b border-[#dbe5f0] shadow-[0_8px_30px_rgba(15,45,80,0.07)]`}>
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 sm:py-4">
        {/* ✅ DESKTOP (sm+): como antes, en una fila */}
        <div className="hidden sm:flex items-center gap-6">
<Link href="/" className="group relative flex items-center gap-2 font-bold tracking-tight">
  <span
    className={`absolute -inset-3 rounded-full bg-gradient-to-r ${glow} opacity-0 blur-xl transition group-hover:opacity-50 -z-10`}
  />
  <Image
    src="/nb-logo3.png"
    alt="NB"
    width={40}
    height={40}
    className="h-9 w-9 object-contain"
    priority
  />

  <span>
<span className="text-xl text-[#0b1730]">Cards</span>
<span className="text-xs text-[#6f8198]">   & collectibles</span>
  </span>
</Link>

          <div className="flex-1">
            {isHome ? (
  <div className="relative w-full group">
<Search
  size={18}
  className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-[#7187a1] transition group-hover:text-[#2563eb] group-focus-within:text-[#2563eb]"
/>
    <input
      placeholder={t("searchPlaceholder")}
      value={search}
      onChange={(e) => {
        const v = e.target.value;
        setSearch(v);

        const next = new URLSearchParams(params?.toString() ?? "");
        const q = v.trim();
        if (q) next.set("q", q);
        else next.delete("q");

        const qs = next.toString();
        const safePath = pathname ?? "/";
        router.replace(qs ? `${safePath}?${qs}` : safePath);
      }}
className={`peer w-full rounded-full ${border} ${surfaceSoft} py-2 pl-11 pr-5 text-sm ${textMain} placeholder:${textMuted} outline-none transition ${hoverSurface} hover:border-blue-300/60 focus:bg-white focus:text-[#1b2a41] focus:placeholder:text-[#6b7f99] ${ring}`}
    />
  </div>
) : (
              <Link
  href="/"
  className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-[#0b1730] hover:bg-[#eef6ff]"
>
  <LayoutGrid size={16} className="text-[#0b1730]" />
  <span>{t("cards")}</span>
</Link>
            )}
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Link
                  href="/blog"
                  className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-[#0b1730] hover:bg-[#eef6ff]"
                >
                  <FileText size={16} className="relative z-10 text-[#607895]" />
                  <span className="relative z-10">{t("blog")}</span>
                </Link>

<Link
  href="/guide"
  className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-[#0b1730] hover:bg-[#eef6ff]"
>
  <BookOpen size={16} className="relative z-10 text-[#607895]" />
  <span>{t("guide")}</span>
</Link>

                <Link
                  href="/favorites"
                  className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-[#0b1730] hover:bg-[#eef6ff]"
                >
                  <Heart
                    size={16}
                    className={`relative z-10 ${favCount > 0 ? "text-red-500" : "text-[#314c69]"}`}
                    fill={favCount > 0 ? "currentColor" : "none"}
                  />
                  <span className="relative z-10">
                    {t("favorites")}
                    {favCount > 0 && <span className="ml-1 text-xs font-bold text-[#0b1730]">({favCount})</span>}
                  </span>
                </Link>

                <Link
                  href="/orders"
                 className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-[#0b1730] hover:bg-[#eef6ff]"
                >

                  <ClipboardList size={16} className="relative z-10 text-[#607895]" />
                  <span className="relative z-10">{t("orders")}</span>
                </Link>

                <Link
                  href="/cart"
                  className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-[#0b1730] hover:bg-[#eef6ff]"
                >
                  <ShoppingCart size={16} className="relative z-10 text-[#31506f]" />
                  <span className="relative z-10">
                    {t("cart")}{" "}
                    {cartCount > 0 && <span className="ml-1 text-xs font-bold text-[#607895]">({cartCount})</span>}
                  </span>
                </Link>

                <span title={user.email} className="hidden lg:block text-sm font-semibold text-[#2999f1] max-w-[140px] truncate">
                  <UserCircle2 size={20} className="text-[#2999f1] inline align-middle mr-1" />{" "}
                  {user.email.length > 8 ? `${user.email.slice(0, 5)}…` : user.email}
                </span>
<button
  type="button"
  onClick={logout}
  aria-label={t("logout")}
  className="group relative rounded-full p-2 text-[#0b1730] hover:bg-[#eef6ff] transition"
>
<LogOut
  size={18}
  className="transition-transform duration-200 ease-out group-hover:translate-x-1 group-hover:rotate-6"
/>
</button>
              </>
            ) : (
              <>
                <Link
  href="/blog"
  className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-[#0b1730] hover:bg-[#eef6ff]"
>
  <FileText size={16} className="text-[#0b1730]" />
  <span>{t("blog")}</span>
</Link>
<Link
  href="/guide"
  className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-[#0b1730] hover:bg-[#eef6ff]"
>
  <BookOpen size={16} className="relative z-10 text-[#607895]" />
  <span className="relative z-10">{t("guide")}</span>
</Link>
                <Link
                  href="/login"
                  className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-[#0b1730] hover:bg-[#eef6ff]"
                >
                  <span className="relative z-10">{t("login")}</span>
                </Link>

                <Link
                  href="/register"
                  className="rounded-full bg-gradient-to-r from-sky-500/80 to-blue-600/80 px-4 py-2 text-sm font-semibold text-white hover:from-sky-400 hover:to-blue-500 shadow-[0_18px_50px_rgba(56,189,248,0.18)] transition"
                >
                  {t("register")}
                </Link>
              </>
            )}

            

            {/* ✅ HELP BUTTON (desktop) */}
            <Link
              href="/help"
              aria-label={activeLocale === "es" ? "Ayuda" : "Help"}
              title={activeLocale === "es" ? "Ayuda" : "Help"}
              className="rounded-full p-2 text-[#0b1730] hover:bg-[#eef6ff]"
            >
                            <HelpCircle size={18} className="relative z-10 text-[#607895]" />
            </Link>
{/* ✅ LANGUAGE SWITCHER (desktop) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setLangOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-[#0b1730] hover:bg-[#eef6ff]"
>
                <img
                  src={activeLocale === "es" ? "/flags/es.png" : "/flags/us.png"}
                  alt="flag"
                  width={18}
                  height={18}
                  className="rounded-sm"
                  draggable={false}
                />
                <span key={`label-${activeLocale}`}>{activeLocale === "es" ? "ES" : "EN"}</span>
                <span className="text-[#8aa0b9]">▾</span>
              </button>

              {langOpen && (
                <div className={`absolute right-0 mt-2 w-40 rounded-xl ${border} ${dropdownBg} shadow-[0_20px_60px_rgba(2,8,20,0.45)]`}>
                  <button
                    type="button"
                    onClick={() => switchLocale("en")}
                    className="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#243b56] hover:bg-[#eef6ff]"
                  >
                    <Image src="/flags/us1.png" alt="English" width={18} height={18} className="rounded-sm" />
                    <span>English</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => switchLocale("es")}
                    className="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#243b56] hover:bg-[#eef6ff]"
                  >
                    <Image src="/flags/es.png" alt="Español" width={18} height={18} className="rounded-sm" />
                    <span>Español</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>



       {/* ✅ MOBILE (sm-): logo + búsqueda + acciones en una sola fila */}
<div className="sm:hidden">
  <div className="flex items-center gap-2">
    <Link href="/" className="group relative flex shrink-0 items-center gap-2 text-xl font-bold tracking-tight">
      <span
        className={`absolute -inset-3 rounded-full bg-gradient-to-r ${glow} opacity-0 blur-xl transition group-hover:opacity-40 -z-10`}
      />
      <Image src="/nb-logo3.png" alt="NB" width={40} height={40} className="h-9 w-9 object-contain" priority />
    </Link>

    <div className="min-w-0 flex-1">
{isHome ? (
<div className="relative w-full group">
<Search
  size={17}
  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#7187a1] transition group-hover:text-[#2563eb] group-focus-within:text-[#2563eb]"
/>
    <input
      placeholder={t("searchPlaceholder")}
      value={search}
      onChange={(e) => {
        const v = e.target.value;
        setSearch(v);

        const next = new URLSearchParams(params?.toString() ?? "");
        const q = v.trim();
        if (q) next.set("q", q);
        else next.delete("q");

        const qs = next.toString();
        const safePath = pathname ?? "/";
        router.replace(qs ? `${safePath}?${qs}` : safePath);
      }}
      className="w-full rounded-full border border-[#dbe5f0] bg-[#f7f9fc] py-2 pl-11 pr-5 text-sm text-[#0b1730] placeholder:text-[#7b8ea7] outline-none transition hover:border-blue-300 hover:bg-white focus:bg-white focus:ring-2 focus:ring-blue-500/20"
/>
  </div>
) : (
        <Link
  href="/"
  className="flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-[#0b1730] hover:bg-[#eef6ff]"
>
  {t("cards")}
</Link>
      )}
    </div>

    <div className="flex shrink-0 items-center gap-2">
      {/* idioma */}
      <div className="relative">
        <button
  type="button"
  onClick={() => setLangOpen((v) => !v)}
  className="flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-[#0b1730] hover:bg-[#eef6ff]"
>
          <img
            src={activeLocale === "es" ? "/flags/es.png" : "/flags/us.png"}
            alt="flag"
            width={18}
            height={18}
            className="rounded-sm"
            draggable={false}
          />
          <span className="text-[#8aa0b9]">▾</span>
        </button>

        {langOpen && (
          <div className="absolute right-0 mt-2 w-40 rounded-xl border border-[#dbe5f0] bg-[#0f0f18]/95 shadow-2xl backdrop-blur">
            <button
              type="button"
              onClick={() => switchLocale("en")}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#243b56] hover:bg-[#eef6ff]"
            >
              <Image src="/flags/us.png" alt="English" width={18} height={18} className="rounded-sm" />
              <span>English</span>
            </button>

            <button
              type="button"
              onClick={() => switchLocale("es")}
              className="flex w-full items-center gap-2 px-3 py-2 text-sm text-[#243b56] hover:bg-[#eef6ff]"
            >
              <Image src="/flags/es.png" alt="Español" width={18} height={18} className="rounded-sm" />
              <span>Español</span>
            </button>
          </div>
        )}
      </div>

      {/* ✅ HELP BUTTON (mobile top bar) */}
      <Link
  href="/help"
  aria-label={activeLocale === "es" ? "Ayuda" : "Help"}
  title={activeLocale === "es" ? "Ayuda" : "Help"}
  className="rounded-full p-2 text-[#0b1730] hover:bg-[#eef6ff]"
>
  <HelpCircle size={18} className="text-[#0b1730]" />
</Link>

      {/* ✅ CART ICON BUTTON (mobile top bar) */}
      <Link
  href="/cart"
  aria-label={activeLocale === "es" ? "Carrito" : "Cart"}
  title={activeLocale === "es" ? "Carrito" : "Cart"}
  className="relative rounded-full p-2 text-[#0b1730] hover:bg-[#eef6ff]"
>
  <ShoppingCart size={18} className="text-[#0b1730]" />

        {cartCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#3b82f6] text-white text-[11px] leading-[18px] font-bold text-center">
            {cartCount > 99 ? "99+" : cartCount}
          </span>
        )}
      </Link>

      {/* menú */}
      <button
  type="button"
  onClick={() => setMobileMenuOpen(true)}
  className="rounded-full p-2 text-[#0b1730] hover:bg-[#eef6ff]"
  aria-label="Open menu"
>
  <Menu size={18} className="text-[#0b1730]" />
</button>
    </div>
  </div>
</div>

        {/* ✅ Drawer mobile */}
        {portalRoot &&
          mobileMenuOpen &&
          createPortal(
            <div className="fixed inset-0 z-[9999] sm:hidden">
              <div className="absolute inset-0 bg-slate-950/35" onClick={() => setMobileMenuOpen(false)} />
              <div className="absolute right-0 top-0 h-full w-[86%] max-w-sm bg-white border-l border-[#dbe5f0] shadow-[0_25px_80px_rgba(0,0,0,0.45)]">
                <div className="flex items-center justify-between border-b border-[#dbe5f0] px-4 py-4">
                  <div className="text-sm font-bold text-[#0b1730]">Menu</div>
                 <button
  type="button"
  onClick={() => setMobileMenuOpen(false)}
  className="rounded-full p-2 text-[#0b1730] hover:bg-[#eef6ff]"
  aria-label="Close menu"
>
  <X size={18} className="text-[#0b1730]" />
</button>
                </div>

                <div className="space-y-2 px-4 py-4">
                  <Link
                    href="/blog"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl border border-[#dbe5f0] bg-[#f7f9fc] px-4 py-3 text-sm font-semibold text-[#31506f] hover:bg-[#edf4fb]"
                  >
                    <FileText size={16} className="text-[#607895]" />
                    {t("blog")}
                  </Link>
<Link
  href="/guide"
  onClick={() => setMobileMenuOpen(false)}
  className="flex items-center gap-3 rounded-xl border border-[#dbe5f0] bg-[#f7f9fc] px-4 py-3 text-sm font-semibold text-[#31506f] hover:bg-[#edf4fb]"
>
  <BookOpen size={16} className="text-[#607895]" />
  {t("guide")}
</Link>


                  {user ? (
                    <>
                      <Link
                        href="/favorites"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#dbe5f0] bg-[#f7f9fc] px-4 py-3 text-sm font-semibold text-[#31506f] hover:bg-[#edf4fb]"
                      >
                        <span className="flex items-center gap-3">
                          <Heart size={16} className="text-[#607895]" />
                          {t("favorites")}
                        </span>
                      </Link>

                      <Link
                        href="/cart"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#dbe5f0] bg-[#f7f9fc] px-4 py-3 text-sm font-semibold text-[#31506f] hover:bg-[#edf4fb]"
                      >
                        <span className="flex items-center gap-3">
                          <ShoppingCart size={16} className="text-[#607895]" />
                          {t("cart")}
                        </span>
                        {cartCount > 0 && (
                          <span className="rounded-full bg-[#eef6ff] border border-[#dbe5f0] px-2 py-0.5 text-xs font-bold text-[#0b1730]">
                            {cartCount}
                          </span>
                        )}
                      </Link>

                      <Link
                        href="/orders"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center gap-3 rounded-xl border border-[#dbe5f0] bg-[#f7f9fc] px-4 py-3 text-sm font-semibold text-[#31506f] hover:bg-[#edf4fb]"
                      >
                        <Receipt size={16} className="text-[#607895]" />
                        {t("orders")}
                      </Link>

                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setMobileMenuOpen(false);
                          router.push(`/${locale}/login`);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl border border-[#dbe5f0] bg-[#f7f9fc] px-4 py-3 text-sm font-semibold text-[#31506f] hover:bg-[#edf4fb]"
                      >
                        <LogOut size={16} className="text-[#607895]" />
                        {t("logout")}
                      </button>
                    </>
                  ) : (
                    <>
                      <Link
                        href="/login"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center justify-center gap-3 rounded-xl border border-[#dbe5f0] bg-[#f7f9fc] px-4 py-3 text-sm font-semibold text-[#31506f] hover:bg-[#edf4fb]"
                      >
                        {t("login")}
                      </Link>
                      <Link
                        href="/register"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-sky-500/80 to-blue-600/80 px-4 py-3 text-sm font-semibold text-white hover:from-sky-400 hover:to-blue-500 shadow-[0_18px_50px_rgba(56,189,248,0.18)]"
                      >
                        {t("register")}
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>,
            portalRoot
          )}
      </div>
    </header>
  );
}
